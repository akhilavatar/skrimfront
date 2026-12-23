import { describe, expect, it } from 'vitest';
import { LANGS, rowOf, TEXT_KEYS, tr } from './i18n';
import { HEROES, heroUnlocked } from './heroes';

describe('Awaaz Uchhal — languages', () => {
  it('every line has English, Hindi, Telugu, Tamil and Kannada', () => {
    expect(LANGS.map((l) => l.code)).toEqual(['en', 'hi', 'te', 'ta', 'kn']);
    for (const k of TEXT_KEYS) {
      const row = rowOf(k)!;
      expect(row).toHaveLength(5);
      for (const cell of row) expect(cell.trim().length).toBeGreaterThan(0);
      // a {n} value appears in every language or none
      const holes = row.map((c) => (c.match(/\{\w+\}/g) || []).sort().join(','));
      expect(new Set(holes).size).toBe(1);
    }
  });
  it('fills in values, and falls back to the key for unknown lines', () => {
    expect(tr('en', 'openAfter', { n: '1,100' })).toBe('Clear level 1,100 to open');
    expect(tr('hi', 'openAfter', { n: '1,100' })).toContain('1,100');
    expect(tr('ta', 'no-such-line')).toBe('no-such-line');
  });
});

describe('Awaaz Uchhal — heroes', () => {
  it('Kukdi is free; the others open with more stars', () => {
    expect(heroUnlocked('kukdi', 0)).toBe(true);
    expect(heroUnlocked('bablu', 29)).toBe(false);
    expect(heroUnlocked('bablu', 30)).toBe(true);
    const stars = HEROES.map((h) => h.stars);
    expect(stars.slice().sort((a, b) => a - b)).toEqual(stars);
    expect(heroUnlocked('nobody', 9999)).toBe(false);
  });
});
