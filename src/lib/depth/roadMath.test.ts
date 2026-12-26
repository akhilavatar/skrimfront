import { describe, it, expect } from 'vitest';
import { xAt, roadY, roadPath, roadWidth } from './roadMath';

describe('2.5D round 3 — Dasha road maths', () => {
  const y = 365.25 * 86_400_000;
  it('places a moment by years from the start', () => {
    expect(xAt(0, 2 * y, 30, 10)).toBeCloseTo(70);
  });
  it('waves round the middle and never strays past the swing', () => {
    for (let x = 0; x < 1000; x += 37) {
      expect(Math.abs(roadY(x, 100, 20) - 100)).toBeLessThanOrEqual(20 + 1e-9);
    }
  });
  it('draws a path that starts and ends where asked', () => {
    const p = roadPath(10, 50, 100);
    expect(p.startsWith('M10.0 ')).toBe(true);
    expect(p).toContain('L50.0 ');
  });
  it('makes room for every span plus padding', () => {
    const spans = [{ start: '2000-01-01T00:00:00Z', end: '2010-01-01T00:00:00Z' }, { start: '2010-01-01T00:00:00Z', end: '2020-01-01T00:00:00Z' }];
    expect(roadWidth(spans, 10, 20)).toBeCloseTo(20 + 200 + 20, 0);
  });
});
