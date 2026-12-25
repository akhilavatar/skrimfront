import { describe, expect, it } from 'vitest';
import { dailyPlate, decode, encode, plateDay, plateWeek } from './daily';
import { carefulInputs, replay, result } from './sim';
import { WEDDINGS_MADE } from './levels';

describe('Shaadi Plate Stack daily plate', () => {
  it('the day changes at 6 AM India time and the week on Monday', () => {
    expect(plateDay(Date.parse('2027-01-02T00:29:00Z'))).toBe('2027-01-01');
    expect(plateDay(Date.parse('2027-01-02T00:31:00Z'))).toBe('2027-01-02');
    expect(plateWeek(Date.parse('2027-01-06T12:00:00Z'))).toBe('2027-01-04');
  });
  it('30 days of daily plates are the same each time and can be finished; replays match', () => {
    for (let i = 0; i < 30; i++) {
      const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
      const p = dailyPlate(day, WEDDINGS_MADE);
      expect(JSON.stringify(dailyPlate(day, WEDDINGS_MADE))).toBe(JSON.stringify(p));
      const run = carefulInputs(p);
      expect(result(p, run.state).won).toBe(true);
      const back = decode(encode(run.inputs));
      expect(back).not.toBeNull();
      expect(result(p, replay(p, back!)).score).toBe(result(p, run.state).score);
    }
  });
  it('refuses broken or out-of-order recordings', () => {
    expect(decode('zz')).toBeNull();
    expect(decode('5.d,3.d')).toBeNull();
    expect(decode('1.t99')).toBeNull();
    expect(decode('')).toEqual([]);
  });
});
