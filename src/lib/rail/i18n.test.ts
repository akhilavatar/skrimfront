import { describe, expect, it } from 'vitest';
import { T, tr } from './i18n';
import { runDaysLabel } from './format';

describe('Skrim Rail languages', () => {
  it('every line has Hindi, Telugu, Tamil and Kannada', () => {
    expect(Object.keys(T).filter((k) => T[k].length < 5 || T[k].some((x) => !x))).toEqual([]);
  });
  it('the {n}-style blanks are the same in every language', () => {
    const holes = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join(',');
    expect(Object.entries(T).filter(([, row]) => row.some((s) => holes(s) !== holes(row[0]))).map(([k]) => k)).toEqual([]);
  });
  it('says the run days in plain words', () => {
    const t = (key: string, vars?: Record<string, string | number>) => tr('en', key, vars);
    expect(runDaysLabel(t, 127, true)).toBe('Runs every day');
    expect(runDaysLabel(t, 1 | 16, true)).toBe('Runs on Mon, Fri');
    expect(runDaysLabel(t, 127, false)).toBe('Run days not checked yet');
  });
});
