import { describe, expect, it } from 'vitest';
import { check, crossings, getPuzzle, KINDS, kindsOpen, makeRaw, oddCandidates, ordinalEn, PUZZLES_AVAILABLE, scoreFor, starsFor, triesUsed, truthSolutions } from './puzzles';

describe('Vikram aur Betaal puzzle path', () => {
  it('every one of the 10,000 puzzles passes the one-answer checker', () => {
    const bad: number[] = [];
    const kinds: Record<string, number> = {};
    for (let l = 1; l <= PUZZLES_AVAILABLE; l++) {
      const p = getPuzzle(l);
      if (!check(p).ok) bad.push(l);
      kinds[p.kind] = (kinds[p.kind] ?? 0) + 1;
    }
    expect(bad).toEqual([]);
    for (const k of KINDS) expect(kinds[k]).toBeGreaterThan(300);
  });

  it('opens a new kind every 10 puzzles in the first tree, starting with it', () => {
    expect(kindsOpen(1, 1)).toBe(1);
    expect(kindsOpen(1, 11)).toBe(2);
    expect(kindsOpen(1, 95)).toBe(10);
    expect(getPuzzle(1).kind).toBe('seq');
    expect(getPuzzle(21).kind).toBe('odd');
    expect(getPuzzle(91).kind).toBe('trains');
    expect(getPuzzle(1000).special).toBe('big');
  });

  it('solves the rule puzzles the same way the maker does', () => {
    expect(crossings(3, 3)).toBe(1);
    expect(crossings(5, 2)).toBe(7);
    expect(crossings(7, 3)).toBe(5);
    expect([...oddCandidates([4, 8, 12, 9])]).toEqual([9]);
    expect(oddCandidates([2, 4, 6, 9]).size).toBeGreaterThan(1);
    // 🧔: 👉👩 (true only if 👩), 👩: 🙅👩 (true unless 👩), 🧑: 👉🧑
    expect(truthSolutions(3, [{ by: 0, about: 1, did: true }, { by: 1, about: 1, did: false }, { by: 2, about: 2, did: true }], 1)).toEqual([0, 1]);
    expect(truthSolutions(3, [{ by: 0, about: 0, did: true }, { by: 1, about: 0, did: true }, { by: 2, about: 1, did: false }], 1)).toEqual([2]);
  });

  it('the same level always makes the same puzzle', () => {
    expect(JSON.stringify(makeRaw(4242, 0))).toBe(JSON.stringify(makeRaw(4242, 0)));
  });

  it('scores: stars for first try and time, nothing after two wrong tries', () => {
    expect(starsFor(0, 10, 40)).toBe(3);
    expect(starsFor(0, 60, 40)).toBe(2);
    expect(starsFor(1, 10, 40)).toBe(1);
    expect(starsFor(2, 10, 40)).toBe(0);
    expect(scoreFor(3, 0, 40)).toBe(300);
    expect(scoreFor(0, 0, 40)).toBe(0);
  });
});

describe('round 1: fair puzzles', () => {
  it('tests the cat too, so no truth puzzle has two right answers', () => {
    // the cat fits when every 👉 is false and every 🙅 is true: here only one of three tells the truth
    // 🧔: 👉🧔 (false for the cat), 👩: 👉👩 (false), 🧑: 🙅🧑 (true) -> the cat fits "only one tells the truth"
    expect(truthSolutions(4, [{ by: 0, about: 0, did: true }, { by: 1, about: 1, did: true }, { by: 2, about: 2, did: false }], 1)).toContain(3);
    for (let l = 1; l <= PUZZLES_AVAILABLE; l++) {
      const p = getPuzzle(l);
      if (p.kind !== 'truth' || p.choices.length !== 4 || p.choices[3] !== '🐈') continue;
      expect(p.answer).toBeGreaterThanOrEqual(0);
    }
    expect(getPuzzle(164).kind === 'truth' ? getPuzzle(164).answer : 0).toBeGreaterThanOrEqual(0);
  });
  it('writes proper English ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinalEn)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '31st']);
  });
  it('never says "0 h" or "0 min" in clock puzzles', () => {
    for (let l = 1; l <= 3000; l++) {
      const p = getPuzzle(l);
      if (p.kind !== 'clock') continue;
      if (p.text.k === 'pz_clock') { expect(p.text.v!.h).toBeGreaterThan(0); expect(p.text.v!.m).toBeGreaterThan(0); }
      if (p.text.k === 'pz_clock_m') expect(p.text.v!.h).toBe(0);
      if (p.text.k === 'pz_clock_h') expect(p.text.v!.m).toBe(0);
    }
  });
  it('the second hint uses one of the two tries', () => {
    expect(triesUsed(0, 0)).toBe(0);
    expect(triesUsed(0, 1)).toBe(0);
    expect(triesUsed(0, 2)).toBe(1);
    expect(triesUsed(1, 2)).toBe(2);
    expect(starsFor(triesUsed(0, 2), 5, 40)).toBe(1);
  });
});
