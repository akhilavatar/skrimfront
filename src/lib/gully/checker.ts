/**
 * Gully Cricket Super Over — the over checker. It proves that every over can
 * be won with good timing (not perfect timing) and the first bat: for each
 * ball it finds the most runs you can be sure of when your swing lands
 * anywhere inside a band of ±TOL seconds, and the target must be within the
 * sum of those runs.
 */
import { arrivalOf, BALLS, resolve, type Delivery, type OverDef } from './sim';

/** "Good timing": the swing can be this far off (either way) and still get the runs. */
export const TOL = 0.025;
const STEP = 0.002;

/** The most runs you can be sure of on one ball with good timing, and how to get them. */
export function safeBest(over: OverDef, d: Delivery): { runs: number; err: number; loft: boolean } {
  const W = over.window;
  let best = { runs: 0, err: 0, loft: false };
  const steps = Math.round((2 * W) / STEP);
  for (const loft of [false, true]) {
    // runs at each swing time (-1 for out)
    const vals: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const err = -W + i * STEP;
      const o = resolve(over, d, { at: arrivalOf(d) + err, loft });
      vals.push(o.out ? -1 : o.runs);
    }
    const band = Math.round(TOL / STEP);
    for (let c = band; c + band < vals.length; c++) {
      let low = Infinity;
      for (let j = c - band; j <= c + band; j++) low = Math.min(low, vals[j]);
      if (low > best.runs) best = { runs: low, err: -W + c * STEP, loft };
    }
  }
  return best;
}

/** The runs you can be sure of across the whole over with good timing. */
export function safeTotal(over: OverDef): number {
  return over.deliveries.slice(0, BALLS).reduce((t, d) => t + safeBest(over, d).runs, 0);
}

export interface CheckResult { ok: boolean; reason?: string; safe: number }
export function check(over: OverDef): CheckResult {
  if (over.deliveries.length !== BALLS) return { ok: false, reason: 'not 6 balls', safe: 0 };
  const safe = safeTotal(over);
  if (over.target < 2) return { ok: false, reason: 'target too small', safe };
  if (over.target > safe) return { ok: false, reason: `target ${over.target} above safe ${safe}`, safe };
  if (over.target > 36) return { ok: false, reason: 'target above 36', safe };
  return { ok: true, safe };
}
