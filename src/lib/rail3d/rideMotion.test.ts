import { describe, expect, it } from 'vitest';
import { lightAt, ridePlace } from './rideMotion';

const stops = [{ code: 'A', arr: null, dep: 60 }, { code: 'B', arr: 120, dep: 125 }, { code: 'C', arr: 185, dep: null }];
const km = [0, 60, 110];

describe('3D ride motion', () => {
  it('is at each station at its timetable time', () => {
    expect(ridePlace(stops, km, 30)).toMatchObject({ km: 0, kmph: 0, atStation: true, nextIdx: 1 });
    expect(ridePlace(stops, km, 122)).toMatchObject({ km: 60, kmph: 0, atStation: true, lastIdx: 1, nextIdx: 2 });
    expect(ridePlace(stops, km, 500)).toMatchObject({ km: 110, kmph: 0, atStation: true, nextIdx: null });
    expect(ridePlace(stops, km, 119.999).km).toBeCloseTo(60, 2);
  });
  it('starts and stops gently, never goes backwards, and has no jumps', () => {
    let last = ridePlace(stops, km, 59);
    for (let m = 59; m < 190; m += 0.05) {
      const p = ridePlace(stops, km, m);
      expect(p.km).toBeGreaterThanOrEqual(last.km - 1e-9);
      expect(p.km - last.km).toBeLessThan(0.06);
      expect(Math.abs(p.kmph - last.kmph)).toBeLessThan(3);
      last = p;
    }
    expect(ridePlace(stops, km, 60.2).kmph).toBeLessThan(12);
    expect(ridePlace(stops, km, 90).kmph).toBeGreaterThan(59);
  });
  it('picks the light from the clock', () => {
    expect([lightAt(2 * 60), lightAt(6 * 60), lightAt(12 * 60), lightAt(18 * 60), lightAt(26 * 60)]).toEqual(['night', 'sunset', 'day', 'sunset', 'night']);
  });
});
