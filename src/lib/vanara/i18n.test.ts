import { describe, expect, it } from 'vitest';
import { T, tr } from './i18n';
import { sceneAfter, sceneBefore } from './story';
import { WEAPON_IDS } from './weapons';
import { BRACELETS } from './boss';

describe('Vanara Veer text and story', () => {
  it('every line has all five languages', () => {
    for (const [key, row] of Object.entries(T)) {
      expect(row.length, key).toBe(5);
      row.forEach((x, i) => expect(x.trim().length > 0, `${key}[${i}]`).toBe(true));
    }
  });

  it('{placeholders} are the same in every language', () => {
    for (const [key, row] of Object.entries(T)) {
      const want = (row[0].match(/\{\w+\}/g) ?? []).sort().join();
      row.forEach((x, i) => expect((x.match(/\{\w+\}/g) ?? []).sort().join(), `${key}[${i}]`).toBe(want));
    }
  });

  it('every weapon and bracelet has its line', () => {
    for (const w of WEAPON_IDS) expect(T[`w_${w}`], w).toBeTruthy();
    for (const b of BRACELETS) expect(T[`br_${b.id}`], b.id).toBeTruthy();
  });

  it('story scenes appear where they should and every line exists', () => {
    expect(sceneBefore(1)!.id).toBe('prologue');
    expect(sceneBefore(2)).toBe(null);
    expect(sceneBefore(31)!.lines[0].key).toBe('s_haathi');
    expect(sceneBefore(1001)!.id).toBe('k2_start');
    expect(sceneBefore(1000, 'Van Rakshak')!.lines[0].vars!.b).toBe('Van Rakshak');
    expect(sceneBefore(10000)!.id).toBe('final');
    expect(sceneAfter(1000)!.id).toBe('k1_end');
    expect(sceneAfter(10000)!.id).toBe('epilogue');
    expect(sceneAfter(999)).toBe(null);
    const all = [1, 31, 61, 121, 201, ...Array.from({ length: 10 }, (_, k) => [k * 1000 + 1, (k + 1) * 1000]).flat()];
    for (const n of all) {
      for (const sc of [sceneBefore(n, 'X'), sceneAfter(n, 'X')]) sc?.lines.forEach((l) => expect(T[l.key], `${sc.id} ${l.key}`).toBeTruthy());
    }
    expect(tr('hi', 's_end', { br: 'Pavan Kangan' })).toContain('Pavan Kangan');
  });
});
