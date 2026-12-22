/** Jyotish Mitra round 45 — Lo Shu grid numbers, kept apart from the 3D code so the 2D view needs no Three.js. */
export const LOSHU_ORDER = [4, 9, 2, 3, 5, 7, 8, 1, 6];

export interface LoShuData { counts: Record<number, number>; birth: number | null; destiny: number | null }

/** How many times each digit 1–9 appears in a date (zeros are not counted). */
export function loShuCounts(date: string): Record<number, number> {
  const out: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
  for (const ch of date) { const d = Number(ch); if (d >= 1 && d <= 9) out[d] += 1; }
  return out;
}

