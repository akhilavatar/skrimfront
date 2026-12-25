/**
 * Skrim Rail round 15 — "where should it be now" with no signal: the same
 * timetable estimate the server makes (lib/rail/estimate.ts), from the copy
 * of the timetable and route saved on this phone. Always labelled as a
 * timetable estimate and marked offline: it can't know about delays.
 */
import type { LiveView, RailRoute, StopRow } from '../railApi';
import { estimateAt, pickRunDate } from './estimate';
import { cumulativeKm, pointAtKm, type LonLat } from './geo';

export function offlineLive(number: string, stops: StopRow[], runDays: number, route: RailRoute | null, nowMs: number, runDate?: string): (LiveView & { offline: true }) | null {
  if (stops.length < 2) return null;
  const date = runDate ?? pickRunDate(stops, runDays, nowMs);
  if (!date) return null;
  const kmByStop = route?.stopKm?.length === stops.length ? route.stopKm : stops.map((s) => s.km);
  const e = estimateAt(stops, kmByStop, date, nowMs);
  let lat: number | null = null;
  let lon: number | null = null;
  if (e.km !== null && route && route.points.length >= 2) {
    const line = route.points as LonLat[];
    const p = pointAtKm(line, cumulativeKm(line), e.km);
    lon = p[0];
    lat = p[1];
  } else if (e.lastIdx >= 0) {
    const a = stops[e.lastIdx];
    const b = e.nextIdx !== null && !e.atStation ? stops[e.nextIdx] : null;
    if (a?.lat != null && a.lon != null) {
      if (b?.lat != null && b.lon != null && a.km != null && b.km != null && e.km !== null && b.km > a.km) {
        const f = Math.max(0, Math.min(1, (e.km - a.km) / (b.km - a.km)));
        lat = a.lat + (b.lat - a.lat) * f;
        lon = a.lon + (b.lon - a.lon) * f;
      } else {
        lat = a.lat;
        lon = a.lon;
      }
    }
  }
  return {
    trainNumber: number,
    runDate: date,
    state: e.state,
    label: 'timetable_estimate',
    km: e.km,
    lat,
    lon,
    lastCode: e.lastIdx >= 0 ? stops[e.lastIdx].code : null,
    nextCode: e.nextIdx !== null ? stops[e.nextIdx].code : null,
    atStation: e.atStation,
    delayMin: 0,
    riders: 0,
    ageSec: null,
    progress: e.progress,
    etas: e.etas.map((x, i) => ({ code: stops[i].code, ...x })),
    computedAt: new Date(nowMs).toISOString(),
    offline: true,
  };
}
