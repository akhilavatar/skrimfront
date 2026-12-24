/**
 * Vanik scenario progress: one record per region (vanik_r1 … vanik_r10 on
 * the server), each with up to 1,000 scenarios. Scenario numbers shown to players
 * run on from region to region (region 2 starts at scenario 1,001).
 */
import { levelProgress, starsOf, type Progress } from '../levelProgress';
import { REGION_SIZE as ARENA_SIZE } from './scenarios';

export const REGION_COUNT = 10;
/** A region opens once you have finished this many scenarios of the region before it. */
export const UNLOCK_AFTER = 100;

const stores = Array.from({ length: REGION_COUNT }, (_, i) => levelProgress(`vanik_r${i + 1}`, `vanik_r${i + 1}_progress`));

export type RegionProgress = Progress[];

export function cachedAll(): RegionProgress { return stores.map((s) => s.cachedProgress()); }
export async function loadAll(): Promise<RegionProgress> {
  return Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress())));
}
export const regionOfLevel = (level: number) => Math.ceil(level / ARENA_SIZE);
/** Saves a finished scenario (overall number). */
export function saveLevel(level: number, stars: 1 | 2 | 3, score: number): Promise<Progress> {
  const a = regionOfLevel(level);
  return stores[a - 1].saveLevel(level - (a - 1) * ARENA_SIZE, stars, score);
}
export function regionOpen(all: RegionProgress, a: number): boolean {
  return a === 1 || (all[a - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER;
}
/** The next level to play in region a (overall number). */
export function nextInRegion(all: RegionProgress, a: number): number {
  return (a - 1) * ARENA_SIZE + Math.min(ARENA_SIZE, (all[a - 1]?.highestLevel ?? 0) + 1);
}
export function levelOpen(all: RegionProgress, level: number): boolean {
  const a = regionOfLevel(level);
  return regionOpen(all, a) && level <= nextInRegion(all, a);
}
export function starsAt(all: RegionProgress, level: number): number {
  const a = regionOfLevel(level);
  return starsOf(all[a - 1], level - (a - 1) * ARENA_SIZE);
}
export function totalStars(all: RegionProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
/** Highest level cleared anywhere (overall number); opens new goods and helpers. */
export function highestDone(all: RegionProgress): number {
  let best = 0;
  all.forEach((p, i) => { const h = p?.highestLevel ?? 0; if (h > 0) best = Math.max(best, i * ARENA_SIZE + h); });
  return best;
}
