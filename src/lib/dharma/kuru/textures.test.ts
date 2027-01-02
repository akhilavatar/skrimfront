import { describe, it, expect } from 'vitest';
import { heightToNormal, rng, tileNoise } from './textures';
import { sunDirection } from './sky';

describe('Kurukshetra textures', () => {
  it('repeats the same random numbers for a seed', () => {
    const a = rng(5); const b = rng(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('makes noise between 0 and 1 that tiles without a seam', () => {
    const n = tileNoise(64, 4, 9);
    expect(Math.min(...n)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...n)).toBeLessThanOrEqual(1);
    // Left and right edges meet smoothly.
    let gap = 0;
    for (let y = 0; y < 64; y++) gap = Math.max(gap, Math.abs(n[y * 64] - n[y * 64 + 63]));
    expect(gap).toBeLessThan(0.2);
  });
  it('makes a flat normal map from flat ground', () => {
    const nm = heightToNormal(new Float32Array(16), 4, 5);
    expect([nm[0], nm[1], nm[2]]).toEqual([128, 128, 255]);
  });
  it('puts the dawn sun just above the horizon', () => {
    const s = sunDirection();
    expect(s.y).toBeGreaterThan(0);
    expect(s.y).toBeLessThan(0.15);
    expect(s.length()).toBeCloseTo(1);
  });
});
