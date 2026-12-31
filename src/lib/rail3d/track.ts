/**
 * Skrim Rail live-map rounds 3-4 — a route line turned into a railway you can
 * build along: positions in metres, bends rounded off, and the direction at
 * any point. Pure maths (no three.js), tested.
 *
 * Axes are three.js's: x east, z south, y up. Metres along the line are `m`.
 */
import { cumulativeKm, type LonLat } from '../rail/geo';

const M_PER_LAT = 110_574;
const M_PER_LON = 111_320;
/** Bends are averaged over this much line on each side of a point. */
const ROUND_M = 420;
const SAMPLES = 10;
/** After a straight piece (a station), the track eases back onto its bend over this distance. */
const EASE_M = 900;

/** A piece that must be dead straight, so platforms can stand beside it. */
export interface Straight { m: number; half: number }

export interface Pt { x: number; z: number }

export class TrackPath {
  readonly lengthM: number;
  private readonly xs: number[];
  private readonly zs: number[];
  private readonly at: number[];
  private readonly straights: Array<{ m: number; half: number; x: number; z: number; dx: number; dz: number }> = [];

  constructor(points: LonLat[], straights: Straight[] = []) {
    if (points.length < 2) throw new Error('A track needs two points');
    const [lon0, lat0] = points[0];
    const mid = points[Math.floor(points.length / 2)][1];
    const kx = M_PER_LON * Math.cos((mid * Math.PI) / 180);
    this.xs = points.map((p) => (p[0] - lon0) * kx);
    this.zs = points.map((p) => -(p[1] - lat0) * M_PER_LAT);
    this.at = cumulativeKm(points).map((k) => k * 1000);
    this.lengthM = this.at[this.at.length - 1];
    this.straights = straights.map((s) => {
      const c = this.rounded(s.m);
      const a = this.rounded(s.m - 60);
      const b = this.rounded(s.m + 60);
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return { ...s, x: c.x, z: c.z, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l };
    });
  }

  /** On the plain line; past an end it runs straight on, so a train can stand half outside its first station. */
  private raw(m: number): Pt {
    const { at, xs, zs } = this;
    let lo = 0;
    let hi = at.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (at[mid] <= m) lo = mid; else hi = mid;
    }
    const span = at[hi] - at[lo] || 1;
    const f = (m - at[lo]) / span;
    return { x: xs[lo] + (xs[hi] - xs[lo]) * f, z: zs[lo] + (zs[hi] - zs[lo]) * f };
  }

  pos(m: number): Pt {
    let p = this.rounded(m);
    for (const s of this.straights) {
      const d = m - s.m;
      const out = Math.abs(d) - s.half;
      if (out >= EASE_M) continue;
      const f = Math.max(0, out / EASE_M);
      const k = f * f * f * (f * (f * 6 - 15) + 10);
      p = { x: s.x + s.dx * d + (p.x - (s.x + s.dx * d)) * k, z: s.z + s.dz * d + (p.z - (s.z + s.dz * d)) * k };
    }
    return p;
  }

  private rounded(m: number): Pt {
    let x = 0;
    let z = 0;
    let w = 0;
    for (let i = -SAMPLES; i <= SAMPLES; i++) {
      const f = i / (SAMPLES + 1);
      const k = 1 - f * f;
      const p = this.raw(m + f * ROUND_M);
      x += p.x * k;
      z += p.z * k;
      w += k;
    }
    return { x: x / w, z: z / w };
  }

  /** Compass direction of travel in radians: 0 = north, clockwise. */
  heading(m: number): number {
    const a = this.pos(m - 6);
    const b = this.pos(m + 6);
    return Math.atan2(b.x - a.x, -(b.z - a.z));
  }

  /** A point `side` metres to the right of the track (left when negative). */
  beside(m: number, side: number): Pt {
    const p = this.pos(m);
    const h = this.heading(m);
    return { x: p.x + Math.cos(h) * side, z: p.z + Math.sin(h) * side };
  }

  /** Metres along the line nearest a place, and how far off it is. */
  nearest(lon: number, lat: number, points: LonLat[]): { m: number; offM: number } {
    const kx = M_PER_LON * Math.cos((lat * Math.PI) / 180);
    let best = { m: 0, offM: Infinity };
    for (let i = 0; i + 1 < points.length; i++) {
      const ax = (points[i][0] - lon) * kx;
      const ay = (points[i][1] - lat) * M_PER_LAT;
      const bx = (points[i + 1][0] - lon) * kx;
      const by = (points[i + 1][1] - lat) * M_PER_LAT;
      const len = (bx - ax) ** 2 + (by - ay) ** 2;
      const f = len > 0 ? Math.max(0, Math.min(1, -(ax * (bx - ax) + ay * (by - ay)) / len)) : 0;
      const d = Math.hypot(ax + (bx - ax) * f, ay + (by - ay) * f);
      if (d < best.offM) best = { m: this.at[i] + (this.at[i + 1] - this.at[i]) * f, offM: d };
    }
    return best;
  }
}

/** The same random numbers every time for the same seed, so a place always looks the same. */
export function seeded(seed: number | string): () => number {
  let a = 0;
  if (typeof seed === 'number') a = seed >>> 0;
  else for (const c of seed) a = (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
