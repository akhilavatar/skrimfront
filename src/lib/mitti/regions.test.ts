import { describe, expect, it } from 'vitest';
import { check } from './checker';
import { CROPS } from './crops';
import { FARM_SIZE, regionDef, regionsMade } from './maker';
import { getSeason, REGION_SIZE } from './seasons';
import { T } from './i18n';

describe('Mitti regions 2 to 10', () => {
  for (let r = 2; r <= regionsMade(); r++) {
    it(`region ${r}: 10 farms, its crops and names in 5 languages`, () => {
      const d = regionDef(r);
      expect(d.farms.length).toBe(REGION_SIZE / FARM_SIZE);
      for (const c of d.crops) { expect(CROPS[c], c).toBeTruthy(); expect(T[`crop_${c}`]?.length, c).toBe(5); }
      for (let f = 1; f <= 10; f++) expect(T[`farm_${r}_${f}`]?.length, `farm ${f}`).toBe(5);
      expect(T[`reg_${r}`]?.length).toBe(5);
      expect(T[`fest_${d.finale.replace(/\s+/g, '')}`]?.length, d.finale).toBe(5);
      for (const f of d.farms) for (const row of f.layout) expect(row.length).toBe(f.layout[0].length);
    });
    it(`region ${r}: every one of its 1,000 seasons can be won by plain farming`, () => {
      const base = (r - 1) * REGION_SIZE;
      for (let n = base + 1; n <= base + REGION_SIZE; n++) expect(check(getSeason(n)).ok, `season ${n}`).toBe(true);
    }, 120_000);
  }
});

import { freeSeason, FREE_DAYS } from './maker';
import { newState } from './sim';
describe('Mitti free farm', () => {
  it('a free farm on any region and farm: 60 days, seeds that grow, no real goal', () => {
    for (let r = 1; r <= regionsMade(); r++) {
      const s = freeSeason(r, 1 + (r % 10), 7);
      expect(s.days).toBe(FREE_DAYS);
      expect(s.rain.length).toBe(FREE_DAYS);
      expect(Object.keys(s.seeds).length).toBeGreaterThan(0);
      expect(newState(s).tiles.length).toBeGreaterThan(0);
    }
  });
});
