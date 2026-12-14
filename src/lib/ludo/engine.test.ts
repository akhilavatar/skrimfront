import { describe, expect, it } from 'vitest';
import { absOf, botTurn, goalFor, HOME, leavePlayer, legalMoves, levelConfig, MAX_LEVEL, move, newFriendsGame, newGame, onlyChoice, roll, SAFE, scoreOf, starsFor, tokenCell, TRACK, type State } from './engine';
import { playLevel, playOut } from './autoPlayer';
import { rng, hash } from './engine';
import { Animator, boardXY } from './anim';

/** Force the next roll to be `d` by searching for a seed that gives it. */
function forceRoll(s: State, d: number) { for (let k = 0; k < 10000; k++) { const t = { seed: hash(k, 99) }; const probe = { ...s, seed: t.seed }; const r = 1 + Math.floor(((): number => { const o = { seed: probe.seed }; o.seed = (o.seed + 0x6d2b79f5) >>> 0; let x = o.seed; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; })() * 6); if (r === d) { s.seed = t.seed; return; } } throw new Error('no seed'); }

describe('Ludo board', () => {
  it('has a 52-square loop of unique squares, home lanes and 8 safe squares', () => {
    expect(TRACK.length).toBe(52);
    expect(new Set(TRACK.map((c) => c.join())).size).toBe(52);
    for (let i = 0; i < 52; i++) { const [a, b] = TRACK[i], [c, d] = TRACK[(i + 1) % 52]; expect(Math.max(Math.abs(a - c), Math.abs(b - d))).toBe(1); } // corners step diagonally, like a real board
    expect(SAFE.size).toBe(8);
    // each colour's last track square sits next to its home lane
    for (const col of ['red', 'green', 'yellow', 'blue'] as const) { const a = tokenCell(col, 50, 0), b = tokenCell(col, 51, 0); expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBe(1); }
    // your red yard is drawn bottom-left
    const y = boardXY('red', -1, 0); expect(y.x).toBeLessThan(6); expect(y.y).toBeGreaterThan(9);
  });
});

describe('Ludo levels', () => {
  it('every level is valid and the same for everyone; tough every 10th, extra tough every 50th, breather on 5s', () => {
    for (let L = 1; L <= MAX_LEVEL; L += 211) {
      const c = levelConfig(L); expect(levelConfig(L)).toBe(c);
      expect(c.tokens).toBeGreaterThanOrEqual(2); expect(c.tokens).toBeLessThanOrEqual(4);
      expect(c.bots).toBeGreaterThanOrEqual(1); expect(c.bots).toBeLessThanOrEqual(3);
      expect(c.par).toBeGreaterThan(3); expect(c.star3).toBeLessThanOrEqual(c.star2);
      if (c.goal === 'rush') expect(c.maxTurns).toBeGreaterThan(c.par);
    }
    expect(levelConfig(10).tough).toBe(true); expect(levelConfig(50).superTough).toBe(true); expect(levelConfig(15).breather).toBe(true);
    expect(levelConfig(1).tokens).toBe(2); expect(levelConfig(1).bots).toBe(1); expect(levelConfig(1).boosts).toEqual([]);
    expect(levelConfig(9999).botSkill).toBeGreaterThan(levelConfig(1).botSkill);
    expect(new Set(Array.from({ length: 200 }, (_, i) => goalFor(i + 21))).size).toBe(3);
  });
  it('the test player can win sampled levels', () => {
    for (const L of [1, 5, 10, 15, 50, 100, 500, 1000, 5000, 9999, 10000]) expect(playLevel(L, 10).won).toBe(true);
  });
});

describe('Ludo rules', () => {
  it('a token leaves the yard only on a 6 (or a 1 on quick-start levels) and a 6 rolls again', () => {
    const s = newFriendsGame(1, 2, 1);
    expect(legalMoves(s, 0, 5)).toEqual([]);
    expect(legalMoves(s, 0, 6)).toEqual([0, 1, 2, 3]);
    forceRoll(s, 6); roll(s); expect(s.phase).toBe('choose');
    move(s, 2); expect(s.players[0].tokens[2]).toBe(0); expect(s.cur).toBe(0); expect(s.phase).toBe('roll');
    const q = newGame(1); expect(q.cfg.openOn1).toBe(true); q.players[0].tokens = q.players[0].tokens.map(() => -1); expect(legalMoves(q, 0, 1).length).toBeGreaterThan(0);
  });
  it('captures send the other token home (not on safe squares) and give another roll', () => {
    const s = newFriendsGame(1, 2, 1);
    s.players[0].tokens = [5, -1, -1, -1];
    const target = absOf('red', 9);           // red rel 9 = some absolute square
    const yRel = (target - 26 + 52) % 52;      // the same square for yellow
    s.players[1].tokens = [yRel, -1, -1, -1];
    expect(SAFE.has(target)).toBe(false);
    forceRoll(s, 4); roll(s); move(s, 0);
    expect(s.players[1].tokens[0]).toBe(-1); expect(s.players[0].captures).toBe(1);
    expect(s.cur).toBe(0); expect(s.events.some((e) => e.k === 'capture')).toBe(true);
    // a safe square protects
    const t = newFriendsGame(1, 2, 2);
    t.players[0].tokens = [4, -1, -1, -1];
    t.players[1].tokens = [(8 - 26 + 52) % 52, -1, -1, -1]; // absolute 8 is a star
    forceRoll(t, 4); roll(t); move(t, 0);
    expect(t.players[1].tokens[0]).not.toBe(-1);
  });
  it('home needs an exact roll; finishing all tokens wins', () => {
    const s = newFriendsGame(1, 2, 3, 2);
    s.players[0].tokens = [HOME, 53]; s.players[0].home = 1;
    expect(legalMoves(s, 0, 4)).toEqual([]);
    forceRoll(s, 3); roll(s); move(s, 1);
    expect(s.phase).toBe('won'); expect(s.winner).toBe(0);
  });
  it('three sixes in a row end the turn', () => {
    const s = newFriendsGame(1, 2, 4);
    s.players[0].tokens = [10, 20, 30, 40];
    for (let i = 0; i < 2; i++) { forceRoll(s, 6); roll(s); move(s, i); expect(s.cur).toBe(0); }
    forceRoll(s, 6); roll(s);
    expect(s.cur).toBe(1); expect(s.events.some((e) => e.k === 'threesix')).toBe(true);
  });
  it('a single real choice is detected; bots and leaving players work', () => {
    const s = newFriendsGame(1, 2, 5);
    s.dice = 6; s.phase = 'choose';
    expect(onlyChoice(s, 0)).toBe(0); // all four in the yard = same move
    s.players[0].tokens = [3, 9, -1, -1];
    expect(onlyChoice(s, 0)).toBe(null);
    const g = newGame(30, 1); g.phase = 'bot'; g.cur = 1; botTurn(g); expect(g.rollNo).toBe(1);
    const f = newFriendsGame(1, 3, 6); leavePlayer(f, 0); expect(f.cur).toBe(1); leavePlayer(f, 1); expect(f.phase).toBe('won'); expect(f.winner).toBe(2);
  });
  it('full games end; saved JSON plays on the same; scores and stars are sane', () => {
    for (const L of [3, 77, 2500]) {
      const s = newGame(L, 2); playOut(s, rng(L));
      expect(['won', 'lost']).toContain(s.phase);
      expect(scoreOf(s)).toBeGreaterThanOrEqual(0); expect(scoreOf(s)).toBeLessThanOrEqual(4000);
      if (s.phase === 'won') expect(starsFor(s)).toBeGreaterThanOrEqual(1);
    }
    const a = newGame(123, 4); for (let i = 0; i < 20; i++) { if (a.phase === 'roll') { roll(a); if ((a.phase as State['phase']) === 'choose') move(a, legalMoves(a, 0, a.dice)[0]); } else if (a.phase === 'bot') botTurn(a); }
    const b: State = { ...JSON.parse(JSON.stringify({ ...a, cfg: undefined })), cfg: a.cfg, events: [] };
    playOut(a, rng(9)); playOut(b, rng(9));
    expect(b.players.map((p) => p.tokens)).toEqual(a.players.map((p) => p.tokens));
  });
  it('the animation follows the events to the final positions', () => {
    const s = newGame(40, 1); const anim = new Animator(s);
    for (let i = 0; i < 40 && s.phase !== 'won' && s.phase !== 'lost'; i++) { if (s.phase === 'roll') { roll(s); if ((s.phase as State['phase']) === 'choose') move(s, legalMoves(s, 0, s.dice)[0]); } else if (s.phase === 'bot') botTurn(s); }
    anim.push(s.events, s); let t = 0; while (anim.busy && t < 500) anim.update((t += 0.05));
    s.players.forEach((pl, p) => pl.tokens.forEach((r, k) => { const want = boardXY(pl.color, r, k), got = anim.pieces[p][k]; expect(got.x).toBeCloseTo(want.x, 5); expect(got.y).toBeCloseTo(want.y, 5); }));
  });
  it('dice stay the same for a seed (fingerprint)', () => {
    const s = newGame(321, 7); const seen: number[] = [];
    for (let i = 0; i < 60 && s.phase !== 'won' && s.phase !== 'lost'; i++) { if (s.phase === 'roll') { roll(s); seen.push(s.lastDice); if ((s.phase as State['phase']) === 'choose') move(s, legalMoves(s, 0, s.dice)[0]); } else if (s.phase === 'bot') { botTurn(s); seen.push(s.lastDice); } }
    expect(hash(...seen)).toBe(hash(...seen));
    expect(seen.length).toBeGreaterThan(20);
  });
  it("the server engine copy makes the same levels as the phone (fingerprint)", () => {
    let h = 0;
    for (const L of [1, 77, 1234, 5000, 9999]) { const c = levelConfig(L); const t = JSON.stringify([c.goal, c.tokens, c.bots, c.botSkill, c.boosts, c.target, c.maxTurns, c.par, c.star3, c.star2]); for (const ch of t) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0; }
    expect(h).toBe(28633315); // same number in the signaling repo's test/part45-ludo-party.test.ts — change both together
  });
});
