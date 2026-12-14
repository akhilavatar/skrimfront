import { describe, expect, it } from 'vitest';
import { applyShot, BOMB, colourOf, COLS, EMPTY, ICE, levelConfig, MAX_LEVEL, MAX_ROWS, neighbours, newGame, RAINBOW, rowWidth, STONE } from './engine';
import { playLevel } from './autoPlayer';

describe('Bubble Shooter — 10,000 levels', () => {
  it('a level is always the same board', () => {
    for (const lvl of [1, 77, 4321, 10000]) expect(Array.from(newGame(lvl).grid)).toEqual(Array.from(newGame(lvl, 3).grid));
    expect(Array.from(newGame(5).grid)).not.toEqual(Array.from(newGame(6).grid));
  });

  it('difficulty goes up', () => {
    const a = levelConfig(1), b = levelConfig(1000), c = levelConfig(MAX_LEVEL);
    expect(a.colors).toBeLessThan(b.colors);
    expect(a.rows).toBeLessThan(c.rows);
    expect(a.dropEvery).toBeGreaterThan(c.dropEvery);
    expect(a.stones).toBe(0);
    expect(c.stones).toBeGreaterThan(0);
    expect(levelConfig(30).boss).toBe(true);
    expect(levelConfig(30).shotLimit).toBeGreaterThan(0);
    expect(levelConfig(31).shotLimit).toBe(0);
    expect(levelConfig(50).superBoss).toBe(true);
    // harder than before: 5 rows at the start, up to 12 later
    expect(levelConfig(1).rows).toBe(5);
    expect(levelConfig(12).rows).toBeGreaterThanOrEqual(8);
    expect(levelConfig(9990).rows).toBeGreaterThanOrEqual(11);
    expect(levelConfig(7).bombs).toBe(0);
    expect(levelConfig(29).ice).toBe(0);
    expect(levelConfig(5000).ice).toBeGreaterThan(0);
  });

  it('special bubbles: bomb blasts around it, rainbow matches any colour, ice needs 2 pops', () => {
    // a hand-made board: row 0 = [0, BOMB, 1, ...]
    const s = newGame(1);
    s.grid.fill(EMPTY);
    s.grid[0] = 0; s.grid[1] = BOMB; s.grid[2] = 1; s.grid[3] = 2; s.grid[4] = 2;
    const res = applyShot(s, [1, 1], 2); // lands touching the bomb
    expect(res.bombed).toBeGreaterThanOrEqual(3);
    expect(s.grid[1]).toBe(EMPTY);
    // rainbow joins a pair of reds
    const t = newGame(1); t.grid.fill(EMPTY);
    t.grid[0] = 0; t.grid[1] = RAINBOW; t.grid[5] = 1; t.grid[6] = 1; t.grid[7] = 1;
    const r2 = applyShot(t, [2, 0], 0);
    expect(r2.popped).toBe(3);
    // ice cracks first, pops the second time
    const u = newGame(1); u.grid.fill(EMPTY);
    u.grid[0] = ICE + 0; u.grid[1] = 0; u.grid[5] = 1; u.grid[6] = 1; u.grid[7] = 1;
    const r3 = applyShot(u, [2, 0], 0);
    expect(r3.cracked).toBe(1);
    expect(u.grid[0]).toBe(0);
    expect(colourOf(ICE + 3)).toBe(3);
  });

  it('every one of the 10,000 boards is fair: no walled-in bubbles, every colour clearable', () => {
    for (let lvl = 1; lvl <= MAX_LEVEL; lvl++) {
      const s = newGame(lvl);
      const counts = new Map<number, number>();
      for (let r = 0; r < MAX_ROWS; r++) for (let c = 0; c < rowWidth(r, 0); c++) {
        const v = s.grid[r * COLS + c];
        if (v === EMPTY) continue;
        if (v === STONE) {
          expect(r, `level ${lvl}`).toBeGreaterThanOrEqual(2);
          expect(c > 0 && c < rowWidth(r, 0) - 1, `level ${lvl}`).toBe(true);
          expect(neighbours(c, r, 0).some(([x, y]) => s.grid[y * COLS + x] === STONE), `level ${lvl}`).toBe(false);
        } else if (v === BOMB || v === RAINBOW) expect(r, `level ${lvl}`).toBeGreaterThanOrEqual(1);
        else counts.set(colourOf(v), (counts.get(colourOf(v)) || 0) + 1);
      }
      expect(counts.size, `level ${lvl}`).toBeGreaterThan(0);
      for (const n of counts.values()) expect(n, `level ${lvl}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('tough levels have a tight shot limit but can be won within 10 tries', () => {
    for (const lvl of [10, 20, 100, 250, 1000, 5000, 9990, 10000]) {
      const r = playLevel(lvl, 10);
      expect(r.won, `level ${lvl}`).toBe(true);
      expect(r.shots, `level ${lvl}`).toBeLessThanOrEqual(levelConfig(lvl).shotLimit);
    }
  });

  it('the test player clears a spread of levels', () => {
    for (const lvl of [1, 2, 3, 10, 25, 50, 100, 500, 1000, 2500, 5000, 7500, 9999, 10000]) {
      expect(playLevel(lvl, 8).won, `level ${lvl}`).toBe(true);
    }
  });
});
