import { describe, expect, it } from 'vitest';
import { findLinesInGrid, GW, GH, matchHead, matchHeart, matchLife, type Pt } from './palmLines';
import { DRAWINGS } from '../components/jyotish/palmDrawings';

// A made-up palm in the grid: mottled skin, a few short random creases, and
// the chosen drawings painted as dark lines.
const STEP = 1 / 160;
const X0 = -0.3;
const Y0 = -0.05;
function fakePalm(lines: Array<[string, string]>, seed = 7): Float32Array {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const g = new Float32Array(GW * GH);
  for (let k = 0; k < g.length; k++) g[k] = 0.62 + (rnd() - 0.5) * 0.04;
  const paint = (a: Pt, c: Pt, b: Pt, depth: number) => {
    for (let t = 0; t <= 1; t += 0.002) {
      const x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0];
      const y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1];
      const i0 = Math.round((x - X0) / STEP);
      const j0 = Math.round((y - Y0) / STEP);
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
        const i = i0 + di;
        const j = j0 + dj;
        if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
        const v = 0.62 - depth * Math.exp(-(di * di + dj * dj) / 2.5);
        if (v < g[j * GW + i]) g[j * GW + i] = v;
      }
    }
  };
  for (let n = 0; n < 40; n++) {
    const a: Pt = [rnd() * 1.2 - 0.2, rnd()];
    const b: Pt = [a[0] + (rnd() - 0.5) * 0.15, a[1] + (rnd() - 0.5) * 0.15];
    paint(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, 0.05);
  }
  for (const [field, value] of lines) {
    for (const p of DRAWINGS[field][value].paths ?? []) for (const part of p.d) {
      const [a, c, b] = part.length === 3 ? part : [part[0], [(part[0][0] + part[1][0]) / 2, (part[0][1] + part[1][1]) / 2] as Pt, part[1]];
      paint(a, c, b, 0.14);
    }
  }
  return g;
}
const thumb: Pt[] = [[-0.4, 0.3], [-0.32, 0.75], [0.45, 1]];

describe('palm line finder', () => {
  it('reads a clear palm: heart curving up, straight head, long life line', () => {
    const f = findLinesInGrid(fakePalm([['heart', 'curved_up'], ['head', 'straight'], ['life', 'long_deep']]), thumb);
    expect(f.heart?.value).toBe('curved_up');
    expect(f.head?.value).toBe('straight');
    expect(f.life?.value).toBe('long_deep');
    expect(f.fate?.value ?? null).toBeNull();
  });

  it('reads short and sloping lines and a clear fate line', () => {
    const f = findLinesInGrid(fakePalm([['heart', 'short'], ['head', 'sloping'], ['life', 'short'], ['fate', 'strong']], 11), thumb);
    expect(f.heart?.value).toBe('short');
    expect(f.head?.value).toBe('sloping');
    expect(f.life?.value).toBe('short');
    expect(f.fate?.value).toBe('strong');
  });

  it('reads a heart line reaching the index finger and a curved head line', () => {
    const f = findLinesInGrid(fakePalm([['heart', 'long_to_index'], ['head', 'curved'], ['life', 'long_deep']], 23), thumb);
    expect(f.heart?.value).toBe('long_to_index');
    expect(f.head?.value).toBe('curved');
    expect(f.life?.value).toBe('long_deep');
  });

  it('gives no match on a palm with no clear lines', () => {
    const f = findLinesInGrid(fakePalm([], 3), thumb);
    for (const k of ['heart', 'head', 'life', 'fate'] as const) expect(f[k]?.value ?? null).toBeNull();
  });

  it('matches shapes to the nearest drawing', () => {
    expect(matchHeart([[1, 0.2], [0.6, 0.22]], false)).toBe('short');
    expect(matchHeart([[1, 0.2], [0.0, 0.12]], false)).toBe('long_to_index');
    expect(matchHeart([[1, 0.2], [0.5, 0.2], [0.15, 0.05]], false)).toBe('curved_up');
    expect(matchHead([[-0.04, 0.34], [0.5, 0.36], [0.98, 0.4]])).toBe('straight');
    expect(matchHead([[-0.04, 0.34], [0.4, 0.5], [0.72, 0.8]])).toBe('sloping');
    expect(matchHead([[-0.04, 0.34], [0.3, 0.36]])).toBe('short');
    expect(matchLife([[0, 0.34], [0.3, 0.6], [0.34, 1]], false, false)).toBe('long_deep');
    expect(matchLife([[0, 0.34], [0.26, 0.68]], false, false)).toBe('short');
  });
});
