import { describe, it, expect } from 'vitest';
import { stripXs, stripXAtKm, boardTrackX } from './stripMath';

describe('2.5D round 6 — route strip and board maths', () => {
  it('spaces stops by km, within the gap limits', () => {
    const xs = stripXs([0, 10, 200, 1000], 1, 50, 300, 0);
    expect(xs).toEqual([0, 50, 240, 540]);
  });
  it('carries on past stops with no km', () => {
    const xs = stripXs([0, null, 100], 1, 40, 300, 0);
    expect(xs[1]).toBe(40);
    expect(xs[2]).toBe(140);
  });
  it('places a km between two stops', () => {
    const kms = [0, 100, 200];
    const xs = [0, 100, 300];
    expect(stripXAtKm(150, kms, xs)).toBeCloseTo(200);
    expect(stripXAtKm(-5, kms, xs)).toBe(0);
    expect(stripXAtKm(999, kms, xs)).toBe(300);
  });
  it('keeps board trains on the track', () => {
    expect(boardTrackX(0, 0, 2, 10, 210)).toBe(10);
    expect(boardTrackX(3_600_000, 0, 2, 10, 210)).toBe(110);
    expect(boardTrackX(9e9, 0, 2, 10, 210)).toBe(210);
  });
});
