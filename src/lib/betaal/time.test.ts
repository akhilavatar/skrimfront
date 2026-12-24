import { describe, expect, it } from 'vitest';
import { countdown, istDay, msToNextRiddle } from './time';

describe('Vikram aur Betaal time', () => {
  it('uses the India date and counts down to India midnight', () => {
    const t = Date.parse('2027-03-01T18:00:00Z'); // 23:30 in India
    expect(istDay(t)).toBe('2027-03-01');
    expect(msToNextRiddle(t)).toBe(30 * 60 * 1000);
    expect(istDay(t + msToNextRiddle(t))).toBe('2027-03-02');
    expect(countdown(3_725_000)).toEqual({ h: 1, m: 2, s: 5 });
  });
});
