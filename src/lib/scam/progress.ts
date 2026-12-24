/**
 * UPI Scam Buster round progress: one record per world (scam_w1 … scam_w10 on
 * the server), each with up to 1,000 rounds. Round numbers shown to players
 * run on from world to world (world 2 starts at round 1,001).
 */
import { levelProgress, starsOf, type Progress } from '../levelProgress';
import { WORLD_SIZE as ARENA_SIZE } from './levels';

export const WORLD_COUNT = 10;
/** A world opens once you've cleared this many rounds of the world before it. */
export const UNLOCK_AFTER = 100;

const stores = Array.from({ length: WORLD_COUNT }, (_, i) => levelProgress(`scam_w${i + 1}`, `scam_w${i + 1}_progress`));

export type WorldProgress = Progress[];

export function cachedAll(): WorldProgress { return stores.map((s) => s.cachedProgress()); }
export async function loadAll(): Promise<WorldProgress> {
  return Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress())));
}
export const worldOfLevel = (level: number) => Math.ceil(level / ARENA_SIZE);
/** Saves a cleared level (overall number). */
export function saveLevel(level: number, stars: 1 | 2 | 3, score: number): Promise<Progress> {
  const a = worldOfLevel(level);
  return stores[a - 1].saveLevel(level - (a - 1) * ARENA_SIZE, stars, score);
}
export function worldOpen(all: WorldProgress, a: number): boolean {
  return a === 1 || (all[a - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER;
}
/** The next level to play in arena a (overall number). */
export function nextInWorld(all: WorldProgress, a: number): number {
  return (a - 1) * ARENA_SIZE + Math.min(ARENA_SIZE, (all[a - 1]?.highestLevel ?? 0) + 1);
}
export function levelOpen(all: WorldProgress, level: number): boolean {
  const a = worldOfLevel(level);
  return worldOpen(all, a) && level <= nextInWorld(all, a);
}
export function starsAt(all: WorldProgress, level: number): number {
  const a = worldOfLevel(level);
  return starsOf(all[a - 1], level - (a - 1) * ARENA_SIZE);
}
export function totalStars(all: WorldProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
/** Highest level cleared anywhere (overall number); opens new phone themes. */
export function highestDone(all: WorldProgress): number {
  let best = 0;
  all.forEach((p, i) => { const h = p?.highestLevel ?? 0; if (h > 0) best = Math.max(best, i * ARENA_SIZE + h); });
  return best;
}
