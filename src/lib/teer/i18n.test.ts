import { describe, expect, it } from 'vitest';
import { T, tr } from './i18n';
import { ARROWS, BOWS, CLOTHES, gearName, RINGS, unlockAt } from './gear';

describe('Swayamvar Teer text', () => {
  it('every line is in all 5 languages with the same {placeholders}', () => {
    for (const [k, row] of Object.entries(T)) {
      expect(row.length).toBe(5);
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
      for (const x of row) { expect(x.length).toBeGreaterThan(0); expect(ph(x)).toBe(ph(row[0])); }
      expect(k.length).toBeGreaterThan(0);
    }
  });

  it('every bow, arrow, ring, set of clothes, arena and extra has a name in each language', () => {
    const t = (lang: any) => (k: string) => tr(lang, k);
    for (const lang of ['en', 'hi', 'te', 'ta', 'kn']) {
      for (const b of BOWS) expect(gearName(t(lang), { kind: 'bow', item: b })).not.toContain('bow_');
      for (const a of ARROWS) expect(gearName(t(lang), { kind: 'arrow', item: a })).not.toContain('arrow_');
      for (const r of RINGS) expect(gearName(t(lang), { kind: 'ring', item: r })).not.toContain('ring_');
      for (const c of CLOTHES) expect(gearName(t(lang), { kind: 'clothes', item: c })).not.toContain('clothes_');
      for (let k = 1; k <= 100; k++) expect(gearName(t(lang), unlockAt(k))).not.toMatch(/w[ck]_/);
      for (let a = 1; a <= 10; a++) { expect(!!T[`arena_${a}`]).toBe(true); expect(!!T[`arenaIntro_${a}`]).toBe(true); }
    }
    expect(tr('hi', 'level', { n: 5 })).toBe('लेवल 5');
  });
});
