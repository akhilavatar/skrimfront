/**
 * 3D round J2 — the maths behind the 3D zodiac wheel (Bhachakra). Pure
 * functions, no three.js, so they can be tested.
 *
 * The wheel lies flat and is read counter-clockwise, like the sky: longitude
 * grows anticlockwise seen from above. It is turned so that the reference
 * point (the Lagna, or the Moon's sign when there is no birth time) sits on
 * the left, where the eastern horizon is in a drawing of the sky.
 */
export const GRAHA_COLOURS: Record<string, string> = {
  sun: '#fbbf24', moon: '#e2e8f0', mars: '#ef4444', mercury: '#22c55e', jupiter: '#facc15',
  venus: '#f9a8d4', saturn: '#60a5fa', rahu: '#a78bfa', ketu: '#fb923c',
};

const norm = (d: number) => ((d % 360) + 360) % 360;

/** Where on the wheel (degrees, anticlockwise from the right) a sidereal longitude goes. */
export function wheelAngleDeg(lon: number, refLon: number): number {
  return norm(180 + lon - refLon);
}

/** The same in radians, for three.js. */
export const wheelAngle = (lon: number, refLon: number) => (wheelAngleDeg(lon, refLon) * Math.PI) / 180;

/** x and z on a flat wheel of radius r for a wheel angle (y is up). */
export function onWheel(angleRad: number, r: number): [number, number] {
  return [Math.cos(angleRad) * r, -Math.sin(angleRad) * r];
}

/** Nakshatra (1–27) and pada (1–4) of a sidereal longitude. */
export function nakshatraPada(lon: number): { nakshatra: number; pada: number } {
  const span = 360 / 27;
  const l = norm(lon);
  const n = Math.min(26, Math.floor(l / span));
  const pada = Math.min(3, Math.floor((l - n * span) / (span / 4)));
  return { nakshatra: n + 1, pada: pada + 1 };
}

/**
 * Planets that sit close together get different lanes (0, 1, 2 …) so their
 * markers and labels don't sit on top of each other.
 */
export function planetLanes(items: Array<{ id: string; lon: number }>, minGap = 7): Record<string, number> {
  const sorted = [...items].sort((a, b) => norm(a.lon) - norm(b.lon));
  const lanes: Record<string, number> = {};
  const lastInLane: number[] = [];
  for (const it of sorted) {
    const l = norm(it.lon);
    let lane = 0;
    while (lastInLane[lane] !== undefined && l - lastInLane[lane] < minGap) lane++;
    lanes[it.id] = lane;
    lastInLane[lane] = l;
  }
  // Wrap round 360°: a planet at 359° and one at 2° are neighbours too.
  if (sorted.length > 1) {
    const first = sorted[0];
    const lastSame = sorted.filter((x) => lanes[x.id] === lanes[first.id]).pop()!;
    if (lastSame !== first && norm(first.lon) + 360 - norm(lastSame.lon) < minGap) {
      lanes[first.id] = Math.max(...Object.values(lanes)) + 1;
    }
  }
  return lanes;
}

/** House (1–12) of a Rashi (1–12) in whole-sign houses counted from the reference Rashi. */
export function houseOfRashi(rashi: number, refRashi: number): number {
  return ((rashi - refRashi + 12) % 12) + 1;
}

/** 3D round J6: Angle offsets (degrees inside a 30° sign) for n planets sharing a sign. */
export function spreadInSign(n: number): number[] {
  if (n <= 1) return [15];
  const step = Math.min(6, 24 / (n - 1));
  return Array.from({ length: n }, (_, i) => 15 + (i - (n - 1) / 2) * step);
}
