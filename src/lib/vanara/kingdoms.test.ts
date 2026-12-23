import { describe, expect, it } from 'vitest';
import { KINGDOM_DEFS, KINGDOMS_BUILT } from './kingdoms';
import { CREATURE_DEFS } from './build';
import { BOSS_BASE, CREATURE_LOOKS, GIANTS, HAZARD_LOOKS } from './lookData';
import { build, KINGDOM_SIZE, makeLevel, PIECES, seedFor } from './generator';
import { SEED_SKIPS } from './seedSkips';
import { solve } from './solver';
import { getLevel, levelsAvailable } from './levels';
import { KINGDOMS } from './theme';
import { newState, step } from './engine';
import { LevelBuilder } from './build';

describe('Vanara Veer kingdoms', () => {
  it('every kingdom built so far has 1,000 levels, in order', () => {
    expect(KINGDOM_DEFS.map((d) => d.kingdom)).toEqual(Array.from({ length: KINGDOMS_BUILT }, (_, i) => i + 1));
    expect(levelsAvailable()).toBe(KINGDOMS_BUILT * KINGDOM_SIZE);
    for (const d of KINGDOM_DEFS) expect(getLevel((d.kingdom - 1) * KINGDOM_SIZE + 500).kingdom).toBe(d.kingdom);
  });

  it("every kingdom's creatures, bosses and hazards have rules and a look", () => {
    for (const d of KINGDOM_DEFS) {
      for (const kind of [d.walker, d.low, d.flyer, d.armored]) {
        expect(CREATURE_DEFS[kind], `rules for ${kind}`).toBeTruthy();
        expect(CREATURE_LOOKS[kind], `look for ${kind}`).toBeTruthy();
      }
      expect(CREATURE_DEFS[d.flyer].fly, `${d.flyer} flies`).toBeTruthy();
      expect(CREATURE_DEFS[d.armored].armored, `${d.armored} has a shell`).toBe(true);
      const [mini, guardian, kingdom] = [d.bosses.mini[0], d.bosses.guardian[0], d.bosses.kingdom[0]];
      expect(BOSS_BASE[mini] ?? GIANTS[mini], mini).toBeTruthy();
      expect(BOSS_BASE[guardian] ?? GIANTS[guardian], guardian).toBeTruthy();
      expect(GIANTS[kingdom] ?? BOSS_BASE[kingdom], kingdom).toBeTruthy();
      expect(HAZARD_LOOKS[d.hazard], d.hazard).toBeTruthy();
      expect(KINGDOMS[d.kingdom - 1].kingdom).toBe(d.kingdom);
    }
  });

  it("each kingdom's own pieces only show up in that kingdom", () => {
    for (const p of PIECES.filter((x) => x.kingdoms)) for (const k of p.kingdoms!) expect(k).toBeLessThanOrEqual(KINGDOMS_BUILT);
    const k2 = Array.from({ length: 30 }, (_, i) => build(1001 + i * 7, seedFor(1001 + i * 7, 0)));
    expect(k2.every((l) => l.solids.every((s) => s.skin !== 'jungle'))).toBe(true);
  });

  it("each kingdom's boss is on its last level, and a sample of each kingdom's levels passes the checker", () => {
    for (const d of KINGDOM_DEFS) {
      const last = d.kingdom * KINGDOM_SIZE;
      expect(makeLevel(last).boss?.name).toBe(d.bosses.kingdom[1]);
      for (let n = (d.kingdom - 1) * KINGDOM_SIZE + 41; n <= last; n += 191) {
        const lvl = build(n, seedFor(n, SEED_SKIPS[n] ?? 0));
        expect(solve(lvl, { maxNodes: 6000 }).ok, `level ${n}`).toBe(true);
      }
    }
  });

  it('quicksand slows Veer down and ice makes him slide', () => {
    const run = (skin: string) => {
      const L = new LevelBuilder(skin, 80).done({ id: 1, kingdom: 4, name: 't' });
      const s = newState(L);
      for (let i = 0; i < 20; i++) step(s, L, { dir: 0, jump: false, attack: false });
      const x0 = s.hero.x;
      for (let i = 0; i < 60; i++) step(s, L, { dir: 1, jump: false, attack: false });
      const ran = s.hero.x - x0;
      for (let i = 0; i < 10; i++) step(s, L, { dir: 0, jump: false, attack: false });
      return { ran, still: Math.abs(s.hero.vx) };
    };
    const sand = run('sand'), quick = run('quicksand'), ice = run('ice');
    expect(quick.ran).toBeLessThan(sand.ran * 0.6);
    expect(ice.still).toBeGreaterThan(sand.still + 1);
  });

  it('the last level of the game is Kaalraksh, the biggest boss', () => {
    if (KINGDOMS_BUILT < 10) return;
    const last = makeLevel(10 * KINGDOM_SIZE);
    expect(last.boss?.name).toBe('Kaalraksh');
    expect(last.boss?.tier).toBe('final');
    expect(makeLevel(9 * KINGDOM_SIZE).boss?.tier).toBe('kingdom');
    expect(levelsAvailable()).toBe(10 * KINGDOM_SIZE);
  });
});
