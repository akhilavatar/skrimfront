import { describe, expect, it } from 'vitest';
import { getRide, levelsAvailable, ROUTES_MADE, ROUTE_SIZE } from './levels';
import { carefulInputs, result } from '../road/sim';

describe('Ghat Road Rider routes', () => {
  it('has every made route open', () => {
    expect(levelsAvailable()).toBe(ROUTES_MADE * ROUTE_SIZE);
  });
  it('the careful rider gets 3 stars on sampled rides of every made route', () => {
    for (let route = 1; route <= ROUTES_MADE; route++) {
      for (const local of [1, 11, 99, 100, 437, 1000]) {
        const n = (route - 1) * ROUTE_SIZE + local, l = getRide(n);
        expect([n, l.part]).toEqual([n, route]);
        expect([n, result(l, carefulInputs(l).state).stars]).toEqual([n, 3]);
      }
    }
  });
});
