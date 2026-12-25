/**
 * Shaadi Plate Stack progress: one record per wedding (plate_w1 … plate_w10
 * on the server), each with up to 1,000 plates. Plate numbers shown to
 * players run on from wedding to wedding (wedding 2 starts at plate 1,001).
 */
import { levelProgress, starsOf, type Progress } from '../levelProgress';
import { WEDDING_COUNT, WEDDING_SIZE } from './levels';

/** A wedding opens once you've finished this many plates of the wedding before it. */
export const UNLOCK_AFTER = 100;

const stores = Array.from({ length: WEDDING_COUNT }, (_, i) => levelProgress(`plate_w${i + 1}`, `plate_w${i + 1}_progress`));

export type PlateProgress = Progress[];

export function cachedAll(): PlateProgress { return stores.map((s) => s.cachedProgress()); }
export async function loadAll(): Promise<PlateProgress> {
  return Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress())));
}
const wOf = (level: number) => Math.ceil(level / WEDDING_SIZE);
/** Saves a finished plate (overall number). */
export function saveLevel(level: number, stars: 1 | 2 | 3, score: number): Promise<Progress> {
  const w = wOf(level);
  return stores[w - 1].saveLevel(level - (w - 1) * WEDDING_SIZE, stars, score);
}
export function weddingOpen(all: PlateProgress, w: number): boolean {
  return w === 1 || (all[w - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER;
}
/** The next plate to play in wedding w (overall number). */
export function nextInWedding(all: PlateProgress, w: number): number {
  return (w - 1) * WEDDING_SIZE + Math.min(WEDDING_SIZE, (all[w - 1]?.highestLevel ?? 0) + 1);
}
export function levelOpen(all: PlateProgress, level: number): boolean {
  const w = wOf(level);
  return weddingOpen(all, w) && level <= nextInWedding(all, w);
}
export function starsAt(all: PlateProgress, level: number): number {
  const w = wOf(level);
  return starsOf(all[w - 1], level - (w - 1) * WEDDING_SIZE);
}
export function totalStars(all: PlateProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
/** Plates finished in all weddings (opens plates and outfits). */
export function platesDone(all: PlateProgress): number { return all.reduce((t, p) => t + (p?.highestLevel ?? 0), 0); }
