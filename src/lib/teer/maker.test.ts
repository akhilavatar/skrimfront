import { describe, expect, it } from 'vitest';
import { dailyKey, dailyLevel, difficulty, makeLevel, makeRaw, weekKey, weeklyLevel } from './maker';
import { check } from './checker';
import { getLevel, HAND_MADE, levelsAvailable } from './levels';

describe('Swayamvar Teer level maker', () => {
  it('makes the same level every time', () => {
    expect(makeRaw(1, 345, 1)).toEqual(makeRaw(1, 345, 1));
    expect(getLevel(345)).toEqual(makeLevel(1, 345));
  });

  it('every 10th level is a challenge and every 100th a boss shot', () => {
    expect(getLevel(30).kind).toBe('challenge');
    expect(getLevel(200).kind).toBe('boss');
    expect(getLevel(1000).kind).toBe('boss');
    expect(getLevel(31).kind).toBe('normal');
  });

  it('gets harder through the arena', () => {
    expect(difficulty(1, 900)).toBeGreaterThan(difficulty(1, 50));
    expect(getLevel(950).fish[0].length).toBeLessThan(getLevel(20).fish[0].length);
    expect(getLevel(950).time).toBeLessThan(60);
  });

  it('the hand-made levels come first', () => {
    expect(getLevel(1)).toBe(HAND_MADE[0]);
    expect(getLevel(HAND_MADE.length + 1).id).toBe(HAND_MADE.length + 1);
  });

  it('the checker passes all 1,000 levels of arena 1', () => {
    expect(levelsAvailable()).toBeGreaterThanOrEqual(1000);
    const bad: number[] = [];
    for (let n = 1; n <= 1000; n++) if (!check(getLevel(n)).ok) bad.push(n);
    expect(bad).toEqual([]);
  });

  it("today's shot and this week's challenge are the same for everyone, and change", () => {
    const d = new Date('2026-12-24T10:00:00Z');
    expect(dailyKey(d)).toBe('2026-12-24');
    expect(dailyLevel('2026-12-24')).toEqual(dailyLevel('2026-12-24'));
    expect(dailyLevel('2026-12-24').fish).not.toEqual(dailyLevel('2026-12-25').fish);
    expect(weekKey(d)).toBe('2026-12-21');
    expect(weeklyLevel('2026-12-21').kind).toBe('boss');
    expect(check(weeklyLevel('2026-12-21')).ok).toBe(true);
    expect(check(dailyLevel('2026-12-24')).ok).toBe(true);
  });
});
