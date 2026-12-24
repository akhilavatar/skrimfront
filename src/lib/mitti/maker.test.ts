import { describe, expect, it } from 'vitest';
import { check } from './checker';
import { badgeOf, dailyKey, dailySeason, GOAL_KINDS, kitFor, makeSeason, weekKey, weeklySeason } from './maker';
import { getSeason, HAND_MADE, seasonsAvailable } from './seasons';

describe('Mitti season maker', () => {
  it('has about 40 kinds of goal, each with its own name', () => {
    expect(GOAL_KINDS.length).toBe(40);
    expect(new Set(GOAL_KINDS.map((g) => g.id)).size).toBe(40);
  });

  it('makes the same season from the same number, on every phone', () => {
    expect(JSON.stringify(makeSeason(1, 437))).toBe(JSON.stringify(makeSeason(1, 437)));
  });

  it('keeps the hand-made seasons first, then makes the rest of the region', () => {
    expect(getSeason(1)).toBe(HAND_MADE[0]);
    expect(seasonsAvailable()).toBeGreaterThanOrEqual(1000);
    expect(getSeason(26).meta?.farm).toBe(1);
    expect(getSeason(101).meta?.farm).toBe(2);
    expect(getSeason(101).meta?.farmName).not.toBe(getSeason(100).meta?.farmName);
  });

  it('marks challenge seasons, farm finales and the region finale', () => {
    expect(getSeason(40).meta?.challenge).toBeTruthy();
    expect(getSeason(200).meta?.finale).toBe('farm');
    expect(getSeason(1000).meta?.finale).toBe('region');
    expect(badgeOf(1000).mark).toBe('region');
    expect(badgeOf(300).mark).toBe('farm');
    expect(badgeOf(70).mark).toBe('challenge');
    expect(badgeOf(71).mark).toBe('gift');
  });

  it('opens something new every 10 seasons, and the family grows', () => {
    expect(kitFor(10)).toEqual(kitFor(1));
    expect(JSON.stringify(kitFor(11))).not.toBe(JSON.stringify(kitFor(10)));
    expect(kitFor(1000).work).toBeGreaterThan(kitFor(1).work);
    expect(getSeason(31).meta?.newThing).toBeTruthy();
  });

  it('never gives the same goal kind twice in a row on a farm', () => {
    for (let n = 27; n <= 300; n++) {
      if (n % 100 === 1) continue;
      const a = getSeason(n - 1), b = getSeason(n);
      if (a.meta?.finale || b.meta?.finale || a.name === 'Feed the family') continue;
      expect(a.name, `seasons ${n - 1} and ${n}`).not.toBe(b.name);
    }
  });

  it('every season of the Deccan, all 1,000, can be won by plain farming', () => {
    for (let n = 1; n <= 1000; n++) expect(check(getSeason(n)).ok, `season ${n}`).toBe(true);
  });

  it("today's farm and this week's challenge are the same for everyone and can be won", () => {
    const at = new Date('2026-12-24T10:00:00Z');
    expect(dailyKey(at)).toBe('2026-12-24');
    expect(weekKey(at)).toBe('2026-12-21');
    const d = dailySeason('2026-12-24'), w = weeklySeason('2026-12-21');
    expect(JSON.stringify(dailySeason('2026-12-24'))).toBe(JSON.stringify(d));
    expect(check(d).ok).toBe(true);
    expect(check(w).ok).toBe(true);
    expect(w.meta?.challenge).toBeTruthy();
    expect(dailySeason('2026-12-25').name === d.name && dailySeason('2026-12-25').days === d.days && JSON.stringify(dailySeason('2026-12-25').rain) === JSON.stringify(d.rain)).toBe(false);
  });
});
