import { describe, expect, it } from 'vitest';
import { botTurn, cellXY, choose, goalFor, leavePlayer, levelConfig, MAX_LEVEL, newFriendsGame, newGame, preview, roll, scoreOf, snakeHead, snakePath, starsFor, type State } from './engine';
import { playLevel, playOut } from './autoPlayer';
import { rng } from './engine';
import { themeFor } from './theme';
import { Animator } from './anim';

const freshBoard = (s: State) => { s.cfg = { ...s.cfg, board: { snakes: [], ladders: [], specials: {}, portals: [] } }; s.stars = []; return s; };

describe('Snakes & Ladders boards', () => {
  it('every level has a valid board, the same for everyone', () => {
    for (let L = 1; L <= MAX_LEVEL; L += 97) {
      const c = levelConfig(L);
      expect(levelConfig(L)).toBe(c);
      const used = new Set<number>();
      for (const sn of c.board.snakes) { expect(sn.head).toBeGreaterThan(sn.tail); expect(sn.head).toBeLessThan(100); for (const n of [sn.head, sn.tail, sn.head2].filter(Boolean) as number[]) { expect(used.has(n)).toBe(false); used.add(n); } }
      for (const l of c.board.ladders) { expect(l.top).toBeGreaterThan(l.foot); expect(l.top).toBeLessThan(100); for (const n of [l.foot, l.top]) { expect(used.has(n)).toBe(false); used.add(n); } }
      expect(c.par).toBeGreaterThan(3);
    }
  });
  it('gets harder: more snakes, fewer ladders; tough every 10th, extra tough every 50th, breather on 5s', () => {
    expect(levelConfig(9999).board.snakes.length).toBeGreaterThan(levelConfig(1).board.snakes.length);
    expect(levelConfig(9999).board.ladders.length).toBeLessThan(levelConfig(1).board.ladders.length);
    expect(levelConfig(10).tough).toBe(true); expect(levelConfig(50).superTough).toBe(true); expect(levelConfig(15).breather).toBe(true);
    expect(levelConfig(1).twoDice).toBe(false); expect(levelConfig(4).twoDice).toBe(true);
    expect(new Set(Array.from({ length: 200 }, (_, i) => goalFor(i + 21))).size).toBe(3);
    for (let L = 1; L < 6; L++) expect(Object.values(levelConfig(L).board.specials).filter((x) => x !== 'star')).toEqual([]);
    expect(themeFor(1).place).toBe('jungle');
  });
  it('the test player can win sampled levels', () => {
    for (const L of [1, 4, 10, 15, 50, 100, 500, 1000, 5000, 9999, 10000]) expect(playLevel(L, 10).won).toBe(true);
  });
});

describe('Snakes & Ladders rules', () => {
  it('two dice: roll, choose one, move by it', () => {
    const s = freshBoard(newGame(20)); s.players = [s.players[0]]; s.cfg = { ...s.cfg, twoDice: true, goal: 'rolls', maxTurns: 99 };
    roll(s); expect(s.dice!.length).toBe(2); const v = s.dice![1];
    choose(s, 1); expect(s.players[0].pos).toBe(v);
  });
  it('ladders lift you, snakes bite you, a shield blocks one bite', () => {
    const s = freshBoard(newGame(20)); s.players = [s.players[0]]; s.cfg = { ...s.cfg, goal: 'rolls', maxTurns: 99, board: { snakes: [{ head: 14, tail: 3 }], ladders: [{ foot: 5, top: 25 }], specials: {}, portals: [] } };
    expect(preview(s, 0, 5).pos).toBe(25);
    s.players[0].pos = 10; expect(preview(s, 0, 4)).toMatchObject({ pos: 3, danger: true });
    s.dice = [4]; s.phase = 'choose'; choose(s, 0); expect(s.players[0].pos).toBe(3); expect(s.events.some((e) => e.k === 'snake')).toBe(true);
    s.players[0].pos = 10; s.players[0].shield = true; s.dice = [4]; s.phase = 'choose'; choose(s, 0);
    expect(s.players[0].pos).toBe(14); expect(s.players[0].shield).toBe(false);
  });
  it('you must land exactly on 100 (too much bounces back); a 6 rolls again', () => {
    const s = freshBoard(newGame(20)); s.players = [s.players[0]]; s.cfg = { ...s.cfg, goal: 'rolls', maxTurns: 99 };
    s.players[0].pos = 97; s.dice = [5]; s.phase = 'choose'; choose(s, 0); expect(s.players[0].pos).toBe(98);
    s.players[0].pos = 50; s.dice = [6]; s.phase = 'choose'; choose(s, 0); expect(s.phase).toBe('roll'); expect(s.events.some((e) => e.k === 'six')).toBe(true);
    s.players[0].pos = 96; s.dice = [4]; s.phase = 'choose'; choose(s, 0); expect(s.phase).toBe('won');
  });
  it('a race is lost when a bot reaches 100 first', () => {
    const s = freshBoard(newGame(2)); expect(s.cfg.goal).toBe('race');
    s.players[1].pos = 99; s.phase = 'bot'; s.cur = 1; s.cfg = { ...s.cfg, twoDice: false };
    for (let i = 0; i < 40 && s.phase === 'bot'; i++) { botTurn(s); if ((s.phase as State['phase']) === 'roll') { s.phase = 'bot'; s.cur = 1; } }
    expect(s.phase).toBe('lost'); expect(s.winner).toBe(1); expect(starsFor(s)).toBe(0);
  });
  it('collect levels need the stars; stars a ladder carries you past count', () => {
    const s = freshBoard(newGame(20)); s.players = [s.players[0]]; s.cfg = { ...s.cfg, goal: 'collect', starsNeeded: 2, maxTurns: 99, board: { snakes: [], ladders: [{ foot: 3, top: 30 }], specials: {}, portals: [] } };
    s.stars = [2, 20]; s.dice = [3]; s.phase = 'choose'; choose(s, 0);
    expect(s.collected).toBe(2); expect(s.players[0].pos).toBe(30);
  });
  it('moving snakes swap their head every round', () => {
    let L = 80; while (!levelConfig(L).board.snakes.some((x) => x.head2)) L++;
    const s = newGame(L); const sn = s.cfg.board.snakes.find((x) => x.head2)!;
    s.round = 0; expect(snakeHead(s, sn)).toBe(sn.head); s.round = 1; expect(snakeHead(s, sn)).toBe(sn.head2);
  });
  it('the whole state can be saved as JSON and continued', () => {
    const s = newGame(37); const r = rng(5);
    for (let i = 0; i < 6 && s.phase !== 'won' && s.phase !== 'lost'; i++) { if (s.phase === 'roll') { roll(s); choose(s, 0); } else botTurn(s); }
    const { cfg, events, ...rest } = s; void events;
    const back = { ...JSON.parse(JSON.stringify(rest)), cfg, events: [] } as State;
    const a = { ...s, events: [] as State['events'] }; playOut(a, rng(9)); playOut(back, rng(9)); void r;
    expect(back.players.map((p) => p.pos)).toEqual(a.players.map((p) => p.pos)); expect(back.phase).toBe(a.phase);
  });
  it('scores stay under the server limit (5,000)', () => {
    let max = 0; for (let L = 1; L <= 10000; L += 333) max = Math.max(max, playLevel(L, 1).score);
    expect(max).toBeLessThanOrEqual(4000);
    const s = newGame(1); expect(scoreOf(s)).toBe(0);
  });
  it('the animation reaches the right square; snake paths start at the head', () => {
    const s = freshBoard(newGame(20)); s.players = [s.players[0]]; s.cfg = { ...s.cfg, goal: 'rolls', maxTurns: 99 };
    const a = new Animator(s); s.dice = [4]; s.phase = 'choose'; choose(s, 0); a.push(s.events, s);
    for (let t = 0; t < 10; t += 0.05) a.update(t);
    expect(a.busy).toBe(false); expect(a.pieces[0].x).toBeCloseTo(cellXY(4).x); expect(a.pieces[0].y).toBeCloseTo(cellXY(4).y);
    const p = snakePath(57, 12); expect(p[0].x).toBeCloseTo(cellXY(57).x); expect(p[p.length - 1].y).toBeCloseTo(cellXY(12).y);
  });
});

describe('Snakes & Ladders friends games', () => {
  it('2–4 people, no bots, whoever reaches 100 first wins', () => {
    const s = newFriendsGame(300, 3, 42);
    expect(s.players).toHaveLength(3); expect(s.players.every((p) => !p.bot)).toBe(true);
    expect(s.cfg.friends).toBe(true); expect(s.stars).toEqual([]);
    expect(Object.values(s.cfg.board.specials)).not.toContain('star');
    s.cur = 1; s.players[1].pos = 97; s.dice = [3]; s.phase = 'choose'; s.cfg = { ...s.cfg, board: { ...s.cfg.board, snakes: [], ladders: [], specials: {}, portals: [] } };
    choose(s, 0);
    expect(s.phase).toBe('won'); expect(s.winner).toBe(1);
  });
  it('a player who leaves is skipped; the last one left wins', () => {
    const s = newFriendsGame(300, 3, 7);
    leavePlayer(s, 0);
    expect(s.cur).toBe(1); expect(s.phase).toBe('roll');
    leavePlayer(s, 2);
    expect(s.phase).toBe('won'); expect(s.winner).toBe(1);
  });
  it('stars: ★★★ needs a fast run, ★★ a median one', () => {
    for (const L of [5, 100, 4000]) { const c = levelConfig(L); expect(c.star3).toBeLessThanOrEqual(c.par); expect(c.star2).toBeGreaterThanOrEqual(c.par); }
  });
  it('boards match the server copy of this engine (fingerprint)', () => {
    let h = 0;
    for (const L of [1, 77, 1234, 5000, 9999]) { const t = JSON.stringify(levelConfig(L).board) + levelConfig(L).par; for (const c of t) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; }
    expect(h).toBe(1130594884); // same number in the server's test/part44 — change both together
  });
});
