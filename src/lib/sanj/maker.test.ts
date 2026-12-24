import { describe, expect, it } from 'vitest';
import { check } from './solver';
import { getLevel, levelsAvailable } from './levels';
import { TEMPLATES, makeMission } from './maker';

describe('Sanjeevani mission maker', () => {
  it('region 1 has its missions, and each is the same every time it is made', () => {
    expect(levelsAvailable()).toBeGreaterThanOrEqual(1000);
    expect(JSON.stringify(makeMission(345))).toBe(JSON.stringify(makeMission(345)));
  });
  it('every 10th mission is a challenge, every 100th a boss with Bhaari, the 1,000th the finale', () => {
    expect(getLevel(30).kind).toBe('challenge');
    expect(getLevel(200).kind).toBe('boss');
    expect(getLevel(200).khokhle.some((g) => g.kind === 'bhaari')).toBe(true);
    expect(getLevel(1000).kind).toBe('finale');
    expect(getLevel(31).kind).toBe('normal');
  });
  it('about 30 kinds of mission, all used in region 1', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(30);
    const used = new Set<string>();
    for (let n = 18; n <= 1000; n++) used.add(getLevel(n).title ?? '');
    for (const t of TEMPLATES) expect(used.has(`mk_${t.key}`)).toBe(true);
  });
  it('a sample of missions across region 1 is won by the checker bot with the lathi', () => {
    for (let n = 18; n <= 1000; n += 41) { const c = check(getLevel(n)); expect(c.ok).toBe(true); }
    for (const n of [100, 500, 1000]) expect(check(getLevel(n)).ok).toBe(true);
  });
});
