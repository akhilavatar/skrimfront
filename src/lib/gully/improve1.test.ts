import { describe, expect, it } from 'vitest';
import { check, humanWinRate } from './checker';
import { DAILY_RATE, dailyOver, tierOf, WEEKLY_RATE, weeklyOver } from './maker';
import { getOver } from './levels';
import { groupCode, groupOver, readGroup, type Group } from './share';
import { T } from './i18n';

const days = ['2027-01-05', '2027-01-06', '2027-02-14', '2027-03-01', '2027-06-30', '2027-10-02'];

describe('Gully Cricket improvements, round 1', () => {
  it('a real player wins the first over most of the time', () => {
    expect(humanWinRate(getOver(1))).toBeGreaterThan(0.5);
    expect(humanWinRate(getOver(1))).toBe(humanWinRate(getOver(1)));
  });
  it('the daily super over comes from a gully you have opened and a real player can win it', () => {
    for (const tier of [1, 2, 5, 10]) for (const d of days) {
      const o = dailyOver(d, tier);
      expect(o.gully, `${d} tier ${tier}`).toBeLessThanOrEqual(tier);
      expect(check(o).ok).toBe(true);
      const rate = humanWinRate(o);
      expect(rate, `${d} tier ${tier}`).toBeGreaterThanOrEqual(DAILY_RATE[0] - 0.1);
      expect(rate, `${d} tier ${tier}`).toBeLessThanOrEqual(DAILY_RATE[1] + 0.1);
    }
  });
  it('a new player (only the first gully open) always gets the first gully', () => {
    for (const d of days) { expect(dailyOver(d, 1).gully).toBe(1); expect(weeklyOver(d, 1).gully).toBe(1); }
  });
  it('the weekly challenge is harder but never hopeless', () => {
    for (const tier of [1, 3, 10]) for (const w of ['2027-01-04', '2027-01-11', '2027-03-08']) {
      const o = weeklyOver(w, tier);
      expect(o.gully).toBeLessThanOrEqual(tier);
      expect(humanWinRate(o), `${w} tier ${tier}`).toBeGreaterThanOrEqual(WEEKLY_RATE[0] - 0.08);
    }
  });
  it('tiers stay between 1 and 10', () => {
    expect(tierOf(0)).toBe(1); expect(tierOf(4)).toBe(4); expect(tierOf(99)).toBe(10);
  });
  it('group links carry the tier, so friends face the same over; old links still open', () => {
    const g: Group = { ref: { kind: 'daily', key: '2027-01-05', tier: 4 }, target: dailyOver('2027-01-05', 4).target, entries: [{ name: 'Asha', score: 300, runs: 12 }] };
    const back = readGroup(groupCode(g))!;
    expect(back.ref).toEqual(g.ref);
    expect(JSON.stringify(groupOver(back.ref).deliveries)).toBe(JSON.stringify(dailyOver('2027-01-05', 4).deliveries));
    const old = btoa(JSON.stringify({ r: 'W2027-01-04', t: 20, e: [] })).replace(/=+$/, '');
    expect(readGroup(old)?.ref).toEqual({ kind: 'weekly', key: '2027-01-04' });
  });
  it('new text is in all five languages', () => {
    expect(T.onlyWinCounts.length).toBe(5);
  });
});
