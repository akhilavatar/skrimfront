/**
 * Gully Cricket Super Over — the over checker. It proves that every over can
 * be won with good timing (not perfect timing) and the first bat: for each
 * ball it finds the most runs you can be sure of when your swing lands
 * anywhere inside a band of ±TOL seconds, and the target must be within the
 * sum of those runs.
 */
import { addBall, arrivalOf, BALLS, newOver, resolve, type Delivery, type OverDef } from './sim';
import { rng } from './rng';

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

/** What losing a wicket is worth to a real player, in runs, when they choose a shot. */
const WICKET_COST = 8;
/**
 * The shot a sensible real player goes for on one ball, knowing their swing
 * is off by about `sd` seconds: along the ground or lofted, and when to aim,
 * so that the runs they can expect (a wicket counting as minus 8) are
 * highest. A loft that only works with near-perfect timing is not chosen.
 */
export function humanPlan(over: OverDef, d: Delivery, sd: number): { err: number; loft: boolean } {
  const S = 0.004, reach = over.window + 3 * sd, n = Math.round((2 * reach) / S);
  const k = Math.round((3 * sd) / S);
  const kern = Array.from({ length: 2 * k + 1 }, (_, j) => Math.exp(-(((j - k) * S) ** 2) / (2 * sd * sd)));
  const ksum = kern.reduce((a, b) => a + b, 0);
  let best = { err: 0, loft: false, ev: -Infinity };
  for (const loft of [false, true]) {
    const vals: number[] = [];
    for (let i = 0; i <= n; i++) {
      const o = resolve(over, d, { at: arrivalOf(d) - reach + i * S, loft });
      vals.push(o.out ? -WICKET_COST : o.runs);
    }
    // aim only where the middle of the spread stays inside the timing window
    for (let c = k; c + k < vals.length; c++) {
      const aim = -reach + c * S;
      if (Math.abs(aim) > over.window) continue;
      let ev = 0;
      for (let j = -k; j <= k; j++) ev += vals[c + j] * kern[j + k];
      ev /= ksum;
      if (ev > best.ev) best = { err: aim, loft, ev };
    }
  }
  return { err: best.err, loft: best.loft };
}

/**
 * How a real player does: for each ball they go for the shot a sensible
 * player would pick (humanPlan), but their swing is off by a random amount
 * with this spread (seconds; 0.08 is a decent player, 0.12 a new one).
 * Returns the runs each of `n` tries reaches before the wickets run out,
 * with no target (so a try "wins" any target up to its runs). The same over
 * always gives the same tries.
 */
export function humanRuns(over: OverDef, sd = 0.08, n = 240): number[] {
  const r = rng(over.seed * 31 + Math.round(sd * 1000));
  const gauss = () => { const u = Math.max(1e-9, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const open = { ...over, target: 9999 };
  const plans = over.deliveries.slice(0, BALLS).map((d) => humanPlan(over, d, sd));
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    let s = newOver();
    for (let b = 0; b < BALLS && !s.done; b++) {
      const d = over.deliveries[b], p = plans[b];
      s = addBall(open, s, resolve(over, d, { at: arrivalOf(d) + p.err + gauss() * sd, loft: p.loft }));
    }
    out.push(s.runs);
  }
  return out;
}
/** The share of tries (0 to 1) a player with this timing spread wins the over in. */
export function humanWinRate(over: OverDef, sd = 0.08, n = 240): number {
  const runs = humanRuns(over, sd, n);
  return runs.filter((x) => x >= over.target).length / runs.length;
}

/**
 * The target that a player with this timing spread reaches in about `rate`
 * of their tries (0 to 1), kept between 6 and the runs the checker can be
 * sure of, so the over still passes the checker.
 */
export function targetForRate(over: OverDef, rate: number, sd = 0.08, n = 240): number {
  const runs = humanRuns(over, sd, n).sort((a, b) => b - a);
  const i = Math.max(0, Math.min(runs.length - 1, Math.ceil(rate * runs.length) - 1));
  return Math.max(6, Math.min(safeTotal(over), runs[i]));
}
