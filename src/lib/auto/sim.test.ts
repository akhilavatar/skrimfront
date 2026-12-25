import { describe, expect, it } from 'vitest';
import { carefulInputs, replay, result, initState, step, fareFor, type AutoLevel } from './sim';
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
  it('running a red signal or driving past the drop ends the shift safely', () => {
    const l = getShift(2), s = initState(l);
    step(l, s, ['w' + l.trips[0].fair, 'g']);
    while (!s.done) step(l, s, []);
    expect(['red', 'over']).toContain(s.outcome);
    expect(result(l, s).score).toBe(0);
  });
});
