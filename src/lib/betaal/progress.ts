/**
 * Vikram aur Betaal puzzle progress: one record per tree (betaal_t1 … betaal_t10 on
 * the server), each with up to 1,000 puzzles. Puzzle numbers shown to players
 * run on from tree to tree (tree 2 starts at puzzle 1,001).
 */
import { levelProgress, starsOf, type Progress } from '../levelProgress';
import { TREE_SIZE } from './puzzles';

export const TREE_COUNT = 10;
/** a tree opens once you've cleared this many puzzles of the tree before it. */
export const UNLOCK_AFTER = 100;

const stores = Array.from({ length: TREE_COUNT }, (_, i) => levelProgress(`betaal_t${i + 1}`, `betaal_t${i + 1}_progress`));

export type TreeProgress = Progress[];

export function cachedAll(): TreeProgress { return stores.map((s) => s.cachedProgress()); }
export async function loadAll(): Promise<TreeProgress> {
  return Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress())));
}
export const treeOfPuzzle = (level: number) => Math.ceil(level / TREE_SIZE);
/** Saves a solved puzzle (overall number). */
export function saveLevel(level: number, stars: 1 | 2 | 3, score: number): Promise<Progress> {
  const a = treeOfPuzzle(level);
  return stores[a - 1].saveLevel(level - (a - 1) * TREE_SIZE, stars, score);
}
export function treeOpen(all: TreeProgress, a: number): boolean {
  return a === 1 || (all[a - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER;
}
/** The next level to play in tree a (overall number). */
export function nextInTree(all: TreeProgress, a: number): number {
  return (a - 1) * TREE_SIZE + Math.min(TREE_SIZE, (all[a - 1]?.highestLevel ?? 0) + 1);
}
export function puzzleOpen(all: TreeProgress, level: number): boolean {
  const a = treeOfPuzzle(level);
  return treeOpen(all, a) && level <= nextInTree(all, a);
}
export function starsAt(all: TreeProgress, level: number): number {
  const a = treeOfPuzzle(level);
  return starsOf(all[a - 1], level - (a - 1) * TREE_SIZE);
}
export function totalStars(all: TreeProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
/** Highest puzzle solved anywhere (overall number); opens new looks. */
export function highestDone(all: TreeProgress): number {
  let best = 0;
  all.forEach((p, i) => { const h = p?.highestLevel ?? 0; if (h > 0) best = Math.max(best, i * TREE_SIZE + h); });
  return best;
}
