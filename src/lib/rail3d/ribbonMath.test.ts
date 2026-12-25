import { describe, expect, it } from 'vitest';
import { boardX, layoutRibbon } from './ribbonMath';

const stops = [
  { code: 'A', name: 'A', lat: 20, lon: 75, km: 0 },
  { code: 'B', name: 'B', lat: 20, lon: 76, km: 104 },
  { code: 'C', name: 'C', lat: 21, lon: 76, km: 215 },
];

describe('Skrim Rail 3D route line (round R4)', () => {
  it('fits the stations into the square, east to the right and north up', () => {
    const l = layoutRibbon(stops, null, null, 8);
    expect(l.kind).toBe('places');
    const [a, b, c] = l.stops as Array<[number, number]>;
    expect(b[0]).toBeGreaterThan(a[0]);
    expect(c[1]).toBeLessThan(b[1]);
    for (const p of [a, b, c]) { expect(Math.abs(p[0])).toBeLessThanOrEqual(4.0001); expect(Math.abs(p[1])).toBeLessThanOrEqual(4.0001); }
  });
  it('walks the train between stations by km when there is no route line', () => {
    const l = layoutRibbon(stops, null, null, 8);
    const mid = l.at(52);
    const [a, b] = l.stops as Array<[number, number]>;
    expect(mid[0]).toBeCloseTo((a[0] + b[0]) / 2, 2);
  });
  it('falls back to a straight line by km when nothing has a place', () => {
    const l = layoutRibbon(stops.map((s) => ({ ...s, lat: null, lon: null })), null, null, 10);
    expect(l.kind).toBe('straight');
    expect(l.stops[0]![0]).toBeCloseTo(-5, 6);
    expect(l.stops[2]![0]).toBeCloseTo(5, 6);
  });
  it('uses the route line and its stop km when there is one', () => {
    const l = layoutRibbon(stops, [[75, 20], [76, 20], [76, 21]], [0, 104.6, 215.6], 8);
    expect(l.kind).toBe('route');
    expect(l.at(0)[0]).toBeCloseTo(l.stops[0]![0], 6);
  });
  it('places board trains along the next hours', () => {
    expect(boardX(0, 0, 2, 8)).toBe(-4);
    expect(boardX(60 * 60_000, 0, 2, 8)).toBe(0);
    expect(boardX(10 * 60 * 60_000, 0, 2, 8)).toBe(4);
  });
});
