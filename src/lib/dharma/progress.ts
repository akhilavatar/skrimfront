/**
 * Dharmakshetra level progress: one record per part (dharma_p1 … dharma_p10 on
 * the server), each with up to 1,000 levels. Level numbers shown to players
 * run on from part to part (part 2 starts at level 1,001).
 */
import { levelProgress, starsOf, type Progress } from '../levelProgress';
import { PART_SIZE as ARENA_SIZE } from './levels';

export const PART_COUNT = 10;
/** A part opens once you've cleared this many levels of the part before it. */
export const UNLOCK_AFTER = 100;

const stores = Array.from({ length: PART_COUNT }, (_, i) => levelProgress(`dharma_p${i + 1}`, `dharma_p${i + 1}_progress`));

export type PartProgress = Progress[];

export function cachedAll(): PartProgress { return stores.map((s) => s.cachedProgress()); }
export async function loadAll(): Promise<PartProgress> {
  return Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress())));
}
export const partOfLevel = (level: number) => Math.ceil(level / ARENA_SIZE);
/** Saves a cleared level (overall number). */
export function saveLevel(level: number, stars: 1 | 2 | 3, score: number): Promise<Progress> {
  const a = partOfLevel(level);
  return stores[a - 1].saveLevel(level - (a - 1) * ARENA_SIZE, stars, score);
}
export function partOpen(all: PartProgress, a: number): boolean {
  return a === 1 || (all[a - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER;
}
/** The next level to play in arena a (overall number). */
export function nextInPart(all: PartProgress, a: number): number {
  return (a - 1) * ARENA_SIZE + Math.min(ARENA_SIZE, (all[a - 1]?.highestLevel ?? 0) + 1);
}
export function levelOpen(all: PartProgress, level: number): boolean {
  const a = partOfLevel(level);
  return partOpen(all, a) && level <= nextInPart(all, a);
}
export function starsAt(all: PartProgress, level: number): number {
  const a = partOfLevel(level);
  return starsOf(all[a - 1], level - (a - 1) * ARENA_SIZE);
}
export function totalStars(all: PartProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
/** Highest level cleared anywhere (overall number); opens new phone themes. */
export function highestDone(all: PartProgress): number {
  let best = 0;
  all.forEach((p, i) => { const h = p?.highestLevel ?? 0; if (h > 0) best = Math.max(best, i * ARENA_SIZE + h); });
  return best;
}
