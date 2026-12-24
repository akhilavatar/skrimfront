import { describe, expect, it } from 'vitest';
import { cityOf, blocked } from '../city/gen';
import { arrivedAt, newWorld, step, RUN } from './sim';

describe('India Unbound moving around', () => {
  it('the officer walks, runs, and never goes through a building', () => {
    const m = cityOf(1);
    const w = newWorld(m, m.hq.x, m.hq.z, 7);
    for (let i = 0; i < 600; i++) {
      const a = Math.floor(i / 60) * 1.3;
      step(m, w, { mx: Math.cos(a), mz: Math.sin(a), run: i % 120 < 60 }, 1 / 30);
      expect(blocked(m, w.officer.x, w.officer.z, 0.44)).toBe(false);
    }
  });

  it('running is faster than walking', () => {
    const m = cityOf(1);
    const a = newWorld(m, m.hq.x, m.hq.z, 1), b = newWorld(m, m.hq.x, m.hq.z, 1);
    // along the road in front of the office
    for (let i = 0; i < 30; i++) { step(m, a, { mx: 0.5, mz: 0, run: false }, 1 / 30); step(m, b, { mx: 0.5, mz: 0, run: true }, 1 / 30); }
    expect(b.officer.x - m.hq.x).toBeGreaterThan(a.officer.x - m.hq.x);
    expect(b.officer.x - m.hq.x).toBeLessThanOrEqual(RUN * 1.01);
  });

  it('fills the streets with people, who stay on open ground', () => {
    const m = cityOf(1);
    const w = newWorld(m, m.hq.x, m.hq.z, 3);
    expect(w.people.length).toBeGreaterThan(10);
    for (let i = 0; i < 300; i++) step(m, w, { mx: 0, mz: 0, run: false }, 1 / 30);
    for (const p of w.people) expect(blocked(m, p.x, p.z, 0.3)).toBe(false);
  });

  it('knows when the officer is at a doorstep', () => {
    const m = cityOf(1);
    const w = newWorld(m, m.hq.x, m.hq.z, 1);
    expect(arrivedAt(w, { hq: m.hq, far: { x: m.hq.x + 100, z: m.hq.z } }, ['hq', 'far'])).toBe('hq');
  });
});
