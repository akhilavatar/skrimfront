/**
 * UPI Scam Buster — round 9: reasons to come back. All kept on this phone;
 * nothing here is money and nothing can be bought with real money.
 *
 * - The album: every trick (scam or check-first message) becomes a card the
 *   first time you catch it, and a gold card after 10 catches in a row
 *   without a mistake on that trick.
 * - A shield rank from Rookie to Cyber Guardian, by catches.
 * - Shield points: 1 for each catch and 5 for each gold card, spent on phone
 *   cases and desk items that show in the room picture (rounds 5 and 6).
 *   They are play points only, not SkrimChat coins.
 * - The trick of the day: one trick from the opened worlds, the same for everyone.
 */
import { pattern, worldPatterns, type Pattern } from './content';
import type { Prop } from './scene2d';
import { hash, rng } from './rng';
import type { Given, RoundDef } from './sim';
import { isRight } from './sim';

export const GOLD_AFTER = 10;
export interface Card { caught: number; run: number; gold: boolean }
export type Album = Record<string, Card>;
const ALBUM_KEY = 'scam_album_v1';

export function loadAlbum(): Album { try { return JSON.parse(localStorage.getItem(ALBUM_KEY) || '{}') as Album; } catch { return {}; } }
function saveAlbum(a: Album) { try { localStorage.setItem(ALBUM_KEY, JSON.stringify(a)); } catch { /* ignore */ } }

/** Tricks that can be in the album: every scam or check-first message (not the safe ones). */
export const isTrick = (p: Pattern) => p.verdict !== 'safe';

/**
 * Adds a round's answers to the album (pure: returns the new album and what changed).
 * A right answer on a trick is a catch; a wrong one starts that trick's run again.
 */
export function addAnswers(album: Album, round: RoundDef, given: Given[]): { album: Album; newCards: string[]; newGold: string[]; caught: number } {
  const next: Album = { ...album };
  const newCards: string[] = [], newGold: string[] = [];
  let caught = 0;
  for (const g of given) {
    const p = pattern(g.item.pid);
    if (!isTrick(p) || !g.answer) continue;
    const c = { ...(next[p.id] ?? { caught: 0, run: 0, gold: false }) };
    if (isRight(round, g.item, g.answer)) {
      if (c.caught === 0) newCards.push(p.id);
      c.caught += 1; c.run += 1; caught += 1;
      if (!c.gold && c.run >= GOLD_AFTER) { c.gold = true; newGold.push(p.id); }
    } else c.run = 0;
    next[p.id] = c;
  }
  return { album: next, newCards, newGold, caught };
}

/** Saves a round's answers to the album and adds the shield points they earn. */
export function recordRound(round: RoundDef, given: Given[]) {
  const res = addAnswers(loadAlbum(), round, given);
  saveAlbum(res.album);
  addPoints(res.caught + res.newGold.length * 5);
  return res;
}

export const totalCaught = (a: Album) => Object.values(a).reduce((s, c) => s + c.caught, 0);

// ---------------------------------------------------------------- rank

export const RANKS = ['rank_rookie', 'rank_alert', 'rank_spotter', 'rank_fighter', 'rank_sentry', 'rank_guardian'] as const;
export const RANK_AT = [0, 25, 100, 300, 800, 2000];
/** The rank for a number of catches, and how many more catches the next rank needs (null at the top). */
export function rankFor(caught: number): { key: (typeof RANKS)[number]; level: number; toNext: number | null } {
  let level = 0;
  for (let i = 0; i < RANK_AT.length; i++) if (caught >= RANK_AT[i]) level = i;
  return { key: RANKS[level], level, toNext: level + 1 < RANK_AT.length ? RANK_AT[level + 1] - caught : null };
}

// ---------------------------------------------------------------- shield points and things to put on the phone and desk

const POINTS_KEY = 'scam_points_v1';
export function loadPoints(): { earned: number; spent: number } {
  try { const v = JSON.parse(localStorage.getItem(POINTS_KEY) || '{}'); return { earned: Number(v.earned) || 0, spent: Number(v.spent) || 0 }; } catch { return { earned: 0, spent: 0 }; }
}
function savePoints(p: { earned: number; spent: number }) { try { localStorage.setItem(POINTS_KEY, JSON.stringify(p)); } catch { /* ignore */ } }
export function addPoints(n: number) { if (n > 0) { const p = loadPoints(); savePoints({ ...p, earned: p.earned + n }); } }
export const pointsLeft = () => { const p = loadPoints(); return p.earned - p.spent; };

export interface Thing { id: string; kind: 'case' | 'desk'; cost: number; color?: string; prop?: Prop }
export const THINGS: Thing[] = [
  { id: 'case_red', kind: 'case', cost: 30, color: '#7f1d1d' },
  { id: 'case_teal', kind: 'case', cost: 30, color: '#134e4a' },
  { id: 'case_gold', kind: 'case', cost: 80, color: '#a16207' },
  { id: 'case_rose', kind: 'case', cost: 60, color: '#9d174d' },
  { id: 'case_wood', kind: 'case', cost: 100, color: '#5b3a24' },
  { id: 'case_denim', kind: 'case', cost: 60, color: '#1e3a8a' },
  { id: 'desk_plant', kind: 'desk', cost: 40, prop: 'plant' },
  { id: 'desk_chai', kind: 'desk', cost: 40, prop: 'cup' },
  { id: 'desk_lamp', kind: 'desk', cost: 70, prop: 'lamp' },
  { id: 'desk_diya', kind: 'desk', cost: 90, prop: 'diya' },
  { id: 'desk_jars', kind: 'desk', cost: 60, prop: 'jars' },
];
const OWN_KEY = 'scam_things_v1';
export function loadThings(): { own: string[]; caseId: string | null; deskId: string | null } {
  try { const v = JSON.parse(localStorage.getItem(OWN_KEY) || '{}'); return { own: Array.isArray(v.own) ? v.own : [], caseId: v.caseId ?? null, deskId: v.deskId ?? null }; } catch { return { own: [], caseId: null, deskId: null }; }
}
function saveThings(v: { own: string[]; caseId: string | null; deskId: string | null }) { try { localStorage.setItem(OWN_KEY, JSON.stringify(v)); } catch { /* ignore */ } }
/** Gets a thing with shield points; false when it costs more than the points left. */
export function getThing(id: string): boolean {
  const th = THINGS.find((x) => x.id === id);
  const v = loadThings();
  if (!th || v.own.includes(id) || pointsLeft() < th.cost) return false;
  const p = loadPoints(); savePoints({ ...p, spent: p.spent + th.cost });
  saveThings({ ...v, own: [...v.own, id], ...(th.kind === 'case' ? { caseId: id } : { deskId: id }) });
  return true;
}
/** Puts on (or takes off, with null) an owned case or desk item. */
export function wearThing(kind: 'case' | 'desk', id: string | null) {
  const v = loadThings();
  if (id && !v.own.includes(id)) return;
  saveThings({ ...v, ...(kind === 'case' ? { caseId: id } : { deskId: id }) });
}
/** The phone case colour and the extra desk item in use, if any. */
export function inUse(): { caseColor?: string; deskProp?: Prop } {
  const v = loadThings();
  return { caseColor: THINGS.find((x) => x.id === v.caseId)?.color, deskProp: THINGS.find((x) => x.id === v.deskId)?.prop };
}

// ---------------------------------------------------------------- trick of the day

/** One trick from worlds 1..open for the day (the same for everyone on that day). */
export function trickOfDay(dayKey: string, open: number): Pattern {
  const list: Pattern[] = [];
  for (let w = 1; w <= Math.max(1, Math.min(10, open)); w++) list.push(...worldPatterns(w).filter(isTrick));
  const r = rng(hash(`trick:${dayKey}`));
  return list[Math.floor(r() * list.length)];
}

/** Every trick in worlds 1..10, in world order (the album's pages). */
export function allTricks(): { world: number; p: Pattern }[] {
  const out: { world: number; p: Pattern }[] = [];
  for (let w = 1; w <= 10; w++) for (const p of worldPatterns(w).filter(isTrick)) out.push({ world: w, p });
  return out;
}
