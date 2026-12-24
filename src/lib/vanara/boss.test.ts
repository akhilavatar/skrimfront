import { describe, expect, it } from 'vitest';
import { newState, step, type Input } from './engine';
import { LevelBuilder } from './build';
import { braceletsFor, BRACELETS } from './boss';
import { build, seedFor } from './generator';
import { replay, solve } from './solver';

const I = (o: Partial<Input>): Input => ({ dir: 0, jump: false, attack: false, ...o });
const arenaLevel = (tier: 'mini' | 'guardian' | 'kingdom') => { const b = new LevelBuilder('jungle', 6); b.arena('kantaRaja', 'Kaanta Raja', tier); return b.done({ id: 10, kingdom: 1, name: 'boss' }); };

describe('Vanara Veer bosses', () => {
  it('every 10th level has a boss arena: mini, guardian every 100th, the kingdom boss on level 1,000', () => {
    expect(build(30, seedFor(30, 0)).boss?.tier).toBe('mini');
    expect(build(300, seedFor(300, 0)).boss?.tier).toBe('guardian');
    expect(build(1000, seedFor(1000, 0)).boss?.name).toBe('Van Rakshak');
    expect(build(31, seedFor(31, 0)).boss).toBe(undefined);
  });

  it("the gate can't be reached until the boss is calmed", () => {
    const L = arenaLevel('mini');
    const s = newState(L);
    for (let i = 0; i < 1500 && s.status === 'playing'; i++) step(s, L, I({ dir: 1, jump: i % 40 < 20 }));
    expect(s.status).not.toBe('won');
  });

  it('hits only count while the boss is dizzy', () => {
    const L = arenaLevel('mini');
    const s = newState(L);
    s.hero.x = L.boss!.x - 1.2; s.hero.y = L.boss!.y;
    s.boss!.phase = 'walk'; s.boss!.phaseT = 0;
    step(s, L, I({ attack: true }));
    for (let i = 0; i < 10; i++) step(s, L, I({}));
    expect(s.boss!.hp).toBe(L.boss!.hp);
    s.boss!.phase = 'dizzy'; s.boss!.phaseT = 0; s.hero.attackCd = 0;
    step(s, L, I({ attack: false })); step(s, L, I({ attack: true }));
    for (let i = 0; i < 10; i++) step(s, L, I({}));
    expect(s.boss!.hp).toBe(L.boss!.hp - 1);
  });

  it('the checker beats each kind of boss with the lathi, and the arena stone crumbles', () => {
    for (const tier of ['mini', 'guardian', 'kingdom'] as const) {
      const L = arenaLevel(tier);
      const r = solve(L, { maxNodes: 8000 });
      expect(r.ok, tier).toBe(true);
      const s = replay(L, r.inputs);
      expect(s.boss!.phase).toBe('calm');
      expect(s.broken).toContain(L.boss!.lock);
    }
  });

  it('a bracelet is earned for each kingdom boss; the wind power pushes and calms creatures ahead', () => {
    expect(braceletsFor(999)).toEqual([]);
    expect(braceletsFor(1000)).toEqual(['pavan']);
    expect(braceletsFor(3500).length).toBe(3);
    expect(BRACELETS.length).toBe(10);
    const b = new LevelBuilder('jungle', 2); b.ground(20); const L = b.done({ id: 1, kingdom: 2, name: 'p' });
    L.creatures.push({ kind: 'hornet', x: 4, y: 0.5, w: 0.75, h: 0.6, x0: 4, x1: 5, speed: 0, hp: 1 });
    const s = newState(L, { bracelets: ['pavan'] });
    step(s, L, I({ power: true }));
    expect(s.creatures[0].calmed).toBe(true);
    expect(s.powerCd).toBeGreaterThan(0);
  });
});
