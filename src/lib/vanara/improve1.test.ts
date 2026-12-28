import { describe, expect, it } from 'vitest';
import { isFirstClear, kingdomsHealed, levelsCleared } from './rewards';
import { tiersFor, unlockedFor } from './weapons';
import { braceletsOf } from './boss';
import { grabRadius, GRAB_R, hookInReach, newState, type Level } from './engine';
import { guessQuality, lighterOf } from './sound';
import { FRUITS, fruitOf } from './fruits';
import { KINGDOMS } from './theme';
import { getLevel } from './levels';
import { TEACH_FLAGS_UNTIL } from './generator';
import { solve } from './solver';

const rec = (...h: number[]) => h.map((x) => ({ highestLevel: x }));

describe('Vanara Veer improvements, round 1', () => {
  it('opening the next kingdom does not hand out upgrades or bracelets', () => {
    // 100 levels of Aranya, then the first level of Gramya (level 1,001)
    const all = rec(100, 1);
    expect(levelsCleared(all)).toBe(101);
    const tiers = tiersFor(levelsCleared(all));
    expect(Object.values(tiers).reduce((a, b) => a + b, 0)).toBe(0);
    expect(braceletsOf(kingdomsHealed(all)).length).toBe(0);
    expect(unlockedFor(levelsCleared(all) + 1).length).toBe(10);
  });
  it('a bracelet comes only with its own kingdom boss', () => {
    expect(braceletsOf(kingdomsHealed(rec(1000, 50)))).toEqual(['pavan']);
    expect(braceletsOf(kingdomsHealed(rec(300, 1000))).length).toBe(1);
    expect(braceletsOf(kingdomsHealed(rec(300, 1000)))[0]).not.toBe('pavan');
  });
  it('first clears are counted per kingdom', () => {
    const all = rec(100, 4);
    expect(isFirstClear(all, 5)).toBe(false);
    expect(isFirstClear(all, 101)).toBe(true);
    expect(isFirstClear(all, 1004)).toBe(false);
    expect(isFirstClear(all, 1005)).toBe(true);
  });
  it('automatic picture starts phones at medium, and the speed check only steps down', () => {
    expect(guessQuality(8, 4, true)).toBe('medium');
    expect(guessQuality(8, 8, false)).toBe('medium');
    expect(guessQuality(8, 8, false, 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0)')).toBe('medium');
    expect(guessQuality(8, 8, false, 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)')).toBe('high');
    expect(guessQuality(8, 8, true, 'Apple GPU')).toBe('medium');
    expect(guessQuality(4, 8, false)).toBe('low');
    expect(lighterOf('high', 'low')).toBe('low');
    expect(lighterOf('medium', 'high')).toBe('medium');
  });
  it('the tail reaches further in the teaching levels, and the glow finds the rope', () => {
    const l3 = getLevel(3);
    expect(grabRadius(l3)).toBeGreaterThan(GRAB_R);
    expect(grabRadius(getLevel(11))).toBe(GRAB_R);
    const s = newState(l3);
    const k = l3.hooks[0];
    s.hero.onGround = false; s.hero.x = k.x - 0.3; s.hero.y = k.y - 1.8;
    expect(hookInReach(s, l3)).toBe(0);
    s.hero.onGround = true;
    expect(hookInReach(s, l3)).toBe(-1);
  });
  it('early Aranya puts a flag before every swing', () => {
    for (let n = 9; n <= TEACH_FLAGS_UNTIL; n++) {
      const lvl: Level = getLevel(n);
      for (const k of lvl.hooks) {
        const before = [lvl.start, ...lvl.checkpoints].filter((c) => c.x <= k.x).map((c) => c.x);
        expect(k.x - Math.max(...before)).toBeLessThan(14);
      }
    }
  });
  it('teaching levels still pass the level checker', () => {
    for (let n = 3; n <= TEACH_FLAGS_UNTIL; n++) expect(solve(getLevel(n), { maxNodes: 6000 }).ok).toBe(true);
  });
  it('every kingdom has its own fruit and a look for the bottom of its gaps', () => {
    expect(new Set(FRUITS.map((f) => f.id)).size).toBe(10);
    expect(fruitOf(1).id).toBe('mango');
    expect(fruitOf(6).id).toBe('coconut');
    expect(fruitOf(5).id).toBe('apricot');
    for (const k of KINGDOMS) expect(['water', 'mist', 'chasm']).toContain(k.pit.kind);
  });
});
