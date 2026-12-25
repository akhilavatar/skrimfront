import { describe, expect, it } from 'vitest';
import { T, tr } from './i18n';
import { LANG_ROWS } from './i18nLangs';
import { HELPLINES } from './helplines';

const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
describe('India Unbound text in five languages', () => {
  it('has Hindi, Telugu, Tamil and Kannada for every line, with the same {words} as English', () => {
    const missing = Object.keys(T).filter((k) => T[k].length < 5 || T[k].slice(1).some((x) => !x));
    expect(missing).toEqual([]);
    for (const [k, row] of Object.entries(T)) for (const x of row.slice(1)) expect(`${k}:${vars(x)}`).toBe(`${k}:${vars(row[0])}`);
  });
  it('has no translation for a line that no longer exists', () => {
    expect(Object.keys(LANG_ROWS).filter((k) => !T[k])).toEqual([]);
  });
  it('fills in the words in every language', () => {
    expect(tr('hi', 'case', { n: '1,234' })).toBe('केस 1,234');
    expect(tr('kn', 'helplineChild')).toContain('1098');
    expect(tr('te', 'helplineCyber')).toContain('1930');
  });
  it('shows the right help line numbers in every language (round 22)', () => {
    for (const h of Object.values(HELPLINES)) for (const lang of ['en', 'hi', 'te', 'ta', 'kn'] as const) {
      const text = tr(lang, h.key);
      expect(text).toContain(h.number);
      if ('site' in h) expect(text).toContain(h.site);
    }
  });
});
