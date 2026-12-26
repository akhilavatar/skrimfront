/**
 * 2.5D round 1 — small drawing maths for the flat (SVG) views that replace
 * most 3D views. Pure functions, no DOM, so they can be tested.
 *
 * Angles follow the wheels' convention (wheelMath.ts): degrees anticlockwise
 * from the right. SVG's y grows downwards, so y = cy - sin(a) * r.
 */
const RAD = Math.PI / 180;

/** A point on a circle of radius r round (cx, cy) at angle a (degrees, anticlockwise from the right). */
export function polar(cx: number, cy: number, r: number, aDeg: number): [number, number] {
  return [cx + Math.cos(aDeg * RAD) * r, cy - Math.sin(aDeg * RAD) * r];
}

const f = (n: number) => Number(n.toFixed(2));

/**
 * An SVG path for a ring slice between radii r1 < r2, from angle a0 to a1
 * (degrees, anticlockwise, a1 > a0, at most 360).
 */
export function ringSlice(cx: number, cy: number, r1: number, r2: number, a0: number, a1: number): string {
  const sweep = Math.min(359.99, a1 - a0);
  const end = a0 + sweep;
  const big = sweep > 180 ? 1 : 0;
  const [ox0, oy0] = polar(cx, cy, r2, a0);
  const [ox1, oy1] = polar(cx, cy, r2, end);
  const [ix1, iy1] = polar(cx, cy, r1, end);
  const [ix0, iy0] = polar(cx, cy, r1, a0);
  // Anticlockwise on screen is sweep-flag 0 in SVG (y down).
  return `M${f(ox0)} ${f(oy0)} A${r2} ${r2} 0 ${big} 0 ${f(ox1)} ${f(oy1)} L${f(ix1)} ${f(iy1)} A${r1} ${r1} 0 ${big} 1 ${f(ix0)} ${f(iy0)} Z`;
}

/** Angle (degrees, clockwise on screen from the right) of a point seen from a centre. Used for dragging. */
export function screenAngle(cx: number, cy: number, x: number, y: number): number {
  return Math.atan2(y - cy, x - cx) / RAD;
}

/** The shortest turn from angle a to angle b, in degrees (-180 to 180). */
export function shortestTurn(a: number, b: number): number {
  let d = (b - a) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/** Spin left after a flick: speed (degrees per ms) after dt ms, slowing smoothly. */
export function slowDown(speed: number, dtMs: number, halfLifeMs = 260): number {
  const next = speed * Math.pow(0.5, dtMs / halfLifeMs);
  return Math.abs(next) < 0.004 ? 0 : next;
}

/** Keep an angle between 0 and 360. */
export const norm360 = (d: number) => ((d % 360) + 360) % 360;
