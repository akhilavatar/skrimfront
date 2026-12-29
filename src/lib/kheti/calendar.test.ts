import { describe, expect, it } from 'vitest';
import { forecast, indiaDate, indiaDateKey, inSeason, REGION_CROPS, seasonNow, seasonOfMonth, sowNow, weatherAt } from './calendar';
import { CROPS } from './crops';
import { WORLD_DAY_MS } from './farm';

const at = (s: string) => Date.parse(s);

describe('Kheti Duniya calendar', () => {
  it('names the season by the month in India', () => {
    expect(seasonOfMonth(7)).toBe('kharif');
    expect(seasonOfMonth(12)).toBe('rabi');
    expect(seasonOfMonth(2)).toBe('rabi');
    expect(seasonOfMonth(5)).toBe('zaid');
    expect(seasonNow(at('2027-01-15T06:00:00Z'))).toBe('rabi');
  });

  it('uses the date in India, not the phone\'s', () => {
    expect(indiaDate(at('2026-12-31T19:00:00Z'))).toEqual({ y: 2027, m: 1, d: 1 });
    expect(indiaDateKey(at('2026-12-31T19:00:00Z'))).toBe('2027-01-01');
  });

  it('gives the same weather to everyone for the same world day and region', () => {
    const t = at('2027-07-10T08:00:00Z');
    expect(weatherAt(t, 3)).toEqual(weatherAt(t + 1000, 3));
    expect(forecast(t, 3)[1]).toEqual(weatherAt(t + WORLD_DAY_MS, 3));
  });

  it('rains much more in the monsoon than in winter in the Deccan', () => {
    let monsoon = 0, winter = 0;
    for (let k = 0; k < 600; k++) {
      if (weatherAt(at('2027-07-01T00:00:00Z') + k * WORLD_DAY_MS / 4, 1).rain > 0) monsoon++;
      if (weatherAt(at('2027-01-01T00:00:00Z') + k * WORLD_DAY_MS / 4, 1).rain > 0) winter++;
    }
    expect(monsoon).toBeGreaterThan(winter * 4);
  });

  it('lists only crops of the region, split by season', () => {
    for (let r = 1; r <= 10; r++) {
      for (const c of REGION_CROPS[r]) expect(!!CROPS[c]).toBe(true);
      const l = sowNow(r, at('2027-01-15T06:00:00Z'));
      for (const c of l.now) expect(inSeason(c, at('2027-01-15T06:00:00Z'))).toBe(true);
      expect(l.now.length + l.later.length).toBe(REGION_CROPS[r].length);
    }
  });
});
