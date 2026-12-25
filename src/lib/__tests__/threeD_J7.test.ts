/** 3D round J7 — Moon phase from the Tithi, and today's place on the Dasha path. */
import { describe, it, expect } from 'vitest';
import { elongationForTithi, litFraction, periodYears, placeOnPath } from '../jyotish3d/moonDashaMath';

describe('3D round J7', () => {
  it('each Tithi is 12° of the Moon from the Sun', () => {
    expect(elongationForTithi(1)).toBe(6);
    expect(elongationForTithi(15)).toBe(174);
    expect(elongationForTithi(30)).toBe(354);
    expect(litFraction(elongationForTithi(15))).toBeGreaterThan(0.99);
    expect(litFraction(elongationForTithi(30))).toBeLessThan(0.01);
    expect(litFraction(90)).toBeCloseTo(0.5, 9);
  });
  it('finds today on the path, clamped at the ends', () => {
    const p = [{ start: '2000-01-01T00:00:00Z', end: '2010-01-01T00:00:00Z' }, { start: '2010-01-01T00:00:00Z', end: '2020-01-01T00:00:00Z' }];
    expect(placeOnPath(p, Date.parse('2015-01-01T00:00:00Z')).index).toBe(1);
    expect(placeOnPath(p, Date.parse('2015-01-01T00:00:00Z')).frac).toBeCloseTo(0.5, 2);
    expect(placeOnPath(p, Date.parse('1990-01-01T00:00:00Z'))).toEqual({ index: 0, frac: 0 });
    expect(placeOnPath(p, Date.parse('2030-01-01T00:00:00Z'))).toEqual({ index: 1, frac: 1 });
    expect(periodYears(p[0])).toBeCloseTo(10, 1);
  });
});
