/**
 * Skrim Rail — the web wake-me alarm's rules (pure). It rings when the train
 * is close by time, or this phone is close to the station, or the train has
 * already reached it. The phone's place is only compared here, never sent.
 */
import { haversineKm } from './geo';

export type RingReason = 'time' | 'near' | 'passed';

export interface AlarmCheck {
  nowMs: number;
  /** Expected arrival at the station, or null when unknown. */
  etaMs: number | null;
  leadMin: number;
  /** Km from this phone to the station, or null without a place. */
  distanceKm: number | null;
  radiusKm: number;
  /** The train is at or past the station. */
  passed: boolean;
}

export function ringReason(c: AlarmCheck): RingReason | null {
  if (c.passed) return 'passed';
  if (c.distanceKm !== null && c.distanceKm <= c.radiusKm) return 'near';
  if (c.etaMs !== null && c.etaMs - c.nowMs <= c.leadMin * 60_000) return 'time';
  return null;
}

/** True when the train's last station is the chosen one or a later one. */
export function hasReached(codes: string[], target: string, lastCode: string | null, state: string): boolean {
  if (state === 'arrived') return true;
  if (state !== 'running' || !lastCode) return false;
  const t = codes.indexOf(target);
  return t >= 0 && codes.indexOf(lastCode) >= t;
}

export function distanceTo(place: { lat: number; lon: number } | null, stop: { lat: number | null; lon: number | null } | undefined): number | null {
  if (!place || !stop || stop.lat === null || stop.lon === null) return null;
  return haversineKm([place.lon, place.lat], [stop.lon, stop.lat]);
}
