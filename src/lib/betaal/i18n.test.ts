import { describe, expect, it } from 'vitest';
import { T, tr } from './i18n';

// {nth} (an English ordinal, like 21st) stands for {n} in the other languages
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).map((h) => (h === '{nth}' ? '{n}' : h)).sort().join(',');

describe('Vikram aur Betaal text', () => {
  it('has every line in all 5 languages with the same blanks', () => {
    for (const [k, row] of Object.entries(T)) {
      expect(row.length, k).toBe(5);
      for (const x of row) expect(holes(x), k).toBe(holes(row[0]));
    }
  });
  it('fills in values and falls back to English for an unknown key', () => {
    expect(tr('hi', 'puzzleNo', { n: 7 })).toBe('पहेली 7');
    expect(tr('ta', 'nope')).toBe('nope');
  });
});
