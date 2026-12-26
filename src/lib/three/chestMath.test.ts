import { describe, it, expect } from 'vitest';
import { coinCount, chestPose, coinSpot, CHEST_DONE_AT } from './chestMath';

describe('3D round C1 — reward chest', () => {
  it('flies out 3 to 12 coin shapes', () => {
    expect(coinCount(0)).toBe(3);
    expect(coinCount(10)).toBeGreaterThanOrEqual(3);
    expect(coinCount(10_000_000)).toBe(12);
  });
  it('starts shut and small, ends open with the label shown', () => {
    const a = chestPose(0);
    expect(a.scale).toBeCloseTo(0);
    expect(a.lid).toBeCloseTo(0);
    const b = chestPose(CHEST_DONE_AT);
    expect(b.lid).toBeCloseTo(-1.9);
    expect(b.rise).toBeCloseTo(1);
    expect(b.label).toBe(1);
  });
  it('puts coins above the chest', () => {
    for (let i = 0; i < 6; i++) expect(coinSpot(i, 6)[1]).toBeGreaterThan(1);
  });
});
