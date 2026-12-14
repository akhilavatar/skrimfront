/**
 * Quiz Battle: the question bank (size, every question well-formed, no
 * duplicates), level settings, the game rules, and a sample of the
 * 10,000-level test run (the full run is a separate script).
 */
import { describe, expect, it } from 'vitest';
import { CATS, getBank, parseFile, clean } from './bank';
import { HAND_FILES } from './bank/index';
import { generatedQuestions } from './gen/index';
import { answer, answerIndex, levelConfig, MAX_LEVEL, newFriendsGame, newGame, starsFor, takeFifty, takeFreeze, takeSkip, tick, THEMES } from './engine';
import { playLevel } from './autoPlayer';

const bank = getBank();
const run = (s: ReturnType<typeof newGame>, secs: number) => { for (let i = 0; i < secs * 10; i++) tick(s, 0.1); };

describe('quiz bank', () => {
  it('has over 10,000 questions: about 6,000 hand-written and 4,000+ made from checked lists', () => {
    expect(bank.length).toBeGreaterThanOrEqual(10_000);
    const gen = new Set(generatedQuestions().map((g) => g.q + '|' + g.a[0]));
    const hand = bank.filter((q) => !gen.has(q.q + '|' + q.a[0])).length;
    expect(hand).toBeGreaterThanOrEqual(5_800);
    expect(bank.length - hand).toBeGreaterThanOrEqual(4_000);
  });
  it('every question is well-formed: 4 different answers, a known category, unique ids', () => {
    const ids = new Set<number>();
    for (const q of bank) {
      expect(q.a).toHaveLength(4);
      expect(new Set(q.a.map((x) => x.toLowerCase())).size).toBe(4);
      expect(q.cat in CATS).toBe(true);
      expect([1, 2, 3]).toContain(q.d);
      expect(ids.has(q.id)).toBe(false); ids.add(q.id);
      expect(q.q).not.toMatch(/ — |\bactually\b/i);
    }
  });
  it('drops malformed lines and near-duplicates', () => {
    expect(parseFile('gk', '1|Too few|fields\n2|What is the capital of India?|New Delhi|Mumbai|Kolkata|Chennai\n4|Bad level|a|b|c|d')).toHaveLength(1);
    expect(clean({ d: 1, cat: 'gk', q: 'Which is right — or is it?', a: ['a', 'b', 'c', 'd'] })).toBeNull();
    expect(clean({ d: 1, cat: 'gk', q: 'Same answers twice here?', a: ['a', 'A', 'c', 'd'] })).toBeNull();
    const caps = bank.filter((q) => /^(who is (called|known as)) 'captain cool'/i.test(q.q));
    expect(caps.length).toBeLessThanOrEqual(1);
  });
  it('every category and theme has questions at every difficulty it needs', () => {
    for (const c of Object.keys(CATS)) expect(bank.filter((q) => q.cat === c).length).toBeGreaterThan(100);
    for (const t of THEMES) for (const d of [1, 2]) expect(bank.filter((q) => q.d === d && (!t.cats.length || t.cats.includes(q.cat))).length).toBeGreaterThan(60);
    expect(HAND_FILES.length).toBeGreaterThan(25);
  });
});

describe('quiz levels', () => {
  it('ramps up: harder questions, less time, more bots; tough every 10th, boss every 50th', () => {
    const a = levelConfig(1), b = levelConfig(5000);
    expect(a.n).toBe(6); expect(a.bots).toBe(1); expect(a.mix[0]).toBe(1);
    expect(b.time).toBeLessThan(a.time); expect(b.mix[2]).toBeGreaterThan(0.2);
    expect(levelConfig(301).bots).toBe(3);
    expect(levelConfig(50).goal).toBe('boss'); expect(levelConfig(50).n).toBe(10); expect(levelConfig(40).tough).toBe(true);
    expect(levelConfig(MAX_LEVEL + 5).level).toBe(MAX_LEVEL);
    expect(levelConfig(2).fifty).toBe(false); expect(levelConfig(3).fifty).toBe(true); expect(levelConfig(15).freeze).toBe(true);
  });
  it('fingerprint of the bank + level settings (the server copy must match)', () => {
    let h = 0;
    const t = JSON.stringify([bank.length, bank[0].id, bank[bank.length - 1].id, ...[1, 77, 1234, 5000, 9999].map((L) => { const c = levelConfig(L); return [c.goal, c.theme, c.n, c.time, c.bots, c.botSkill, c.target, c.streak]; })]);
    for (const ch of t) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
    expect(h).toBe(1246109620); // same number in signaling's test/part47-quiz-party.test.ts — change both together
  });
});

describe('quiz rules', () => {
  it('picks new questions first and the theme\'s categories', () => {
    const s1 = newGame(120, 1, bank);
    const seen = new Set(s1.qs.map((q) => q.id));
    const s2 = newGame(120, 1, bank, seen);
    expect(s2.qs.some((q) => seen.has(q.id))).toBe(false);
    const th = THEMES.find((t) => t.id === s1.cfg.theme)!;
    if (th.cats.length) expect(s1.qs.filter((q) => th.cats.includes(q.cat)).length).toBeGreaterThanOrEqual(s1.qs.length - 2);
  });
  it('right + fast answers score more; the bots lock in; the reveal moves on', () => {
    const s = newGame(30, 2, bank);
    expect(answer(s, 0, 0)).toBe(false); // intro delay
    run(s, 2);
    const ans = answerIndex(s);
    expect(answer(s, 0, ans)).toBe(true);
    expect(s.phase).toBe('reveal');
    expect(s.players[0].score).toBeGreaterThan(150);
    expect(s.players.slice(1).every((b) => b.pick !== -1)).toBe(true);
    run(s, 3);
    expect(s.phase).toBe('ask'); expect(s.asked).toBe(1);
    run(s, 30); // you time out
    expect(s.players[0].streak).toBe(0); expect(s.players[0].pick === -2 || s.phase === 'ask').toBe(true);
  });
  it('lifelines: 50:50 hides two wrong answers, skip swaps the question, +10 s', () => {
    const s = newGame(40, 1, bank);
    run(s, 1);
    const ans = answerIndex(s);
    expect(takeFifty(s)).toBe(true); expect(s.hidden).toHaveLength(2); expect(s.hidden).not.toContain(ans); expect(takeFifty(s)).toBe(false);
    expect(answer(s, 0, s.hidden[0])).toBe(false);
    const id = s.qs[s.qi].id; expect(takeSkip(s)).toBe(true); expect(s.qs[s.qi].id).not.toBe(id); expect(s.hidden).toHaveLength(0);
    run(s, 1);
    const lim = s.limit; expect(takeFreeze(s)).toBe(true); expect(s.limit).toBe(lim + 10);
  });
  it('sudden death ends at 0 hearts; stars come from right answers', () => {
    let L = 12; while (levelConfig(L).goal !== 'lives') L++;
    const s = newGame(L, 1, bank);
    while (s.phase === 'ask' || s.phase === 'reveal') { if (s.phase === 'ask' && s.t > 0.5 && s.players[0].pick === -1) answer(s, 0, (answerIndex(s) + 1) % 4); tick(s, 0.1); }
    expect(s.phase).toBe('lost'); expect(s.players[0].lives).toBe(0); expect(starsFor(s)).toBe(0);
  });
  it('friends game: reveal when everyone has answered; top score wins', () => {
    const s = newFriendsGame(['A', 'B', 'C'], 99, bank, 5);
    expect(s.players.every((p) => !p.bot)).toBe(true);
    for (let q = 0; q < 5; q++) {
      run(s, 1);
      const ans = answerIndex(s);
      answer(s, 0, ans); answer(s, 1, (ans + 1) % 4);
      expect(s.phase).toBe('ask');
      answer(s, 2, ans);
      expect(s.phase).toBe('reveal');
      run(s, 3);
    }
    expect(s.phase).toBe('over');
    const over = s.events.find((e) => e.k === 'over') as { winners: number[] };
    expect(over.winners).not.toContain(1);
  });
  it('a sample of the test run: the test player wins every level within 5 tries', () => {
    for (const L of [1, 2, 3, 7, 10, 25, 50, 99, 100, 250, 500, 1000, 2500, 5000, 7777, 9999, 10000]) expect(playLevel(L, bank).won).toBe(true);
  }, 30_000);
});
