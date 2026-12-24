import { describe, expect, it } from 'vitest';
import { check } from './checker';
import { getLevel, levelsAvailable } from './levels';
import { makeRaw } from './maker';
import { SEED_SKIPS } from './seedSkips';
import { ARENAS, arenaTheme } from './theme';
import { perfectAim, resolveShot, windAt, type LevelDef } from './sim';

describe('Swayamvar Teer arenas', () => {
  it('each arena made so far has 1,000 levels and all of them pass the checker', () => {
    expect(levelsAvailable()).toBe(ARENAS.length * 1000);
    const bad: number[] = [];
    for (let a = 2; a <= ARENAS.length; a++) for (let l = 1; l <= 1000; l++) { const n = (a - 1) * 1000 + l; if (!check(getLevel(n)).ok) bad.push(n); }
    expect(bad).toEqual([]);
  });

  it('the seed table only lists levels whose first seed really fails', () => {
    for (const id of Object.keys(SEED_SKIPS).map(Number)) {
      const a = Math.ceil(id / 1000), l = id - (a - 1) * 1000;
      expect(check(makeRaw(a, l, 1)).ok).toBe(false);
    }
  });

  it('each arena keeps its own weather: arena 1 is unchanged, the monsoon terrace ripples more', () => {
    expect(arenaTheme(1).rules).toEqual({ wind: 1, gust: 0, ripple: 0, draw: 1 });
    expect(getLevel(3500).ripple).toBeGreaterThan(getLevel(500).ripple);
    expect(getLevel(2500).arena).toBe(3);
    // desert: gusts; snow: still air and cold hands; festival: gusts
    expect(getLevel(4500).gust).toBe(0.6);
    expect(getLevel(5500).wind).toEqual({ x: 0, y: 0 });
    expect(arenaTheme(6).rules.draw).toBeGreaterThan(1);
    expect(getLevel(6500).gust).toBe(0.3);
    // the lake rocks the bowl; the contest hall is the hardest place
    expect(arenaTheme(8).fx.rock).toBeGreaterThan(0);
    expect(getLevel(9500).gust).toBe(0.4);
    expect(getLevel(10000).kind).toBe('boss');
  });

  it('all 10 arenas are there, so the game ends at level 10,000', () => {
    expect(ARENAS.length).toBe(10);
    expect(levelsAvailable()).toBe(10000);
  });

  it('gusting wind comes and goes, and the perfect aim allows for it at the moment of the shot', () => {
    const l: LevelDef = { id: 1, arena: 1, seed: 3, fish: [{ radius: 0.5, start: 0, length: 0.3, motion: { kind: 'steady', speed: 0.5 } }], flight: 0.45, wind: { x: 0.15, y: 0 }, gust: 0.8, ripple: 0, arrows: 3, time: 60, kind: 'normal' };
    const speeds = [0, 1, 2, 3, 4].map((t) => windAt(l, t).x);
    expect(Math.max(...speeds) - Math.min(...speeds)).toBeGreaterThan(0.1);
    for (const t of [1, 2.5, 4]) expect(resolveShot(l, { aim: perfectAim(l, t), at: t }).hit).toBe('eye');
  });
});
