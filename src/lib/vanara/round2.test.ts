import { describe, expect, it } from 'vitest';
import { continueFrom, HEARTS, newState, starsFor, step, type Input } from './engine';
import { LevelBuilder } from './build';
import { getLevel, HAND_MADE_COUNT } from './levels';
import { solve } from './solver';

const I = (o: Partial<Input>): Input => ({ dir: 0, jump: false, attack: false, ...o });

/** A level with one creature walking towards Veer, close by. */
function oneCreature(kind: string) {
  const b = new LevelBuilder('jungle', 2); b.ground(30).creature(kind, 0.3, 3.4);
  const L = b.done({ id: 1, kingdom: 1, name: kind });
  const c = L.creatures[0]; c.speed = 0; c.x = c.x0; // standing still, facing Veer, just within lathi reach
  return L;
}

describe('Vanara Veer round 2: combat', () => {
  it('a stone beetle shrugs off front hits, but the third hit of a combo cracks it', () => {
    const L = oneCreature('beetle');
    const s = newState(L);
    // wait for it to come close, then single swings far apart (no combo)
    const events: string[] = [];
    for (let i = 0; i < 400 && !s.creatures[0].calmed; i++) { step(s, L, I({ attack: i % 50 < 2 })); events.push(...s.events); s.events.length = 0; }
    expect(events).toContain('clang');
    expect(s.creatures[0].calmed).toBe(false);
    const t = newState(L);
    for (let i = 0; i < 400 && !t.creatures[0].calmed; i++) { step(t, L, I({ attack: i % 23 < 2 })); t.events.length = 0; }
    expect(t.creatures[0].calmed).toBe(true);
  });

  it('the spin hits a creature behind Veer', () => {
    const b = new LevelBuilder('jungle', 10); b.ground(10); const L = b.done({ id: 1, kingdom: 1, name: 's' });
    L.creatures.push({ kind: 'snake', x: 0.2, y: 0, w: 1.3, h: 0.42, x0: 0, x1: 1.6, speed: 0, hp: 1 });
    const s = newState(L);
    for (let i = 0; i < 5; i++) step(s, L, I({}));
    s.hero.x = 1.9; s.hero.facing = 1; // creature is behind
    step(s, L, I({ special: true }));
    for (let i = 0; i < 20; i++) step(s, L, I({}));
    expect(s.creatures[0].calmed).toBe(true);
  });

  it('a hornet can be calmed by jumping and swinging in the air', () => {
    const L = oneCreature('hornet');
    let calmed = false;
    for (const at of [4, 8, 12, 16, 20, 24, 30, 40, 50, 60]) {
      const s = newState(L);
      for (let i = 0; i < at; i++) step(s, L, I({}));
      for (let i = 0; i < 40; i++) step(s, L, I({ jump: true, attack: i === 9 || i === 10 }));
      if (s.creatures[0].calmed) { calmed = true; break; }
    }
    expect(calmed).toBe(true);
  });

  it('a dash in the air reaches further than a double jump', () => {
    const far = (dash: boolean) => {
      const b = new LevelBuilder('jungle', 200); const L = b.done({ id: 1, kingdom: 1, name: 'd' });
      L.solids[0].w = 6; // the ground ends at 6
      const s = newState(L);
      let t0 = -1;
      for (let i = 0; i < 400; i++) {
        if (t0 < 0 && s.hero.x > 5.3) t0 = i;
        const k = t0 < 0 ? -1 : i - t0;
        step(s, L, I({ dir: 1, jump: k >= 0 && (k < 18 || k >= 20), dash: dash && k >= 34 && k < 36 }));
        if (s.hero.y < 0) break;
      }
      return s.hero.x;
    };
    expect(far(true)).toBeGreaterThan(far(false) + 1);
  });

  it('carrying on from a flag refills hearts and gives 2 stars at most (the fruit star still counts)', () => {
    const b = new LevelBuilder('jungle', 6); b.ground(6).checkpoint(2).ground(10); const L = b.done({ id: 1, kingdom: 1, name: 'c' });
    const s = newState(L);
    for (let i = 0; i < 60; i++) step(s, L, I({ dir: 1 }));
    s.hearts = 0; s.status = 'lost';
    const c = continueFrom(s);
    expect(c.hearts).toBe(HEARTS); expect(c.status).toBe('playing'); expect(Math.abs(c.hero.x - s.checkpoint.x)).toBeLessThan(0.1);
    for (let i = 0; i < 600 && c.status === 'playing'; i++) step(c, L, I({ dir: 1 }));
    expect(c.status).toBe('won');
    expect(starsFor(c, L)).toBe(2); // no fruit in this little level, so the fruit star is met
  });

  it('all hand-made levels, the new ones included, pass the checker (no dash, no spin)', () => {
    expect(HAND_MADE_COUNT).toBeGreaterThanOrEqual(8);
    for (let n = 1; n <= HAND_MADE_COUNT; n++) {
      const r = solve(getLevel(n));
      expect(r.ok, `level ${n}`).toBe(true);
      expect(r.inputs.some((x) => x.dash || x.special)).toBe(false);
    }
  });
});
