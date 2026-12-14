import { describe, expect, it } from 'vitest';
import { aimToDrag, dodge, dragToAim, FIELD, levelConfig, MAX_LEVEL, newGame, nextStone, release, stoneSize, tapStone, tick, type State } from './engine';
import { bestShot, playLevel } from './autoPlayer';
import { placeFor, themeFor } from './theme';

/** Throw well, then wait until the stones have scattered. */
function toRebuild(level: number): State {
  const s = newGame(level, 0);
  for (let guard = 0; s.phase !== 'rebuild' && guard < 5000; guard++) {
    if (s.phase === 'aim') { const b = bestShot(s.cfg, s.t); if (b) release(s, b.dx, b.dy); }
    tick(s);
  }
  return s;
}

describe('Lagori — 10,000 levels', () => {
  it('difficulty goes up', () => {
    const a = levelConfig(1), b = levelConfig(MAX_LEVEL - 1);
    expect(a.stones).toBe(7); // real Lagori: 7 stones from level 1
    expect(b.stones).toBeGreaterThan(a.stones);
    expect(a.slideAmp).toBe(0);
    expect(b.slideAmp).toBeGreaterThan(0);
    expect(a.obstacle).toBeNull();
    expect(a.wind).toBe(0);
    expect(a.hint).toBe(true);
    expect(b.hint).toBe(false);
    expect(b.rebuildTicks / b.stones).toBeLessThan(a.rebuildTicks / a.stones);
    expect(b.flight).toBeLessThan(a.flight);
    expect(b.lives).toBeLessThan(a.lives);
    expect(levelConfig(30).tough).toBe(true);
    expect(levelConfig(30).balls).toBe(2);
    expect(levelConfig(50).superTough).toBe(true);
    expect(levelConfig(25).breather).toBe(true);
  });

  it('stones always get smaller, so "biggest first" is always clear', () => {
    for (let lvl = 1; lvl <= MAX_LEVEL; lvl += 7) {
      const cfg = levelConfig(lvl);
      for (let i = 1; i < cfg.stones; i++) expect(stoneSize(cfg, i).w, `level ${lvl}`).toBeLessThan(stoneSize(cfg, i - 1).w);
    }
  });

  it('every level has a throw that knocks the stack down', () => {
    for (let lvl = 1; lvl <= MAX_LEVEL; lvl += 37) expect(bestShot(levelConfig(lvl), 60), `level ${lvl}`).not.toBeNull();
  }, 60_000);

  it('a hit scatters every stone onto the field, none on top of another', () => {
    for (const lvl of [1, 99, 1000, 9999]) {
      const s = toRebuild(lvl);
      expect(s.phase).toBe('rebuild');
      for (const st of s.stones) {
        expect(st.placed).toBe(false);
        expect(st.x - st.w / 2).toBeGreaterThanOrEqual(FIELD.x0 - 1);
        expect(st.x + st.w / 2).toBeLessThanOrEqual(FIELD.x1 + 1);
      }
      for (const a of s.stones) for (const b of s.stones) {
        if (a.id >= b.id) continue;
        const apart = Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2;
        expect(apart, `level ${lvl}`).toBe(true);
      }
    }
  });

  it('rebuild: biggest first; a wrong stone costs a second', () => {
    const s = toRebuild(1);
    const t0 = s.timeLeft;
    expect(tapStone(s, 3)).toBe('wrong');
    expect(s.timeLeft).toBe(t0 - 60);
    for (let i = 0; i < s.cfg.stones; i++) expect(tapStone(s, nextStone(s))).toBe('placed');
    expect(s.phase).toBe('won');
  });

  it('the fielder hits you unless you dodge in time', () => {
    const s = toRebuild(300); // 1 life
    while (!s.throws.length && s.phase === 'rebuild') tick(s);
    const th = s.throws[0];
    while (s.t < th.arrive - 5) tick(s);
    dodge(s);
    while (!th.done) tick(s);
    expect(th.result).toBe('dodged');
    expect(s.phase).toBe('rebuild');
    // no dodge on the next throw: OUT
    while (s.phase === 'rebuild') tick(s);
    expect(s.phase).toBe('lost');
    expect(s.cause).toBe('out');
  });

  it('keyboard / 3D aim (angle + power) turns into the same throw as a drag', () => {
    for (const [a, p] of [[10, 0.3], [45, 0.8], [70, 1]]) {
      const d = aimToDrag(a, p), back = dragToAim(d.dx, d.dy);
      expect(back.angle).toBeCloseTo(a, 5);
      expect(back.power).toBeCloseTo(p, 5);
    }
    const s = newGame(1);
    const d = aimToDrag(45, 0.8);
    expect(release(s, d.dx, d.dy)).toBe(true);
    expect(s.ball.vy).toBeLessThan(0); // goes up
  });

  it('missing with every ball loses the level', () => {
    const s = newGame(1);
    for (let k = 0; k < s.cfg.balls; k++) {
      expect(release(s, -12, 22)).toBe(true); // a weak lob: lands short of the stack
      while (s.phase === 'throw') tick(s);
    }
    expect(s.phase).toBe('lost');
    expect(s.cause).toBe('balls');
  });

  it('a human-like test player clears a spread of levels, tough ones included', () => {
    for (const lvl of [1, 10, 15, 20, 50, 100, 500, 1000, 5000, 9990, 10000]) expect(playLevel(lvl, 10).won, `level ${lvl}`).toBe(true);
  }, 60_000);

  it('every level has its own look, and the place changes every 10 levels', () => {
    expect(themeFor(7)).toEqual(themeFor(7));
    for (let lvl = 11; lvl <= MAX_LEVEL; lvl += 10) expect(placeFor(lvl), `level ${lvl}`).not.toBe(placeFor(lvl - 10));
    const looks = new Set(Array.from({ length: 50 }, (_, i) => JSON.stringify(themeFor(i + 1))));
    expect(looks.size).toBe(50);
  });
});
