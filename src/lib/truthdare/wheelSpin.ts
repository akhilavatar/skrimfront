/**
 * Truth or Dare "Together" wheel: the maths of a spin, kept apart from the
 * screens so both phones of an online game land on the same slice.
 *
 * Angles are degrees, clockwise, 0 = pointing right (like SVG and canvas).
 * Slice i covers [i·s, (i+1)·s) with s = 360 / n. The pointer sits at the top
 * (270°). Turning the wheel by R degrees clockwise puts the wheel's angle
 * (270 − R) under the pointer.
 */
export const POINTER_DEG = 270;

const mod = (a: number, m: number) => ((a % m) + m) % m;

/** The slice under the pointer when the wheel is turned `rot` degrees. */
export function sliceAt(rot: number, n: number): number {
  if (n <= 0) return 0;
  const s = 360 / n;
  return Math.min(n - 1, Math.floor(mod(POINTER_DEG - rot, 360) / s));
}

/** Pegs around the rim: one on every slice edge, twice as many when there are only 2–3 slices (more ticks). */
export const pegCount = (n: number) => (n < 4 ? Math.max(2, n) * 2 : n);
/** Peg number under the pointer for `pegs` pegs: it changes each time a peg passes (one tick). */
export const pegAt = (rot: number, pegs: number) => Math.floor((rot - POINTER_DEG) / (360 / Math.max(1, pegs)));

/**
 * The rotation that lands slice `index` under the pointer, at least `turns`
 * full turns past `from`. `offset` (0–1) places the pointer inside the slice,
 * never right on an edge.
 */
export function spinTarget(from: number, index: number, n: number, turns: number, offset: number): number {
  const s = 360 / n;
  const inSlice = 0.15 + 0.7 * Math.min(1, Math.max(0, offset));
  const base = POINTER_DEG - (index + inSlice) * s;
  const min = from + turns * 360;
  return base + Math.ceil((min - base) / 360) * 360;
}

/**
 * A flick's speed (pixels per millisecond) → how hard the wheel spins.
 * A tap (no flick) still spins; a hard flick spins longer and further.
 */
export function flickPower(pxPerMs: number): { turns: number; ms: number } {
  const p = Math.min(1, Math.max(0, (pxPerMs - 0.2) / 2.3));
  return { turns: 3 + Math.round(p * 5), ms: Math.round(3200 + p * 2000) };
}

/** Ease-out (quartic): fast at first, a long slow crawl at the end for suspense. */
export const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 4);

/** Where the wheel is `elapsed` ms into a spin from `from` to `to` over `ms`. */
export function rotationAt(from: number, to: number, ms: number, elapsed: number): number {
  return from + (to - from) * easeOut(ms > 0 ? elapsed / ms : 1);
}
