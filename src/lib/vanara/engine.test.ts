import { describe, expect, it } from 'vitest';
import { HEARTS, newState, step, type Input, type Level } from './engine';
import { LevelBuilder } from './build';
import { getLevel, HAND_MADE_COUNT } from './levels';
import { replay, solve } from './solver';

const R: Input = { dir: 1, jump: false, attack: false };
const flat = (len = 200) => new LevelBuilder('jungle', len).done({ id: 0, kingdom: 1, name: 'flat' });

function airborne(level: Level, gen: (i: number) => Input) {
  const s = newState(level);
  for (let i = 0; i < 30; i++) step(s, level, R);
  const x0 = s.hero.x; let top = 0, left = false;
  for (let i = 0; i < 400; i++) { step(s, level, gen(i)); top = Math.max(top, s.hero.y); if (!s.hero.onGround) left = true; if (left && s.hero.onGround) break; }
  return { dist: s.hero.x - x0, top };
}

describe('Vanara Veer rules', () => {
  it('a full jump is about 2 high; a tap is lower; a double jump goes higher and further', () => {
    const L = flat();
    const tap = airborne(L, (i) => ({ dir: 1, jump: i < 2, attack: false }));
    const full = airborne(L, () => ({ dir: 1, jump: true, attack: false }));
    const dbl = airborne(L, (i) => ({ dir: 1, jump: i < 20 || i >= 22, attack: false }));
    expect(full.top).toBeGreaterThan(1.8); expect(full.top).toBeLessThan(2.3);
    expect(tap.top).toBeLessThan(full.top * 0.5);
    expect(dbl.top).toBeGreaterThan(3); expect(dbl.dist).toBeGreaterThan(full.dist + 2);
  });

  it('only two jumps in the air', () => {
    const L = flat(); const s = newState(L);
    for (let i = 0; i < 10; i++) step(s, L, R);
    for (let i = 0; i < 30; i++) step(s, L, { dir: 1, jump: i % 8 < 4, attack: false });
    expect(s.jumps).toBe(2);
  });

  it('a gap too wide to jump can be crossed by swinging from a rope', () => {
    const b = new LevelBuilder('jungle', 8); b.gap(12).ground(6);
    expect(solve(b.done({ id: 1, kingdom: 1, name: 'g' })).ok).toBe(false);
    const c = new LevelBuilder('jungle', 8); c.hook(1.8, 4.2).gap(12).ground(6);
    const r = solve(c.done({ id: 1, kingdom: 1, name: 'g' }));
    expect(r.ok).toBe(true);
  });

  it('touching an angry boar costs a heart; two lathi hits calm it and it stops hurting', () => {
    const b = new LevelBuilder('jungle', 4); b.ground(20).creature('boar', 3, 5); const L = b.done({ id: 1, kingdom: 1, name: 'b' });
    const s = newState(L);
    for (let i = 0; i < 120 && s.hits === 0; i++) step(s, L, R);
    expect(s.hits).toBe(1); expect(s.hearts).toBe(HEARTS - 1);
    const t = newState(L);
    // walk up to it, stop just short, and keep swinging
    for (let i = 0; i < 600 && !t.creatures[0].calmed; i++) {
      const gap = t.creatures[0].x - (t.hero.x + 0.6);
      step(t, L, { dir: gap > 0.5 ? 1 : 0, jump: false, attack: i % 24 < 2 });
    }
    expect(t.creatures[0].calmed).toBe(true);
    expect(t.calmedCount).toBe(1);
    const hitsBefore = t.hits;
    for (let i = 0; i < 200; i++) step(t, L, R);
    expect(t.hits).toBe(hitsBefore);
  });

  it('falling costs a heart and puts Veer back at the last checkpoint', () => {
    const b = new LevelBuilder('jungle', 6); b.checkpoint(3).gap(20).ground(5); const L = b.done({ id: 1, kingdom: 1, name: 'f' });
    const s = newState(L);
    for (let i = 0; i < 300 && s.falls === 0; i++) step(s, L, R);
    expect(s.falls).toBe(1);
    expect(s.hero.x).toBeLessThan(6);
  });

  it('jamun fruit heals a heart; ringing the bell wins', () => {
    const b = new LevelBuilder('jungle', 4); b.ground(10).thorns(2, 1).fruit(6); const L = b.done({ id: 1, kingdom: 1, name: 'w' });
    const s = newState(L);
    for (let i = 0; i < 600 && s.status === 'playing'; i++) step(s, L, R);
    expect(s.hits).toBe(1); expect(s.jamunCount).toBe(1); expect(s.hearts).toBe(HEARTS);
    expect(s.status).toBe('won');
  });

  it('every hand-made level can be finished without losing a heart, using only the lathi', () => {
    for (let n = 1; n <= HAND_MADE_COUNT; n++) {
      const L = getLevel(n);
      const r = solve(L);
      expect(r.ok, `level ${n}`).toBe(true);
      expect(replay(L, r.inputs).status).toBe('won');
    }
  });
});
