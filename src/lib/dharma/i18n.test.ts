import { describe, expect, it } from 'vitest';
import { T } from './i18n';
import { TRIAL_KINDS } from './maker';
import { STORY } from './levels';
import { BANNERS } from './unlocks';
import { ASTRAS } from './astras';

const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

describe('Dharmakshetra languages', () => {
  it('every line is in all 5 languages, with the same {slots}', () => {
    for (const [k, row] of Object.entries(T)) {
      expect(row.length, k).toBe(5);
      for (const x of row.slice(1)) { expect(x, k).toBeTruthy(); expect(slots(x), k).toBe(slots(row[0])); }
    }
  });
  it('every trial kind, story title, banner and astra has its text', () => {
    const need = [...TRIAL_KINDS.map((k) => `trial_${k.id}`), ...Object.values(STORY).map((l) => `title_${l.title}`), ...BANNERS.map((b) => `banner_${b.id}`), ...ASTRAS.flatMap((a) => [`astra_${a.id}`, `astra_${a.id}_line`])];
    for (const k of need) expect(T[k], k).toBeTruthy();
  });
  it('no modern politics in the game text', () => {
    const banned = /\b(BJP|Congress|AAP|election|Modi|Gandhi ji|Nehru|party)\b/i;
    for (const row of Object.values(T)) for (const x of row) expect(banned.test(x), x).toBe(false);
  });
});
