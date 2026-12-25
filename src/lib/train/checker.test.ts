import { describe, expect, it } from 'vitest';
import { check } from './checker';
import { getStation, stationsAvailable } from './levels';
import { kindOf, makeStation } from './maker';
import { SEEDS } from './seeds';

describe('Local Train Rush checker', () => {
  it('every made station can be finished by a careful commuter with walking and the squeeze only', () => {
    const bad: number[] = [];
    for (let n = 1; n <= stationsAvailable(); n++) if (!check(getStation(n)).ok) bad.push(n);
    expect(bad).toEqual([]);
  });
  it('the seed table only lists stations whose first seed fails', () => {
    for (const k of Object.keys(SEEDS).filter((_, i) => i % 10 === 0)) {
      const n = Number(k), l = Math.ceil(n / 1000), local = n - (l - 1) * 1000;
      expect(check(makeStation(l, local, 0)).ok).toBe(false);
    }
  });
  it('challenges, bosses and the finale come where they should', () => {
    expect(kindOf(30)).toBe('challenge');
    expect(kindOf(300)).toBe('boss');
    expect(kindOf(1000)).toBe('finale');
    expect(makeStation(1, 300).door).toBeGreaterThan(makeStation(1, 30).door - 4);
    expect(JSON.stringify(makeStation(1, 345))).toBe(JSON.stringify(makeStation(1, 345)));
  });
});
