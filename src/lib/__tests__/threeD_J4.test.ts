/** 3D round J4 — sky places on the dome. */
import { describe, it, expect } from 'vitest';
import { skyPos } from '../jyotish3d/skyMath';

describe('3D round J4', () => {
  it('north is −z, east is +x, straight up is +y', () => {
    const n = skyPos(0, 0, 1);
    expect(n[0]).toBeCloseTo(0, 9); expect(n[2]).toBeCloseTo(-1, 9);
    const e = skyPos(0, 90, 1);
    expect(e[0]).toBeCloseTo(1, 9); expect(e[2]).toBeCloseTo(0, 9);
    expect(skyPos(90, 123, 2)[1]).toBeCloseTo(2, 9);
  });
  it('below the horizon goes under the ground', () => {
    expect(skyPos(-20, 200, 3)[1]).toBeLessThan(0);
  });
});
