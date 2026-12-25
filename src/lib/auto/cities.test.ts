import { describe, expect, it } from 'vitest';
import { getShift, levelsAvailable, CITIES_MADE, CITY_SIZE } from './levels';
import { carefulInputs, result } from './sim';

describe('Auto Wala cities', () => {
  it('has every made city open', () => {
    expect(levelsAvailable()).toBe(CITIES_MADE * CITY_SIZE);
  });
  it('the careful driver gets 3 stars on sampled shifts of every made city', () => {
    for (let city = 1; city <= CITIES_MADE; city++) {
      for (const local of [1, 21, 100, 555, 1000]) {
        const n = (city - 1) * CITY_SIZE + local, l = getShift(n);
        expect([n, l.part]).toEqual([n, city]);
        expect([n, result(l, carefulInputs(l).state).stars]).toEqual([n, 3]);
      }
    }
  });
});
