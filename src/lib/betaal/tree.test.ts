import { describe, expect, it } from 'vitest';
import { treeFull, treeOf } from './tree';

describe("Betaal's Tree", () => {
  it('fills with lanterns, bells and ribbons as you play, up to its limits', () => {
    expect(treeOf({ bestStreak: 0, puzzlesSolved: 0, talesDone: 0 })).toEqual({ lanterns: 0, bells: 0, ribbons: 0 });
    expect(treeOf({ bestStreak: 30, puzzlesSolved: 60, talesDone: 7 })).toEqual({ lanterns: 2, bells: 4, ribbons: 2 });
    const full = treeOf({ bestStreak: 400, puzzlesSolved: 9000, talesDone: 25 });
    expect(full).toEqual({ lanterns: 12, bells: 8, ribbons: 8 });
    expect(treeFull(full)).toBe(100);
  });
});
