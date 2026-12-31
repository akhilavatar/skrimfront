import { describe, expect, it } from 'vitest';
import type { MapTrain } from '../railApi';
import { boundsOf, filterTrains, kindOf, movedPlace, NO_FILTER, runKey } from './liveMap';

const train = (x: Partial<MapTrain>): MapTrain => ({ number: 'SKR01', name: 'Demo', type: 'Express', demo: true, runDate: '2026-12-31', fromName: 'A', toName: 'B', label: 'timetable_estimate', lat: 15, lon: 80, lat2: 15.01, lon2: 80.02, bearing: 0, kmph: 60, delayMin: 0, atStation: false, nextName: null, nextAtMs: null, ...x });

describe('live map rules', () => {
  it('moves a train on evenly, and stops when an update is long overdue', () => {
    const t = train({});
    expect(movedPlace(t, 0, 60)).toEqual([80, 15]);
    expect(movedPlace(t, 30_000, 60)[0]).toBeCloseTo(80.01, 6);
    expect(movedPlace(t, 3_600_000, 60)[0]).toBeCloseTo(80.03, 6);
    expect(movedPlace(t, -5000, 60)).toEqual([80, 15]);
  });
  it('filters by kind, late and live', () => {
    const list = [train({ number: 'A' }), train({ number: 'B', type: 'Night', delayMin: 40 }), train({ number: 'C', type: null, label: 'live_riders' })];
    const pick = (f: Partial<typeof NO_FILTER>) => filterTrains(list, { ...NO_FILTER, ...f }).map((t) => t.number);
    expect(pick({})).toEqual(['A', 'B', 'C']);
    expect(pick({ kinds: ['Night', 'Other'] })).toEqual(['B', 'C']);
    expect(pick({ lateOnly: true })).toEqual(['B']);
    expect(pick({ liveOnly: true })).toEqual(['C']);
    expect(kindOf({ type: 'Something new' })).toBe('Other');
  });
  it('keeps two runs of one train apart, and finds the box round them', () => {
    expect(runKey(train({}))).not.toBe(runKey(train({ runDate: '2026-12-30' })));
    expect(boundsOf([[80, 15], [78, 17]])).toEqual([[78, 15], [80, 17]]);
    expect(boundsOf([])).toBeNull();
  });
});
