import { describe, expect, it } from 'vitest';
import { dailySpot, weeklySpotOf, decode } from './daily';
import { makeSpot, spotAt, thingsAt, checked } from './maker';
import { carefulInputs, replay, result } from './sim';
import { encodeInputs } from '../arcade/inputs';

describe('Gaadi Park Karo spot maker', () => {
  it('makes the same spot every time from the same numbers', () => {
    expect(JSON.stringify(makeSpot(1, 345, 0))).toBe(JSON.stringify(makeSpot(1, 345, 0)));
    expect(JSON.stringify(makeSpot(1, 345, 0))).not.toBe(JSON.stringify(makeSpot(1, 346, 0)));
  });
  it('every sampled spot of place 1 passes the checker', () => {
    for (let local = 13; local <= 1000; local += 97) expect([local, checked(spotAt(1, local)) !== null]).toEqual([local, true]);
  });
  it('brings something new every 10 spots', () => {
    expect(thingsAt(1, 10)).toEqual([]);
    expect(thingsAt(1, 11).length).toBe(1);
  });
});

describe('Gaadi Park Karo daily spot', () => {
  it('is the same spot for everyone on a day, and a different one the next day', () => {
    expect(JSON.stringify(dailySpot('2027-01-04', 1))).toBe(JSON.stringify(dailySpot('2027-01-04', 1)));
    expect(JSON.stringify(dailySpot('2027-01-04', 1))).not.toBe(JSON.stringify(dailySpot('2027-01-05', 1)));
    expect(weeklySpotOf('2027-01-04', 1).kind).toBe('challenge');
  });
  it('a recording sent to the server replays to the same score', () => {
    const l = dailySpot('2027-01-04', 1);
    const { inputs, state } = carefulInputs(l);
    const back = decode(encodeInputs(inputs))!;
    expect(result(l, replay(l, back)).score).toBe(result(l, state).score);
    expect(result(l, state).won).toBe(true);
  });
  it('turns away recordings it cannot read', () => {
    expect(decode('0.g,5.x')).toBeNull();
    expect(decode('5.g,2.r')).toBeNull();
    expect(decode('')).toEqual([]);
  });
});
