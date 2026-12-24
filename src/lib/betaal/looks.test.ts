import { describe, expect, it } from 'vitest';
import { lookAt, lookForPuzzle, openCount, usableKit } from './looks';

describe('Vikram aur Betaal looks', () => {
  it('opens a lantern, a robe and a face in turn every 10 puzzles, 27 in all', () => {
    expect(lookForPuzzle(10)?.kind).toBe('lantern');
    expect(lookForPuzzle(20)?.kind).toBe('robe');
    expect(lookForPuzzle(30)?.kind).toBe('face');
    expect(lookForPuzzle(270)?.id).toBe(9);
    expect(lookForPuzzle(280)).toBe(null);
    expect(lookForPuzzle(15)).toBe(null);
    expect(lookAt(28)).toBe(null);
    expect(openCount(0, 'lantern')).toBe(1);
    expect(openCount(10, 'lantern')).toBe(2);
    expect(openCount(10, 'robe')).toBe(1);
    expect(openCount(5000, 'face')).toBe(10);
    expect(openCount(5000, 'lantern')).toBe(10);
    expect(usableKit({ lantern: 5, robe: 0, face: 0 }, 20)).toEqual({ lantern: 0, robe: 0, face: 0 });
  });
});
