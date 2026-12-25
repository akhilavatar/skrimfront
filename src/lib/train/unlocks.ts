/**
 * Local Train Rush — something new every 10 stations: a new goal, a new
 * thing on the platform (a pillar, a tea stall, a puddle). Shown the first
 * time you clear the station before it. Moves, outfits and bags open in
 * round 4.
 */
import { goalsAt, LINE_SIZE, thingsAt } from './maker';
import type { Goal, Obstacle } from './sim';

export type Unlock = { kind: 'goal'; goal: Goal['kind'] } | { kind: 'thing'; thing: Obstacle['kind'] } | null;
export function unlockAfter(n: number): Unlock {
  const l = Math.ceil(n / LINE_SIZE), local = n - (l - 1) * LINE_SIZE;
  if (local % 10 !== 0 || local >= LINE_SIZE) return null;
  const g0 = goalsAt(local), g1 = goalsAt(local + 1);
  if (g1.length > g0.length) return { kind: 'goal', goal: g1[g1.length - 1] };
  const t0 = thingsAt(l, local), t1 = thingsAt(l, local + 1);
  if (t1.length > t0.length) return { kind: 'thing', thing: t1[t1.length - 1] };
  return null;
}
