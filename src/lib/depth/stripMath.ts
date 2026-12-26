/**
 * 2.5D round 6 — laying a train's stops out along a sideways strip. Pure and
 * tested. Gaps follow the km between stations, but never closer than
 * `minGap` px so names stay readable, nor wider than `maxGap`.
 */
export function stripXs(kms: Array<number | null>, pxPerKm = 0.9, minGap = 54, maxGap = 220, pad = 40): number[] {
  const out: number[] = [];
  let x = pad;
  let lastKm: number | null = null;
  kms.forEach((k, i) => {
    if (i > 0) {
      const d = k !== null && lastKm !== null ? (k - lastKm) * pxPerKm : minGap;
      x += Math.max(minGap, Math.min(maxGap, d));
    }
    out.push(x);
    if (k !== null) lastKm = k;
  });
  return out;
}

/** x for a km between the stops (straight between the two stops either side). */
export function stripXAtKm(km: number, kms: Array<number | null>, xs: number[]): number | null {
  let prev = -1;
  for (let i = 0; i < kms.length; i++) {
    const k = kms[i];
    if (k === null) continue;
    if (km <= k) {
      if (prev < 0) return xs[i];
      const kp = kms[prev]!;
      const t = k > kp ? (km - kp) / (k - kp) : 0;
      return xs[prev] + (xs[i] - xs[prev]) * t;
    }
    prev = i;
  }
  return prev >= 0 ? xs[prev] : null;
}

/** Station board: x for a train due at `dueMs`, on a track from now (x0) to `hours` ahead (x1). */
export function boardTrackX(dueMs: number, nowMs: number, hours: number, x0: number, x1: number): number {
  const f = Math.max(0, Math.min(1, (dueMs - nowMs) / (hours * 3_600_000)));
  return x0 + (x1 - x0) * f;
}
