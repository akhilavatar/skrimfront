/**
 * Skrim Rail live-map round 4 — how the train moves in the 3D ride. It keeps
 * to the timetable at every station; in between it gathers speed, runs evenly
 * and slows down, instead of starting and stopping dead. Pure, tested.
 */
import type { EstStop } from '../rail/estimate';
import { fillKm } from '../rail/estimate';
import type { RideLight } from './sky';

/** Longest time spent gathering speed (and the same slowing down). */
const ACCEL_S = 100;

export interface RidePlace {
  /** Km along the route. */
  km: number;
  kmph: number;
  /** The last stop reached. */
  lastIdx: number;
  nextIdx: number | null;
  atStation: boolean;
}

export function ridePlace(stops: EstStop[], kmByStop: Array<number | null>, minute: number): RidePlace {
  const km = fillKm(stops, kmByStop).map((k) => k ?? 0);
  const arr = (i: number) => stops[i].arr ?? stops[i].dep ?? 0;
  const dep = (i: number) => stops[i].dep ?? stops[i].arr ?? 0;
  const n = stops.length;
  if (minute <= dep(0)) return { km: km[0], kmph: 0, lastIdx: 0, nextIdx: n > 1 ? 1 : null, atStation: true };
  for (let i = 0; i + 1 < n; i++) {
    if (minute < dep(i)) return { km: km[i], kmph: 0, lastIdx: i, nextIdx: i + 1, atStation: true };
    if (minute >= arr(i + 1)) continue;
    const T = Math.max(1, (arr(i + 1) - dep(i)) * 60);
    const D = km[i + 1] - km[i];
    const a = Math.min(ACCEL_S, T / 3);
    const v = D / (T - a); // km per second once at speed
    const t = (minute - dep(i)) * 60;
    let s: number;
    let now: number;
    if (t < a) { s = (v * t * t) / (2 * a); now = (v * t) / a; }
    else if (t < T - a) { s = v * (t - a / 2); now = v; }
    else { const r = T - t; s = D - (v * r * r) / (2 * a); now = (v * r) / a; }
    return { km: km[i] + s, kmph: now * 3600, lastIdx: i, nextIdx: i + 1, atStation: false };
  }
  return { km: km[n - 1], kmph: 0, lastIdx: n - 1, nextIdx: null, atStation: true };
}

/** The light outside at a minute of the run (minutes count from midnight, India time). */
export function lightAt(minute: number): RideLight {
  const h = ((((minute / 60) % 24) + 24) % 24);
  if (h < 5.5 || h >= 19) return 'night';
  if (h < 6.75 || h >= 17.5) return 'sunset';
  return 'day';
}
