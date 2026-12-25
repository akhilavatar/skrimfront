/**
 * Skrim Rail 3D round R4 — laying a train's route out as a compact 3D line,
 * with no base map. Pure (no three.js), tested.
 *
 * The route (or, without one, the stations' own places, or else just their
 * km in a straight line) is flattened to km east/north around its middle,
 * simplified, and scaled to fit a square of `size` units. x is east, z is
 * south (three.js looks down -z for north).
 */
import { cumulativeKm, pointAtKm, simplifyLine, type LonLat } from '../rail/geo';

export interface RibbonStop { code: string; name: string; lat: number | null; lon: number | null; km: number | null }
export interface RibbonLayout {
  path: Array<[number, number]>;
  stops: Array<[number, number] | null>;
  /** Where km `k` along the route is drawn. */
  at(km: number): [number, number];
  kind: 'route' | 'places' | 'straight';
}

const toRad = (d: number) => (d * Math.PI) / 180;

export function layoutRibbon(stops: RibbonStop[], routePoints: LonLat[] | null, stopKm: Array<number | null> | null, size = 8): RibbonLayout {
  const placed = stops.filter((s) => s.lat !== null && s.lon !== null);
  let line: LonLat[] = [];
  let kind: RibbonLayout['kind'] = 'straight';
  if (routePoints && routePoints.length >= 2) { line = routePoints; kind = 'route'; }
  else if (placed.length >= 2) { line = placed.map((s) => [s.lon!, s.lat!] as LonLat); kind = 'places'; }

  if (kind === 'straight') {
    const kms = stops.map((s, i) => s.km ?? i);
    const total = Math.max(1, kms[kms.length - 1] - kms[0]);
    const x = (k: number) => ((k - kms[0]) / total - 0.5) * size;
    return { path: [[x(kms[0]), 0], [x(kms[kms.length - 1]), 0]], stops: kms.map((k) => [x(k), 0]), at: (k) => [x(Math.max(kms[0], Math.min(kms[kms.length - 1], k))), 0], kind };
  }

  // Flat km around the middle latitude.
  const lats = line.map((p) => p[1]);
  const lons = line.map((p) => p[0]);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const midLon = (Math.min(...lons) + Math.max(...lons)) / 2;
  const kx = 111.32 * Math.cos(toRad(midLat));
  const ky = 110.574;
  const spanKm = Math.max((Math.max(...lons) - Math.min(...lons)) * kx, (Math.max(...lats) - Math.min(...lats)) * ky, 1);
  const f = size / spanKm;
  const proj = (p: LonLat): [number, number] => [(p[0] - midLon) * kx * f, -(p[1] - midLat) * ky * f];

  const simple = simplifyLine(line, Math.max(200, (spanKm * 1000) / 400));
  const cum = cumulativeKm(line);
  const stopPos = stops.map((s, i) => {
    if (kind === 'route' && stopKm && stopKm[i] !== null && stopKm[i] !== undefined) return proj(pointAtKm(line, cum, stopKm[i]!));
    return s.lat !== null && s.lon !== null ? proj([s.lon, s.lat]) : null;
  });
  const at = (km: number): [number, number] => {
    if (kind === 'route') return proj(pointAtKm(line, cum, km));
    // Places only: walk between stations by their km.
    const ks = stops.map((s) => s.km);
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stopPos[i]; const b = stopPos[i + 1]; const ka = ks[i]; const kb = ks[i + 1];
      if (a && b && ka !== null && kb !== null && km >= ka && km <= kb) {
        const t = kb > ka ? (km - ka) / (kb - ka) : 0;
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      }
    }
    return (km <= (ks.find((k) => k !== null) ?? 0) ? stopPos.find(Boolean) : [...stopPos].reverse().find(Boolean)) ?? [0, 0];
  };
  return { path: simple.map(proj), stops: stopPos, at, kind };
}

/**
 * Station board track (round R4): minutes from now → x on a track of
 * `length` units, for trains due in the next `hours`.
 */
export function boardX(dueMs: number, nowMs: number, hours: number, length = 8): number {
  const min = Math.max(0, Math.min(hours * 60, (dueMs - nowMs) / 60_000));
  return (min / (hours * 60) - 0.5) * length;
}
