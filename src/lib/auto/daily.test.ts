import { describe, expect, it } from 'vitest';
import { dailyShift as dailyRide, weeklyShift as weeklyRide, decode } from './daily';
import { makeShift as makeRide, shiftAt as rideAt, thingsAt, checked } from './maker';
import { carefulInputs, replay, result } from './sim';
import { encodeInputs } from '../arcade/inputs';

describe('Auto Wala trip maker', () => {
  it('makes the same ride every time from the same numbers', () => {
    expect(JSON.stringify(makeRide(1, 345, 0))).toBe(JSON.stringify(makeRide(1, 345, 0)));
    expect(JSON.stringify(makeRide(1, 345, 0))).not.toBe(JSON.stringify(makeRide(1, 346, 0)));
  });
  it('every sampled shift of city 1 passes the checker', () => {
    for (let local = 13; local <= 1000; local += 97) expect([local, checked(rideAt(1, local)) !== null]).toEqual([local, true]);
  });
  it('brings something new every 10 rides', () => {
    expect(thingsAt(1, 10)).toEqual([]);
    expect(thingsAt(1, 11)).toEqual(['signal']);
    expect(thingsAt(1, 61)).toEqual(['signal', 'zebra', 'pothole', 'cow', 'cart', 'bus']);
  });
});

describe('Auto Wala daily shift', () => {
  it('is the same ride for everyone on a day, and a different one the next day', () => {
    expect(JSON.stringify(dailyRide('2027-01-04', 1))).toBe(JSON.stringify(dailyRide('2027-01-04', 1)));
    expect(JSON.stringify(dailyRide('2027-01-04', 1))).not.toBe(JSON.stringify(dailyRide('2027-01-05', 1)));
    expect(weeklyRide('2027-W01', 1).kind).toBe('challenge');
  });
  it('a recording sent to the server replays to the same score', () => {
    const l = dailyRide('2027-01-04', 1);
    const { inputs, state } = carefulInputs(l);
    const back = decode(encodeInputs(inputs))!;
    expect(result(l, replay(l, back)).score).toBe(result(l, state).score);
    expect(result(l, state).won).toBe(true);
  });
  it('turns away recordings it cannot read', () => {
    expect(decode('0.g,5.w2')).toBeNull();
    expect(decode('5.w0,2.r')).toBeNull();
    expect(decode('')).toEqual([]);
  });
});
