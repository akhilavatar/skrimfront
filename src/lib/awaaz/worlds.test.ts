import { describe, expect, it } from 'vitest';
import { TEMPLATES, WORLD_DEFS } from './worlds';
import { CHASER_SKINS, FINAL_BOSS, HAZARD_SKINS } from './skins';
import { generateLevel, WORLD_SIZE } from './generator';
import { solve } from './solver';
import { CHASER_EMOJI, chaseKey, newThingKey, WORLD_ROWS, worldTagKey } from './worldText';
import { HAZARD_COLORS } from './render2d';
import { TUNES } from './sound';
import { DECOR_KINDS, THEMES } from './theme';

describe('Awaaz Uchhal — worlds', () => {
  it('every world has a look, a tune and its words in 5 languages', () => {
    expect(THEMES.map((t) => t.world)).toEqual(WORLD_DEFS.map((d) => d.world));
    expect(TUNES.length).toBeGreaterThanOrEqual(WORLD_DEFS.length);
    for (const def of WORLD_DEFS) {
      expect(def.world).toBe(WORLD_DEFS.indexOf(def) + 1);
      expect(DECOR_KINDS).toContain(THEMES[def.world - 1].decor);
      const keys = [worldTagKey(def.world), ...def.newThings.map((_, p) => newThingKey(def.world, p))];
      for (const k of keys) {
        const row = WORLD_ROWS[k];
        expect(row, k).toBeTruthy();
        for (const cell of row) expect(cell.trim().length).toBeGreaterThan(0);
      }
      // the English line matches the name the level maker gives the levels
      def.newThings.forEach((name, p) => expect(WORLD_ROWS[newThingKey(def.world, p)][0]).toBe(name));
    }
  });

  it('each part of 100 levels brings something new, and every piece appears by part 9', () => {
    for (const def of WORLD_DEFS) {
      expect(def.newThings).toHaveLength(10);
      for (const t of TEMPLATES) { expect(def.intro[t]).toBeGreaterThanOrEqual(0); expect(def.intro[t]).toBeLessThanOrEqual(9); }
      for (let part = 0; part < 10; part++) {
        const brings = TEMPLATES.some((t) => def.intro[t] === part) || def.fastFrom === part;
        expect(brings, `world ${def.world} part ${part}`).toBe(true);
      }
    }
  });

  it('every obstacle and chaser is drawn, coloured and named', () => {
    for (const s of HAZARD_SKINS) expect(HAZARD_COLORS[s], s).toBeTruthy();
    for (const c of CHASER_SKINS) { expect(CHASER_EMOJI[c], c).toBeTruthy(); expect(chaseKey(c)).toBe(`chase_${c}`); }
    for (const def of WORLD_DEFS) {
      const used = [...def.low, ...def.tall, ...def.mover, ...def.flyer, def.wall];
      for (const s of used) expect(HAZARD_SKINS as readonly string[]).toContain(s);
      expect(def.chasers).toHaveLength(10);
      expect(def.mover.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('the very last level is the final boss: only there, longer than any other chase, and finishable', () => {
    const last = WORLD_DEFS.length * WORLD_SIZE;
    const uses = WORLD_DEFS.flatMap((d) => d.chasers.map((c, p) => ({ c, last: d.world === WORLD_DEFS.length && p === 9 })));
    expect(uses.filter((u) => u.c === FINAL_BOSS)).toEqual([{ c: FINAL_BOSS, last: true }]);
    const boss = generateLevel(last).level;
    expect(boss.chase?.skin).toBe(FINAL_BOSS);
    expect(solve(boss).ok).toBe(true);
    const before = generateLevel(last - 100).level;
    expect(boss.finish).toBeGreaterThan(before.finish);
  });
});
