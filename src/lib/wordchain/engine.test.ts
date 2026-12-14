import { describe, expect, it } from 'vitest';
import WORDS from './words';
import { buildDict } from './dict';
import { check, levelConfig, MAX_LEVEL, newGame, playYourTurn, starsFor, submit, takeHint, tick, timeout, wordPoints, goalFor } from './engine';
import { playLevel } from './autoPlayer';
import { CATEGORY_WORDS } from './categories';
import { themeFor } from './theme';

const dict = buildDict(WORDS);

describe('Word Chain dictionary', () => {
  it('knows real words and rejects made-up ones', () => {
    expect(dict.size).toBeGreaterThan(70_000);
    for (const w of ['apple', 'elephant', 'tiger', 'rain', 'quiz', 'xylophone', 'zebra', 'running', 'beautiful']) expect(dict.has(w)).toBe(true);
    for (const w of ['xqzzz', 'asdfgh', 'zzzz', 'bxkt', 'tigerr']) expect(dict.has(w)).toBe(false);
  });
  it('knows Indian words from the category lists', () => {
    for (const w of ['dosa', 'idli', 'biryani', 'nellore', 'hyderabad', 'india']) expect(dict.has(w)).toBe(true);
  });
  it('has no rude words', () => { for (const w of ['fuck', 'shit', 'bitch']) expect(dict.has(w)).toBe(false); });
  it('category lists are clean single words', () => {
    for (const list of Object.values(CATEGORY_WORDS)) for (const w of list) expect(w).toMatch(/^[a-z]+$/);
  });
});

describe('Word Chain levels', () => {
  it('every level is valid and the same for everyone', () => {
    for (let L = 1; L <= MAX_LEVEL; L += 97) {
      const c = levelConfig(L);
      expect(c).toEqual(levelConfig(L));
      expect(c.fuse).toBeGreaterThanOrEqual(11);
      expect(c.minLen).toBeGreaterThanOrEqual(3);
      expect(c.lives).toBeGreaterThanOrEqual(3);
      if (c.goal !== 'beat') expect(c.target).toBeGreaterThan(0);
    }
  });
  it('gets harder; tough every 10th, extra tough every 50th, breather on 5s; no categories before 15', () => {
    expect(levelConfig(10).tough).toBe(true); expect(levelConfig(50).superTough).toBe(true); expect(levelConfig(15).breather).toBe(true);
    expect(levelConfig(9999).fuse).toBeLessThan(levelConfig(1).fuse);
    expect(levelConfig(9999).minLen).toBeGreaterThan(levelConfig(1).minLen);
    for (let L = 1; L < 15; L++) expect(levelConfig(L).category).toBeNull();
    expect(new Set(Array.from({ length: 200 }, (_, i) => goalFor(i + 21))).size).toBe(4);
    expect(themeFor(1).place).toBe('classroom');
  });
  it('the test player can win sampled levels', () => {
    for (const L of [1, 2, 10, 15, 50, 100, 500, 1000, 5000, 9999, 10000]) expect(playLevel(L, dict, 10).won).toBe(true);
  });
});

describe('Word Chain play', () => {
  it('checks every rule', () => {
    const s = newGame(1); s.letter = 't';
    expect(check(s, dict, 'apple')).toBe('start');
    expect(check(s, dict, 'to')).toBe('short');
    expect(check(s, dict, 'txqz')).toBe('notword');
    expect(check(s, dict, 'tiger')).toBeNull();
    expect(submit(s, dict, 'tiger').ok).toBe(true);
    expect(s.letter).toBe('r');
    expect(s.phase).toBe('bot');
  });
  it('the bot answers with a real word that starts with the right letter', () => {
    const s = newGame(1); s.letter = 't';
    submit(s, dict, 'tiger');
    tick(s, dict, 5);
    const bot = s.chain[s.chain.length - 1];
    if (!bot.broke) { expect(bot.word[0]).toBe('r'); expect(dict.has(bot.word)).toBe(true); }
    expect(s.phase).toBe('you');
  });
  it('a word can not be used twice', () => {
    const s = newGame(1); s.letter = 't'; submit(s, dict, 'tiger'); s.phase = 'you'; s.letter = 't';
    expect(check(s, dict, 'tiger')).toBe('used');
  });
  it('running out of time costs a heart and breaks the combo', () => {
    const s = newGame(1); s.combo = 3;
    tick(s, dict, s.cfg.fuse + 0.1);
    expect(s.lives).toBe(s.cfg.lives - 1); expect(s.combo).toBe(0); expect(s.chain[0].broke).toBe(true);
  });
  it('points: longer, rarer, faster and combos score more', () => {
    expect(wordPoints('elephant', 20, 20, 0)).toBeGreaterThan(wordPoints('cat', 20, 20, 0));
    expect(wordPoints('quiz', 20, 20, 0)).toBeGreaterThan(wordPoints('cart', 20, 20, 0));
    expect(wordPoints('tiger', 1, 20, 0)).toBeGreaterThan(wordPoints('tiger', 15, 20, 0));
    expect(wordPoints('tiger', 15, 20, 5)).toBeGreaterThan(wordPoints('tiger', 15, 20, 0));
  });
  it('category levels only take words from the list', () => {
    let L = 15; while (!levelConfig(L).category) L++;
    const s = newGame(L); const cat = s.cfg.category!;
    const w = CATEGORY_WORDS[cat][0]; s.letter = w[0];
    expect(check(s, dict, w)).toBeNull();
    const other = cat === 'animals' ? 'apple' : 'aardvark'; s.letter = 'a';
    expect(check(s, dict, other)).toBe('category');
  });
  it('a hint gives the start of a word that works and costs points', () => {
    const s = newGame(1); s.letter = 's'; s.score = 100;
    const h = takeHint(s, dict)!;
    expect(h[0]).toBe('s'); expect(s.score).toBe(70); expect(s.hints).toBe(0);
    expect(takeHint(s, dict)).toBeNull();
  });
  it('winning gives stars; losing gives none; friend mode never saves stars', () => {
    const s = newGame(1);
    for (let i = 0; i < 20 && s.phase === 'you'; i++) {
      const w = (dict.common.get(s.letter) ?? []).find((x) => x.length >= 4 && !check(s, dict, x)) ?? null;
      playYourTurn(s, dict, w, 2);
    }
    expect(s.phase).toBe('won'); expect(starsFor(s)).toBeGreaterThan(0);
    const l = newGame(1); for (let i = 0; i < 5 && l.phase === 'you'; i++) { timeout(l); tick(l, dict, 5); }
    expect(l.phase).toBe('lost'); expect(starsFor(l)).toBe(0);
    const f = newGame(1, true); expect(f.cfg.goal).toBe('beat'); expect(starsFor(f)).toBe(0);
  });
  it('friend mode: two players take turns', () => {
    const f = newGame(1, true); f.letter = 't';
    submit(f, dict, 'tiger'); expect(f.phase).toBe('p2');
    expect(submit(f, dict, 'rabbit').ok).toBe(true); expect(f.phase).toBe('you'); expect(f.botScore).toBeGreaterThan(0);
  });
  it('a level never scores near the server limit', () => {
    let max = 0;
    for (let L = 1; L <= 10000; L += 499) max = Math.max(max, playLevel(L, dict, 1).score);
    expect(max).toBeLessThan(10_000);
  });
});
