import { describe, expect, it } from 'vitest';
import { dailyRush, weeklyRushOf, decode } from './daily';
import { makeRush, rushAt, thingsAt, checked } from './maker';
import { carefulInputs, replay, result } from './sim';
import { encodeInputs } from '../arcade/inputs';

describe('Chai Tapri Tycoon rush maker', () => {
  it('makes the same spot every time from the same numbers', () => {
    expect(JSON.stringify(makeRush(1, 345, 0))).toBe(JSON.stringify(makeRush(1, 345, 0)));
    expect(JSON.stringify(makeRush(1, 345, 0))).not.toBe(JSON.stringify(makeRush(1, 346, 0)));
  });
  it('every sampled rush of place 1 passes the checker', () => {
    for (let local = 13; local <= 1000; local += 97) expect([local, checked(rushAt(1, local)) !== null]).toEqual([local, true]);
  });
  it('brings something new every 10 rushes', () => {
    expect(thingsAt(1, 10)).toEqual([]);
    expect(thingsAt(1, 11).length).toBe(1);
  });
});

describe('Chai Tapri Tycoon daily rush', () => {
  it('is the same rush for everyone on a day, and a different one the next day', () => {
    expect(JSON.stringify(dailyRush('2027-01-04', 1))).toBe(JSON.stringify(dailyRush('2027-01-04', 1)));
    expect(JSON.stringify(dailyRush('2027-01-04', 1))).not.toBe(JSON.stringify(dailyRush('2027-01-05', 1)));
    expect(weeklyRushOf('2027-01-04', 1).kind).toBe('challenge');
  });
  it('a recording sent to the server replays to the same score', () => {
    const l = dailyRush('2027-01-04', 1);
    const { inputs, state } = carefulInputs(l);
    const back = decode(encodeInputs(inputs))!;
    expect(result(l, replay(l, back)).score).toBe(result(l, state).score);
    expect(result(l, state).won).toBe(true);
  });
  it('turns away recordings it cannot read', () => {
    expect(decode('0.d01,5.q')).toBeNull();
    expect(decode('5.d01,2.c0')).toBeNull();
    expect(decode('')).toEqual([]);
  });
});
