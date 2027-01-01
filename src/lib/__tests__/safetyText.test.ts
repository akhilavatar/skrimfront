import { describe, expect, it } from 'vitest';
import { SN_TEXT, snTr } from '../e2e/safetyText';

describe('Security code words (safety numbers round 4)', () => {
  const own = Object.keys(SN_TEXT).filter((k) => k.startsWith('sn'));
  it('every line has Hindi, Telugu, Tamil and Kannada', () => {
    expect(own.filter((k) => SN_TEXT[k].length < 5 || SN_TEXT[k].some((x) => !x))).toEqual([]);
  });
  it('the {name}-style blanks are the same in every language', () => {
    const holes = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join(',');
    expect(own.filter((k) => SN_TEXT[k].some((s) => holes(s) !== holes(SN_TEXT[k][0])))).toEqual([]);
  });
  it('fills in the name', () => {
    expect(snTr('en', 'snMatch', { name: 'Priya' })).toBe('The codes match. Priya is now verified.');
    expect(snTr('hi', 'snPausedTitle', { name: 'Priya' })).toContain('Priya');
  });
});
