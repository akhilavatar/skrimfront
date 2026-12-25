import { describe, expect, it } from 'vitest';
import { T, tr } from './i18n';
import { LANG_ROWS } from './i18nLangs';

describe('Shaadi Plate Stack languages', () => {
  it('every line and name has Hindi, Telugu, Tamil and Kannada', () => {
    const missing = Object.keys(T).filter((k) => T[k].length < 5 || T[k].some((x) => !x));
    expect(missing).toEqual([]);
  });
  it('no translation is left over for a line the game no longer has', () => {
    expect(Object.keys(LANG_ROWS).filter((k) => !T[k])).toEqual([]);
  });
  it('the {n}-style blanks are the same in every language', () => {
    const holes = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join(',');
    const bad = Object.entries(T).filter(([, row]) => row.some((s) => holes(s) !== holes(row[0]))).map(([k]) => k);
    expect(bad).toEqual([]);
  });
  it('fills in the blanks', () => {
    expect(tr('hi', 'plate', { n: 12 })).toBe('प्लेट 12');
    expect(tr('en', 'dish_papad')).toBe('Papad');
  });
});
