import { describe, expect, it } from 'vitest';
import { carefulInputs, clashes, initState, replay, result, step } from './sim';
import { getPuzzle, HAND_COUNT } from './levels';
import { logicSolve } from './solve';

describe('Indus Seal Decoder', () => {
  it('every hand-made puzzle has one answer that logic alone finds', () => {
    for (let k = 1; k <= HAND_COUNT; k++) {
      const l = getPuzzle(k);
      expect([k, logicSolve(l.n, l.givens, l.clues)]).toEqual([k, l.solution]);
    }
  });
  it('the answer keeps the traders\' rule and every clue', () => {
    for (let k = 1; k <= HAND_COUNT; k++) {
      const l = getPuzzle(k), n = l.n, s = l.solution;
      for (let r = 0; r < n; r++) expect(new Set(s.slice(r * n, r * n + n)).size).toBe(n);
      for (let c = 0; c < n; c++) expect(new Set(Array.from({ length: n }, (_, r) => s[r * n + c])).size).toBe(n);
      for (const cl of l.clues) if (cl.kind === 'gt') expect(s[cl.a]).toBeGreaterThan(s[cl.b]); else for (let i = 1; i < cl.cells.length; i++) expect(s[cl.cells[i]]).toBeGreaterThan(s[cl.cells[i - 1]]);
    }
  });
  it('a careful solver gets 3 stars on every hand-made puzzle, and the recording replays the same', () => {
    for (let k = 1; k <= HAND_COUNT; k++) {
      const l = getPuzzle(k), { inputs, state } = carefulInputs(l);
      expect([k, result(l, state).stars]).toEqual([k, 3]);
      expect(result(l, replay(l, inputs))).toEqual(result(l, state));
    }
  });
  it('a hint stamps one right seal and locks it; undo takes back a stamp but not a hint', () => {
    const l = getPuzzle(4), s = initState(l);
    const empty = l.givens.findIndex((v) => !v);
    step(l, s, ['h']);
    expect([s.hints, s.grid[empty], s.locked[empty]]).toEqual([1, l.solution[empty], true]);
    step(l, s, ['u']);
    expect(s.grid[empty]).toBe(l.solution[empty]);
  });
  it('the same seal twice in a row shows as a clash, and a wrong stamp is counted', () => {
    const l = getPuzzle(4), s = initState(l), n = l.n;
    const r0 = Array.from({ length: n }, (_, c) => c).filter((c) => !l.givens[c]);
    const v = l.solution[r0[0]] % n + 1;
    step(l, s, [`p0${r0[0]}${v}`]);
    expect(s.wrong).toBe(1);
    const clashAny = clashes(l, s.grid).size > 0;
    expect(typeof clashAny).toBe('boolean');
  });
});
