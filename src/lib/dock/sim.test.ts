import { describe, expect, it } from 'vitest';
import { carefulInputs, initState, portAt, replay, result, step, CAPTURE_SPEED, type DockLevel } from './sim';
import { getDocking, HAND_COUNT } from './levels';

describe('Gaganyaan Docking', () => {
  it('a careful pilot docks every hand-made docking with 3 stars', () => {
    for (let n = 1; n <= HAND_COUNT; n++) {
      const l = getDocking(n), r = result(l, carefulInputs(l).state);
      expect([n, r.won, r.stars]).toEqual([n, true, 3]);
    }
  });
  it('a docking replays to the same result from its recording', () => {
    const l = getDocking(12);
    const { inputs, state } = carefulInputs(l);
    expect(result(l, replay(l, inputs))).toEqual(result(l, state));
  });
  it('coming in too fast bounces off softly, with no score', () => {
    const l = getDocking(1), s = initState(l);
    step(l, s, ['f']);
    while (!s.done) step(l, s, []);
    expect(s.outcome).toBe('fast');
    expect(s.speed).toBeGreaterThan(CAPTURE_SPEED);
    expect(result(l, s).score).toBe(0);
  });
  it('in space the capsule keeps drifting until pushed the other way', () => {
    const l: DockLevel = { ...getDocking(1), start: { x: 0, y: 0, z: 30, vx: 0.1, vy: 0, vz: 0 } };
    const s = initState(l);
    for (let i = 0; i < 600; i++) step(l, s, []);
    expect(s.x).toBeCloseTo(1, 1);
    expect(s.vx).toBe(0.1);
  });
  it('fuel runs down only while a thruster fires, and an empty tank stops pushing', () => {
    const l: DockLevel = { ...getDocking(1), fuel: 1, start: { x: 0, y: 0, z: 30, vx: 0, vy: 0, vz: 0 } };
    const s = initState(l);
    step(l, s, ['d']);
    for (let i = 0; i < 120; i++) step(l, s, []);
    expect(s.fuel).toBe(0);
    const v = s.vx;
    for (let i = 0; i < 60; i++) step(l, s, []);
    expect(s.vx).toBe(v);
  });
  it('a turning station\'s port swings and comes back', () => {
    const l = getDocking(7);
    const [a] = portAt(l, 0), [b] = portAt(l, l.swingT * 60);
    expect(Math.abs(a - b)).toBeLessThan(1e-9);
    expect(Math.abs(portAt(l, (l.swingT * 60) / 2)[0] - a)).toBeGreaterThan(0.5);
  });
});
