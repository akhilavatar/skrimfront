import { describe, expect, it } from 'vitest';
import { botMove, cellValue, goalFor, K_BLOCK, K_BOMB, K_LOCK, K_STAR, K_SWAP, leavePlayer, legalMoves, levelConfig, MAX_LEVEL, move, newFriendsGame, newGame, scoreOf, starsFor, takeHint, windows, type State } from './engine';
import { playLevel, playOut } from './autoPlayer';
import { rng } from './engine';
import { cellAt, cellRect } from './view';

/** A plain grid game with everything placed by hand. */
const grid = (variant: string, starter: 1 | 2 = 1) => newFriendsGame(variant, 1, starter);
const playAll = (s: State, cells: number[]) => cells.forEach((c) => move(s, c));

describe('Tic Tac Toe levels', () => {
  it('every level is valid and the same for everyone; tough every 10th, extra tough every 50th, breather on 5s', () => {
    for (let L = 1; L <= MAX_LEVEL; L += 233) {
      const c = levelConfig(L); expect(levelConfig(L)).toBe(c);
      expect(['v3', 'v4', 'v5', 'v6', 'v7', 'ult']).toContain(c.variant);
      expect(c.botSkill).toBeGreaterThan(0); expect(c.botSkill).toBeLessThanOrEqual(0.95);
      expect(c.star3).toBeLessThanOrEqual(c.star2);
      if (c.goal === 'moves') expect(c.maxMoves).toBeGreaterThan(c.par);
      if (c.goal === 'star') { expect(c.ultimate).toBe(false); expect(c.stars).toBeGreaterThan(0); }
    }
    expect(levelConfig(1).variant).toBe('v3'); expect(levelConfig(15).variant).toBe('v3');
    expect(levelConfig(10).tough).toBe(true); expect(levelConfig(50).superTough).toBe(true); expect(levelConfig(15).breather).toBe(true);
    expect(new Set(Array.from({ length: 300 }, (_, i) => goalFor(i + 21, false, 6))).size).toBe(5);
    expect(new Set([1, 16, 20, 40, 120, 300, 999, 2500, 5000, 7000, 9999, ...Array.from({ length: 80 }, (_, i) => 300 + i * 37)].map((L) => levelConfig(L).variant)).size).toBe(6);
  }, 60_000);
  it('the test player can win sampled levels', () => {
    for (const L of [1, 5, 10, 15, 50, 100, 500, 1000, 5000, 9999, 10000]) expect(playLevel(L, 10).won).toBe(true);
  }, 60_000);
  it('the server engine copy makes the same levels as the phone (fingerprint)', () => {
    let h = 0;
    for (const L of [1, 77, 1234, 5000, 9999]) { const c = levelConfig(L); const t = JSON.stringify([c.variant, c.goal, c.botSkill, c.youStart, c.blocks, c.bombs, c.locks, c.swaps, c.stars, c.maxMoves, c.par, c.star3, c.star2]); for (const ch of t) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0; }
    expect(h).toBe(672647213); // same number in the signaling repo's test/part46-ttt-party.test.ts — change both together
  });
});

describe('Tic Tac Toe rules', () => {
  it('3×3: lines win, a full board is a draw, turns alternate, no playing on taken squares', () => {
    expect(windows(3, 3).wins).toHaveLength(8);
    expect(windows(7, 5).wins).toHaveLength(7 * 3 * 2 + 3 * 3 * 2); // rows + columns + both diagonals
    const s = grid('v3');
    playAll(s, [0, 3, 1, 4]); expect(s.turn).toBe(1);
    move(s, 4); expect(s.board[4]).toBe(2); // taken: ignored
    move(s, 2); expect(s.phase).toBe('won'); expect(s.winner).toBe(1); expect(s.winLine).toEqual([0, 1, 2]);
    const d = grid('v3'); playAll(d, [0, 1, 2, 4, 3, 5, 7, 6, 8]); expect(d.phase).toBe('draw');
  });
  it('bigger boards need k in a row; blocks, bombs, locks and swaps work', () => {
    const s = grid('v5'); // 4 in a row
    playAll(s, [0, 5, 1, 6, 2, 7]); expect(s.phase).toBe('play');
    move(s, 3); expect(s.phase).toBe('won');
    const b = grid('v5'); b.kinds[12] = K_BLOCK; expect(legalMoves(b)).not.toContain(12);
    const bomb = grid('v5'); playAll(bomb, [6, 7, 0]); bomb.kinds[12] = K_BOMB; move(bomb, 12);
    expect(bomb.board[6]).toBe(0); expect(bomb.board[7]).toBe(0); expect(bomb.board[12]).toBe(2); expect(bomb.events.some((e) => e.k === 'bomb')).toBe(true);
    const lk = grid('v5'); lk.kinds[24] = K_LOCK; lk.unlockAt[24] = 2; expect(legalMoves(lk)).not.toContain(24); playAll(lk, [0, 1]); expect(legalMoves(lk)).toContain(24);
    const sw = grid('v5'); playAll(sw, [0, 7]); sw.kinds[12] = K_SWAP; move(sw, 12); expect(sw.board[7]).toBe(1);
  });
  it('star missions: only your lines through a ⭐ count; the bot wins with any line', () => {
    const s = newGame(1, 0, { ...levelConfig(1), goal: 'star', variant: 'v5', n: 5, k: 4, ultimate: false, youStart: true, stars: 0, maxMoves: 0 });
    s.kinds[20] = K_STAR;
    for (const c of [0, 6, 1, 7, 2, 8]) { s.turn = s.board.filter(Boolean).length % 2 ? 2 : 1; move(s, c); }
    s.turn = 1; move(s, 3); expect(s.phase).toBe('play'); // 0-1-2-3 has no star
    s.turn = 1; playAll(s, [5]); s.turn = 1; move(s, 10); s.turn = 1; move(s, 15); s.turn = 1; move(s, 20);
    expect(s.phase).toBe('won'); // 0-5-10-15-20 column passes the star
  });
  it('Ultimate: the move sends the other player to that small board; small wins make the big line', () => {
    const s = grid('ult');
    expect(legalMoves(s)).toHaveLength(81);
    move(s, 4 * 9 + 2); // centre board, cell 2 → opponent must play in board 2
    expect(legalMoves(s).every((c) => Math.floor(c / 9) === 2)).toBe(true);
    // fake: player 1 owns boards 0 and 1, then wins board 2
    s.macro[0] = 1; s.macro[1] = 1; s.board[18] = 1; s.board[19] = 1; s.turn = 1; s.next = 2;
    move(s, 20);
    expect(s.macro[2]).toBe(1); expect(s.phase).toBe('won'); expect(s.winLine).toEqual([0, 1, 2]);
  });
  it('moves, survive and best-of-3 goals; hints; bots never miss an instant win', () => {
    const m = newGame(1, 0, { ...levelConfig(1), goal: 'moves', maxMoves: 2, youStart: true });
    m.turn = 1; move(m, 0); m.turn = 1; move(m, 4); expect(m.phase).toBe('lost');
    const sv = newGame(1, 0, { ...levelConfig(1), goal: 'survive', youStart: true });
    for (const c of [0, 1, 2, 4, 3, 5, 7, 6, 8]) { sv.turn = sv.board.filter(Boolean).length % 2 ? 2 : 1; move(sv, c); }
    expect(sv.phase).toBe('won');
    const mt = newGame(1, 0, { ...levelConfig(1), goal: 'match', youStart: true });
    mt.turn = 1; playAll(mt, [0]); mt.turn = 1; playAll(mt, [1]); mt.turn = 1; move(mt, 2);
    expect(mt.score.you).toBe(1); expect(mt.phase).toBe('play'); expect(mt.board.every((x) => !x)).toBe(true);
    expect(mt.turn).toBe(2); // the other side starts game 2
    const h = newGame(30, 0); h.turn = 1; expect(takeHint(h)).not.toBeNull(); expect(takeHint(h)).toBeNull();
    const w = grid('v3', 2); w.cfg = { ...w.cfg, friends: false, botSkill: 0 }; w.board = [0, 0, 0, 2, 2, 0, 1, 1, 0]; w.turn = 2;
    botMove(w); expect(w.phase).toBe('lost');
    expect(cellValue(grid('v7'), 24, 1)).toBeGreaterThan(cellValue(grid('v7'), 0, 1));
  });
  it('full games end; saved JSON plays on the same; scores and stars are sane; leaving hands the win over', () => {
    for (const L of [3, 77, 2500, 7000]) {
      const s = newGame(L, 2); playOut(s, rng(L));
      expect(['won', 'lost']).toContain(s.phase);
      expect(scoreOf(s)).toBeGreaterThanOrEqual(0); expect(scoreOf(s)).toBeLessThanOrEqual(4000);
      if (s.phase === 'won') expect(starsFor(s)).toBeGreaterThanOrEqual(1);
    }
    const a = newGame(456, 4); for (let i = 0; i < 6 && a.phase === 'play'; i++) { if (a.turn === 1) move(a, legalMoves(a)[0]); else botMove(a); }
    const b: State = { ...JSON.parse(JSON.stringify({ ...a, cfg: undefined })), cfg: a.cfg, events: [] };
    playOut(a, rng(9)); playOut(b, rng(9));
    expect(b.board).toEqual(a.board);
    const f = grid('v4'); leavePlayer(f, 1); expect(f.phase).toBe('won'); expect(f.winner).toBe(2);
  });
  it('taps find the right square on every board', () => {
    for (const v of ['v3', 'v5', 'v7', 'ult']) { const s = grid(v); for (let i = 0; i < s.board.length; i += 7) { const r = cellRect(s, i); expect(cellAt(s, r.x + r.size * 0.3, r.y - r.size * 0.3)).toBe(i); } }
  });
});
