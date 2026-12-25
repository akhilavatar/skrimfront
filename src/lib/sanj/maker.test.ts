import { describe, expect, it } from 'vitest';
import { check } from './solver';
import { getLevel, levelsAvailable } from './levels';
import { TEMPLATES, endlessMission, makeMission } from './maker';
import { KHOKHLE, NO_INPUT, newState, step } from './engine';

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
  it('all 10 regions are made; mission 10,000 is Mahakhokhla, and the last district carries the mist', () => {
    expect(levelsAvailable()).toBe(10000);
    expect(getLevel(10000).khokhle.some((g) => g.kind === 'mahakhokhla')).toBe(true);
    expect(check(getLevel(10000)).ok).toBe(true);
    expect(getLevel(9950).items?.mist).toBe(2);
    expect(getLevel(9850).items?.mist).toBeUndefined();
  });
  it('the mist turns close Khokhle back into people (counted as rescued) and only weakens the great ones', () => {
    const l = getLevel(9950);
    const s = newState(l);
    const h = s.team[0];
    s.khokhle.forEach((k, i) => { k.x = h.x + 1 + i * 0.1; k.z = h.z; });
    const big = s.khokhle[0]; big.kind = 'bhaari'; big.hp = KHOKHLE.bhaari.hp;
    step(s, l, { ...NO_INPUT, mist: true });
    expect(s.items.mist).toBe(1);
    expect(s.restored).toBe(s.khokhle.filter((k) => k.restored).length);
    expect(s.restored).toBeGreaterThan(0);
    expect(big.hp).toBe(KHOKHLE.bhaari.hp - 6);
  });
  it('endless outbreaks after 10,000 are winnable and the same each time', () => {
    for (const n of [1, 2, 37]) { const l = endlessMission(n); expect(check(l).ok).toBe(true); expect(JSON.stringify(endlessMission(n))).toBe(JSON.stringify(l)); }
  });
});
