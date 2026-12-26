import { describe, it, expect } from 'vitest';
import { tiltFromOrientation, tiltFromPointer, follow, shineAt } from './tiltMath';

describe('3D round G1 — tilt maths', () => {
  it('starts flat at the neutral reading', () => {
    const t = tiltFromOrientation(40, 5, { beta: 40, gamma: 5 });
    expect(Math.abs(t.rx)).toBe(0);
    expect(Math.abs(t.ry)).toBe(0);
  });
  it('never goes past the largest angle', () => {
    const t = tiltFromOrientation(140, 90, { beta: 40, gamma: 0 }, 10, 25);
    expect(t.rx).toBe(-10);
    expect(t.ry).toBe(10);
  });
  it('turns the card right when the finger is on the right', () => {
    const t = tiltFromPointer(1, 0.5, 8);
    expect(t.ry).toBeCloseTo(8);
    expect(t.rx).toBeCloseTo(0);
  });
  it('follows softly', () => {
    expect(follow({ rx: 0, ry: 0 }, { rx: 10, ry: -10 }, 0.5)).toEqual({ rx: 5, ry: -5 });
  });
  it('puts the shine in the middle when flat', () => {
    expect(shineAt({ rx: 0, ry: 0 })).toEqual({ x: 50, y: 50 });
  });
});
