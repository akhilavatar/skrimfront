import { describe, expect, it } from 'vitest';
import { T, tr } from './i18n';

describe('Sanjeevani text', () => {
  it('every key has Hindi, Telugu, Tamil and Kannada, with the same {placeholders}', () => {
    for (const [k, row] of Object.entries(T)) {
      expect(row.length, k).toBe(5);
      const want = (row[0].match(/\{\w+\}/g) ?? []).sort().join();
      for (const s of row) { expect(s.length, k).toBeGreaterThan(0); expect((s.match(/\{\w+\}/g) ?? []).sort().join(), k).toBe(want); }
    }
  });
  it('fills in numbers', () => {
    expect(tr('hi', 'level', { n: 7 })).toBe('मिशन 7');
    expect(tr('en', 'rescued', { n: 1, of: 3 })).toBe('Safe 1/3');
  });
});
