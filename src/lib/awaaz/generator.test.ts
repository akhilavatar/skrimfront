import { describe, expect, it } from 'vitest';
import { addPiece, catalog, CHECK_BUDGET, dailyKey, dailyLevel, generateLevel, planFor, rng, WORLD_SIZE } from './generator';
import { LevelBuilder } from './build';
import { solve } from './solver';
import { TEMPLATES, WORLD_DEFS, worldDef } from './worlds';
import { getLevel, levelsAvailable } from './levels';

describe('Awaaz Uchhal — level maker', () => {
  it('each world has 80 pieces, 16 kinds × 5 sizes', () => {
    for (const def of WORLD_DEFS) {
      const c = catalog(def.world);
      expect(c).toHaveLength(80);
      expect(new Set(c.map((p) => p.template)).size).toBe(TEMPLATES.length);
    }
  });

  it('every piece of every world can be finished on its own', () => {
    for (const def of WORLD_DEFS) {
      for (const p of catalog(def.world)) {
        const b = new LevelBuilder(); b.ground(8); addPiece(b, p, worldDef(def.world), rng(5));
        const r = solve(b.done({ id: 1, world: def.world, name: 'piece' }));
        if (!r.ok) throw new Error(`${p.id}: ${r.reason}`);
      }
    }
  }, 120_000);

  it('levels have the right shape: chase every 100th, easy every 10th, harder later in a part', () => {
    expect(planFor(100).chase).toBe(true);
    expect(planFor(1000).chase).toBe(true);
    expect(planFor(1100).chase).toBe(true);
    expect(planFor(30).breather).toBe(true);
    expect(planFor(31).breather).toBe(false);
    expect(planFor(1001)).toEqual({ ...planFor(1001), world: 2, local: 1, part: 0, inPart: 1 });
    expect(planFor(95).difficulty).toBeGreaterThan(planFor(15).difficulty);
    expect(planFor(30).difficulty).toBeLessThan(planFor(29).difficulty);
    expect(planFor(950).difficulty).toBeGreaterThan(planFor(50).difficulty);
  });

  it('a level is always the same', () => {
    for (const n of [6, 137, 999]) expect(JSON.stringify(generateLevel(n).level)).toBe(JSON.stringify(generateLevel(n).level));
    expect(JSON.stringify(generateLevel(140).level)).not.toBe(JSON.stringify(generateLevel(141).level));
  });

  it('the first level of a part shows its new thing', () => {
    const def = worldDef(1);
    // part 3 (levels 301-400) brings rolling tyres
    expect(def.intro.mover).toBe(3);
    expect(getLevel(301).hazards.some((h) => !!h.mover)).toBe(true);
    // part 5 brings the charpai
    expect(getLevel(501).solids.some((s) => !!s.bounce)).toBe(true);
  });

  it(`every level of every world can be finished (checker budget ${CHECK_BUDGET})`, () => {
    const total = levelsAvailable();
    expect(total).toBe(WORLD_DEFS.length * WORLD_SIZE);
    let firstTry = 0, checked = 0;
    for (let n = 6; n <= total; n++) {
      const g = generateLevel(n);
      if (g.seedTries === 0) throw new Error(`level ${n} fell back to a plain level`);
      if (g.seedTries === 1) firstTry++;
      checked++;
    }
    // nearly every level comes out right the first time
    expect(firstTry / checked).toBeGreaterThan(0.95);
  }, 600_000);

  it('the daily run: same level all day for everyone, a new one tomorrow, and finishable', () => {
    const a = dailyLevel('2026-12-24'), b = dailyLevel('2026-12-24'), c = dailyLevel('2026-12-25');
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
    for (const day of ['2026-12-24', '2027-01-01', '2027-03-15']) expect(solve(dailyLevel(day)).ok).toBe(true);
  });

  it('the daily run changes at 6 AM India time', () => {
    // 00:20 UTC = 5:50 AM IST (still yesterday's run); 00:40 UTC = 6:10 AM IST (today's)
    expect(dailyKey(new Date('2026-12-24T00:20:00Z'))).toBe('2026-12-23');
    expect(dailyKey(new Date('2026-12-24T00:40:00Z'))).toBe('2026-12-24');
  });
});
