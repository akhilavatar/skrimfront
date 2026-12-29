import { describe, expect, it } from 'vitest';
import { SAYINGS, STORY, sayingFor } from './story';
import { tuneFor } from './sound';
import { T } from './i18n';

describe('kheti story and sound (round 12)', () => {
  it('every story scene and saying has words', () => {
    for (const s of STORY) expect(T[s.key]?.[0]).toBeTruthy();
    for (let i = 1; i <= SAYINGS; i++) expect(T[`saying_${i}`]?.[0]).toBeTruthy();
  });
  it('the saying is the same all day and changes between days', () => {
    expect(sayingFor('2027-01-05')).toBe(sayingFor('2027-01-05'));
    const seen = new Set(Array.from({ length: 40 }, (_, i) => sayingFor(`2027-02-${String(i % 28 + 1).padStart(2, '0')}`)));
    expect(seen.size).toBeGreaterThan(5);
  });
  it('the tune follows the time of day', () => {
    expect(tuneFor(7)).toBe('morning');
    expect(tuneFor(13)).toBe('day');
    expect(tuneFor(19)).toBe('evening');
    expect(tuneFor(23)).toBe('night');
    expect(tuneFor(2)).toBe('night');
  });
});

import { MORE } from './i18nMore';
import { tr } from './i18n';

describe('kheti translations (round 12)', () => {
  it('every translated key exists in English and keeps the same {names}', () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
    for (const [k, row] of Object.entries(MORE)) {
      expect(T[k]).toBeTruthy();
      for (const x of row) { expect(x).toBeTruthy(); expect(vars(x)).toBe(vars(T[k][0])); }
    }
  });
  it('picks the language and falls back to English', () => {
    expect(tr('hi' as any, 'tool_sow')).toBe(MORE.tool_sow[0]);
    expect(tr('kn' as any, 'tool_sow')).toBe(MORE.tool_sow[3]);
    expect(tr('hi' as any, 'farm_1')).toBe(T.farm_1[0]);
    expect(tr('en' as any, 'tool_sow')).toBe('Sow');
    expect(tr('te' as any, 'bed', { n: 3 })).toContain('3');
  });
});
