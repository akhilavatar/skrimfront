/** Couples round 4: Truth or Dare for two, and Memory Match — the rules both phones share. */
import { describe, expect, it } from 'vitest';
import { applyCtd, makeSpin, newCtd, parseCtdMove, pickPrompt, type CtdMove, type CtdState } from './truthdare';
import { applyMem, deal, memWinner, newMem, parseMemMove, questionFor, MEMORY_EMOJIS, MEMORY_QUESTIONS, type MemState } from './memory';
import { sliceAt } from '../truthdare/wheelSpin';

const size = () => 60;
const seq = (r: () => number) => r;
function rng(seed: number) { let a = seed; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; }

describe('couples truth or dare', () => {
  const started = () => applyCtd(newCtd(), { t: 'start', r: 1, pack: 'spicy' }, 0, size);
  it('a game starts with seat 0 spinning; only seat 0 can start it online', () => {
    const s = started();
    expect(s.phase).toBe('spin'); expect(s.pack).toBe('spicy'); expect(s.spinner).toBe(0);
    expect(applyCtd(newCtd(), { t: 'start', r: 1, pack: 'couples' }, 1, size).phase).toBe('setup');
  });
  it('a spin lands on who it says; a fake spin or the wrong spinner is ignored', () => {
    const s = started();
    const spin = makeSpin(s, 1, seq(rng(7)));
    expect(sliceAt(spin.to, 2)).toBe(spin.who);
    expect(applyCtd(s, spin, 1, size)).toBe(s); // not their spin
    const fake: CtdMove = { ...spin, who: (spin.who === 0 ? 1 : 0) as 0 | 1 };
    expect(applyCtd(s, fake, 0, size)).toBe(s);
    const s2 = applyCtd(s, spin, 0, size);
    expect(s2.phase).toBe('choose'); expect(s2.who).toBe(spin.who); expect(s2.spin!.id).toBe(1); expect(s2.rest).toBe(spin.to);
  });
  it('the picked player chooses and finishes; scores follow the party rules; spinners take turns', () => {
    let s: CtdState = started();
    s = applyCtd(s, { ...makeSpin(s, 0, rng(3)), who: 0, to: 0 } as CtdMove, 0, size); // landing check fails: still spinning
    expect(s.phase).toBe('spin');
    const sp = makeSpin(s, 0, rng(11)); s = applyCtd(s, sp, 0, size);
    const who = s.who!;
    expect(applyCtd(s, { t: 'choose', r: 1, kind: 'D', prompt: 3 }, (who === 0 ? 1 : 0), size)).toBe(s);
    expect(applyCtd(s, { t: 'choose', r: 1, kind: 'D', prompt: 99 }, who, size)).toBe(s);
    s = applyCtd(s, { t: 'choose', r: 1, kind: 'D', prompt: 3 }, who, size);
    expect(s.phase).toBe('card'); expect(s.used.D).toEqual([3]);
    s = applyCtd(s, { t: 'result', r: 1, res: 'done' }, who, size);
    expect(s.scores.players[who].score).toBe(2); expect(s.phase).toBe('spin'); expect(s.spinner).toBe(1);
    expect(s.last).toMatchObject({ who, gained: 2 });
  });
  it('first to 10 ends the game; a late move from an old game is ignored; a new game starts fresh', () => {
    let s: CtdState = started(), guard = 0;
    while (s.phase !== 'over' && guard++ < 100) {
      s = applyCtd(s, makeSpin(s, 0, rng(guard)), null, size);
      s = applyCtd(s, { t: 'choose', r: 1, kind: 'D', prompt: pickPrompt(s, 'D', 60, rng(guard)) }, null, size);
      s = applyCtd(s, { t: 'result', r: 1, res: 'done' }, null, size);
    }
    expect(s.phase).toBe('over'); expect(s.scores.winner).not.toBeNull();
    expect(applyCtd(s, { t: 'result', r: 1, res: 'done' }, null, size)).toBe(s);
    const again = applyCtd(s, { t: 'start', r: 2, pack: 'couples' }, 0, size);
    expect(again.scores.players[0].score).toBe(0); expect(again.spinner).toBe(1); expect(again.rest).toBe(s.rest);
    expect(applyCtd(again, { t: 'start', r: 1, pack: 'spicy' }, 0, size)).toBe(again);
  });
  it('prompts don\'t repeat until the deck runs out; moves from the other phone are checked', () => {
    let s = started();
    const seen = new Set<number>();
    for (let k = 0; k < 5; k++) { const p = pickPrompt(s, 'T', 5, rng(k + 1)); expect(seen.has(p)).toBe(false); seen.add(p); s = { ...s, used: { ...s.used, T: [...s.used.T, p] } }; }
    expect(seen.size).toBe(5);
    expect(parseCtdMove({ t: 'spin', r: 1, who: 2, to: 10, ms: 4000 })).toBeNull();
    expect(parseCtdMove({ t: 'choose', r: 1, kind: 'X', prompt: 1 })).toBeNull();
    expect(parseCtdMove({ t: 'result', r: 0, res: 'done' })).toBeNull();
    expect(parseCtdMove({ t: 'start', r: 1, pack: 'couples' })).toEqual({ t: 'start', r: 1, pack: 'couples' });
  });
});

describe('memory match', () => {
  const start = (seed = 42) => applyMem(newMem(), { t: 'start', r: 1, seed }, 0);
  it('deals eight pairs the same way on both phones', () => {
    const a = deal(5), b = deal(5);
    expect(a).toEqual(b); expect(a).toHaveLength(MEMORY_EMOJIS.length * 2);
    for (const e of MEMORY_EMOJIS) expect(a.filter((x) => x === e)).toHaveLength(2);
    expect(deal(6)).not.toEqual(a);
  });
  it('a miss passes the turn; the two cards turn back on the next flip', () => {
    let s: MemState = start();
    const a = 0, b = s.cards.findIndex((c, i) => i > 0 && c !== s.cards[0]);
    s = applyMem(s, { t: 'flip', r: 1, i: a }, 0);
    expect(applyMem(s, { t: 'flip', r: 1, i: a }, 0)).toBe(s); // same card twice
    s = applyMem(s, { t: 'flip', r: 1, i: b }, 0);
    expect(s.turn).toBe(1); expect(s.open).toEqual([a, b]);
    expect(applyMem(s, { t: 'flip', r: 1, i: 3 }, 0)).toBe(s); // not seat 0's turn now
    s = applyMem(s, { t: 'flip', r: 1, i: a }, 1);
    expect(s.open).toEqual([a]);
  });
  it('a pair scores, asks the partner a question, and the same player goes again', () => {
    let s: MemState = start();
    const a = 0, b = s.cards.findIndex((c, i) => i > 0 && c === s.cards[0]);
    s = applyMem(applyMem(s, { t: 'flip', r: 1, i: a }, 0), { t: 'flip', r: 1, i: b }, 0);
    expect(s.pairs).toEqual([1, 0]); expect(s.phase).toBe('question'); expect(s.question).toBe(questionFor(42, 0));
    expect(applyMem(s, { t: 'answered', r: 1 }, 0)).toBe(s); // the partner answers, not you
    s = applyMem(s, { t: 'answered', r: 1 }, 1);
    expect(s.phase).toBe('play'); expect(s.turn).toBe(0);
  });
  it('clearing every pair ends the game after the last question', () => {
    let s: MemState = applyMem(newMem(), { t: 'start', r: 1, seed: 9 }, null);
    for (const e of MEMORY_EMOJIS) {
      const [a, b] = s.cards.map((c, i) => (c === e ? i : -1)).filter((i) => i >= 0);
      s = applyMem(applyMem(s, { t: 'flip', r: 1, i: a }, null), { t: 'flip', r: 1, i: b }, null);
      s = applyMem(s, { t: 'answered', r: 1 }, null);
    }
    expect(s.phase).toBe('over'); expect(s.pairs).toEqual([8, 0]); expect(memWinner(s)).toBe(0);
    expect(new Set(Array.from({ length: 8 }, (_, k) => questionFor(9, k))).size).toBe(8);
    expect(MEMORY_QUESTIONS.length).toBeGreaterThanOrEqual(30);
    expect(parseMemMove({ t: 'flip', r: 1, i: 16 })).toBeNull();
    expect(parseMemMove({ t: 'answered', r: 2 })).toEqual({ t: 'answered', r: 2 });
  });
});
