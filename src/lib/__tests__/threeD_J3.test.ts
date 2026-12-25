/** 3D round J3 — planets in a house of the 3D board sit in neat rows. */
import { describe, it, expect } from 'vitest';
import { planetSpots } from '../jyotish3d/boardMath';

describe('3D round J3', () => {
  it('one planet sits at the house centre', () => {
    expect(planetSpots(1, 2, 3)).toEqual([[2, 3]]);
  });
  it('two sit side by side, centred', () => {
    const s = planetSpots(2, 0, 0, 1);
    expect(s).toEqual([[-0.5, 0], [0.5, 0]]);
  });
  it('five make a row of three and a centred row of two', () => {
    const s = planetSpots(5, 0, 0, 1);
    expect(s.map((p) => p[1])).toEqual([-0.5, -0.5, -0.5, 0.5, 0.5]);
    expect(s[3][0] + s[4][0]).toBeCloseTo(0, 6);
  });
});
