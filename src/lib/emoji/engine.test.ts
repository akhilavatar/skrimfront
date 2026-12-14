/**
 * Emoji Guess: the puzzle bank (size, every puzzle well-formed, no repeats),
 * level settings, the game rules (tiles, lifelines, rival, hearts, friends
 * rooms), and a sample of the 10,000-level test run (the full run is a
 * separate script).
 */
import { describe, expect, it } from 'vitest';
import { CATS, getBank, parseFile, clean, squash, MAX_ANSWER } from './bank';
import { HAND_FILES } from './bank/index';
import { levelConfig, MAX_LEVEL, newFriendsGame, newGame, place, unplace, spelled, starsFor, submit, takeDecoys, takeHint, takeLetter, shuffle, giveUp, tick, THEMES, current, makeTiles, rng, wordLengths } from './engine';
import { fillRight, playLevel } from './autoPlayer';

const bank = getBank();
const run = (s: ReturnType<typeof newGame>, secs: number) => { for (let i = 0; i < secs * 10; i++) tick(s, 0.1); };
const typeAnswer = (s: ReturnType<typeof newGame>) => fillRight(s);

describe('emoji bank', () => {
  it('has 10,000+ puzzles: ~4,000 hand-written and ~6,000 auto-made', () => {
    expect(bank.length).toBeGreaterThanOrEqual(10_000);
    const hand = bank.filter((p) => !p.gen).length;
    expect(hand).toBeGreaterThanOrEqual(3_600);
    expect(bank.length - hand).toBeGreaterThanOrEqual(6_000);
  });
  it('every puzzle is well-formed, with unique ids, clues and hand-written answers', () => {
    const ids = new Set<number>(), clues = new Set<string>(), answers = new Set<string>();
    for (const p of bank) {
      expect(p.a).toMatch(/^[A-Z0-9]+( [A-Z0-9]+)*$/);
      expect(p.a.length).toBeLessThanOrEqual(MAX_ANSWER);
      expect(p.e).not.toMatch(/[A-Za-z]/);
      expect(p.cat in CATS).toBe(true);
      expect([1, 2, 3]).toContain(p.d);
      expect(ids.has(p.id)).toBe(false); ids.add(p.id);
      expect(clues.has(p.e)).toBe(false); clues.add(p.e);
      if (!p.gen) { expect(answers.has(squash(p.a))).toBe(false); answers.add(squash(p.a)); }
      if (p.h && p.a.length >= 4) expect(p.h.toUpperCase()).not.toContain(p.a);
    }
  });
  it('drops malformed lines and writer notes', () => {
    expect(parseFile('kids', '1|🐶|DOG|A pet\n2|only|three\n4|🐱|CAT|bad level\n1|🍎|APP-LE|bad answer')).toHaveLength(2);
    expect(clean({ d: 1, cat: 'kids', e: '🍎', a: 'APP-LE', h: '' })).toBeNull();
    expect(clean({ d: 1, cat: 'kids', e: '🍎', a: 'APPLE', h: 'not sure — remove' })).toBeNull();
    expect(clean({ d: 1, cat: 'kids', e: '🍎', a: 'APPLE', h: 'An APPLE a day' })).toBeNull();
    expect(clean({ d: 1, cat: 'kids', e: 'A🍎', a: 'APPLE', h: '' })).toBeNull();
  });
  it('every theme has puzzles at every difficulty, short enough for early levels', () => {
    for (const t of THEMES) for (const d of [1, 2, 3]) expect(bank.filter((p) => p.d === d && (!t.cats.length || t.cats.includes(p.cat))).length).toBeGreaterThan(50);
    expect(bank.filter((p) => p.d === 1 && squash(p.a).length <= 7).length).toBeGreaterThan(300);
    expect(HAND_FILES.length).toBeGreaterThanOrEqual(20);
  });
});

describe('emoji levels', () => {
  it('ramps up: longer answers, more decoys, less time; tough every 10th, boss every 50th', () => {
    const a = levelConfig(1), b = levelConfig(5000);
    expect(a.n).toBe(5); expect(a.mix[0]).toBe(1); expect(a.maxLen).toBe(7);
    expect(b.time).toBeLessThan(a.time); expect(b.decoys).toBeGreaterThan(a.decoys); expect(b.maxLen).toBeGreaterThan(a.maxLen);
    expect(levelConfig(50).goal).toBe('boss'); expect(levelConfig(50).n).toBe(10); expect(levelConfig(40).tough).toBe(true); expect(levelConfig(40).hearts).toBe(2);
    expect(levelConfig(MAX_LEVEL + 5).level).toBe(MAX_LEVEL);
    expect(levelConfig(5).reveals).toBe(0); expect(levelConfig(6).reveals).toBeGreaterThan(0); expect(levelConfig(12).removes).toBe(1);
  });
  it('fingerprint of the bank + level settings (the server copy must match)', () => {
    let h = 0;
    const t = JSON.stringify([bank.length, bank[0].id, bank[bank.length - 1].id, ...[1, 77, 1234, 5000, 9999].map((L) => { const c = levelConfig(L); return [c.goal, c.theme, c.n, c.time, c.maxLen, c.decoys, c.rivalSkill, c.target]; })]);
    for (const ch of t) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
    expect(h).toBe(FINGERPRINT); // same number in signaling's test/part48-emoji-party.test.ts — change both together
  });
});

describe('emoji rules', () => {
  it('tiles hold every answer letter plus the decoys', () => {
    const t = makeTiles('NAATU NAATU', 4, rng(1));
    expect(t).toHaveLength(14);
    expect([...t].sort().join('').includes('AAAANNTTUU'.split('').sort().join('')) || 'AAAANNTTUU'.split('').every((c) => t.filter((x) => x === c).length >= 'AAAANNTTUU'.split('').filter((x) => x === c).length)).toBe(true);
    expect(wordLengths('NAATU NAATU')).toEqual([5, 5]);
  });
  it('picks new puzzles first, within the level\'s length limit', () => {
    const s1 = newGame(120, 1, bank);
    const seen = new Set(s1.ps.map((p) => p.id));
    const s2 = newGame(120, 1, bank, seen);
    expect(s2.ps.some((p) => seen.has(p.id))).toBe(false);
    for (const p of s1.ps) expect(squash(p.a).length).toBeLessThanOrEqual(s1.cfg.maxLen);
  });
  it('tap tiles into slots; a wrong word costs time, the right one solves and scores', () => {
    let L = 4; while (levelConfig(L).goal !== 'solve') L++;
    const s = newGame(L, 1, bank);
    expect(place(s, 0)).toBe(false); // intro
    run(s, 1);
    const p = current(s), want = squash(p.a);
    // fill with a wrong arrangement: reverse order of the right tiles (unless it's a palindrome)
    const right: number[] = [];
    for (const ch of want) right.push(p.tiles.findIndex((c, i) => c === ch && !right.includes(i)));
    const wrong = [...right].reverse();
    if (wrong.map((i) => p.tiles[i]).join('') !== want) {
      const t0 = s.t;
      for (const i of wrong) place(s, i);
      expect(s.events.some((e) => e.k === 'wrong')).toBe(true);
      expect(s.t).toBeGreaterThan(t0 + 2);
      for (let k = 0; k < s.slots.length; k++) unplace(s, k);
      expect(spelled(s)).toMatch(/^_+$/);
    }
    for (const i of right) place(s, i);
    expect(s.phase).toBe('reveal');
    expect(s.players[0].score).toBeGreaterThan(100);
    run(s, 3);
    expect(s.phase).toBe('ask'); expect(s.pi).toBe(1);
  });
  it('timing out or giving up costs a heart; no hearts = lost', () => {
    let L = 10; while (levelConfig(L).goal !== 'solve' || !levelConfig(L).tough) L += 10;
    const s = newGame(L, 1, bank);
    run(s, 1);
    expect(giveUp(s)).toBe(true); expect(s.hearts).toBe(levelConfig(L).hearts - 1);
    while (s.phase === 'ask' || s.phase === 'reveal') tick(s, 0.5);
    expect(s.phase).toBe('lost'); expect(starsFor(s)).toBe(0);
  });
  it('lifelines: hint line, a locked right letter, decoys gone; shuffle is free', () => {
    const s = newGame(60, 1, bank);
    run(s, 1);
    const p = current(s), want = squash(p.a);
    expect(takeHint(s)).toBe(!!p.h); if (p.h) expect(takeHint(s)).toBe(false);
    expect(takeLetter(s)).toBe(true);
    const k = s.fixed.indexOf(true);
    expect(p.tiles[s.slots[k]]).toBe(want[k]);
    expect(unplace(s, k)).toBe(false);
    expect(takeDecoys(s)).toBe(true);
    expect(s.gone.filter((g) => !g).length).toBe(want.length);
    const before = [...s.order]; expect(shuffle(s)).toBe(true); expect([...s.order].sort((a, b) => a - b)).toEqual([...before].sort((a, b) => a - b));
    typeAnswer(s);
    expect(s.phase).toBe('reveal');
    expect(s.players[0].gained).toBeLessThan(100 + 8 * want.length + 100 + 1);
  });
  it('race: the rival takes a puzzle if it solves first', () => {
    let L = 8; while (levelConfig(L).goal !== 'race') L++;
    const s = newGame(L, 1, bank);
    expect(s.players).toHaveLength(2);
    let rivalWins = 0;
    while (s.phase === 'ask' || s.phase === 'reveal') { tick(s, 0.1); }
    for (const e of s.events) if (e.k === 'solved' && e.p === 1) rivalWins++;
    expect(rivalWins).toBeGreaterThan(0);
    expect(s.phase).toBe('lost');
  });
  it('friends game: each phone sends a word; first solver +50; the puzzle closes when all solved', () => {
    const s = newFriendsGame(['A', 'B', 'C'], 99, bank, 5);
    expect(s.players.every((p) => !p.bot)).toBe(true);
    for (let q = 0; q < 5; q++) {
      run(s, 1);
      const a = current(s).a;
      expect(submit(s, 1, 'WRONGWORD')).toBe(false);
      expect(submit(s, 0, a)).toBe(true);
      expect(submit(s, 0, a)).toBe(false);
      expect(s.phase).toBe('ask');
      run(s, 2);
      expect(submit(s, 2, a.toLowerCase())).toBe(true);
      expect(s.phase).toBe('ask');
      expect(submit(s, 1, a.replace(/ /g, ''))).toBe(true);
      expect(s.phase).toBe('reveal');
      run(s, 3);
    }
    expect(s.phase).toBe('over');
    expect(s.players[0].score).toBeGreaterThan(s.players[1].score);
    const over = s.events.find((e) => e.k === 'over') as { winners: number[] };
    expect(over.winners).toEqual([0]);
  });
  it('a sample of the test run: the test player wins every level within 5 tries', () => {
    for (const L of [1, 2, 3, 7, 10, 25, 50, 99, 100, 250, 500, 1000, 2500, 5000, 7777, 9999, 10000]) expect(playLevel(L, bank).won).toBe(true);
  }, 30_000);
});
const FINGERPRINT = 317360482;
