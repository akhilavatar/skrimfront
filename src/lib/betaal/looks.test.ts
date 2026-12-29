import { describe, expect, it } from 'vitest';
import { extraForPuzzle, extraOpen, extraOpensAt, lookAt, lookForPuzzle, openCount, usableExtraKit, usableKit } from './looks';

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

  it('round 10: opens robe patterns, crowns, swords, capes and Betaal outfits from puzzle 280', () => {
    expect(extraForPuzzle(280)).toEqual({ kind: 'robePattern', id: 1, name: 'Stripes' });
    expect(extraForPuzzle(290)?.kind).toBe('crown');
    expect(extraForPuzzle(320)?.kind).toBe('outfit');
    expect(extraForPuzzle(330)).toEqual({ kind: 'robePattern', id: 2, name: 'Checks' });
    expect(extraForPuzzle(720)?.id).toBe(9);
    expect(extraForPuzzle(730)).toBe(null);
    expect(extraOpensAt('outfit', 9)).toBe(720);
    for (let l = 280; l <= 720; l += 10) { const x = extraForPuzzle(l)!; expect(extraOpensAt(x.kind, x.id)).toBe(l); }
    expect(extraOpen('crown', 0, 0)).toBe(true);
    expect(usableExtraKit({ robePattern: 3, crown: 1, sword: 0, cape: 0, outfit: 0 }, 300)).toEqual({ robePattern: 0, crown: 1, sword: 0, cape: 0, outfit: 0 });
  });
});
