import { describe, expect, it } from 'vitest';
import { build, dailyKey, dailyLevel, generateLevel, makeLevel, planFor, seedFor } from './generator';
import { solve } from './solver';
import { SEED_SKIPS } from './seedSkips';
import { getLevel, HAND_MADE_COUNT, levelsAvailable } from './levels';

describe('Vanara Veer level maker', () => {
  it('makes the same level every time from the same number', () => {
    const a = makeLevel(437), b = makeLevel(437);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(makeLevel(438))).not.toBe(JSON.stringify(a));
  });

  it('Kingdom 1 has 1,000 levels; the first ones are the hand-made teaching levels', () => {
    expect(levelsAvailable()).toBeGreaterThanOrEqual(1000);
    expect(getLevel(1).name).toBe('Pehla Kadam');
    expect(getLevel(HAND_MADE_COUNT + 1).id).toBe(HAND_MADE_COUNT + 1);
    expect(getLevel(1000).kingdom).toBe(1);
  });

  it('every 5th level is a breather and every 10th a challenge; levels grow through the kingdom', () => {
    expect(planFor(15).breather).toBe(true);
    expect(planFor(20).challenge).toBe(true);
    expect(planFor(20).breather).toBe(false);
    const early = makeLevel(21), late = makeLevel(981);
    expect(late.finish.x).toBeGreaterThan(early.finish.x);
  });

  it('a sample of levels across Kingdom 1 passes the checker with the seed from the table', () => {
    for (let n = HAND_MADE_COUNT + 1; n <= 1000; n += 37) {
      const lvl = build(n, seedFor(n, SEED_SKIPS[n] ?? 0));
      expect(solve(lvl, { maxNodes: 6000 }).ok, `level ${n}`).toBe(true);
    }
  });

  it('generateLevel finds a seed for a level', () => {
    expect(generateLevel(555).level.id).toBe(555);
  });

  it("today's daily level is the same for everyone and passes the checker", () => {
    const key = dailyKey(new Date('2026-12-24T06:30:00Z'));
    expect(key).toBe('2026-12-24');
    const a = dailyLevel(key), b = dailyLevel(key);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(solve(a).ok).toBe(true);
  });
});
