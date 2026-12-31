import { describe, expect, it } from 'vitest';
import type { Trip } from '../railApi';
import { setPendingPostFile, takePendingPostFile } from '../postHandoff';
import { sketch, totalsOf, yearsOf } from './travelLog';

const trip = (x: Partial<Trip>): Trip => ({ id: '1', trainNumber: 'SKR01', trainName: 'Demo', fromCode: 'A', toCode: 'B', fromName: 'A', toName: 'B', boardedOn: '2026-05-01', km: 100, minutes: 90, demo: true, from: [80, 14], to: [78, 17], ...x });

describe('travel log', () => {
  const list = [trip({}), trip({ id: '2', fromCode: 'B', toCode: 'A', km: 100.4, from: [78, 17], to: [80, 14] }), trip({ id: '3', toCode: 'C', boardedOn: '2025-12-31', km: null, minutes: null, to: null })];
  it('adds up trips, distance, time and stations', () => {
    expect(totalsOf(list)).toMatchObject({ trips: 3, km: 200, minutes: 180, stations: 3 });
    expect(totalsOf(list).longest?.id).toBe('2');
    expect(totalsOf([])).toMatchObject({ trips: 0, km: 0, longest: null });
  });
  it('lists the years, newest first', () => expect(yearsOf(list)).toEqual([2026, 2025]));
  it('keeps the sketch inside its box, north up, and skips trips with no place', () => {
    const s = sketch(list, 300, 200, 20);
    expect(s).toHaveLength(2);
    for (const l of s) for (const [x, y] of [l.from, l.to]) { expect(x).toBeGreaterThanOrEqual(19.9); expect(x).toBeLessThanOrEqual(280.1); expect(y).toBeGreaterThanOrEqual(19.9); expect(y).toBeLessThanOrEqual(180.1); }
    expect(s[0].to[1]).toBeLessThan(s[0].from[1]);
  });
  it('hands a picture to the right composer, once', () => {
    const f = new File(['x'], 'a.png', { type: 'image/png' });
    setPendingPostFile('spark', f, 'hi');
    expect(takePendingPostFile('post')).toBeNull();
    expect(takePendingPostFile('spark')).toEqual({ file: f, caption: 'hi' });
    expect(takePendingPostFile('spark')).toBeNull();
  });
});
