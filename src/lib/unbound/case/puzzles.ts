/**
 * India Unbound — the small puzzles inside clues, made from the case seed so
 * they're the same on every phone:
 * - CCTV footage: 12 frames from a street camera; find the frame where the
 *   person you're looking for walks past (by what they wear and carry).
 * - Phone records: a list of calls; find the one at the time you're told,
 *   to the number ending in the digits you have.
 * - Scene search: places to look at in a room, some with a clue and some with
 *   nothing; each look takes a little case time.
 */
import { hash, int, pick, rng, shuffle } from '../rng';
import type { Clue, Colour, PlaceKind } from './types';

const COLOURS: Colour[] = ['blue', 'red', 'green', 'yellow', 'white', 'black', 'grey', 'orange'];
export const COLOUR_HEX: Record<Colour, string> = { blue: '#2563eb', red: '#dc2626', green: '#16a34a', yellow: '#facc15', white: '#f8fafc', black: '#111827', grey: '#9ca3af', orange: '#f97316' };

export interface FramePerson { x: number; top: Colour; carry: 'box' | 'bag' | 'none'; facing: 1 | -1 }
export interface Frame { time: string; people: FramePerson[] }
export interface CctvPuzzle { frames: Frame[]; answer: number }

/** Minutes after midnight -> "4:10 AM". */
export function clock(min: number): string {
  const m = ((min % 1440) + 1440) % 1440, h = Math.floor(m / 60), mm = m % 60;
  return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
/** "4:10 AM" -> minutes after midnight. */
export function minutes(t: string): number {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(t.trim());
  if (!m) return 0;
  return ((Number(m[1]) % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0)) * 60 + Number(m[2]);
}

export function cctvPuzzle(c: Clue, seed: number): CctvPuzzle {
  const look = c.look!;
  const r = rng(hash(c.id) ^ seed);
  const answer = int(r, 3, 9);
  const t0 = minutes(look.time) - answer * 2;
  const frames: Frame[] = [];
  for (let i = 0; i < 12; i++) {
    const people: FramePerson[] = [];
    const n = int(r, 1, 3);
    for (let k = 0; k < n; k++) {
      // decoys never match both the colour and what's carried
      let top = pick(r, COLOURS), carry = pick(r, ['box', 'bag', 'none'] as const);
      if (top === look.top && carry === (look.carry ?? 'none')) carry = carry === 'none' ? 'bag' : 'none';
      people.push({ x: 10 + r() * 80, top, carry, facing: r() < 0.5 ? 1 : -1 });
    }
    if (i === answer) people[0] = { x: 30 + r() * 40, top: look.top, carry: look.carry ?? 'none', facing: 1 };
    frames.push({ time: clock(t0 + i * 2), people });
  }
  return { frames, answer };
}

export interface CallRow { time: string; number: string; mins: number; dir: 'in' | 'out' }
export interface CallsPuzzle { rows: CallRow[]; answer: number }

export function callsPuzzle(c: Clue, seed: number): CallsPuzzle {
  const call = c.call!;
  const r = rng(hash(c.id) ^ (seed * 3));
  const target = minutes(call.time);
  const rows: CallRow[] = [];
  const masked = (last: string) => `+91 9${int(r, 0, 9)}XXX XX${last}`;
  const lastOther = () => { let x = String(int(r, 100, 999)); if (x === call.last) x = String((Number(x) + 7) % 1000).padStart(3, '0'); return x; };
  for (let i = 0; i < 9; i++) {
    // near-misses: right time with the wrong number, right number at the wrong time
    const kind = i === 0 ? 'answer' : i === 1 ? 'time' : i === 2 ? 'number' : 'other';
    const t = kind === 'answer' || kind === 'time' ? target : target + (r() < 0.5 ? -1 : 1) * int(r, 9, 300);
    const last = kind === 'answer' || kind === 'number' ? call.last : lastOther();
    rows.push({ time: clock(t), number: masked(last), mins: int(r, 1, 14), dir: r() < 0.5 ? 'in' : 'out' });
  }
  const order = shuffle(r, rows.map((_, i) => i)).sort((a, b) => minutes(rows[a].time) - minutes(rows[b].time));
  return { rows: order.map((i) => rows[i]), answer: order.indexOf(0) };
}

/** Things to look at in a place that hold nothing (the clues are mixed in among them). */
const DECOYS: Record<string, string[]> = {
  shop: ['the counter', 'the sweets shelf', 'the weighing scale', 'the shutter', 'the calendar on the wall', 'the old fridge', 'the money plant'],
  tea: ['the kettle', 'the bench', 'the biscuit jars', 'the glass rack', 'the newspaper'],
  garage: ['the tool board', 'the tyre stack', 'the oil drums', 'the workbench', 'the old scooter'],
  chawl: ['the corridor', 'the water drum', 'the shoe rack', 'the clothes line', 'the notice board'],
  home: ['the cupboard', 'the bed', 'the kitchen shelf', 'the TV stand', 'the window'],
  office: ['the desk', 'the filing cabinet', 'the printer', 'the dustbin', 'the water cooler'],
  warehouse: ['the crates', 'the forklift', 'the loading door', 'the sacks', 'the cabin'],
  default: ['the floor', 'the door', 'the corner', 'the window', 'the dustbin'],
};
export interface Spot { id: string; label: string; clue: string | null; x: number; y: number }
/** The spots to search at a place: every clue there, plus some that hold nothing. */
export function searchSpots(kind: PlaceKind, clues: Clue[], seed: number, placeId: string): Spot[] {
  const r = rng(hash(placeId) ^ seed);
  const names = shuffle(r, DECOYS[kind] ?? DECOYS.default);
  const n = Math.min(names.length, Math.max(2, 5 - Math.min(3, clues.length)));
  const spots: Spot[] = [
    ...clues.map((c, i) => ({ id: c.id, label: names[(i + n) % names.length] ?? `spot ${i + 1}`, clue: c.id, x: 0, y: 0 })),
    ...names.slice(0, n).map((nm, i) => ({ id: `d${i}`, label: nm, clue: null, x: 0, y: 0 })),
  ];
  // place them around a room, never on top of each other
  const cells = shuffle(r, Array.from({ length: 12 }, (_, i) => i));
  return shuffle(r, spots).map((sp, i) => ({ ...sp, x: 12 + (cells[i] % 4) * 25 + r() * 6, y: 18 + Math.floor(cells[i] / 4) * 28 + r() * 6 }));
}
/** Case time a look costs (seconds): a clue takes a careful look, an empty spot a quick one. */
export const LOOK_SECONDS = { clue: 45, empty: 20, puzzle: 90, wrongFrame: 30 };
