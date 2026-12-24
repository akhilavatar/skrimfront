import { describe, expect, it } from 'vitest';
import { check } from './checker';
import { dailyRound, makeRaw, weeklyRound, WORLD_SIZE } from './maker';
import { getRound, levelsAvailable } from './levels';
import { pattern } from './content';
import { unlockForRound, wallpapersOpen } from './unlocks';

describe('UPI Scam Buster round maker', () => {
  it('every round of the worlds made so far passes the checker on its first seed', () => {
    const failed: string[] = [];
    for (let n = 1; n <= levelsAvailable(); n++) {
      const world = Math.ceil(n / WORLD_SIZE), local = n - (world - 1) * WORLD_SIZE;
      const res = check(n <= 6 ? getRound(n) : makeRaw(world, local, 1));
      if (!res.ok) failed.push(`${n}: ${res.why}`);
    }
    expect(failed).toEqual([]);
  });

  it('rounds get longer as a world goes on, and Check first comes at round 20', () => {
    expect(getRound(11).items.length).toBeLessThanOrEqual(6);
    expect(getRound(901).items.length).toBeGreaterThanOrEqual(7);
    expect(getRound(19).check).toBe(false);
    expect(getRound(21).check).toBe(true);
  });

  it('challenges every 10th, long cons every 100th, a finale at 1,000', () => {
    expect(getRound(30).kind).toBe('challenge');
    const boss = getRound(200);
    expect(boss.kind).toBe('boss');
    expect(boss.thread).toBe(true);
    expect(boss.items.every((i) => pattern(i.pid).con)).toBe(true);
    // the con's messages share one set of names, so it reads as one chat
    expect(new Set(boss.items.map((i) => i.vars.num)).size).toBe(1);
    expect(getRound(1000).kind).toBe('finale');
    expect(getRound(1000).items.length).toBe(12);
  });

  it('all 10 worlds are made: 10,000 rounds', () => {
    expect(levelsAvailable()).toBe(10_000);
    expect(getRound(10_000).kind).toBe('finale');
    expect(getRound(9_500).thread).toBe(true);
  });

  it('a round is the same every time it is made', () => {
    expect(makeRaw(1, 457, 1)).toEqual(makeRaw(1, 457, 1));
  });

  it('the daily round is the same all day and changes the next day', () => {
    const a = dailyRound('2027-01-05'), b = dailyRound('2027-01-05'), c = dailyRound('2027-01-06');
    expect(a).toEqual(b);
    expect(JSON.stringify(a.items)).not.toEqual(JSON.stringify(c.items));
    expect(check(a).ok).toBe(true);
    expect(check(weeklyRound('2027-01-04')).ok).toBe(true);
  });

  it('something opens every 10 rounds: a new trick, a wallpaper or a badge', () => {
    for (let n = 10; n <= 300; n += 10) expect(unlockForRound(n)).not.toBeNull();
    expect(unlockForRound(11)).toBeNull();
    expect(unlockForRound(10)?.kind).toBe('trick'); // the SIM trick joins at round 8
    expect(wallpapersOpen(200).length).toBeGreaterThan(3);
  });
});
