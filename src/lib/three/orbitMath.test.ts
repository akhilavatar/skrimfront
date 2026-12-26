import { describe, it, expect } from 'vitest';
import { layoutOrbit, ballSize, RING_RADIUS } from './orbitMath';

const people = [
  { id: 'a', proximity: 'same_area' as const, score: 90 },
  { id: 'b', proximity: 'nearby' as const, score: 10 },
  { id: 'c', proximity: 'nearby' as const, score: 50 },
  { id: 'd', proximity: 'same_area' as const, score: 30 },
];

describe('3D round O1 — orbit layout', () => {
  it('puts "same area" on the inner ring and "nearby" on the outer ring', () => {
    const spots = layoutOrbit(people, 0.42);
    for (const s of spots) {
      const p = people.find((x) => x.id === s.id)!;
      expect(s.radius).toBe(p.proximity === 'same_area' ? RING_RADIUS[0] : RING_RADIUS[1]);
    }
  });
  it('places everyone once, with different angles on a ring', () => {
    const spots = layoutOrbit(people, 0.7);
    expect(spots).toHaveLength(4);
    const outer = spots.filter((s) => s.ring === 1).map((s) => s.angle);
    expect(new Set(outer).size).toBe(outer.length);
  });
  it('shuffles places when the view opens again (a new seed)', () => {
    const a = layoutOrbit(people, 0.11).map((s) => s.angle.toFixed(3)).join();
    const b = layoutOrbit(people, 0.93).map((s) => s.angle.toFixed(3)).join();
    expect(a).not.toBe(b);
  });
  it('keeps places steady for the same seed (a refresh does not move people)', () => {
    expect(layoutOrbit(people, 0.5)).toEqual(layoutOrbit(people, 0.5));
  });
  it('grows the ball with shared interests, within limits', () => {
    expect(ballSize(0)).toBeCloseTo(0.16);
    expect(ballSize(100)).toBeCloseTo(0.36);
    expect(ballSize(500)).toBeCloseTo(0.36);
    expect(ballSize(NaN)).toBeCloseTo(0.16);
  });
});
