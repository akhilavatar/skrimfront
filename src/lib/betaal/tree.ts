/**
 * Vikram aur Betaal round 10 — Betaal's Tree: the banyan in your scene fills as you play.
 * A lantern for every 25 puzzles solved (up to 12), two bells for each streak milestone
 * (7, 30, 100 and 365 nights, up to 8) and a ribbon for every 3 tales heard (up to 8).
 */
import { milestonesReached } from './milestones';

export interface TreeCounts { lanterns: number; bells: number; ribbons: number }
export const TREE_MAX: TreeCounts = { lanterns: 12, bells: 8, ribbons: 8 };
export const PUZZLES_PER_LANTERN = 25;
export const TALES_PER_RIBBON = 3;

export function treeOf(o: { bestStreak: number; puzzlesSolved: number; talesDone: number }): TreeCounts {
  return {
    lanterns: Math.min(TREE_MAX.lanterns, Math.floor(Math.max(0, o.puzzlesSolved) / PUZZLES_PER_LANTERN)),
    bells: Math.min(TREE_MAX.bells, milestonesReached(o.bestStreak) * 2),
    ribbons: Math.min(TREE_MAX.ribbons, Math.floor(Math.max(0, o.talesDone) / TALES_PER_RIBBON)),
  };
}
/** How full the tree is, 0 to 100. */
export function treeFull(c: TreeCounts): number {
  const all = TREE_MAX.lanterns + TREE_MAX.bells + TREE_MAX.ribbons;
  return Math.round(((c.lanterns + c.bells + c.ribbons) / all) * 100);
}
