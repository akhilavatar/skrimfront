/**
 * Gully Cricket over progress: one record per gully (gully_g1 … gully_g10 on
 * the server), each with up to 1,000 overs. Over numbers shown to players
 * run on from gully to gully (gully 2 starts at over 1,001).
 */
import { levelProgress, starsOf, type Progress } from '../levelProgress';
import { GULLY_SIZE as ARENA_SIZE } from './levels';

export const GULLY_COUNT = 10;
/** A gully opens once you've won this many overs of the gully before it. */
export const UNLOCK_AFTER = 100;

const stores = Array.from({ length: GULLY_COUNT }, (_, i) => levelProgress(`gully_g${i + 1}`, `gully_g${i + 1}_progress`));

export type GullyProgress = Progress[];

export function cachedAll(): GullyProgress { return stores.map((s) => s.cachedProgress()); }
export async function loadAll(): Promise<GullyProgress> {
  return Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress())));
}
export const gullyOfLevel = (level: number) => Math.ceil(level / ARENA_SIZE);
/** Saves a cleared level (overall number). */
export function saveLevel(level: number, stars: 1 | 2 | 3, score: number): Promise<Progress> {
  const a = gullyOfLevel(level);
  return stores[a - 1].saveLevel(level - (a - 1) * ARENA_SIZE, stars, score);
}
export function gullyOpen(all: GullyProgress, a: number): boolean {
  return a === 1 || (all[a - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER;
}
/** The next level to play in arena a (overall number). */
export function nextInGully(all: GullyProgress, a: number): number {
  return (a - 1) * ARENA_SIZE + Math.min(ARENA_SIZE, (all[a - 1]?.highestLevel ?? 0) + 1);
}
export function levelOpen(all: GullyProgress, level: number): boolean {
  const a = gullyOfLevel(level);
  return gullyOpen(all, a) && level <= nextInGully(all, a);
}
export function starsAt(all: GullyProgress, level: number): number {
  const a = gullyOfLevel(level);
  return starsOf(all[a - 1], level - (a - 1) * ARENA_SIZE);
}
export function totalStars(all: GullyProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
/** Highest level cleared anywhere (overall number); opens new phone themes. */
export function highestDone(all: GullyProgress): number {
  let best = 0;
  all.forEach((p, i) => { const h = p?.highestLevel ?? 0; if (h > 0) best = Math.max(best, i * ARENA_SIZE + h); });
  return best;
}
