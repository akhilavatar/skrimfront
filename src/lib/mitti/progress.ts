/**
 * Mitti season progress: one record per region (mitti_r1 … mitti_r10 on the
 * server), each with up to 1,000 seasons. Season numbers shown to players run
 * on from region to region (region 2 starts at season 1,001).
 */
import { levelProgress, starsOf, type Progress } from '../levelProgress';
import { REGION_SIZE } from './seasons';

export const REGION_COUNT = 10;
/** A region opens once you've finished this many seasons of the region before it. */
export const UNLOCK_AFTER = 100;

const stores = Array.from({ length: REGION_COUNT }, (_, i) => levelProgress(`mitti_r${i + 1}`, `mitti_r${i + 1}_progress`));

export type RegionProgress = Progress[];

export function cachedAll(): RegionProgress { return stores.map((s) => s.cachedProgress()); }
export async function loadAll(): Promise<RegionProgress> {
  return Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress())));
}
export const regionOf = (season: number) => Math.ceil(season / REGION_SIZE);
/** Saves a finished season (overall number). */
export function saveSeason(season: number, stars: 1 | 2 | 3, score: number): Promise<Progress> {
  const r = regionOf(season);
  return stores[r - 1].saveLevel(season - (r - 1) * REGION_SIZE, stars, score);
}
export function regionOpen(all: RegionProgress, r: number): boolean {
  return r === 1 || (all[r - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER;
}
/** The next season to play in region r (overall number). */
export function nextInRegion(all: RegionProgress, r: number): number {
  return (r - 1) * REGION_SIZE + Math.min(REGION_SIZE, (all[r - 1]?.highestLevel ?? 0) + 1);
}
export function seasonOpen(all: RegionProgress, season: number): boolean {
  const r = regionOf(season);
  return regionOpen(all, r) && season <= nextInRegion(all, r);
}
export function starsAt(all: RegionProgress, season: number): number {
  const r = regionOf(season);
  return starsOf(all[r - 1], season - (r - 1) * REGION_SIZE);
}
export function totalStars(all: RegionProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
/** Highest season finished anywhere (overall number); opens new crops, tools and animals. */
export function highestDone(all: RegionProgress): number {
  let best = 0;
  all.forEach((p, i) => { const h = p?.highestLevel ?? 0; if (h > 0) best = Math.max(best, i * REGION_SIZE + h); });
  return best;
}
