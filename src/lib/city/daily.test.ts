import { describe, expect, it } from 'vitest';
import { dailyCity, weeklyCityOf, decode } from './daily';
import { makeCity, cityAt, thingsAt, checked } from './maker';
import { carefulInputs, replay, result } from './sim';
import { encodeInputs } from '../arcade/inputs';

describe('Bharat 2047 City Builder maker', () => {
  it('makes the same city every time from the same numbers', () => {
    expect(JSON.stringify(makeCity(1, 345, 0))).toBe(JSON.stringify(makeCity(1, 345, 0)));
    expect(JSON.stringify(makeCity(1, 345, 0))).not.toBe(JSON.stringify(makeCity(1, 346, 0)));
  });
  it('every sampled city of region 1 passes the checker', () => {
    for (let local = 13; local <= 1000; local += 197) expect([local, checked(cityAt(1, local)) !== null]).toEqual([local, true]);
  });
  it('brings something new every 10 cities', () => {
    expect(thingsAt(1, 10)).toEqual([]);
    expect(thingsAt(1, 11).length).toBe(1);
  });
});

describe('Bharat 2047 City Builder daily city', () => {
  it('is the same city for everyone on a day, and a different one the next day', () => {
    expect(JSON.stringify(dailyCity('2027-01-04', 1))).toBe(JSON.stringify(dailyCity('2027-01-04', 1)));
    expect(JSON.stringify(dailyCity('2027-01-04', 1))).not.toBe(JSON.stringify(dailyCity('2027-01-05', 1)));
    expect(weeklyCityOf('2027-01-04', 1).kind).toBe('challenge');
  });
  it('a recording sent to the server replays to the same score', () => {
    const l = dailyCity('2027-01-04', 1);
    const { inputs, state } = carefulInputs(l);
    const back = decode(encodeInputs(inputs))!;
    expect(result(l, replay(l, back)).score).toBe(result(l, state).score);
    expect(result(l, state).won).toBe(true);
  });
  it('turns away recordings it cannot read', () => {
    expect(decode('0.h00,5.q')).toBeNull();
    expect(decode('5.h00,2.y')).toBeNull();
    expect(decode('')).toEqual([]);
  });
});
