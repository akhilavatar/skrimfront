import { describe, expect, it } from 'vitest';
import { carefulInputs, initState, replay, result, step, DRINKS } from './sim';
import { getRush, HAND_COUNT } from './levels';

describe('Chai Tapri Tycoon', () => {
  it('a careful stall keeper clears every hand-made rush with 3 stars', () => {
    for (let n = 1; n <= HAND_COUNT; n++) {
      const l = getRush(n), r = result(l, carefulInputs(l).state);
      expect([n, r.won, r.stars, r.left]).toEqual([n, true, 3, 0]);
    }
  });
  it('a rush replays to the same result from its recording', () => {
    const l = getRush(10);
    const { inputs, state } = carefulInputs(l);
    expect(result(l, replay(l, inputs))).toEqual(result(l, state));
  });
  it('serving before the drink is ready does nothing but count a miss', () => {
    const l = getRush(1), s = initState(l);
    while (s.line.length === 0) step(l, s, []);
    const o = l.customers[0].order;
    step(l, s, [`d${o.drink}${o.sugar ? 1 : 0}`]);
    step(l, s, ['c0']);
    expect([s.served, s.misses]).toEqual([0, 1]);
    for (let i = 0; i < DRINKS[o.drink].brew; i++) step(l, s, []);
    step(l, s, ['c0']);
    expect([s.served, s.perfect]).toEqual([1, 1]);
  });
  it('a customer who waits too long walks on, and doing nothing clears nobody', () => {
    const l = getRush(3), s = initState(l);
    while (!s.done) step(l, s, []);
    expect([s.left, result(l, s).won]).toEqual([l.customers.length, false]);
  });
  it('the wrong sugar is not served', () => {
    const l = getRush(1), s = initState(l);
    while (s.line.length === 0) step(l, s, []);
    const o = l.customers[0].order;
    step(l, s, [`d${o.drink}${o.sugar ? 0 : 1}`]);
    for (let i = 0; i <= DRINKS[o.drink].brew; i++) step(l, s, []);
    step(l, s, ['c0']);
    expect(s.served).toBe(0);
  });
});
