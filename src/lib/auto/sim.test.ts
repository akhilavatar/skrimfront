import { describe, expect, it } from 'vitest';
import { carefulInputs, replay, result, initState, slipsAllowed, step, fareFor, type AutoLevel } from './sim';
import { getShift, HAND_COUNT } from './levels';
import { carefulInputs as roadCareful } from '../road/sim';

/** plays a shift with the given way for every trip, driven carefully */
function drive(l: AutoLevel, pick: (fair: number) => number) {
  const inputs: { f: number; c: string }[] = [];
  let f = 0;
  for (const t of l.trips) {
    f += 30; const w = pick(t.fair); inputs.push({ f, c: `w${w}` });
    const run = roadCareful(t.ways[w]); for (const i of run.inputs) inputs.push({ f: f + i.f, c: i.c }); f += run.state.f;
  }
  return replay(l, inputs);
}

describe('Auto Wala', () => {
  it('a careful driver finishes every hand-made shift with 3 stars', () => {
    for (let n = 1; n <= HAND_COUNT; n++) {
      const l = getShift(n), r = result(l, carefulInputs(l).state);
      expect([n, r.won, r.stars, r.fair]).toEqual([n, true, 3, l.trips.length]);
    }
  });
  it('a shift replays to the same result from its recording', () => {
    const l = getShift(10);
    const { inputs, state } = carefulInputs(l);
    expect(result(l, replay(l, inputs))).toEqual(result(l, state));
  });
  it('the long way costs the passenger more and scores less, even when it is quicker', () => {
    const l = getShift(7);
    const fair = result(l, drive(l, (f) => f)), long = result(l, drive(l, (f) => 1 - f));
    expect(long.won).toBe(true);
    expect(long.extra).toBeGreaterThan(0);
    expect(long.secs).toBeLessThan(fair.secs);
    expect(long.score).toBeLessThan(fair.score);
    expect(long.stars).toBeLessThan(3);
  });
  it('nothing moves until a way is picked, and the meter starts at ₹25', () => {
    const l = getShift(1), s = initState(l);
    for (let i = 0; i < 120; i++) step(l, s, ['g']);
    expect([s.way, s.road, s.done]).toEqual([-1, null, false]);
    expect(fareFor(0)).toBe(25);
    expect(fareFor(1_000)).toBe(38);
  });
  it('in the first city two mistakes are forgiven (the trip starts again), the third ends the shift safely', () => {
    const l = getShift(2), s = initState(l);
    expect(slipsAllowed(l)).toBe(2);
    step(l, s, ['w' + l.trips[0].fair, 'g']);
    while (!s.done) step(l, s, ['g']);
    expect(['red', 'over']).toContain(s.outcome);
    expect(s.slips).toBe(2);
    expect(result(l, s).score).toBe(0);
  });
  it('a forgiven mistake still lets you finish, with fewer points and no third star', () => {
    const l = getShift(1), t = l.trips[0];
    // first go: hold the gas past the drop; then drive the trip carefully
    const s = initState(l);
    step(l, s, [`w${t.fair}`, 'g']);
    while (s.slips === 0 && !s.done) step(l, s, ['g']);
    expect(s.slips).toBe(1);
    const run = roadCareful(t.ways[t.fair]);
    const by = new Map<number, string[]>(); for (const i of run.inputs) by.set(i.f, [...(by.get(i.f) ?? []), i.c]);
    for (let f = 0; !s.done; f++) step(l, s, by.get(f) ?? []);
    const r = result(l, s), clean = result(l, carefulInputs(l).state);
    expect(r.won).toBe(true);
    expect(r.stars).toBeLessThan(3);
    expect(r.score).toBeLessThan(clean.score);
  });
  it('bosses and later cities forgive nothing', () => {
    expect(slipsAllowed({ ...getShift(2), part: 4 })).toBe(0);
    expect(slipsAllowed({ ...getShift(2), kind: 'boss' })).toBe(0);
  });
});
