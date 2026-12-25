/**
 * Skrim Rail 3D round R2 — where to draw the 3D train between live updates,
 * and how its cars follow the track. Pure functions (no three.js), tested.
 */
import { estimateAt, type EstStop } from '../rail/estimate';
import { bearingDeg, pointAtKm, type LonLat } from '../rail/geo';

export interface Glide {
  /** Km along the route at the last fix (live.km). */
  fixKm: number;
  /** When that fix was true (epoch ms). */
  fixMs: number;
  stops: EstStop[];
  kmByStop: Array<number | null>;
  runDate: string;
  delayMin: number;
  running: boolean;
}

/** Most the train is moved on from its last fix (a stale fix shouldn't fly the train ahead). */
export const MAX_GLIDE_KM = 25;

/**
 * Km to draw the train at now: the last fix moved on by however far the
 * timetable (with the current delay) says the train runs since then. It never
 * moves backwards and never runs more than MAX_GLIDE_KM ahead of the fix.
 */
export function glideKm(g: Glide, nowMs: number): number {
  if (!g.running || nowMs <= g.fixMs || g.stops.length < 2) return g.fixKm;
  const then = estimateAt(g.stops, g.kmByStop, g.runDate, g.fixMs, g.delayMin);
  const now = estimateAt(g.stops, g.kmByStop, g.runDate, nowMs, g.delayMin);
  if (then.km === null || now.km === null) return g.fixKm;
  const ahead = Math.max(0, Math.min(MAX_GLIDE_KM, now.km - then.km));
  return g.fixKm + ahead;
}

export interface CarPlace { lon: number; lat: number; bearing: number }

/**
 * Places for `count` cars, the first (engine) with its front at `headKm`, the
 * rest behind it along the line, each `carKm` long. Bearing is the direction
 * of travel (compass degrees), taken across the car's own length so cars
 * bend round curves.
 */
export function carPlaces(line: LonLat[], cumKm: number[], headKm: number, carKm: number, count: number): CarPlace[] {
  const out: CarPlace[] = [];
  if (line.length < 2) return out;
  const total = cumKm[cumKm.length - 1];
  for (let i = 0; i < count; i++) {
    const front = Math.min(total, Math.max(0, headKm - i * carKm));
    const back = Math.max(0, front - carKm);
    const mid = (front + back) / 2;
    const p = pointAtKm(line, cumKm, mid);
    const a = pointAtKm(line, cumKm, back);
    let b = pointAtKm(line, cumKm, front);
    if (a[0] === b[0] && a[1] === b[1]) b = pointAtKm(line, cumKm, Math.min(total, back + Math.max(carKm, 0.01)));
    out.push({ lon: p[0], lat: p[1], bearing: a[0] === b[0] && a[1] === b[1] ? 0 : bearingDeg(a, b) });
  }
  return out;
}

/** Ground metres per screen pixel at a latitude and zoom (MapLibre's 512-px tiles). */
export function metresPerPixel(lat: number, zoom: number): number {
  return (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * Math.pow(2, zoom));
}

/**
 * Car length in metres to draw: a real coach is about 24 m, but at country
 * zoom that's far below a pixel, so cars are drawn at least `minPx` long.
 */
export function carLengthM(lat: number, zoom: number, minPx = 13): number {
  return Math.max(24, metresPerPixel(lat, zoom) * minPx);
}

/**
 * 3D round R3 — replay: where the timetable (shifted by a delay) puts the
 * train at minute `min` of the run (minutes from the run date's midnight,
 * IST, as the timetable counts them). Static: running is false, so the 3D
 * train doesn't glide on.
 */
export function replayGlide(stops: EstStop[], kmByStop: Array<number | null>, runDate: string, min: number, delayMin: number, runTimeMs: (d: string, m: number) => number): Glide | null {
  const at = runTimeMs(runDate, min) + delayMin * 60_000;
  const e = estimateAt(stops, kmByStop, runDate, at, delayMin);
  if (e.km === null) return null;
  return { fixKm: e.km, fixMs: at, stops, kmByStop, runDate, delayMin, running: false };
}

/** The first and last timetable minutes of a run (for the replay slider). */
export function runSpan(stops: EstStop[]): { from: number; to: number } | null {
  if (stops.length < 2) return null;
  const from = stops[0].dep ?? stops[0].arr;
  const last = stops[stops.length - 1];
  const to = last.arr ?? last.dep;
  if (from === null || to === null || to <= from) return null;
  return { from, to };
}
