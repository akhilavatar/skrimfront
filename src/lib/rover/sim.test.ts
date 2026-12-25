import { describe, expect, it } from 'vitest';
import { carefulInputs, initState, replay, result, step, type RoverLevel } from './sim';
import { getDrive, HAND_COUNT } from './levels';

describe('Chandrayaan Rover Run', () => {
  it('a careful driver brings every hand-made drive home with 3 stars', () => {
    for (let n = 1; n <= HAND_COUNT; n++) {
      const l = getDrive(n), r = result(l, carefulInputs(l).state);
      expect([n, r.won, r.stars]).toEqual([n, true, 3]);
    }
  });
  it('a drive replays to the same result from its recording', () => {
    const l = getDrive(12);
    const { inputs, state } = carefulInputs(l);
    expect(result(l, replay(l, inputs))).toEqual(result(l, state));
  });
  it('driving into a steep crater tips the rover gently, with no score', () => {
    const l = getDrive(6), s = initState(l);
    step(l, s, ['f']);
    while (!s.done) step(l, s, []);
    expect(s.outcome).toBe('tip');
    expect(result(l, s).score).toBe(0);
  });
  it('turning a full circle on the spot comes back to the same heading', () => {
    const l = getDrive(1), s = initState(l);
    step(l, s, ['r']);
    for (let i = 1; i < 300; i++) step(l, s, []);
    expect(s.hx).toBeCloseTo(0, 6);
    expect(s.hz).toBeCloseTo(1, 6);
    expect([s.x, s.z]).toEqual([0, 2]);
  });
  it('a standing rover in sunlight charges, and in cold shadow drains', () => {
    const base = getDrive(1);
    const sun: RoverLevel = { ...base, battery: 50 }, s = initState(sun);
    s.battery = 20;
    for (let i = 0; i < 60; i++) step(sun, s, []);
    expect(s.battery).toBeCloseTo(20.5, 6);
    const cold: RoverLevel = { ...base, zones: [{ kind: 'shadow', x: 0, z: 2, r: 3 }] }, c = initState(cold);
    for (let i = 0; i < 60; i++) step(cold, c, []);
    expect(c.battery).toBeLessThan(cold.battery - 1);
  });
  it('a slope tips the rover only when crossed too fast', () => {
    const l = getDrive(8), s = initState(l);
    step(l, s, ['f']);
    while (!s.done) step(l, s, []);
    expect(s.outcome).toBe('tip');
  });
});
