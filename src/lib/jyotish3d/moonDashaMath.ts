/**
 * 3D round J7 — the maths behind the Moon phase and the Dasha path. Pure,
 * tested.
 */

/**
 * The Moon's angle from the Sun (degrees) in the middle of a Tithi (1–30:
 * Shukla 1–15, then Krishna 16–30). Each Tithi is 12°.
 */
export function elongationForTithi(tithi: number): number {
  const n = Math.max(1, Math.min(30, Math.round(tithi)));
  return (n - 0.5) * 12;
}

/** How much of the Moon's face is lit (0 new, 1 full) at an elongation. */
export function litFraction(elongationDeg: number): number {
  return (1 - Math.cos((elongationDeg * Math.PI) / 180)) / 2;
}

export interface Period { start: string; end: string }

/**
 * Where a moment falls on the Dasha path: which Mahadasha (index) and how far
 * through it (0–1). Before the first or after the last it is clamped.
 */
export function placeOnPath(periods: Period[], atMs: number): { index: number; frac: number } {
  if (!periods.length) return { index: 0, frac: 0 };
  for (let i = 0; i < periods.length; i++) {
    const a = Date.parse(periods[i].start);
    const b = Date.parse(periods[i].end);
    if (atMs < a) return { index: i, frac: 0 };
    if (atMs < b) return { index: i, frac: b > a ? (atMs - a) / (b - a) : 0 };
  }
  return { index: periods.length - 1, frac: 1 };
}

/** Years in a period (for the path's height). */
export const periodYears = (p: Period) => (Date.parse(p.end) - Date.parse(p.start)) / (365.25 * 86_400_000);
