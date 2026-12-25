import { describe, expect, it } from 'vitest';
import { carefulInputs, initState, replay, result, step, type ParkLevel } from './sim';
import { getSpot, HAND_COUNT } from './levels';
import { move, turn, carBox, hits } from '../road/car';

describe('the car', () => {
  it('turns without ever changing its heading length, and right is clockwise from above', () => {
    let [hx, hz] = [0, -1];
    for (let i = 0; i < 1000; i++) [hx, hz] = turn(hx, hz, 0.2, 0.05);
    expect(Math.abs(hx * hx + hz * hz - 1)).toBeLessThan(1e-9);
    expect(turn(0, -1, 0.2, 0.1)[0]).toBeGreaterThan(0);
  });
  it('drives a full circle at full lock and comes back close to where it started', () => {
    let p = { x: 0, z: 0, hx: 0, hz: -1 };
    const n = Math.round((2 * Math.PI * 4.8) / 0.02);
    for (let i = 0; i < n; i++) p = move(p, 40, 0.02);
    expect(Math.abs(p.x) + Math.abs(p.z)).toBeLessThan(0.05);
  });
  it('finds boxes that touch and ones that don\'t', () => {
    const a = carBox({ x: 0, z: 0, hx: 0, hz: -1 });
    expect(hits(a, { x: 1.6, z: -1.25, hx: 0, hz: -1, hl: 1.95, hw: 0.85 })).toBe(true);
    expect(hits(a, { x: 1.8, z: -1.25, hx: 0, hz: -1, hl: 1.95, hw: 0.85 })).toBe(false);
  });
});

describe('Gaadi Park Karo', () => {
  it('a careful driver parks in every hand-made spot with 3 stars', () => {
    for (let n = 1; n <= HAND_COUNT; n++) {
      const l = getSpot(n), r = result(l, carefulInputs(l).state);
      expect([n, r.won, r.stars]).toEqual([n, true, 3]);
    }
  });
  it('a park replays to the same result from its recording', () => {
    const l = getSpot(10);
    const { inputs, state } = carefulInputs(l);
    expect(result(l, replay(l, inputs))).toEqual(result(l, state));
  });
  it('driving into the car beside the spot stops the car gently', () => {
    const l = getSpot(4), s = initState(l);
    step(l, s, ['v', 'g', 'l']);
    while (!s.done) step(l, s, []);
    expect(s.outcome).toBe('touch');
    expect(result(l, s).score).toBe(0);
  });
  it('the wheel stays where you leave it, and STRAIGHT centres it', () => {
    const l = getSpot(1), s = initState(l);
    step(l, s, ['b', 'r']); for (let i = 0; i < 9; i++) step(l, s, []);
    step(l, s, ['c']); for (let i = 0; i < 30; i++) step(l, s, []);
    expect(s.wheel).toBe(10);
    step(l, s, ['z']); for (let i = 0; i < 30; i++) step(l, s, []);
    expect(s.wheel).toBe(0);
  });
  it('on a hill the car rolls unless the brake is held', () => {
    const l: ParkLevel = { ...getSpot(1), slope: 0.9, obstacles: [], start: { x: 0, z: 30, hx: 0, hz: -1 } };
    const free = initState(l); for (let i = 0; i < 120; i++) step(l, free, []);
    const held = initState(l); step(l, held, ['b']); for (let i = 0; i < 120; i++) step(l, held, []);
    expect(Math.abs(free.v)).toBeGreaterThan(0.3);
    expect(held.v).toBe(0);
  });
});
