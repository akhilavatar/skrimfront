import { describe, expect, it } from 'vitest';
import { offlineLive } from './offlineLive';
import { runTimeMs } from './time';
import type { StopRow } from '../railApi';

// the same made-up train as the server tests: XTA 06:00 (km 0), XTB 07:00–07:05 (km 60), XTC 08:30–08:35 (km 160), XTD 10:00 (km 260)
const stops: StopRow[] = [
  { seq: 1, code: 'XTA', name: 'A', arr: null, dep: 360, km: 0, lat: 17, lon: 78 },
  { seq: 2, code: 'XTB', name: 'B', arr: 420, dep: 425, km: 60, lat: 17 + 60 / 111.2, lon: 78 },
  { seq: 3, code: 'XTC', name: 'C', arr: 510, dep: 515, km: 160, lat: 17 + 160 / 111.2, lon: 78 },
  { seq: 4, code: 'XTD', name: 'D', arr: 600, dep: null, km: 260, lat: 17 + 260 / 111.2, lon: 78 },
];

describe('Skrim Rail offline estimate (round 15)', () => {
  const date = '2026-12-24';
  it('places the train between stations from the saved timetable, marked offline', () => {
    const v = offlineLive('T9901', stops, 127, null, runTimeMs(date, 470), date)!;
    expect(v).toMatchObject({ offline: true, label: 'timetable_estimate', state: 'running', lastCode: 'XTB', nextCode: 'XTC', atStation: false, delayMin: 0 });
    expect(v.km).toBeCloseTo(60 + 100 * (45 / 85), 3);
    expect(v.lat).toBeGreaterThan(stops[1].lat!);
    expect(v.lat).toBeLessThan(stops[2].lat!);
  });
  it('at a station, and after the end', () => {
    expect(offlineLive('T9901', stops, 127, null, runTimeMs(date, 422), date)).toMatchObject({ lastCode: 'XTB', atStation: true });
    expect(offlineLive('T9901', stops, 127, null, runTimeMs(date, 700), date)).toMatchObject({ state: 'arrived' });
  });
});
