/**
 * 2.5D round 3 — a winding road across time, for the Dasha path. Pure and
 * tested. Time runs left to right; the road swings gently up and down so it
 * reads as a path rather than a bar.
 */
export interface Span { start: string; end: string }

/** Pixels from the road's start for a moment, at `pxPerYear`. */
export function xAt(startMs: number, atMs: number, pxPerYear: number, pad = 24): number {
  return pad + ((atMs - startMs) / (365.25 * 86_400_000)) * pxPerYear;
}

/** The road's height at x: a gentle wave round `mid`. */
export function roadY(x: number, mid: number, swing = 22, wave = 260): number {
  return mid + Math.sin((x / wave) * Math.PI * 2) * swing;
}

/** An SVG path along the road from x0 to x1 (sampled every `step` px). */
export function roadPath(x0: number, x1: number, mid: number, step = 8, dy = 0): string {
  const pts: string[] = [];
  const a = Math.min(x0, x1);
  const b = Math.max(x0, x1);
  for (let x = a; x < b; x += step) pts.push(`${x.toFixed(1)} ${(roadY(x, mid) + dy).toFixed(1)}`);
  pts.push(`${b.toFixed(1)} ${(roadY(b, mid) + dy).toFixed(1)}`);
  return `M${pts.join(' L')}`;
}

/** Total width of a road holding these spans. */
export function roadWidth(spans: Span[], pxPerYear: number, pad = 24): number {
  if (!spans.length) return pad * 2;
  const s = Date.parse(spans[0].start);
  const e = Date.parse(spans[spans.length - 1].end);
  return xAt(s, e, pxPerYear, pad) + pad;
}
