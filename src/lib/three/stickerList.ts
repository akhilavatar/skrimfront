/**
 * 3D round S1 — SkrimChat's own 3D stickers for Sparks (no downloads: each
 * one is built from simple shapes in code). Keep the ids in step with the
 * server's SPARK_3D_STICKERS (validators/contentSchemas.ts).
 *
 * `emoji` is what shows while 3D loads, on phones without 3D, and in older
 * app versions (which only see the emoji through this list, or nothing).
 */
export const STICKER_3D_IDS = ['diya', 'kite', 'chai', 'marigold', 'rangoli', 'cricket', 'auto', 'firework', 'heart', 'crown', 'coin', 'popper'] as const;
export type Sticker3DId = (typeof STICKER_3D_IDS)[number];

export const STICKER_3D_META: Record<Sticker3DId, { label: string; emoji: string }> = {
  diya: { label: 'Diya', emoji: '🪔' },
  kite: { label: 'Kite', emoji: '🪁' },
  chai: { label: 'Chai', emoji: '☕' },
  marigold: { label: 'Marigold', emoji: '🌼' },
  rangoli: { label: 'Rangoli star', emoji: '✴️' },
  cricket: { label: 'Bat and ball', emoji: '🏏' },
  auto: { label: 'Auto', emoji: '🛺' },
  firework: { label: 'Firework', emoji: '🎆' },
  heart: { label: 'Heart', emoji: '💜' },
  crown: { label: 'Crown', emoji: '👑' },
  coin: { label: 'Skrim coin', emoji: '🪙' },
  popper: { label: 'Party popper', emoji: '🎉' },
};

export interface Sticker3D { id: Sticker3DId; x: number; y: number; size: number; spin?: boolean }

export const MAX_STICKERS_3D = 3;

/** Where the 1st, 2nd and 3rd sticker go (percent of the Spark). */
export const STICKER_SPOTS: Array<[number, number]> = [[26, 28], [74, 36], [50, 74]];

export function isSticker3DId(x: unknown): x is Sticker3DId {
  return typeof x === 'string' && (STICKER_3D_IDS as readonly string[]).includes(x);
}

/** Cleans a saved list: known ids only, at most 3, positions and sizes inside limits. */
export function cleanStickers3D(raw: unknown): Sticker3D[] {
  if (!Array.isArray(raw)) return [];
  const out: Sticker3D[] = [];
  for (const r of raw) {
    if (out.length >= MAX_STICKERS_3D) break;
    if (!r || typeof r !== 'object' || !isSticker3DId((r as any).id)) continue;
    const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
    out.push({ id: (r as any).id, x: num((r as any).x, 0, 100, 50), y: num((r as any).y, 0, 100, 50), size: num((r as any).size, 0.5, 2, 1), ...((r as any).spin ? { spin: true } : {}) });
  }
  return out;
}

/** Turn a percent position on the Spark into a point on the 3D plane in front of the camera. */
export function planePoint(xPct: number, yPct: number, halfW: number, halfH: number): [number, number] {
  return [((xPct / 100) * 2 - 1) * halfW, (1 - (yPct / 100) * 2) * halfH];
}
