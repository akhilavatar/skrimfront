import { describe, expect, it } from 'vitest';
import { carefulInputs, initState, replay, result, scores, step, OLD, type CityLevel } from './sim';
import { getCity, HAND_COUNT } from './levels';

describe('Bharat 2047 City Builder', () => {
  it('the careful planner finishes every hand-made city with 3 stars', () => {
    for (let n = 1; n <= HAND_COUNT; n++) {
      const l = getCity(n), r = result(l, carefulInputs(l).state);
      expect([n, r.won, r.stars]).toEqual([n, true, 3]);
    }
  });
  it('a city replays to the same result from its recording', () => {
    const l = getCity(12);
    const { inputs, state } = carefulInputs(l);
    expect(result(l, replay(l, inputs))).toEqual(result(l, state));
  });
  it('a city can be finished only when every block is placed', () => {
    const l = getCity(1), s = initState(l);
    step(l, s, ['h00', 'y']);
    expect(s.done).toBe(false);
    step(l, s, ['h01', 'h02', 's03', 'y']);
    expect([s.done, s.finished]).toEqual([true, true]);
  });
  it('old homes can never be built over or picked up', () => {
    const l = getCity(4), s = initState(l);
    const old = l.ground.indexOf(OLD), r = Math.floor(old / l.n), c = old % l.n;
    step(l, s, [`h${r}${c}`, `x${r}${c}`]);
    expect(s.grid[old]).toBe('');
    expect(l.ground[old]).toBe(OLD);
    expect(scores(l, s.grid).homes).toBe(2);
  });
  it('a place of worship near a home adds the same happiness, whatever it looks like', () => {
    const l = getCity(9), g = l.ground.map(() => '');
    g[30] = 'h'; const before = scores(l, g).happy;
    g[31] = 't';
    expect(scores(l, g).happy - before).toBe(2);
  });
  it('a school next to the homes beats one far away', () => {
    const l: CityLevel = { ...getCity(1) };
    const near = l.ground.map(() => ''), far = l.ground.map(() => '');
    near[0] = 'h'; near[1] = 's'; far[0] = 'h'; far[15] = 's';
    expect(scores(l, near).travel).toBeGreaterThan(scores(l, far).travel);
  });
});
