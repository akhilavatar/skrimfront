/** Truth or Dare "Together" scores and the wheel's maths. */
import { describe, expect, it } from 'vitest';
import { newScores, scoreTurn, ranking, WIN_AT } from './partyScore';
import { flickPower, pegAt, rotationAt, sliceAt, spinTarget } from './wheelSpin';

describe('party scores', () => {
  it('truth +1, dare +2, chicken −1 but never below 0', () => {
    let s = newScores(2);
    s = scoreTurn(s, 0, 'truth').scores; expect(s.players[0].score).toBe(1);
    s = scoreTurn(s, 1, 'dare').scores; expect(s.players[1].score).toBe(2);
    s = scoreTurn(s, 0, 'chicken').scores; expect(s.players[0].score).toBe(0);
    const r = scoreTurn(s, 0, 'chicken'); expect(r.gained).toBe(0); expect(r.scores.players[0].score).toBe(0);
  });
  it('three dares in a row earn a Double Dare; the next dare counts twice; a chicken loses it', () => {
    let s = newScores(2);
    for (let k = 0; k < 2; k++) s = scoreTurn(s, 0, 'dare').scores;
    const third = scoreTurn(s, 0, 'dare'); expect(third.earnedDouble).toBe(true); s = third.scores;
    expect(s.players[0].double).toBe(true); expect(s.players[0].score).toBe(6);
    const fourth = scoreTurn(s, 0, 'dare'); expect(fourth.usedDouble).toBe(true); expect(fourth.gained).toBe(4);
    s = newScores(1); for (let k = 0; k < 3; k++) s = scoreTurn(s, 0, 'dare', 99).scores;
    s = scoreTurn(s, 0, 'chicken', 99).scores; expect(s.players[0].double).toBe(false); expect(s.players[0].streak).toBe(0);
  });
  it('a truth restarts the dare streak; the old scores are never changed', () => {
    const a = scoreTurn(scoreTurn(newScores(1), 0, 'dare').scores, 0, 'dare').scores;
    const b = scoreTurn(a, 0, 'truth').scores;
    expect(a.players[0].streak).toBe(2); expect(b.players[0].streak).toBe(0); expect(b.players[0].best).toBe(2);
  });
  it('first to 10 wins, and nothing scores after that', () => {
    let s = newScores(2), guard = 0;
    while (s.winner === null && guard++ < 50) s = scoreTurn(s, 1, 'dare').scores;
    expect(s.winner).toBe(1); expect(s.players[1].score).toBeGreaterThanOrEqual(WIN_AT);
    expect(scoreTurn(s, 0, 'dare').scores).toBe(s);
    expect(ranking(s)).toEqual([1, 0]);
  });
});

describe('wheel spin', () => {
  it('lands on the chosen slice for any number of players and any start', () => {
    for (const n of [2, 3, 5, 8]) for (let i = 0; i < n; i++) for (const from of [0, 123.4, -50, 7200]) for (const off of [0, 0.5, 1]) {
      const to = spinTarget(from, i, n, 4, off);
      expect(sliceAt(to, n)).toBe(i);
      expect(to - from).toBeGreaterThanOrEqual(4 * 360);
      expect(to - from).toBeLessThan(5 * 360);
    }
  });
  it('eases out and ends exactly on target; pegs tick once per slice', () => {
    expect(rotationAt(10, 1000, 4000, 0)).toBe(10);
    expect(rotationAt(10, 1000, 4000, 4000)).toBe(1000);
    expect(rotationAt(10, 1000, 4000, 1000)).toBeGreaterThan(505);
    expect(pegAt(justPastPointer(90), 4) - pegAt(justPastPointer(0), 4)).toBe(1);
  });
  it('a harder flick spins more turns for longer', () => {
    const soft = flickPower(0), hard = flickPower(5);
    expect(soft.turns).toBe(3); expect(hard.turns).toBe(8); expect(hard.ms).toBeGreaterThan(soft.ms);
  });
});
function justPastPointer(d: number) { return 270 + d + 1; }
