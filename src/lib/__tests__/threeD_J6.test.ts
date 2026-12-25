/** 3D round J6 — planets sharing a sign in the varga stack sit apart, inside the sign. */
import { describe, it, expect } from 'vitest';
import { spreadInSign } from '../jyotish3d/wheelMath';

describe('3D round J6', () => {
  it('one planet sits mid-sign', () => { expect(spreadInSign(1)).toEqual([15]); });
  it('several spread evenly round the middle and stay inside 3°–27°', () => {
    const s = spreadInSign(5);
    expect(s.length).toBe(5);
    expect(s[2]).toBe(15);
    expect(Math.min(...s)).toBeGreaterThanOrEqual(3);
    expect(Math.max(...s)).toBeLessThanOrEqual(27);
    const nine = spreadInSign(9);
    expect(Math.min(...nine)).toBeGreaterThanOrEqual(3);
    expect(Math.max(...nine)).toBeLessThanOrEqual(27);
  });
});
