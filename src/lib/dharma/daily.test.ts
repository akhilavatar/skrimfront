import { describe, expect, it } from 'vitest';
import { indiaDay, verseCardText, verseOfDay } from './daily';
import { GITA_CHAPTERS } from './gita/chapters';

describe('verse of the day', () => {
  it('is the same all day and lands on a real verse', () => {
    const a = verseOfDay('2027-01-02');
    expect(verseOfDay('2027-01-02')).toEqual(a);
    const seen = new Set<string>();
    for (let d = 1; d <= 28; d++) {
      const v = verseOfDay(`2027-02-${String(d).padStart(2, '0')}`);
      expect(v.verse).toBeGreaterThanOrEqual(1);
      expect(v.verse).toBeLessThanOrEqual(GITA_CHAPTERS[v.chapter - 1].verses);
      seen.add(`${v.chapter}.${v.verse}`);
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it('changes at midnight in India', () => {
    expect(indiaDay(new Date('2027-01-01T18:29:00Z'))).toBe('2027-01-01');
    expect(indiaDay(new Date('2027-01-01T18:31:00Z'))).toBe('2027-01-02');
  });

  it('builds a shareable card', () => {
    const t = verseCardText(2, 47, ['a', 'b'], 'Meaning.');
    expect(t).toContain('Bhagavad Gita 2.47');
    expect(t).toContain('a ।\nb ॥');
    expect(t.length).toBeLessThan(4000);
  });
});
