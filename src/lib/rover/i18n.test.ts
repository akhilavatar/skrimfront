import { describe, expect, it } from 'vitest';
import { T, tr } from './i18n';
import { LANG_ROWS } from './i18nLangs';

describe('Chandrayaan Rover Run languages', () => {
  it('every line has Hindi, Telugu, Tamil and Kannada', () => {
    expect(Object.keys(T).filter((k) => T[k].length < 5 || T[k].some((x) => !x))).toEqual([]);
  });
  it('no translation is left over for a line the game no longer has', () => {
    expect(Object.keys(LANG_ROWS).filter((k) => !T[k])).toEqual([]);
  });
  it('the {n}-style blanks are the same in every language', () => {
    const holes = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join(',');
    expect(Object.entries(T).filter(([, row]) => row.some((s) => holes(s) !== holes(row[0]))).map(([k]) => k)).toEqual([]);
  });
  it('fills in the blanks', () => {
    expect(tr('hi', 'level', { n: 12 })).toBe('ड्राइव 12');
    expect(tr('kn', 'stop')).toBe('ನಿಲ್ಲು');
  });
});
