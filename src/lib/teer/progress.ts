/**
 * Swayamvar Teer level progress: one record per arena (teer_a1 … teer_a10 on
 * the server), each with up to 1,000 levels. Level numbers shown to players
 * run on from arena to arena (arena 2 starts at level 1,001).
 */
import { levelProgress, starsOf, type Progress } from '../levelProgress';
import { ARENA_SIZE } from './levels';

export const ARENA_COUNT = 10;
/** An arena opens once you've cleared this many levels of the arena before it. */
export const UNLOCK_AFTER = 100;

const stores = Array.from({ length: ARENA_COUNT }, (_, i) => levelProgress(`teer_a${i + 1}`, `teer_a${i + 1}_progress`));

export type ArenaProgress = Progress[];

export function cachedAll(): ArenaProgress { return stores.map((s) => s.cachedProgress()); }
export async function loadAll(): Promise<ArenaProgress> {
  return Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress())));
}
export const arenaOfLevel = (level: number) => Math.ceil(level / ARENA_SIZE);
/** Saves a cleared level (overall number). */
export function saveLevel(level: number, stars: 1 | 2 | 3, score: number): Promise<Progress> {
  const a = arenaOfLevel(level);
  return stores[a - 1].saveLevel(level - (a - 1) * ARENA_SIZE, stars, score);
}
export function arenaOpen(all: ArenaProgress, a: number): boolean {
  return a === 1 || (all[a - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER;
}
/** The next level to play in arena a (overall number). */
export function nextInArena(all: ArenaProgress, a: number): number {
  return (a - 1) * ARENA_SIZE + Math.min(ARENA_SIZE, (all[a - 1]?.highestLevel ?? 0) + 1);
}
export function levelOpen(all: ArenaProgress, level: number): boolean {
  const a = arenaOfLevel(level);
  return arenaOpen(all, a) && level <= nextInArena(all, a);
}
export function starsAt(all: ArenaProgress, level: number): number {
  const a = arenaOfLevel(level);
  return starsOf(all[a - 1], level - (a - 1) * ARENA_SIZE);
}
export function totalStars(all: ArenaProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
/** Highest level cleared anywhere (overall number); opens new bows. */
export function highestDone(all: ArenaProgress): number {
  let best = 0;
  all.forEach((p, i) => { const h = p?.highestLevel ?? 0; if (h > 0) best = Math.max(best, i * ARENA_SIZE + h); });
  return best;
}
