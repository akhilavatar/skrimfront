import { describe, expect, it } from 'vitest';
import { dailyPuzzle, weeklyPuzzleOf, decode } from './daily';
import { makePuzzle, puzzleAt, thingsAt, checked } from './maker';
import { carefulInputs, replay, result } from './sim';
import { encodeInputs } from '../arcade/inputs';

describe('Indus Seal Decoder puzzle maker', () => {
  it('makes the same spot every time from the same numbers', () => {
    expect(JSON.stringify(makePuzzle(1, 345, 0))).toBe(JSON.stringify(makePuzzle(1, 345, 0)));
    expect(JSON.stringify(makePuzzle(1, 345, 0))).not.toBe(JSON.stringify(makePuzzle(1, 346, 0)));
  });
  it('every sampled puzzle of world 1 passes the checker', () => {
    for (let local = 13; local <= 1000; local += 97) expect([local, checked(puzzleAt(1, local)) !== null]).toEqual([local, true]);
  });
  it('brings something new every 10 puzzles', () => {
    expect(thingsAt(1, 10)).toEqual([]);
    expect(thingsAt(1, 11).length).toBe(1);
  });
});

describe('Indus Seal Decoder daily puzzle', () => {
  it('is the same puzzle for everyone on a day, and a different one the next day', () => {
    expect(JSON.stringify(dailyPuzzle('2027-01-04', 1))).toBe(JSON.stringify(dailyPuzzle('2027-01-04', 1)));
    expect(JSON.stringify(dailyPuzzle('2027-01-04', 1))).not.toBe(JSON.stringify(dailyPuzzle('2027-01-05', 1)));
    expect(weeklyPuzzleOf('2027-01-04', 1).kind).toBe('challenge');
  });
  it('a recording sent to the server replays to the same score', () => {
    const l = dailyPuzzle('2027-01-04', 1);
    const { inputs, state } = carefulInputs(l);
    const back = decode(encodeInputs(inputs))!;
    expect(result(l, replay(l, back)).score).toBe(result(l, state).score);
    expect(result(l, state).won).toBe(true);
  });
  it('turns away recordings it cannot read', () => {
    expect(decode('0.p001,5.q')).toBeNull();
    expect(decode('5.p001,2.h')).toBeNull();
    expect(decode('')).toEqual([]);
  });
});
