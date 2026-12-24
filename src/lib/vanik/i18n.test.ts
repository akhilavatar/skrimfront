import { it, expect } from 'vitest';
import { T } from './i18n';
import { GOAL_KINDS } from './sim';
import { REGIONS } from './regions';
it('every goal, map and town has text', () => {
  for (const k of GOAL_KINDS) if (!k.startsWith('sell_') && k !== 'reach') expect(T[`goal_${k}`], k).toBeTruthy();
  for (const r of REGIONS) { for (const m of r.maps) expect(T[m.key], m.key).toBeTruthy(); for (const t of r.towns) expect(T[t], t).toBeTruthy(); expect(T[r.name]).toBeTruthy(); }
});
it('every line has all 5 languages, with the same {placeholders}', () => {
  const ph = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join(',');
  for (const [k, row] of Object.entries(T)) {
    expect(row.length, k).toBe(5);
    for (const s of row) { expect(s, k).toBeTruthy(); expect(ph(s), k).toBe(ph(row[0])); }
  }
});
