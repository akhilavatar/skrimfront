import { describe, it, expect } from 'vitest';
import { skyChartXY, eclipticOf } from './skyChart';

describe('2.5D round 5 — flat sky maths', () => {
  it('puts overhead in the middle and the horizon on the edge', () => {
    const [x, y] = skyChartXY(90, 123, 100);
    expect(Math.hypot(x, y)).toBeCloseTo(0);
    const [hx, hy] = skyChartXY(0, 0, 100);
    expect(hx).toBeCloseTo(0);
    expect(hy).toBeCloseTo(-100); // north at the top
  });
  it('puts east on the left, as seen looking up', () => {
    const [x, y] = skyChartXY(0, 90, 100);
    expect(x).toBeCloseTo(-100);
    expect(y).toBeCloseTo(0);
  });
  it('puts places below the horizon outside the circle', () => {
    const [x, y] = skyChartXY(-45, 180, 100);
    expect(Math.hypot(x, y)).toBeCloseTo(115);
  });
  it('finds Regulus very near the ecliptic', () => {
    const r = eclipticOf(10 + 8 / 60 + 22 / 3600, 11 + 58 / 60);
    expect(Math.abs(r.lat)).toBeLessThan(1);
    expect(r.lon).toBeGreaterThan(149);
    expect(r.lon).toBeLessThan(151);
  });
  it('finds Spica south of the ecliptic', () => {
    const r = eclipticOf(13 + 25 / 60 + 12 / 3600, -(11 + 10 / 60));
    expect(r.lat).toBeLessThan(-1.5);
    expect(r.lon).toBeGreaterThan(203);
    expect(r.lon).toBeLessThan(205);
  });
});
