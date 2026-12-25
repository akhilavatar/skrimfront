import { describe, expect, it } from 'vitest';
import { check } from './checker';
import { getPlate, platesAvailable } from './levels';
import { makePlate } from './maker';
import { SEEDS } from './seeds';

describe('Shaadi Plate Stack checker', () => {
  it('every made plate can be finished by a careful player', () => {
    const bad: number[] = [];
    for (let n = 1; n <= platesAvailable(); n++) if (!check(getPlate(n)).ok) bad.push(n);
    expect(bad).toEqual([]);
  });
  it('the seed table only lists plates whose first seed fails', () => {
    for (const k of Object.keys(SEEDS)) {
      const n = Number(k), w = Math.ceil(n / 1000), local = n - (w - 1) * 1000;
      expect(check(makePlate(w, local, 0)).ok).toBe(false);
    }
  });
  it('the same plate is made the same way every time', () => {
    expect(JSON.stringify(makePlate(1, 345))).toBe(JSON.stringify(makePlate(1, 345)));
    expect(makePlate(1, 100).kind).toBe('boss');
    expect(makePlate(1, 100).dishes.length).toBe(30);
    expect(makePlate(1, 1000).kind).toBe('finale');
    expect(makePlate(1, 50).kind).toBe('challenge');
  });
});
