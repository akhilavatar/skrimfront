import { describe, expect, it } from 'vitest';
import { FAITH_GROUP, faithAt, FAITHS, looksOf } from './looks';
import { getCity } from './levels';
import { carefulInputs, result } from './sim';

describe('Bharat 2047 building looks', () => {
  it('every faith\'s building is open from the start', () => {
    expect(FAITH_GROUP.options.every((o) => o.opensAt === 0)).toBe(true);
    expect(FAITH_GROUP.options.length).toBe(FAITHS.length);
  });
  it('a mix shows different faiths side by side', () => {
    expect(new Set([0, 1, 2, 3, 4, 5, 6].map((i) => faithAt('mix', i))).size).toBe(7);
    expect(faithAt('stupa', 3)).toBe('stupa');
  });
  it('looks never change a city\'s score', () => {
    const l = getCity(12), r = result(l, carefulInputs(l).state);
    for (const f of FAITHS) { looksOf({ faith: f, home: 'goa' }); expect(result(l, carefulInputs(l).state)).toEqual(r); }
  });
});
