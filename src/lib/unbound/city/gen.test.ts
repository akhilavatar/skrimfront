import { describe, expect, it } from 'vitest';
import { blocked, cityOf, makeCity, placeCase } from './gen';
import { FIRST_CASE } from '../case/first';

/** Every spot can be walked to from the Crime Branch office (4 m grid). */
function reachable(m: ReturnType<typeof makeCity>) {
  const C = 4, N = Math.ceil((m.size + 60) / C);
  const key = (i: number, j: number) => i * N + j;
  const toCell = (x: number, z: number) => [Math.round((x + 40) / C), Math.round((z + 10) / C)];
  const seen = new Set<number>();
  const [si, sj] = toCell(m.hq.x, m.hq.z);
  const q: [number, number][] = [[si, sj]]; seen.add(key(si, sj));
  while (q.length) {
    const [i, j] = q.pop()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= N || b >= N || seen.has(key(a, b))) continue;
      if (blocked(m, a * C - 40, b * C - 10, 0.4)) continue;
      seen.add(key(a, b)); q.push([a, b]);
    }
  }
  return (x: number, z: number) => { const [i, j] = toCell(x, z); return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([di, dj]) => seen.has(key(i + di, j + dj))); };
}

describe('India Unbound city maker', () => {
  it('makes the same district every time', () => {
    const a = makeCity(1), b = makeCity(1);
    expect(a.buildings.length).toBe(b.buildings.length);
    expect(a.buildings[10]).toEqual(b.buildings[10]);
  });

  it('every district has an office, a court and plenty of places, all on open ground and reachable', () => {
    for (let d = 1; d <= 10; d++) {
      const m = cityOf(d);
      expect(m.hq.kind).toBe('hq');
      expect(m.court.kind).toBe('court');
      expect(m.spots.length).toBeGreaterThan(200);
      const can = reachable(m);
      const bad = m.spots.filter((s) => blocked(m, s.x, s.z, 0.4) || !can(s.x, s.z));
      expect(bad.length).toBe(0);
    }
  });

  it('puts case places on buildings that fit, each on its own building', () => {
    const m = cityOf(1);
    const at = placeCase(m, FIRST_CASE.places, FIRST_CASE.seed);
    expect(at.p_hq.kind).toBe('hq');
    expect(['tea', 'stall']).toContain(at.p_tea.kind);
    expect(['garage', 'shed']).toContain(at.p_garage.kind);
    const ids = Object.values(at).map((s) => s.building);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
