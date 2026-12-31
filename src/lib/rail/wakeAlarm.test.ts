import { describe, expect, it } from 'vitest';
import { distanceTo, hasReached, ringReason } from './wakeAlarm';

const base = { nowMs: 0, etaMs: 20 * 60_000, leadMin: 10, distanceKm: null, radiusKm: 5, passed: false };

describe('wake-me alarm', () => {
  it('rings by time, by place, or when the station is reached', () => {
    expect(ringReason(base)).toBeNull();
    expect(ringReason({ ...base, nowMs: 10 * 60_000 })).toBe('time');
    expect(ringReason({ ...base, distanceKm: 4.9 })).toBe('near');
    expect(ringReason({ ...base, distanceKm: 40 })).toBeNull();
    expect(ringReason({ ...base, etaMs: null, passed: true })).toBe('passed');
  });
  it('knows when the train is at or past the station', () => {
    const codes = ['A', 'B', 'C'];
    expect(hasReached(codes, 'B', 'A', 'running')).toBe(false);
    expect(hasReached(codes, 'B', 'B', 'running')).toBe(true);
    expect(hasReached(codes, 'B', 'B', 'not_started')).toBe(false);
    expect(hasReached(codes, 'B', null, 'arrived')).toBe(true);
  });
  it('measures distance only with both places', () => {
    expect(distanceTo(null, { lat: 14, lon: 80 })).toBeNull();
    expect(distanceTo({ lat: 14, lon: 80 }, { lat: null, lon: null })).toBeNull();
    expect(distanceTo({ lat: 14, lon: 80 }, { lat: 14, lon: 80 })).toBe(0);
  });
});
