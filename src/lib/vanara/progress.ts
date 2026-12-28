/**
 * Vanara Veer level progress: one record per kingdom (vanara_k1 … vanara_k10
 * on the server), each with up to 1,000 levels. Level numbers shown to
 * players run on from kingdom to kingdom (Kingdom 2 starts at level 1,001).
 */
import { levelProgress, starsOf, type Progress } from '../levelProgress';
import { KINGDOM_SIZE } from './levels';
export { isFirstClear, kingdomsHealed, levelsCleared } from './rewards';

export const KINGDOM_COUNT = 10;
/** A kingdom opens once you've cleared this many levels of the kingdom before it. */
export const UNLOCK_AFTER = 100;

const stores = Array.from({ length: KINGDOM_COUNT }, (_, i) => levelProgress(`vanara_k${i + 1}`, `vanara_k${i + 1}_progress`));

export type KingdomProgress = Progress[];

export function cachedAll(): KingdomProgress { return stores.map((s) => s.cachedProgress()); }
export async function loadAll(): Promise<KingdomProgress> {
  return Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress())));
}
export const kingdomOf = (level: number) => Math.ceil(level / KINGDOM_SIZE);
/** Saves a cleared level (overall level number). */
export function saveLevel(level: number, stars: 1 | 2 | 3, score: number): Promise<Progress> {
  const k = kingdomOf(level);
  return stores[k - 1].saveLevel(level - (k - 1) * KINGDOM_SIZE, stars, score);
}
export function kingdomOpen(all: KingdomProgress, k: number): boolean {
  return k === 1 || (all[k - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER;
}
/** The next level to play in kingdom k (overall number). */
export function nextInKingdom(all: KingdomProgress, k: number): number {
  return (k - 1) * KINGDOM_SIZE + Math.min(KINGDOM_SIZE, (all[k - 1]?.highestLevel ?? 0) + 1);
}
export function levelOpen(all: KingdomProgress, level: number): boolean {
  const k = kingdomOf(level);
  return kingdomOpen(all, k) && level <= nextInKingdom(all, k);
}
export function starsAt(all: KingdomProgress, level: number): number {
  const k = kingdomOf(level);
  return starsOf(all[k - 1], level - (k - 1) * KINGDOM_SIZE);
}
export function totalStars(all: KingdomProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
/** Highest level cleared anywhere (overall number). Not for rewards: see levelsCleared. */
export function highestCleared(all: KingdomProgress): number {
  let best = 0;
  all.forEach((p, i) => { const h = p?.highestLevel ?? 0; if (h > 0) best = Math.max(best, i * KINGDOM_SIZE + h); });
  return best;
}
