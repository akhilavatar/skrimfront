import { describe, expect, it } from 'vitest';
import { buildBoard, levelConfig, MAX_LEVEL, newGame, step, tick, turn, type Dir } from './engine';
import { playLevel, playOnce } from './autoPlayer';

describe('Snake — 10,000 levels', () => {
  it('a level is always the same board', () => {
    for (const lvl of [1, 77, 4321, 10000]) {
      expect(Array.from(newGame(lvl, 0).board.walls)).toEqual(Array.from(newGame(lvl, 3).board.walls));
    }
    expect(Array.from(buildBoard(500).walls)).not.toEqual(Array.from(buildBoard(501).walls));
  });

  it('difficulty goes up', () => {
    const a = levelConfig(1), b = levelConfig(1000), c = levelConfig(MAX_LEVEL - 1);
    expect(a.goal).toBeLessThan(b.goal);
    expect(a.speed).toBeGreaterThan(c.speed);
    expect(a.size).toBeLessThan(c.size);
    expect(a.wallPieces).toBe(0);
    expect(a.edgesKill).toBe(false);
    expect(c.edgesKill).toBe(true);
    expect(a.mongooses).toBe(0);
    expect(c.mongooses).toBeGreaterThan(0);
    expect(c.foodLife).toBeGreaterThan(0);
    expect(levelConfig(30).tough).toBe(true);
    expect(levelConfig(30).timeLimit).toBeGreaterThan(0);
    expect(levelConfig(31).timeLimit).toBe(0);
    expect(levelConfig(50).superTough).toBe(true);
    expect(levelConfig(25).breather).toBe(true);
  });

  it('every one of the 10,000 boards is fair', () => {
    for (let lvl = 1; lvl <= MAX_LEVEL; lvl++) {
      const s = newGame(lvl);
      const N = s.N, b = s.board;
      // start runway is clear and the snake is not on a wall
      for (const c of b.start) expect(b.walls[c], `level ${lvl}`).toBe(0);
      for (let k = 1; k <= 4; k++) expect(b.walls[b.start[0] + k], `level ${lvl}`).toBe(0);
      // every open cell has at least 2 open neighbours, and all are connected
      let open = 0;
      for (let c = 0; c < N * N; c++) {
        if (b.walls[c]) continue;
        open++;
        let n = 0;
        for (let d = 0; d < 4; d++) { const x = step(s, c, d as Dir); if (x >= 0 && !b.walls[x]) n++; }
        expect(n, `level ${lvl}`).toBeGreaterThanOrEqual(2);
      }
      const seen = new Set([b.start[0]]), q = [b.start[0]];
      while (q.length) { const c = q.pop()!; for (let d = 0; d < 4; d++) { const x = step(s, c, d as Dir); if (x >= 0 && !b.walls[x] && !seen.has(x)) { seen.add(x); q.push(x); } } }
      expect(seen.size, `level ${lvl}`).toBe(open);
      // food never starts on the snake, a wall or a mongoose path
      expect(b.walls[s.food], `level ${lvl}`).toBe(0);
      expect(s.snake.includes(s.food), `level ${lvl}`).toBe(false);
      for (const lane of b.lanes) expect(lane.includes(s.food), `level ${lvl}`).toBe(false);
    }
  }, 180_000);

  it('moving into the cell the tail is leaving is not a death', () => {
    const s = newGame(1);
    s.status = 'playing';
    // a 4-long snake in a tight loop: head right next to its own tail
    const N = s.N, c = (x: number, y: number) => y * N + x;
    s.snake = [c(5, 5), c(5, 6), c(6, 6), c(6, 5)];
    s.dir = 0; s.food = c(0, 0);
    turn(s, 1); // turn right into (6,5), where the tail is right now
    tick(s);
    expect(s.status).toBe('playing');
    expect(s.snake[0]).toBe(c(6, 5));
  });

  it('two quick turns are both kept', () => {
    const s = newGame(1);
    turn(s, 0); turn(s, 3); // up, then left — before the next tick
    tick(s); expect(s.dir).toBe(0);
    tick(s); expect(s.dir).toBe(3);
  });

  it('reversing straight into yourself is ignored', () => {
    const s = newGame(1);
    turn(s, 1); // start, heading right
    turn(s, 3); // left = reverse: ignored
    tick(s);
    expect(s.status).toBe('playing');
    expect(s.dir).toBe(1);
  });

  it('tough levels have a tight time limit but can be won within 10 tries', () => {
    for (const lvl of [10, 20, 50, 100, 250, 1000, 5000, 9990, 10000]) {
      const r = playLevel(lvl, 10);
      expect(r.won, `level ${lvl}`).toBe(true);
      expect(r.ticks, `level ${lvl}`).toBeLessThanOrEqual(levelConfig(lvl).timeLimit);
    }
  }, 60_000);

  it('the test player clears a spread of levels', () => {
    for (const lvl of [1, 2, 3, 12, 25, 60, 150, 500, 1001, 2500, 5000, 7777, 9999]) {
      expect(playLevel(lvl, 10).won, `level ${lvl}`).toBe(true);
    }
  }, 60_000);

  it('a run is the same every time for the same attempt', () => {
    expect(playOnce(321, 2).ticks).toBe(playOnce(321, 2).ticks);
  });
});
