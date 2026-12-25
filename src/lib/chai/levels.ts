/**
 * Chai Tapri Tycoon — the rush hours. The first ones at your street corner
 * are made by hand to teach cutting chai, sugar or no sugar, snacks, a second
 * stove, the perfect cup and busier hours; the rest come from the rush maker
 * (maker.ts). The number of rush hours is never shown to players.
 */
import type { ChaiLevel, Goal } from './sim';
import { rush, type RushPlan } from './rush';
import { PLACE_SIZE, rushAt } from './maker';
import { weeklyRushOf } from './daily';

export { PLACE_SIZE };
export const PLACE_COUNT = 10;
/** Places whose rush hours are made so far. */
export const PLACES_MADE = 10;

const base: RushPlan = { n: 4, stoves: 1, menu: [0], snacks: [], gap: 6, patience: 14, fika: 0, snack: 0 };
const lv = (id: number, p: Partial<RushPlan>, goal: Goal, o: Partial<ChaiLevel> = {}) => () => rush(id, 1, 1000 + id, { ...base, ...p }, goal, { kind: id % 10 === 0 ? 'challenge' : 'normal', ...o });

const HAND: (() => ChaiLevel)[] = [
  lv(1, { n: 3, gap: 7 }, { kind: 'all' }),
  lv(2, { n: 4, menu: [0, 1], gap: 6.5 }, { kind: 'perfect', n: 4 }),
  lv(3, { n: 5, menu: [0, 1], fika: 0.4, gap: 6.5 }, { kind: 'clean' }),
  lv(4, { n: 5, menu: [0, 2], snacks: [1], snack: 0.5, gap: 6.5 }, { kind: 'all' }),
  lv(5, { n: 6, stoves: 2, menu: [0, 1, 2], gap: 4.5 }, { kind: 'perfect', n: 6 }),
  lv(6, { n: 6, stoves: 2, menu: [0, 1, 2], snacks: [1, 2], snack: 0.5, fika: 0.3, gap: 4.5 }, { kind: 'earn', n: 150 }),
  lv(7, { n: 7, stoves: 2, menu: [0, 1, 3], snacks: [1, 2], snack: 0.4, gap: 4 }, { kind: 'all' }),
  lv(8, { n: 8, stoves: 2, menu: [0, 1, 2, 3], snacks: [1, 2], snack: 0.5, fika: 0.3, gap: 4, bunch: 0.25 }, { kind: 'clean' }),
  lv(9, { n: 8, stoves: 2, menu: [0, 1, 2, 3], snacks: [1, 2, 4], snack: 0.5, gap: 3.6 }, { kind: 'perfect', n: 8 }),
  lv(10, { n: 10, stoves: 2, menu: [0, 1, 2, 3], snacks: [1, 2, 4], snack: 0.5, fika: 0.3, gap: 3.5, bunch: 0.3 }, { kind: 'all' }),
  lv(11, { n: 9, stoves: 3, menu: [0, 1, 2, 3], snacks: [1, 2, 4], snack: 0.5, fika: 0.3, gap: 3 }, { kind: 'earn', n: 260 }, { rain: true }),
  lv(12, { n: 10, stoves: 3, menu: [0, 1, 2, 3], snacks: [1, 2, 4], snack: 0.5, fika: 0.4, gap: 3, bunch: 0.3 }, { kind: 'perfect', n: 10 }, { night: true }),
];
export const HAND_COUNT = HAND.length;

export function levelsAvailable(): number { return Math.max(HAND.length, PLACES_MADE * PLACE_SIZE); }
const cache = new Map<number, ChaiLevel>();
export function getRush(n: number): ChaiLevel {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No rush ${n}`);
  const hit = cache.get(n); if (hit) return hit;
  const place = Math.floor((n - 1) / PLACE_SIZE) + 1, local = ((n - 1) % PLACE_SIZE) + 1;
  const l = n <= HAND.length ? HAND[n - 1]() : rushAt(place, local);
  if (cache.size > 300) cache.clear();
  cache.set(n, l);
  return l;
}

/** This week's challenge: a challenge rush from one of the made places, the same for everyone. */
export function weeklyRush(week: string): ChaiLevel { return weeklyRushOf(week, PLACES_MADE); }
