import { describe, expect, it } from 'vitest';
import { dailyStation, decode, encode, trainDay } from './daily';
import { carefulInputs, replay, result } from './sim';
import { check } from './checker';
import { LINES_MADE } from './levels';

describe('Local Train Rush daily rush', () => {
  it('the day changes at 6 AM India time', () => {
    expect(trainDay(Date.parse('2027-01-02T00:29:00Z'))).toBe('2027-01-01');
    expect(trainDay(Date.parse('2027-01-02T00:31:00Z'))).toBe('2027-01-02');
  });
  it('20 days of daily stations are the same each time and can be finished; replays match', () => {
    for (let i = 0; i < 20; i++) {
      const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
      const s = dailyStation(day, LINES_MADE);
      expect(JSON.stringify(dailyStation(day, LINES_MADE))).toBe(JSON.stringify(s));
      expect(check(s).ok).toBe(true);
      const run = carefulInputs(s);
      const back = decode(encode(run.inputs));
      expect(back).not.toBeNull();
      expect(result(s, replay(s, back!))).toEqual(result(s, run.state));
    }
  });
  it('refuses broken or out-of-order recordings', () => {
    expect(decode('5.s,3.s')).toBeNull();
    expect(decode('1.m9')).toBeNull();
    expect(decode('')).toEqual([]);
  });
});
