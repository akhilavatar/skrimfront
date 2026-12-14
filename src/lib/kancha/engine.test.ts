import { describe, expect, it } from 'vitest';
import { CIRCLE, EDGE, H, levelConfig, LINE_Y, MAX_LEVEL, modeFor, newGame, PIT, shoot, simulate, striker, tick, W, type State } from './engine';
import { themeFor } from './theme';

const clearBoard = (s: State) => { s.marbles = [s.marbles[0]]; s.stones = []; s.blocks = []; s.puddles = []; s.dangers = []; };

describe('Kancha levels', () => {
  it('every level is valid: golis inside the ground, never on top of each other, in the right place for the mode', () => {
    for (let L = 1; L <= MAX_LEVEL; L += 97) {
      const s = newGame(L), c = s.cfg;
      const t = s.marbles.filter((m) => m.kind !== 'striker');
      expect(t.length, `level ${L}`).toBe(c.targets + (c.mode === 'king' ? 1 : 0));
      for (let i = 0; i < s.marbles.length; i++) {
        const a = s.marbles[i];
        expect(a.x > EDGE + a.r && a.x < W - EDGE - a.r && a.y > EDGE + a.r && a.y < H - EDGE - a.r, `level ${L} goli ${i} in the ground`).toBe(true);
        for (let j = i + 1; j < s.marbles.length; j++) expect(Math.hypot(a.x - s.marbles[j].x, a.y - s.marbles[j].y), `level ${L}`).toBeGreaterThan(a.r + s.marbles[j].r);
        for (const st of s.stones) expect(Math.hypot(a.x - st.x, a.y - st.y)).toBeGreaterThan(a.r + st.r);
      }
      if (c.mode !== 'pit') for (const m of t) expect(Math.hypot(m.x - CIRCLE.x, m.y - CIRCLE.y), `level ${L}`).toBeLessThan(CIRCLE.r);
      else for (const m of t) expect(Math.hypot(m.x - PIT.x, m.y - PIT.y)).toBeGreaterThan(PIT.r + m.r);
      expect(striker(s).y).toBe(LINE_Y);
      expect(c.shots).toBeGreaterThanOrEqual(c.mode === 'pit' ? c.need : 1);
    }
  });
  it('gets harder: tough/extra tough/breather levels, more golis and obstacles later', () => {
    expect(levelConfig(10).tough).toBe(true);
    expect(levelConfig(50).superTough).toBe(true);
    expect(levelConfig(15).breather).toBe(true);
    expect(levelConfig(1).stones + levelConfig(1).blocks + levelConfig(1).dangers).toBe(0);
    expect(levelConfig(9991).targets).toBeGreaterThan(levelConfig(1).targets);
    expect(modeFor(1)).toBe('circle'); expect(modeFor(6)).toBe('pit'); expect(modeFor(11)).toBe('king');
    const modes = new Set(Array.from({ length: 300 }, (_, i) => modeFor(i + 21)));
    expect(modes.size).toBe(3);
  });
  it('the same level always looks and plays the same', () => {
    const a = newGame(777), b = newGame(777);
    expect(a.marbles).toEqual(b.marbles);
    shoot(a, -1.4, 0.8); shoot(b, -1.4, 0.8);
    simulate(a); simulate(b);
    expect(a.marbles.map((m) => [m.x, m.y, m.gone])).toEqual(b.marbles.map((m) => [m.x, m.y, m.gone]));
  });
  it('every level has a place in India', () => {
    for (let L = 1; L <= 2000; L += 13) expect(themeFor(L).label).toMatch(/^📍 .+, .+$/);
    expect(themeFor(1).place).toBe('village');
  });
});

describe('Kancha physics', () => {
  it('a full-power shot never jumps over a goli', () => {
    const s = newGame(6); clearBoard(s); s.cfg = { ...s.cfg, mode: 'pit', need: 3, shots: 5 };
    s.marbles.push({ id: 1, x: 200, y: LINE_Y - 60, vx: 0, vy: 0, r: 11, kind: 'target', gone: false, colour: 0 });
    striker(s).x = 200;
    shoot(s, -Math.PI / 2, 1);
    for (let i = 0; i < 10; i++) tick(s);
    expect(Math.hypot(s.marbles[1].vx, s.marbles[1].vy) + Math.abs(s.marbles[1].y - (LINE_Y - 60))).toBeGreaterThan(10);
  });
  it('golis slow down and stop; you shoot again from where yours stopped', () => {
    const s = newGame(6); clearBoard(s); s.cfg = { ...s.cfg, mode: 'pit', need: 5, shots: 9 };
    striker(s).x = 100;
    shoot(s, -Math.PI / 2, 0.4);
    simulate(s);
    expect(s.phase).toBe('aim');
    expect(striker(s).y).toBeLessThan(LINE_Y - 40);
    expect(striker(s).x).toBeCloseTo(100, 0);
  });
  it('circle: a goli knocked over the line scores; a striker stopping inside the circle goes back to the line', () => {
    const s = newGame(1); clearBoard(s); s.cfg = { ...s.cfg, mode: 'circle', shots: 5 };
    s.marbles.push({ id: 1, x: 200, y: CIRCLE.y + 60, vx: 0, vy: 0, r: 11, kind: 'target', gone: false, colour: 0 });
    s.marbles.push({ id: 2, x: 120, y: CIRCLE.y, vx: 0, vy: 0, r: 11, kind: 'target', gone: false, colour: 1 });
    striker(s).x = 200;
    shoot(s, -Math.PI / 2, 0.75);
    simulate(s);
    expect(s.marbles[1].gone).toBe(true);
    expect(s.outCount).toBe(1);
    expect(s.score).toBeGreaterThan(0);
    expect(striker(s).y === LINE_Y || Math.hypot(striker(s).x - CIRCLE.x, striker(s).y - CIRCLE.y) > CIRCLE.r).toBe(true);
  });
  it('pit: a gentle goli drops in, a fast one rolls over', () => {
    const gentle = newGame(6); clearBoard(gentle); gentle.cfg = { ...gentle.cfg, mode: 'pit', need: 1, shots: 3 };
    const st = striker(gentle); st.x = PIT.x; st.y = PIT.y + 120;
    gentle.marbles.push({ id: 1, x: PIT.x, y: PIT.y + 40, vx: 0, vy: 0, r: 11, kind: 'target', gone: false, colour: 0 });
    shoot(gentle, -Math.PI / 2, 0.3); simulate(gentle);
    expect(gentle.potted).toBe(1); expect(gentle.phase).toBe('won');
    const fast = newGame(6); clearBoard(fast); fast.cfg = { ...fast.cfg, mode: 'pit', need: 1, shots: 3 };
    const sf = striker(fast); sf.x = PIT.x; sf.y = PIT.y + 120;
    fast.marbles.push({ id: 1, x: PIT.x, y: PIT.y + 40, vx: 0, vy: 0, r: 11, kind: 'target', gone: false, colour: 0 });
    shoot(fast, -Math.PI / 2, 1);
    for (let i = 0; i < 8; i++) tick(fast); // it races over the hole (it may drop in later after bouncing off the wall)
    expect(fast.marbles[1].y).toBeLessThan(PIT.y - PIT.r);
    expect(fast.potted).toBe(0);
  });
  it('raja: touching another goli first is a foul and costs an extra shot', () => {
    const s = newGame(11); clearBoard(s); s.cfg = { ...s.cfg, mode: 'king', shots: 6 };
    s.marbles.push({ id: 1, x: 200, y: CIRCLE.y, vx: 0, vy: 0, r: 13.5, kind: 'king', gone: false, colour: 0 });
    s.marbles.push({ id: 2, x: 200, y: CIRCLE.y + 80, vx: 0, vy: 0, r: 11, kind: 'target', gone: false, colour: 1 });
    striker(s).x = 200;
    shoot(s, -Math.PI / 2, 0.35); simulate(s);
    expect(s.fouls).toBe(1);
    expect(s.shotsUsed).toBe(2);
  });
  it('a level never scores near the server limit', () => {
    const c = levelConfig(9950);
    expect(c.targets * 150 + c.shots * 150 + 300 + 15 * 75).toBeLessThan(20_000);
  });
});
