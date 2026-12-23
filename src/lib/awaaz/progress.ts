/**
 * Awaaz Uchhal level progress: one record per world (awaaz_w1 … awaaz_w10 on
 * the server), each with up to 1,000 levels. Level numbers shown to players
 * run on from world to world (world 2 starts at level 1,001).
 */
import { levelProgress, starsOf, type Progress } from '../levelProgress';
import { WORLD_SIZE } from './levels';

export const WORLDS = 10;
/** A world opens once you've cleared this many levels of the world before it. */
export const UNLOCK_AFTER = 100;

const stores = Array.from({ length: WORLDS }, (_, i) => levelProgress(`awaaz_w${i + 1}`, `awaaz_w${i + 1}_progress`));

export type WorldProgress = Progress[];

export function cachedAll(): WorldProgress { return stores.map((s) => s.cachedProgress()); }
export async function loadAll(): Promise<WorldProgress> {
  return Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress())));
}
/** Saves a cleared level (overall level number). */
export function saveLevel(level: number, stars: 1 | 2 | 3, score: number): Promise<Progress> {
  const w = Math.ceil(level / WORLD_SIZE);
  return stores[w - 1].saveLevel(level - (w - 1) * WORLD_SIZE, stars, score);
}
/** Is world w (1-based) open? */
export function worldOpen(all: WorldProgress, w: number): boolean {
  return w === 1 || (all[w - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER;
}
/** The next level to play in world w (overall number). */
export function nextInWorld(all: WorldProgress, w: number): number {
  return (w - 1) * WORLD_SIZE + Math.min(WORLD_SIZE, (all[w - 1]?.highestLevel ?? 0) + 1);
}
/** Can this overall level be played now? */
export function levelOpen(all: WorldProgress, level: number): boolean {
  const w = Math.ceil(level / WORLD_SIZE);
  return worldOpen(all, w) && level <= nextInWorld(all, w);
}
export function starsAt(all: WorldProgress, level: number): number {
  const w = Math.ceil(level / WORLD_SIZE);
  return starsOf(all[w - 1], level - (w - 1) * WORLD_SIZE);
}
export function totalStars(all: WorldProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
