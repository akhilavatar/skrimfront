import { describe, expect, it } from 'vitest';
import { addPiece, catalog, CHECK_BUDGET, checkStretches, dailyKey, dailyLevel, generateLevel, lengthFor, makeLevel, planFor, rng, SEED_TRIES, WORLD_SIZE } from './generator';
import { SEED_SKIP_LIST } from './seedSkips';
import { replay as replayInputs } from './solver';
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

  it(`every stretch of every level can be finished (checker budget ${CHECK_BUDGET})`, () => {
    const total = levelsAvailable();
    expect(total).toBe(WORLD_DEFS.length * WORLD_SIZE);
    let firstTry = 0, checked = 0;
    const want: string[] = [];
    for (let n = 6; n <= total; n++) {
      checkStretches(n).forEach((t, k) => {
        if (t >= SEED_TRIES) throw new Error(`level ${n} stretch ${k} fell back to a plain stretch`);
        if (t === 0) firstTry++; else want.push(`${n}.${k}:${t}`);
        checked++;
      });
    }
    // the game builds levels straight from the seed table (no checker on the phone), so it must match
    const have = SEED_SKIP_LIST.split(',').map((e) => e.trim()).filter(Boolean);
    if (want.join(',') !== have.join(',')) throw new Error(`seedSkips.ts is out of date. New list:\n${want.join(',')}`);
    // nearly every stretch comes out right the first time (about 95%; the hardest late parts a little less)
    expect(firstTry / checked).toBeGreaterThan(0.9);
  }, 1_800_000);

  it('the game builds each level instantly from the seed table, the same as the checked level', () => {
    for (const n of [6, 137, 999, 1100, 2500, 4001, levelsAvailable()]) expect(JSON.stringify(makeLevel(n))).toBe(JSON.stringify(generateLevel(n).level));
    const listed = SEED_SKIP_LIST.split(',').map((e) => Number(e.split('.')[0])).filter((n) => n > 0).slice(0, 12);
    for (const n of listed) expect(JSON.stringify(makeLevel(n))).toBe(JSON.stringify(generateLevel(n).level));
    expect(JSON.stringify(getLevel(1337))).toBe(JSON.stringify(generateLevel(1337).level));
  });

  it('the daily run: same level all day for everyone, a new one tomorrow, about 3 minutes with rest spots', () => {
    const a = dailyLevel('2026-12-24'), b = dailyLevel('2026-12-24'), c = dailyLevel('2026-12-25');
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
    expect(a.rests).toHaveLength(3);
    expect((a.finish - a.start.x) / 6).toBeGreaterThan(100);
  });

  it('the daily run changes at 6 AM India time', () => {
    // 00:20 UTC = 5:50 AM IST (still yesterday's run); 00:40 UTC = 6:10 AM IST (today's)
    expect(dailyKey(new Date('2026-12-24T00:20:00Z'))).toBe('2026-12-23');
    expect(dailyKey(new Date('2026-12-24T00:40:00Z'))).toBe('2026-12-24');
  });
});

describe('Awaaz Uchhal — long levels (round 3 of the improvements)', () => {
  it('levels grow from about 1 minute (level 6) to 3 minutes (level 20), then 55 to 80 pieces', () => {
    expect(lengthFor(6).pieces).toBe(20);
    expect(lengthFor(20).pieces).toBe(55);
    expect(lengthFor(101).pieces).toBeGreaterThanOrEqual(55);
    expect(lengthFor(199).pieces).toBeLessThanOrEqual(80);
    expect(lengthFor(199).pieces).toBeGreaterThan(lengthFor(121).pieces);
    expect(lengthFor(130).pieces).toBeLessThan(lengthFor(129).pieces); // a breather is shorter
    for (const n of [6, 20, 150, 999, 4321]) {
      const lp = lengthFor(n);
      expect(lp.stretches.reduce((x, y) => x + y, 0)).toBe(lp.pieces);
      expect(lp.stretches.length).toBeGreaterThanOrEqual(2);
      expect(lp.stretches.length).toBeLessThanOrEqual(6);
    }
  });
  it('a rest spot between every two stretches; every 100th level is a journey with chase stretches', () => {
    const lvl = getLevel(150);
    expect(lvl.rests).toHaveLength(lengthFor(150).stretches.length - 1);
    const journey = getLevel(200);
    expect(journey.chase?.zones).toHaveLength(2);
    expect(getLevel(levelsAvailable()).chase?.zones).toHaveLength(3);
    // rest spots have nothing to jump over
    for (const r of lvl.rests ?? []) for (const h of lvl.hazards) expect(h.x + h.w <= r.x0 || h.x >= r.x1).toBe(true);
  });
  it('a long level can be finished end to end by the checker, rest spots included', () => {
    const lvl = getLevel(25);
    const r = solve(lvl, { maxNodes: 400_000 });
    expect(r.ok).toBe(true);
    const s = replayInputs(lvl, r.inputs);
    expect(s.status).toBe('won');
    expect(s.restIndex).toBe((lvl.rests?.length ?? 0) - 1);
  });
});
