import { describe, expect, it } from 'vitest';
import { demoBeds, HOST_AT, TRIPS, tripLesson } from './trips';
import { CROPS } from './crops';
import { REGION_CROPS } from './calendar';
import { walkable } from './map';
import { T } from './i18n';

describe('Kheti Duniya trips', () => {
  it('has a farmer, words, gift seed and lessons for every trip', () => {
    for (const tr of TRIPS) {
      for (const k of ['host_', 'farm_', 'water_', 'fest_', 'region_']) expect(!!T[`${k}${tr.region}`]).toBe(true);
      for (const c of tr.gift) expect(!!CROPS[c]).toBe(true);
      expect(tr.lessons.length).toBe(2);
    }
    expect(walkable(HOST_AT.x, HOST_AT.y)).toBe(true);
  });

  it('grows the region\'s own crops on the farm you visit', () => {
    for (const tr of TRIPS) for (const b of demoBeds(tr.region)) { expect(REGION_CROPS[tr.region]).toContain(b.crop); expect(b.growth).toBeLessThanOrEqual(1); }
  });

  it('teaches the two lessons in order', () => {
    const g = { checked: new Set<string>(), showDrafts: true, all: false, known: true };
    const tr = TRIPS[0];
    expect(tripLesson(tr, [], g)).toBe(tr.lessons[0]);
    expect(tripLesson(tr, [tr.lessons[0]], g)).toBe(tr.lessons[1]);
    expect(tripLesson(tr, tr.lessons, g)).toBeNull();
  });
});
