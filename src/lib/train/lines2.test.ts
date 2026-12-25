import { describe, expect, it } from 'vitest';
import { makeStation } from './maker';
import { thingAt, wave, initState, step } from './sim';

describe('Local Train Rush lines 6 to 10', () => {
  it('the AC local closes its doors sooner and the toy train later', () => {
    let ac = 0, toy = 0, base = 0;
    for (let i = 101; i <= 200; i++) { ac += makeStation(6, i).door; toy += makeStation(7, i).door; base += makeStation(1, i).door; }
    expect(ac).toBeLessThan(base);
    expect(toy).toBeGreaterThan(base);
  });
  it('the hill platform is steep, goats wander, and everyone drifts downhill', () => {
    const s = makeStation(7, 500);
    expect(s.slope).toBeGreaterThan(0);
    const goat = { kind: 'goat' as const, x: 1, y: 1.5, r: 0.35 };
    expect(thingAt(goat, 0)[0]).not.toBe(thingAt(goat, 75)[0]);
    const flat = { ...s, slope: undefined, people: [], obstacles: [] }, hill = { ...s, people: [], obstacles: [] };
    const a = initState(flat), b = initState(hill);
    for (let f = 0; f < 60; f++) { step(flat, a); step(hill, b); }
    expect(b.bodies[0].x).toBeGreaterThan(a.bodies[0].x);
  });
  it('the stand-in wave stays between -1 and 1 and repeats', () => {
    for (let x = 0; x < 2; x += 0.01) { expect(Math.abs(wave(x))).toBeLessThanOrEqual(1); expect(wave(x)).toBeCloseTo(wave(x + 1), 9); }
  });
  it('the last train and the Big Rush have the biggest crowds', () => {
    const crowd = (l: number) => { let t = 0; for (let i = 101; i <= 200; i++) t += makeStation(l, i).people.length; return t; };
    expect(crowd(9)).toBeGreaterThan(crowd(1));
    expect(crowd(10)).toBeGreaterThan(crowd(1));
  });
});
