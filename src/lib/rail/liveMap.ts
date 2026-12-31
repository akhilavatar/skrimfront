/**
 * Skrim Rail live-map round 2 — the rules behind the all-trains map: moving a
 * train between updates, the filters, and the colours. Pure functions, tested.
 */
import type { MapTrain } from '../railApi';

/** Train kinds the map colours; anything else is "Other". */
export const KIND_COLOURS: Record<string, string> = {
  Superfast: '#FF5C9A',
  Express: '#00F0FF',
  Night: '#B026FF',
  Passenger: '#4ADE80',
  Other: '#CBD5E1',
};
export const kindOf = (t: { type: string | null }): string => (t.type && t.type in KIND_COLOURS ? t.type : 'Other');

/** Minutes late from which a train counts as late on the map. */
export const LATE_FROM_MIN = 15;

/** Longest time a train is moved on after an update; then it waits for the next one. */
const MAX_AHEAD = 1.5;

/** Where to draw a train `sinceMs` after its update came in. */
export function movedPlace(t: Pick<MapTrain, 'lat' | 'lon' | 'lat2' | 'lon2'>, sinceMs: number, moveSec: number): [number, number] {
  const f = Math.max(0, Math.min(MAX_AHEAD, sinceMs / 1000 / Math.max(1, moveSec)));
  return [t.lon + (t.lon2 - t.lon) * f, t.lat + (t.lat2 - t.lat) * f];
}

export interface MapFilter { kinds: string[]; lateOnly: boolean; liveOnly: boolean }
export const NO_FILTER: MapFilter = { kinds: [], lateOnly: false, liveOnly: false };

export function filterTrains(trains: MapTrain[], f: MapFilter): MapTrain[] {
  return trains.filter((t) =>
    (f.kinds.length === 0 || f.kinds.includes(kindOf(t)))
    && (!f.lateOnly || t.delayMin >= LATE_FROM_MIN)
    && (!f.liveOnly || t.label === 'live_riders'));
}

/** One run of one train (a long train can have two runs on the map at once). */
export const runKey = (t: { number: string; runDate: string }): string => `${t.number}|${t.runDate}`;

/** The box round every train or line point, for the first view. */
export function boundsOf(points: Array<[number, number]>): [[number, number], [number, number]] | null {
  if (points.length === 0) return null;
  let [a, b, c, d] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  return [[a, b], [c, d]];
}
