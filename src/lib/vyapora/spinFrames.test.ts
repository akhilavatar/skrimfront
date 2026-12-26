import { describe, it, expect } from 'vitest';
import { frameTimes, fitSize } from './spinFrames';

describe('3D round V1 — spin frames', () => {
  it('spreads frames evenly inside the video', () => {
    const t = frameTimes(10, 24);
    expect(t).toHaveLength(24);
    expect(t[0]).toBeGreaterThan(0);
    expect(t[23]).toBeLessThan(10);
    for (let i = 1; i < t.length; i++) expect(t[i]).toBeGreaterThan(t[i - 1]);
  });
  it('gives nothing for a broken video', () => {
    expect(frameTimes(NaN, 24)).toEqual([]);
    expect(frameTimes(0, 24)).toEqual([]);
  });
  it('shrinks to 720 px on the long side and keeps the shape', () => {
    expect(fitSize(1920, 1080)).toEqual({ w: 720, h: 405 });
    expect(fitSize(600, 800)).toEqual({ w: 600, h: 800 });
  });
});
