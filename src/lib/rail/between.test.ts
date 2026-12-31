import { describe, expect, it } from 'vitest';
import { durationParts, nightsBetween, todayAndNext, typesIn } from './between';

describe('trains between stations', () => {
  it('splits a duration and counts nights', () => {
    expect(durationParts(425)).toEqual({ h: 7, m: 5 });
    expect(nightsBetween(1400, 1500)).toBe(1);
    expect(nightsBetween(100, 400)).toBe(0);
  });
  it('lists types once, and none when the data has none', () => {
    expect(typesIn([{ type: 'SF' }, { type: null }, { type: 'Exp' }, { type: 'SF' }])).toEqual(['Exp', 'SF']);
    expect(typesIn([{ type: null }])).toEqual([]);
  });
  it('uses India dates', () => {
    expect(todayAndNext(Date.parse('2026-12-31T20:00:00Z'))).toEqual({ today: '2027-01-01', tomorrow: '2027-01-02' });
  });
});
