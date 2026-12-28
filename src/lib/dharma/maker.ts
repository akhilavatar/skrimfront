/**
 * Dharmakshetra — the level maker. Every level that isn't made by hand is
 * made from a seed: a trial kind (about 30, never the same kind twice in a
 * row), the brother (from those who play in the part), the foes and how
 * they stand, and the time. Trial levels fight only training targets,
 * practice soldiers and unnamed troops; named heroes are only in hand-made
 * story levels. Every 10th level is a challenge, every 100th a part boss of
 * trial troops with an unnamed practice captain, and the 1,000th is the
 * part's hand-made finale. The checker bot plays every level with the
 * starting weapon and no upgrades; a seed that fails is skipped
 * (seedSkips.ts lists them so a level opens at once).
 */
import { check } from './solver';
import type { BrotherId, FoeKind, Formation, LevelDef, LevelKind, Wave } from './engine';
import { makeLevel as teerLevel } from '../archery/maker';
import { SEED_SKIPS } from './seedSkips';

export const PART_SIZE = 1000;
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** Which brothers fight in each part (from the plan; switching in battle from part 6 on). */
export const PART_BROTHERS: Record<number, BrotherId[]> = {
  1: ['bhima', 'arjuna'],
  2: ['bhima', 'yudhishthira', 'arjuna'],
  3: ['arjuna', 'bhima', 'nakula', 'sahadeva'],
  4: ['arjuna', 'bhima', 'yudhishthira', 'nakula', 'sahadeva'],
  5: ['arjuna', 'bhima', 'nakula', 'sahadeva'],
  6: ['yudhishthira', 'bhima', 'arjuna', 'nakula', 'sahadeva'],
  7: ['yudhishthira', 'bhima', 'arjuna', 'nakula', 'sahadeva'],
  8: ['yudhishthira', 'bhima', 'arjuna', 'nakula', 'sahadeva'],
  9: ['yudhishthira', 'bhima', 'arjuna', 'nakula', 'sahadeva'],
  10: ['yudhishthira', 'bhima', 'arjuna', 'nakula', 'sahadeva'],
};
export const SWITCH_FROM_PART = 6;

/** 0 (the start of part 1) … about 1 (the end of part 10). */
export function difficulty(part: number, local: number): number {
  return Math.min(1.1, (part - 1) * 0.09 + (Math.min(local, PART_SIZE) / PART_SIZE) * 0.25);
}

type R = () => number;
interface Made { waves: Wave[][]; time?: number; goal?: LevelDef['goal']; par?: number; brother?: BrotherId; night?: boolean; duel?: LevelDef['duel']; fisheye?: LevelDef['fisheye'] }
const pick = <T,>(r: R, a: T[]): T => a[Math.floor(r() * a.length) % a.length];
const n = (r: R, base: number, d: number, extra: number) => Math.max(1, Math.round(base + d * extra + r() * 1.2 - 0.4));

/**
 * The trial kinds. `from` is the first level of a part where the kind can
 * appear (a new kind every 10 levels in part 1; all of them from part 2 on).
 * `who` limits it to some brothers (the bow kinds are Arjuna's).
 */
export interface TrialKind { id: string; from: number; who?: BrotherId[]; make: (r: R, d: number, b: BrotherId, local: number) => Made }
const W = (...g: Wave[]): Wave[] => g;
const f = (kind: FoeKind, count: number, form?: Formation): Wave => ({ kind, count, form });
export const TRIAL_KINDS: TrialKind[] = [
  { id: 'straw', from: 1, make: (r, d) => ({ waves: [W(f('dummy', n(r, 3, d, 5)))] }) },
  { id: 'moving', from: 10, make: (r, d) => ({ waves: [W(f('target', n(r, 3, d, 4)))] }) },
  { id: 'skirmish', from: 20, make: (r, d) => ({ waves: [W(f('soldier', n(r, 2, d, 5)))] }) },
  { id: 'mixed_targets', from: 30, make: (r, d) => ({ waves: [W(f('dummy', n(r, 2, d, 3))), W(f('target', n(r, 2, d, 4)))] }) },
  { id: 'line', from: 40, make: (r, d) => ({ waves: [W(f('soldier', n(r, 3, d, 4), 'line'))] }) },
  { id: 'shield_wall', from: 50, make: (r, d) => ({ waves: [W(f('shield', n(r, 1, d, 3), 'line'))] }) },
  { id: 'archers', from: 60, make: (r, d) => ({ waves: [W(f('archer', n(r, 2, d, 3)))] }) },
  { id: 'hold', from: 70, make: (r, d) => { const c = n(r, 2, d, 3); return { waves: [W(f('soldier', c)), W(f('soldier', c), f('archer', 1))], goal: 'survive', time: 30 + Math.round(d * 20), par: c * 3 }; } },
  { id: 'wedge', from: 80, make: (r, d) => ({ waves: [W(f('soldier', n(r, 3, d, 4), 'wedge'))] }) },
  // guarding the camp grows gentler with difficulty than other kinds: the camp can't move out of the way
  { id: 'camp', from: 90, make: (r, d) => ({ waves: [W(f('soldier', n(r, 2, d, 2))), W(f('soldier', n(r, 2, d, 1.5)))], goal: 'protect' }) },
  { id: 'chariot', from: 100, make: (r, d) => ({ waves: [W(f('chariot', n(r, 1, d, 1)))] }) },
  { id: 'sentries', from: 110, make: (r, d) => ({ waves: [W(f('sentry', n(r, 2, d, 4)))], goal: 'reach', time: 40 }) },
  { id: 'elephant', from: 120, make: (r, d) => ({ waves: [W(f('elephant', 1))].concat(d > 0.3 ? [W(f('soldier', n(r, 1, d, 3)))] : []) }) },
  { id: 'two_waves', from: 130, make: (r, d) => ({ waves: [W(f('soldier', n(r, 2, d, 3))), W(f('shield', n(r, 1, d, 2)), f('soldier', n(r, 1, d, 2)))] }) },
  { id: 'master', from: 140, make: (r, d) => ({ waves: [W(f('champion', 1))], duel: { name: 'master', style: pick(r, ['mace', 'sword', 'spear'] as const), hp: Math.round(8 + d * 10) } }) },
  { id: 'archer_shields', from: 150, make: (r, d) => ({ waves: [W(f('shield', n(r, 1, d, 2), 'line'), f('archer', n(r, 1, d, 2)))] }) },
  { id: 'hold_archers', from: 160, make: (r, d) => { const c = n(r, 2, d, 2); return { waves: [W(f('archer', c), f('soldier', 1)), W(f('soldier', c + 1))], goal: 'survive', time: 30 + Math.round(d * 20), par: c * 3 }; } },
  { id: 'block', from: 170, make: (r, d) => ({ waves: [W(f('soldier', n(r, 4, d, 4), 'block'))] }) },
  { id: 'gauntlet', from: 180, make: (r, d) => ({ waves: [W(f('sentry', n(r, 2, d, 3)), f('archer', n(r, 0, d, 2)))], goal: 'reach', time: 40 }) },
  { id: 'surrounded', from: 190, make: (r, d) => ({ waves: [W(f('soldier', n(r, 4, d, 4)))] }) },
  { id: 'quick_draw', from: 200, who: ['arjuna'], make: (r, d) => ({ waves: [W(f('target', n(r, 4, d, 4)), f('dummy', n(r, 1, d, 2)))], time: 25 }) },
  { id: 'chariot_archers', from: 210, make: (r, d) => ({ waves: [W(f('chariot', 1)), W(f('archer', n(r, 1, d, 3)))] }) },
  { id: 'elephant_line', from: 220, make: (r, d) => ({ waves: [W(f('elephant', 1)), W(f('soldier', n(r, 2, d, 3), 'line'))] }) },
  { id: 'fisheye', from: 230, who: ['arjuna'], make: (_r, _d, _b, local) => ({ waves: [], fisheye: teerLevel(1, Math.min(1000, 20 + local)) }) },
  { id: 'camp_archers', from: 240, make: (r, d) => ({ waves: [W(f('archer', n(r, 1, d, 1))), W(f('soldier', n(r, 2, d, 1.5)))], goal: 'protect' }) },
  { id: 'night', from: 250, make: (r, d) => ({ waves: [W(f('soldier', n(r, 2, d, 3))), W(f('archer', n(r, 1, d, 2)))], night: true }) },
  { id: 'camp_chariots', from: 260, make: (r, d) => ({ waves: [W(f('soldier', n(r, 1, d, 2))), W(f('chariot', 1))], goal: 'protect' }) },
  { id: 'three_waves', from: 270, make: (r, d) => ({ waves: [W(f('soldier', n(r, 2, d, 2))), W(f('archer', n(r, 1, d, 2))), W(f('shield', n(r, 1, d, 2)), f('soldier', 1))] }) },
  { id: 'elite_pairs', from: 280, make: (r, d) => ({ waves: [W(f('shield', 2, 'line')), W(f('archer', 2)), W(f('shield', n(r, 1, d, 2)), f('archer', n(r, 1, d, 1)))] }) },
  { id: 'captain_troops', from: 290, make: (r, d) => ({ waves: [W(f('soldier', n(r, 2, d, 3))), W(f('champion', 1))], duel: { name: 'captain', style: pick(r, ['mace', 'sword', 'spear'] as const), hp: Math.round(8 + d * 8) } }) },
];

/** Seconds for a level: about 7 a foe (13 for big ones), plus a little. */
function timeFor(m: Made, d: number): number {
  if (m.time) return m.time;
  const foes = m.waves.flat().reduce((a, w) => a + w.count * (w.kind === 'elephant' || w.kind === 'chariot' ? 2.2 : w.kind === 'champion' ? 3 : 1), 0);
  return Math.round(18 + foes * (7 - d * 2) + m.waves.length * 4);
}

/** The kind used for a level, never the kind of the level before (the seed changes the foes, not the kind). */
const kindMemo = new Map<string, TrialKind>();
export function kindFor(part: number, local: number, _seed = 0): TrialKind {
  const key = `${part}-${local}`;
  const hit = kindMemo.get(key); if (hit) return hit;
  // fill the chain from the last known level (cheap: a hash a level)
  let start = local;
  while (start > 1 && !kindMemo.has(`${part}-${start - 1}`)) start--;
  for (let lc = start; lc <= local; lc++) {
    const a = TRIAL_KINDS.filter((k) => part > 1 || lc >= k.from);
    let k = a[hash(`k${part}-${lc}`) % a.length];
    const prev = lc > 1 ? kindMemo.get(`${part}-${lc - 1}`) : undefined;
    if (prev && prev.id === k.id && a.length > 1) k = a[(a.indexOf(k) + 1) % a.length];
    kindMemo.set(`${part}-${lc}`, k);
  }
  return kindMemo.get(key)!;
}

export function makeRaw(part: number, local: number, seed: number): LevelDef {
  const id = (part - 1) * PART_SIZE + local;
  const r = rng(hash(`dharma-${id}-${seed}`));
  const kindOf: LevelKind = local % 100 === 0 ? 'boss' : local % 10 === 0 ? 'challenge' : 'normal';
  const d = Math.min(1.2, difficulty(part, local) + (kindOf === 'boss' ? 0.12 : kindOf === 'challenge' ? 0.06 : 0));
  const brothers = PART_BROTHERS[part] ?? ['bhima'];
  let tk = kindFor(part, local, seed);
  let brother = pick(r, brothers);
  if (tk.who && !tk.who.includes(brother)) brother = tk.who.find((b) => brothers.includes(b)) ?? brother;
  if (tk.who && !tk.who.includes(brother)) tk = TRIAL_KINDS[0];
  let m: Made;
  if (kindOf === 'boss') {
    // a part boss of trial troops: two waves, then an unnamed practice captain with his guard
    m = { waves: [W(f('soldier', n(r, 3, d, 3)), f('archer', n(r, 1, d, 2))), W(f('shield', n(r, 1, d, 2), 'line'), f(d > 0.3 ? 'elephant' : 'chariot', 1)), W(f('champion', 1))], duel: { name: 'captain', style: pick(r, ['mace', 'sword', 'spear'] as const), hp: Math.round(10 + d * 10) } };
  } else {
    m = tk.make(r, d, brother, local);
    if (kindOf === 'challenge' && !m.goal && !m.fisheye && !m.duel) m = { ...m, waves: [...m.waves, W(f(pick(r, ['soldier', 'archer', 'shield'] as FoeKind[]), n(r, 1, d, 2)))] };
  }
  return {
    id, part, seed, brother, waves: m.waves, time: timeFor(m, d), arenaR: 9, kind: kindOf,
    title: kindOf === 'boss' ? 'part_boss' : tk.id, goal: m.goal, par: m.par, duel: m.duel, fisheye: m.fisheye, night: m.night,
    brothers: part >= SWITCH_FROM_PART ? brothers : undefined,
  };
}

const passes = (l: LevelDef) => (l.fisheye ? true : check(l).ok);

/** A trial level: the first seed that the checker bot can win (seedSkips.ts says where to start). */
export function makeLevel(part: number, local: number): LevelDef {
  const id = (part - 1) * PART_SIZE + local;
  const first = SEED_SKIPS[id] ?? 0;
  for (let s = first; s < first + 25; s++) { const l = makeRaw(part, local, s); if (passes(l)) return l; }
  return makeRaw(part, local, first);
}
/** For building seedSkips.ts: how many seeds to skip before one passes. */
export function firstPassing(part: number, local: number): number {
  for (let s = 0; s < 40; s++) if (passes(makeRaw(part, local, s))) return s;
  return -1;
}

const IST = (d: Date) => new Date(d.getTime() + 5.5 * 3600_000);
export function dailyKey(now = new Date()): string { return IST(now).toISOString().slice(0, 10); }
export function weekKey(now = new Date()): string {
  const d = IST(now); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}
/** Today's trial: the same for everyone today, from part 1's middle levels. */
export function dailyLevel(key = dailyKey()): LevelDef {
  const h = hash(`dharma-day-${key}`);
  let local = 150 + (h % 700); if (local % 10 === 0) local += 1;
  const l = makeLevel(1, local);
  return { ...l, id: 900_000 + (h % 1000), kind: 'normal' };
}
/**
 * Endless free trials, once all 10,000 levels are done: made like the end of
 * part 10 (difficulty stays at its top), one after another without end. They
 * pay no coins and record nothing on the server; the next trial number is
 * kept on the phone.
 */
export function endlessLevel(n: number): LevelDef {
  const l = makeLevel(10, PART_SIZE + Math.max(1, Math.floor(n)));
  return { ...l, id: 10 * PART_SIZE + Math.max(1, Math.floor(n)), part: 10, kind: l.kind === 'boss' ? 'boss' : 'normal' };
}
export const ENDLESS_KEY = 'dharma_endless_done';
/** How many endless trials this phone has won. */
export function endlessDone(): number { try { return Math.max(0, Number(localStorage.getItem(ENDLESS_KEY) || 0) || 0); } catch { return 0; } }
export function markEndlessWon(n: number) { try { if (n > endlessDone()) localStorage.setItem(ENDLESS_KEY, String(n)); } catch { /* ignore */ } }
/** This week's challenge: a part boss for everyone this week. */
export function weeklyLevel(key = weekKey()): LevelDef {
  const h = hash(`dharma-week-${key}`);
  const l = makeLevel(1, 100 * (2 + (h % 8)));
  return { ...l, id: 910_000 + (h % 1000), kind: 'boss' };
}
