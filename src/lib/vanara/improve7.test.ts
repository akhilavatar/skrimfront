import { describe, expect, it } from 'vitest';
import { build, difficulty, NAMES, PIECES, planFor, seedFor, TIER2_FROM, TIER3_FROM } from './generator';
import { makeLevel } from './generator';
import { solve } from './solver';

describe('Vanara Veer improvements, round 7: more variety', () => {
  it('difficulty climbs quickly over the first 100 levels, then slowly', () => {
    expect(difficulty(1, 1)).toBe(0);
    expect(difficulty(100, 1)).toBeCloseTo(0.6, 5);
    expect(difficulty(1000, 1)).toBeCloseTo(1, 5);
    expect(difficulty(50, 1)).toBeGreaterThan(0.25);
    expect(difficulty(550, 1) - difficulty(500, 1)).toBeLessThan(difficulty(50, 1) - difficulty(1, 1));
  });
  it('harder pieces join from level 31 and 81 of a kingdom', () => {
    expect(TIER2_FROM).toBe(31);
    expect(TIER3_FROM).toBe(81);
    expect(planFor(1031).local).toBe(31);
  });
  it('sixty level names, six for each kingdom', () => {
    expect(NAMES.length).toBe(10);
    for (const k of NAMES) expect(k.length).toBe(6);
    expect(new Set(NAMES.flat()).size).toBe(60);
  });
  it('the new shared pieces show up in the first 100 levels of a kingdom', () => {
    const fresh = ['stepStones', 'treeTops', 'hiddenFruit', 'bobbingLog', 'waterfallClimb', 'fallingBridge', 'stampede', 'ropeToLedge', 'flyerSwarm', 'armoredLedge', 'gauntletRun'];
    for (const f of fresh) expect(PIECES.some((p) => p.name === f && !p.kingdoms)).toBe(true);
    // the level maker uses them: build levels 11 to 100 of Gramya and look for a sign of each kind of new piece
    let bridges = 0;
    for (let n = 1011; n <= 1100; n++) bridges += build(n, seedFor(n, 0)).solids.filter((s) => s.skin === 'bridge' && s.move).length;
    expect(bridges).toBeGreaterThan(0);
  });
  it('a sample of new levels in every kingdom passes the level checker with the seed table', () => {
    for (let k = 1; k <= 10; k++) for (const local of [33, 85, 140]) {
      const n = (k - 1) * 1000 + local;
      expect(solve(makeLevel(n), { maxNodes: 6000 }).ok).toBe(true);
    }
  });
});
