/**
 * Automated test player for Gilli Danda. It plays like a careful HUMAN, not
 * a perfect machine: it picks a power and a strike moment that still work
 * when it is a little off (it checks small mistakes around its choice), and
 * then its real tap IS a little off (a fixed "shaky hand" per try). Uses the
 * SAME engine as the game screen. Used to prove every one of the 10,000
 * levels can be finished.
 */
import { cloneState, goalProgress, newGame, nextHit, playHit, rng, hash, starsFor, type State } from './engine';

const POWERS = Array.from({ length: 21 }, (_, i) => i / 20);
const NEEDLES = Array.from({ length: 17 }, (_, i) => 0.3 + i * 0.025); // GOOD/PERFECT/OK range
const JP = [-0.05, 0, 0.05], JU = [-0.03, 0, 0.03];

function outcome(s: State, p: number, u: number) {
  const t = cloneState(s);
  playHit(t, p, u);
  return t.results[t.hit];
}

/** How good one hit result is for this level's goal (higher is better). */
function value(s: State, p: number, u: number): number {
  const c = s.cfg;
  let total = 0;
  for (const dp of JP) for (const du of JU) {
    const r = outcome(s, Math.max(0, Math.min(1, p + dp)), u + du);
    if (!r) continue;
    if (c.goal === 'zone') {
      const mid = (c.zoneFrom + c.zoneTo) / 2, miss = Math.abs(r.distance - mid);
      total += r.inZone ? 100 - miss : -miss;
    } else if (c.goal === 'longest') total += r.caught ? -50 : r.distance;
    else total += r.caught ? -30 : r.distance;
  }
  return total / (JP.length * JU.length);
}

export function bestHit(s: State): { power: number; needle: number } {
  let best = { power: 0.7, needle: 0.5, v: -1e9 };
  for (const p of POWERS) for (const u of NEEDLES) {
    const v = value(s, p, u);
    if (v > best.v) best = { power: p, needle: u, v };
  }
  return best;
}

export interface PlayResult { level: number; won: boolean; attempts: number; hits: number; stars: number; score: number; progress: number }

/** Play one level like a human (a little off on every tap); retry up to `maxAttempts` times. */
export function playLevel(level: number, maxAttempts = 5): PlayResult {
  let last: State | null = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const s = newGame(level);
    const shaky = rng(hash(level, attempt, 777));
    while (s.phase === 'aim') {
      const b = bestHit(s);
      playHit(s, Math.max(0, Math.min(1, b.power + (shaky() * 2 - 1) * 0.04)), b.needle + (shaky() * 2 - 1) * 0.025);
      nextHit(s);
    }
    last = s;
    if (s.phase === 'won') return { level, won: true, attempts: attempt + 1, hits: s.results.length, stars: starsFor(s), score: s.score, progress: goalProgress(s) };
  }
  return { level, won: false, attempts: maxAttempts, hits: last!.results.length, stars: 0, score: last!.score, progress: goalProgress(last!) };
}
