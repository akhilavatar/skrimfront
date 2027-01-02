import { describe, expect, it } from 'vitest';
import { GITA_CHAPTERS, GITA_TOTAL_VERSES, gitaItemId } from './gita/chapters';
import { loadGitaChapter } from './gita';
import { toIast } from './script';

const ITEM_ID = /^(story|quiz|gita):[a-z0-9][a-z0-9._-]{0,63}$/;

describe('Bhagavad Gita data', () => {
  it('has all eighteen chapters, every verse with Sanskrit and a meaning', async () => {
    expect(GITA_CHAPTERS).toHaveLength(18);
    expect(GITA_TOTAL_VERSES).toBe(701); // 700 plus Arjuna's opening question in chapter 13
    for (const c of GITA_CHAPTERS) {
      const verses = await loadGitaChapter(c.n);
      expect(verses.length, `chapter ${c.n}`).toBe(c.verses);
      verses.forEach((v, i) => {
        expect(v.n).toBe(i + 1);
        expect(v.sa.length, `${c.n}.${v.n}`).toBeGreaterThan(0);
        expect(v.en.length, `${c.n}.${v.n}`).toBeGreaterThan(20);
        expect(['D', 'S', 'A', 'K']).toContain(v.sp);
        expect(ITEM_ID.test(gitaItemId(c.n, v.n))).toBe(true);
      });
    }
    const two = await loadGitaChapter(2);
    expect(two[46].sp).toBe('K');
    expect(toIast(two[46].sa[0])).toBe('karmaṇyevādhikāraste mā phaleṣu kadācana');
  });

  it('transliterates by rule', () => {
    expect(toIast('धर्मक्षेत्रे कुरुक्षेत्रे')).toBe('dharmakṣetre kurukṣetre');
    expect(toIast('सर्वधर्मान्परित्यज्य मामेकं शरणं व्रज')).toBe('sarvadharmānparityajya māmekaṃ śaraṇaṃ vraja');
    expect(toIast('श्रीभगवानुवाच')).toBe('śrībhagavānuvāca');
  });
});
