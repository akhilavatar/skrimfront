import { describe, expect, it } from 'vitest';
import { getLevel, levelsAvailable, STORY } from './levels';
import { check } from './solver';
import { check as checkFish } from '../archery/checker';
import { dailyLevel, endlessLevel, kindFor, TRIAL_KINDS, weeklyLevel } from './maker';

describe('Dharmakshetra level maker', () => {
  it('has about 30 trial kinds and never repeats a kind twice in a row', () => {
    expect(TRIAL_KINDS.length).toBeGreaterThanOrEqual(30);
    for (let n = 42; n < 1000; n++) expect(kindFor(1, n).id).not.toBe(kindFor(1, n - 1).id);
  });
  it('every level made so far can be won by the checker bot with the starting weapon', () => {
    const bad: string[] = [];
    for (let n = 1; n <= levelsAvailable(); n++) {
      const l = getLevel(n);
      if (l.fisheye) { if (!checkFish(l.fisheye).ok) bad.push(`${n} fisheye`); continue; }
      const c = check(l); if (!c.ok) bad.push(`${n} ${l.title}: ${c.reason}`);
    }
    expect(bad).toEqual([]);
  });
  it('named heroes appear only in hand-made story levels', () => {
    for (let n = 41; n <= levelsAvailable(); n++) {
      const l = getLevel(n);
      if (l.duel && !STORY[n]) expect(['master', 'captain']).toContain(l.duel.name);
    }
    expect(getLevel(1000).duel?.name).toBe('drupada');
  });
  it('daily trial and weekly challenge are the same for everyone on a day and in a week', () => {
    expect(dailyLevel('2027-01-05')).toEqual(dailyLevel('2027-01-05'));
    expect(weeklyLevel('2027-01-04').kind).toBe('boss');
    expect(check(dailyLevel('2027-01-05')).ok || !!dailyLevel('2027-01-05').fisheye).toBe(true);
  });
});

describe('endless free trials', () => {
  it('keep coming after level 10,000, at part 10 difficulty, and pass the checker', () => {
    for (const n of [1, 2, 57, 100, 999, 2500]) {
      const l = endlessLevel(n);
      expect(l.part).toBe(10);
      expect(l.id).toBe(10_000 + n);
      expect(check(l).ok).toBe(true);
    }
  });
});
