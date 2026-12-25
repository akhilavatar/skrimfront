/**
 * Indus Seal Decoder — the puzzles. The first ones in the Mohenjo-daro
 * market are made by hand to teach the traders' rule on a small board, then
 * bigger boards, balances and trade routes; the rest come from the puzzle
 * maker (maker.ts). The number of puzzles is never shown to players.
 */
import type { Goal, IndusLevel } from './sim';
import { puzzle, type PuzzlePlan } from './build';
import { PLACE_SIZE, puzzleAt } from './maker';
import { weeklyPuzzleOf } from './daily';

export { PLACE_SIZE };
export const PLACE_COUNT = 10;
/** Worlds whose puzzles are made so far. */
export const PLACES_MADE = 10;

function lv(id: number, p: PuzzlePlan, goal: Goal): () => IndusLevel {
  return () => {
    for (let s = 0; s < 50; s++) { const l = puzzle(id, 1, 7000 + id * 97 + s, p, goal, { kind: id % 10 === 0 ? 'challenge' : 'normal' }); if (l) return l; }
    throw new Error(`Puzzle ${id} could not be made`);
  };
}

const HAND: (() => IndusLevel)[] = [
  lv(1, { n: 3, gt: 0, routes: 0, empty: 3 }, { kind: 'clean' }),
  lv(2, { n: 3, gt: 0, routes: 0, empty: 5 }, { kind: 'nohint' }),
  lv(3, { n: 4, gt: 0, routes: 0, empty: 6 }, { kind: 'time' }),
  lv(4, { n: 4, gt: 0, routes: 0, empty: 8 }, { kind: 'clean' }),
  lv(5, { n: 4, gt: 2, routes: 0, empty: 9 }, { kind: 'nohint' }),
  lv(6, { n: 4, gt: 3, routes: 0, empty: 10 }, { kind: 'time' }),
  lv(7, { n: 4, gt: 1, routes: 1, empty: 10 }, { kind: 'clean' }),
  lv(8, { n: 5, gt: 0, routes: 0, empty: 12 }, { kind: 'nohint' }),
  lv(9, { n: 5, gt: 3, routes: 0, empty: 14 }, { kind: 'time' }),
  lv(10, { n: 5, gt: 2, routes: 1, empty: 15 }, { kind: 'clean' }),
  lv(11, { n: 5, gt: 4, routes: 1, empty: 16 }, { kind: 'nohint' }),
  lv(12, { n: 5, gt: 3, routes: 2, empty: 17 }, { kind: 'time' }),
];
export const HAND_COUNT = HAND.length;

export function levelsAvailable(): number { return Math.max(HAND.length, PLACES_MADE * PLACE_SIZE); }
const cache = new Map<number, IndusLevel>();
export function getPuzzle(n: number): IndusLevel {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No puzzle ${n}`);
  const hit = cache.get(n); if (hit) return hit;
  const world = Math.floor((n - 1) / PLACE_SIZE) + 1, local = ((n - 1) % PLACE_SIZE) + 1;
  const l = n <= HAND.length ? HAND[n - 1]() : puzzleAt(world, local);
  if (cache.size > 300) cache.clear();
  cache.set(n, l);
  return l;
}

/** This week's challenge: a challenge puzzle from one of the made worlds, the same for everyone. */
export function weeklyPuzzle(week: string): IndusLevel { return weeklyPuzzleOf(week, PLACES_MADE); }
