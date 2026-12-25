import { describe, expect, it } from 'vitest';
import { newState, scoreFor, step } from './engine';
import { Bot, check } from './solver';
import { decode, encode, fromCode, hordeFor, hordeWeek, outbreakDay, outbreakFor, quantize, replay } from './outbreak';

describe('Sanjeevani daily outbreak', () => {
  it('the day changes at 6 AM India time, the week on Monday at 6 AM', () => {
    // 2027-01-05 00:29 UTC is 05:59 IST: still the 4th's outbreak
    expect(outbreakDay(Date.UTC(2027, 0, 5, 0, 29))).toBe('2027-01-04');
    expect(outbreakDay(Date.UTC(2027, 0, 5, 0, 31))).toBe('2027-01-05');
    // Monday 4 Jan 2027
    expect(hordeWeek(Date.UTC(2027, 0, 10, 12))).toBe('2027-01-04');
    expect(hordeWeek(Date.UTC(2027, 0, 4, 0, 29))).toBe('2026-12-28');
  });
  it('every day gets a mission the checker can win, the same each time it is made', () => {
    for (const day of ['2027-01-01', '2027-01-02', '2027-02-14', '2027-08-15']) {
      const a = outbreakFor(day);
      expect(check(a).ok).toBe(true);
      expect(JSON.stringify(outbreakFor(day))).toBe(JSON.stringify(a));
      expect(a.kind).toBe('normal');
    }
    expect(hordeFor('2027-01-04').goal).toBe('survive');
  });
  it('presses recorded while playing replay to exactly the same result', () => {
    const l = outbreakFor('2027-01-03');
    const s = newState(l), bot = new Bot(l), codes: number[] = [];
    while (s.status === 'playing') { const c = quantize(bot.input(s)); codes.push(c); step(s, l, fromCode(c)); s.events.length = 0; }
    const text = encode(codes);
    expect(decode(text)).toEqual(codes);
    const r = replay(l, decode(text)!);
    expect(r.won).toBe(s.status === 'won');
    expect(r.score).toBe(scoreFor(s, l));
  });
  it('a broken recording is refused', () => {
    expect(decode('')).toBeNull();
    expect(decode('3.zzzz')).toBeNull();
    expect(decode('zzzz.1')).toBeNull();
    expect(decode('1.1;drop')).toBeNull();
  });
});
