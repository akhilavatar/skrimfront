/**
 * 3D round G1 — the maths behind the tilting cards (pure, tested).
 *
 * Phone tilt: the first reading becomes "flat", so however the person holds
 * the phone, the card starts straight. Moving the phone up to `range` degrees
 * away from that turns the card up to `maxDeg` degrees.
 */
export interface Tilt { rx: number; ry: number }

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Card angles from a phone reading, against the first (neutral) reading. */
export function tiltFromOrientation(
  beta: number,
  gamma: number,
  neutral: { beta: number; gamma: number },
  maxDeg = 10,
  range = 25,
): Tilt {
  const dy = clamp((gamma - neutral.gamma) / range, -1, 1);
  const dx = clamp((beta - neutral.beta) / range, -1, 1);
  // Tipping the phone towards you leans the card's top back (negative rotateX).
  return { rx: -dx * maxDeg, ry: dy * maxDeg };
}

/** Card angles from a finger or mouse over the card (0..1 across, 0..1 down). */
export function tiltFromPointer(px: number, py: number, maxDeg = 10): Tilt {
  const x = clamp(px, 0, 1) - 0.5;
  const y = clamp(py, 0, 1) - 0.5;
  return { rx: -y * 2 * maxDeg, ry: x * 2 * maxDeg };
}

/** Move `from` towards `to` by `k` (0..1) — a soft follow, so the card never jumps. */
export function follow(from: Tilt, to: Tilt, k: number): Tilt {
  const t = clamp(k, 0, 1);
  return { rx: from.rx + (to.rx - from.rx) * t, ry: from.ry + (to.ry - from.ry) * t };
}

/** Where the shine sits (0..100 %), opposite the side tipped towards the light. */
export function shineAt(t: Tilt, maxDeg = 10): { x: number; y: number } {
  return { x: 50 + (t.ry / maxDeg) * 40, y: 50 - (t.rx / maxDeg) * 40 };
}
