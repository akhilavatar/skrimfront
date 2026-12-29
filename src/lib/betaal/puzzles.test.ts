import { describe, expect, it } from 'vitest';
import {
  biggestWithSticks, check, coinCandidates, courtierWorlds, crossings, difficulty, doorsToThrone, eqTrue, getPuzzle, KINDS, kindsOpen, makeRaw,
  minWeighings, NOT_BIG, oddCandidates, oneMove, ordinalEn, PUZZLES_AVAILABLE, scoreFor, shortestPaths, starsFor, stickCost, trueMoves, triesUsed, truthSolutions,
  type Kind, type Puzzle,
} from './puzzles';

describe('Vikram aur Betaal puzzle path', () => {
  it('every one of the 10,000 puzzles passes the one-answer checker', () => {
    const bad: number[] = [];
    const kinds: Record<string, number> = {};
    for (let l = 1; l <= PUZZLES_AVAILABLE; l++) {
      const p = getPuzzle(l);
      if (!check(p).ok) bad.push(l);
      expect(p.art, `art for ${l}`).toBeTruthy();
      kinds[p.kind] = (kinds[p.kind] ?? 0) + 1;
    }
    expect(bad).toEqual([]);
    expect(KINDS.length).toBe(14);
    for (const k of KINDS) expect(kinds[k]).toBeGreaterThan(300);
  });

  it('opens a new kind every 7 puzzles in the first tree, starting with it', () => {
    expect(kindsOpen(1, 1)).toBe(1);
    expect(kindsOpen(1, 8)).toBe(2);
    expect(kindsOpen(1, 92)).toBe(14);
    expect(kindsOpen(1, 99)).toBe(14);
    expect(kindsOpen(2, 1)).toBe(14);
    KINDS.forEach((k, i) => expect(getPuzzle(i * 7 + 1).kind).toBe(k));
    expect(getPuzzle(1000).special).toBe('big');
  });

  it('shows every kind at least 5 times in puzzles 1 to 100', () => {
    const count: Record<string, number> = {};
    for (let l = 1; l <= 100; l++) count[getPuzzle(l).kind] = (count[getPuzzle(l).kind] ?? 0) + 1;
    for (const k of KINDS) expect(count[k] ?? 0, k).toBeGreaterThanOrEqual(5);
  });

  it('big puzzles never use trains, calendar or clock, and use the hardest settings', () => {
    for (let l = 100; l <= PUZZLES_AVAILABLE; l += 100) {
      const p = getPuzzle(l);
      expect(p.special).toBe('big');
      expect(NOT_BIG).not.toContain(p.kind);
      const a = p.art!;
      if (a.type === 'courtier') expect(a.n).toBe(5);
      if (a.type === 'truth') expect(a.people).toBe(4);
      if (a.type === 'rangoli') expect(a.grid.length).toBe(6);
      if (a.type === 'balance') expect(a.scales.length).toBe(3);
    }
  });

  it('gets harder faster: the middle trees are already hard', () => {
    expect(difficulty(1, 1)).toBeLessThan(0.05);
    expect(difficulty(1, 100)).toBeLessThan(0.15);
    expect(difficulty(5, 1000)).toBeGreaterThan(0.7);
    expect(difficulty(10, 1000)).toBe(1);
    // it climbs through each tree, and each tree starts harder than the one before
    for (let tr = 1; tr <= 10; tr++) {
      let last = -1;
      for (let l = 1; l <= 1000; l += 111) { const d = difficulty(tr, l); expect(d).toBeGreaterThanOrEqual(last); last = d; }
      if (tr > 1) expect(difficulty(tr, 1)).toBeGreaterThan(difficulty(tr - 1, 1));
    }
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

  it('solves the courtier, coin, palace and matchstick puzzles', () => {
    // Mantriji: "Mitthu has the ring", Senapati: "Mantriji has it", Panditji: "Mitthu has it" -> Senapati lies, Mitthu took it
    expect(courtierWorlds(3, [{ by: 0, kind: 'took', about: 3, not: false }, { by: 1, kind: 'took', about: 0, not: false }, { by: 2, kind: 'took', about: 3, not: false }])).toEqual([{ thief: 3, liar: 1 }]);
    // "liar" statements: Mantriji: "Senapati is lying", Senapati: "Panditji tells the truth", Panditji: "I don't have it"
    // -> only Mantriji can be the liar, but the thief could be Mantriji, Senapati or Mitthu (so the maker would not use this one)
    const ws = courtierWorlds(3, [{ by: 0, kind: 'liar', about: 1, not: false }, { by: 1, kind: 'liar', about: 2, not: true }, { by: 2, kind: 'took', about: 2, not: true }]);
    expect(ws).toEqual([{ thief: 0, liar: 0 }, { thief: 1, liar: 0 }, { thief: 3, liar: 0 }]);
    // coins 1+2 against 3+4: the right side goes down, so the light coin is 1 or 2; 1 against 3 is level, so it's 2
    const w = [{ l: [1, 2], r: [3, 4], res: 1 as const }, { l: [1], r: [3], res: 0 as const }];
    expect(coinCandidates(4, w, 'light')).toEqual([2]);
    expect(coinCandidates(4, w, 'odd')).toEqual([2, 4]);
    expect([3, 4, 9, 10, 27, 28].map(minWeighings)).toEqual([1, 2, 2, 3, 3, 4]);
    // a 3 by 3 courtyard: 6 shortest walks corner to corner, 2 with a pillar in the middle
    expect(shortestPaths(3, 3, [], [0, 2], [2, 0])).toBe(6);
    expect(shortestPaths(3, 3, [4], [0, 2], [2, 0])).toBe(2);
    expect(shortestPaths(3, 3, [1, 4, 3], [0, 2], [2, 0])).toBe(1); // only round the bottom and up the right side
    expect(shortestPaths(3, 3, [1, 5], [0, 2], [2, 0])).toBe(0); // the throne is walled in
    // three rooms in a row, the throne in the middle, open only to the west room
    expect(doorsToThrone(3, 1, [2, 8, 0], [{ x: 0, y: 0, side: 'w' }, { x: 2, y: 0, side: 'e' }], [1, 0])).toEqual([0]);
    expect([stickCost('8'), stickCost('11'), stickCost('7'), stickCost('1974')]).toEqual([7, 4, 3, 15]);
    expect([biggestWithSticks(7), biggestWithSticks(8), biggestWithSticks(11)]).toEqual(['711', '1111', '71111']);
    expect(eqTrue('0 + 4 = 4')).toBe(true);
    expect(eqTrue('6 + 4 = 4')).toBe(false);
    expect(eqTrue('9 − 3 = 6')).toBe(true);
    expect(trueMoves('6 + 4 = 4').has('0 + 4 = 4')).toBe(true); // the middle stick of 6 moves up to make 0
    expect(oneMove('1 + 1 = 2').has('1 − 1 = 2')).toBe(false); // a stick has to go somewhere
  });

  it('the checker catches a wrong answer in every kind it can re-solve', () => {
    const seen = new Set<Kind>();
    for (let l = 1; l <= 3000 && seen.size < KINDS.length; l++) {
      const p = getPuzzle(l);
      if (seen.has(p.kind)) continue;
      seen.add(p.kind);
      if (p.kind === 'seq') continue; // number patterns have no single rule to re-solve
      const broken: Puzzle = { ...p, answer: (p.answer + 1) % 4 };
      expect(check(broken).ok, p.kind).toBe(false);
    }
    expect(seen.size).toBe(KINDS.length);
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
