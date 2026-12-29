/**
 * Kheti Duniya — what is saved about your world: where you stand, your plot,
 * what you have learned. One save per player (server game type kheti_world,
 * level 1, up to 40,000 characters), also kept on this phone.
 *
 * Later rounds add parts to the save. normalize() fills any part that an
 * older save doesn't have, so an old save always opens.
 */
import { START } from './map';
import { newFarm, normalizeFarm, type Farm } from './farm';
import { normalizeTrials, type Trial } from './trials';
import { NO_STREAK, normalizeDiary, normalizeStreak, type Entry, type Streak } from './diary';

export interface WorldState {
  v: 1;
  /** when this world was made (ms) */
  createdAt: number;
  /** the tile you stand on */
  pos: { x: number; y: number };
  /** you've seen Dadi's welcome */
  welcomed: boolean;
  /** friends may visit your farm (round 11) */
  open: boolean;
  /** your plot, seeds and store (round 2) */
  farm: Farm;
  /** your home region 1..10: its rain and crops (round 3; you can move after visiting others) */
  home: number;
  /** lessons you have met and checks you have passed (round 4) */
  learn: { met: string[]; passed: string[] };
  /** the Kheti Diary and the learning streak (round 5) */
  diary: Entry[];
  streak: Streak;
  /** the try-it plots: up to 3 tests (round 6) */
  trials: (Trial | null)[];
  /** regions you have visited by bus (rounds 8 and 9) */
  visited: number[];
  /** this week's lessons bonus (round 10) */
  week: { key: string; claimed: boolean };
  /** festival seed collected, as "<festival>-<year>" (round 10) */
  fests: string[];
}

export function newWorld(now = Date.now()): WorldState {
  return { v: 1, createdAt: now, pos: { ...START }, welcomed: false, open: true, farm: newFarm(now), home: 1, learn: { met: [], passed: [] }, diary: [], streak: NO_STREAK, trials: [null, null, null], visited: [], week: { key: '', claimed: false }, fests: [] };
}

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const strs = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length <= 40))].slice(0, 400) : []);

/** Any saved world (or junk) -> a complete world of this version. */
export function normalize(raw: unknown, now = Date.now()): WorldState {
  const base = newWorld(now);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<WorldState>;
  return {
    v: 1,
    createdAt: num(r.createdAt, now),
    pos: r.pos && typeof r.pos === 'object' ? { x: num(r.pos.x, START.x), y: num(r.pos.y, START.y) } : base.pos,
    welcomed: bool(r.welcomed, false),
    open: bool(r.open, true),
    farm: normalizeFarm(r.farm, now),
    home: Math.max(1, Math.min(10, Math.round(num(r.home, 1)))),
    learn: { met: strs((r.learn as { met?: unknown } | undefined)?.met), passed: strs((r.learn as { passed?: unknown } | undefined)?.passed) },
    diary: normalizeDiary(r.diary),
    streak: normalizeStreak(r.streak),
    trials: normalizeTrials(r.trials),
    week: { key: typeof r.week?.key === 'string' ? r.week.key.slice(0, 10) : '', claimed: !!r.week?.claimed },
    fests: strs(r.fests).slice(-40),
    visited: Array.isArray(r.visited) ? [...new Set(r.visited.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= 10))] : [],
  };
}
