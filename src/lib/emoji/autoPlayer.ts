/**
 * Human-like test player for Emoji Guess levels: knows most easy puzzles,
 * fewer hard or long ones; uses the hint line, a revealed letter or
 * remove-decoys when stuck; quicker when it knows (and slower for long
 * answers, since every tile has to be tapped).
 */
import { current, hash, letterCount, newGame, place, rng, scoreOf, starsFor, takeDecoys, takeHint, takeLetter, tick, type State } from './engine';
import type { P } from './bank';
import { squash } from './text';

const KNOW = { 1: 0.86, 2: 0.66, 3: 0.46 } as const;

/** Decide this puzzle: solve at `at` seconds, or never (null). */
export function humanPlan(s: State, r: () => number): number | null {
  const q = current(s), len = letterCount(q.a);
  let p = KNOW[q.d] - Math.max(0, len - 10) * 0.012;
  let knows = r() < p;
  if (!knows && s.left.hints > 0 && takeHint(s)) knows = r() < 0.4;
  if (!knows && s.left.reveals > 0 && len >= 5 && takeLetter(s)) knows = r() < 0.3;
  if (!knows && s.left.removes > 0 && takeDecoys(s)) knows = r() < 0.25;
  if (!knows) return null;
  return Math.min(s.limit - 0.3, s.limit * (0.12 + r() * 0.3) + len * 0.55);
}

/** Tap the right tiles into every open slot. */
export function fillRight(s: State) {
  const want = squash(current(s).a), tiles = current(s).tiles;
  for (let i = 0; i < s.slots.length && s.phase === 'ask'; i++) {
    if (s.fixed[i]) continue;
    if (s.slots[i] >= 0 && tiles[s.slots[i]] === want[i]) continue;
    s.slots = s.slots.map((x, k) => (k >= i && !s.fixed[k] ? -1 : x));
    const ti = tiles.findIndex((ch, k) => ch === want[i] && !s.gone[k] && !s.slots.includes(k));
    if (ti < 0) return;
    place(s, ti);
  }
}

export function playOut(s: State, r: () => number) {
  let plan: number | null | undefined, g = 0;
  while ((s.phase === 'ask' || s.phase === 'reveal') && g++ < 40000) {
    if (s.phase === 'ask' && s.t >= 0) {
      if (plan === undefined) plan = humanPlan(s, r);
      if (plan !== null && s.t >= plan) { fillRight(s); plan = undefined; continue; }
    }
    if (s.phase === 'reveal') plan = undefined;
    tick(s, 0.1);
  }
}

export function playLevel(level: number, bank: P[], maxAttempts = 5) {
  let last: State | null = null;
  for (let a = 1; a <= maxAttempts; a++) {
    const s = newGame(level, a, bank);
    playOut(s, rng(hash(level, a, 99)));
    last = s;
    if (s.phase === 'won') return { won: true, attempts: a, stars: starsFor(s), score: scoreOf(s), state: s };
  }
  return { won: false, attempts: maxAttempts, stars: 0, score: last ? scoreOf(last) : 0, state: last! };
}
