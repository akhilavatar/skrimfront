/**
 * Skrim Rail live-map round 6 — sums for the travel log and its yearly card.
 * Pure functions, tested.
 */
import type { Trip } from '../railApi';

export interface LogTotals { trips: number; km: number; minutes: number; stations: number; longest: Trip | null }

export const yearOf = (t: Pick<Trip, 'boardedOn'>): number => Number(t.boardedOn.slice(0, 4));

/** Years with trips, newest first. */
export function yearsOf(trips: Trip[]): number[] {
  return [...new Set(trips.map(yearOf))].sort((a, b) => b - a);
}

/** `stations` counts places where the person got on or off, each once. */
export function totalsOf(trips: Trip[]): LogTotals {
  const places = new Set<string>();
  let km = 0;
  let minutes = 0;
  let longest: Trip | null = null;
  for (const t of trips) {
    places.add(t.fromCode);
    places.add(t.toCode);
    km += t.km ?? 0;
    minutes += t.minutes ?? 0;
    if (t.km !== null && (longest === null || t.km > (longest.km ?? 0))) longest = t;
  }
  return { trips: trips.length, km: Math.round(km), minutes, stations: places.size, longest };
}

/** Places for a small picture of the trips: fitted to a w x h box, north up. */
export function sketch(trips: Trip[], w: number, h: number, pad: number): Array<{ from: [number, number]; to: [number, number] }> {
  const all = trips.filter((t) => t.from && t.to) as Array<Trip & { from: [number, number]; to: [number, number] }>;
  const pts = all.flatMap((t) => [t.from, t.to]);
  if (pts.length === 0) return [];
  const lat0 = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const kx = Math.cos((lat0 * Math.PI) / 180);
  const xs = pts.map((p) => p[0] * kx);
  const ys = pts.map((p) => -p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min((w - pad * 2) / Math.max(x1 - x0, 0.5), (h - pad * 2) / Math.max(y1 - y0, 0.5));
  const at = ([lon, lat]: [number, number]): [number, number] => [w / 2 + (lon * kx - (x0 + x1) / 2) * k, h / 2 + (-lat - (y0 + y1) / 2) * k];
  return all.map((t) => ({ from: at(t.from), to: at(t.to) }));
}

/** A gentle curve between two points, as an SVG path / canvas curve: start, bend, end. */
export function bend(a: [number, number], b: [number, number]): [number, number] {
  return [(a[0] + b[0]) / 2 - (b[1] - a[1]) * 0.12, (a[1] + b[1]) / 2 + (b[0] - a[0]) * 0.12];
}
