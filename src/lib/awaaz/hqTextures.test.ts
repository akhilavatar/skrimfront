import { describe, expect, it } from 'vitest';
import { boxUvScale, fbm, heightToNormal, rng, surfaceHeight, tileNoise } from './hqTextures';

describe('high quality textures', () => {
  it('the same seed gives the same numbers', () => {
    const a = rng(42), b = rng(42);
    for (let i = 0; i < 5; i++) expect(a()).toBe(b());
  });

  it('noise stays between 0 and 1 and repeats without a seam', () => {
    const size = 32, n = tileNoise(size, 4, 7);
    for (const v of n) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    // the last column runs smoothly into the first (no big jump at the edge)
    let worst = 0;
    for (let y = 0; y < size; y++) worst = Math.max(worst, Math.abs(n[y * size + size - 1] - n[y * size]));
    expect(worst).toBeLessThan(0.25);
  });

  it('a flat height field gives a flat normal map', () => {
    const size = 8, flat = new Float32Array(size * size).fill(0.5);
    const nm = heightToNormal(flat, size, 5);
    for (let i = 0; i < size * size; i++) { expect(nm[i * 4]).toBe(128); expect(nm[i * 4 + 1]).toBe(128); expect(nm[i * 4 + 2]).toBe(255); }
  });

  it('a slope tilts the normal map the right way', () => {
    const size = 8, ramp = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) ramp[y * size + x] = x / size;
    const nm = heightToNormal(ramp, size, 5);
    const mid = (3 * size + 3) * 4;
    expect(nm[mid]).toBeLessThan(128); // rising to the right: the surface faces left
  });

  it('every surface kind gives heights between 0 and 1', () => {
    for (const k of ['soil', 'top', 'wood', 'mud'] as const) {
      const h = surfaceHeight(k, 32, 3);
      expect(h.length).toBe(32 * 32);
      for (const v of h) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1.0001); }
    }
    expect(fbm(16, 1).length).toBe(256);
  });

  it('box textures repeat by size instead of stretching', () => {
    // a stand-in for THREE.BoxGeometry's texture corners: 6 faces x 4 corners, each 0..1
    const xs = Array.from({ length: 24 }, (_, i) => [0, 1, 0, 1][i % 4]);
    const ys = Array.from({ length: 24 }, (_, i) => [1, 1, 0, 0][i % 4]);
    const uv = { count: 24, needsUpdate: false, getX: (i: number) => xs[i], getY: (i: number) => ys[i], setXY: (i: number, x: number, y: number) => { xs[i] = x; ys[i] = y; } };
    const geo = { getAttribute: () => uv } as unknown as Parameters<typeof boxUvScale>[0];
    boxUvScale(geo, 10, 2, 3, 2);
    // front face (+z) is the 5th face: u now runs 0..5 (10 units / 2), v runs 0..1 (2 units / 2)
    expect(Math.max(...xs.slice(16, 20))).toBeCloseTo(5);
    expect(Math.max(...ys.slice(16, 20))).toBeCloseTo(1);
    // the side faces (+x) run along the depth: 3 units / 2
    expect(Math.max(...xs.slice(0, 4))).toBeCloseTo(1.5);
    expect(uv.needsUpdate).toBe(true);
  });
});
