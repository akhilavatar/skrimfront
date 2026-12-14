/**
 * Human-like test player for Quiz Battle levels: knows most easy answers,
 * fewer hard ones, guesses otherwise; quicker when it knows. Uses 50:50 on
 * a hard question it doesn't know, the +10 s freeze when it is slow, and
 * skip on a hard question late in the level.
 */
import { answerIndex, current, hash, newGame, rng, scoreOf, starsFor, tick, answer, takeFifty, takeFreeze, takeSkip, type State } from './engine';
import type { Q } from './bank';

const KNOW = { 1: 0.8, 2: 0.6, 3: 0.42 } as const;

/** Decide this question: returns [pick, time] (time in seconds into the question). */
export function humanPlan(s: State, r: () => number): { pick: number; at: number } {
  const q = current(s), ans = answerIndex(s);
  const knows = r() < KNOW[q.d];
  if (!knows && q.d >= 2 && !s.used.skip && s.cfg.skip && r() < 0.5) { if (takeSkip(s)) return humanPlan(s, r); }
  if (!knows && q.d >= 2 && !s.used.fifty && s.cfg.fifty) takeFifty(s);
  const at = s.limit * (knows ? 0.18 + r() * 0.3 : 0.45 + r() * 0.4);
  if (!knows && at > s.limit * 0.7 && !s.used.freeze && s.cfg.freeze && r() < 0.5) takeFreeze(s);
  if (knows) return { pick: ans, at };
  const vis = [0, 1, 2, 3].filter((i) => !s.hidden.includes(i));
  return { pick: vis[Math.floor(r() * vis.length)], at };
}

/** Play the level to the end with the test player. */
export function playOut(s: State, r: () => number) {
  let plan: { pick: number; at: number } | null = null, g = 0;
  while ((s.phase === 'ask' || s.phase === 'reveal') && g++ < 20000) {
    if (s.phase === 'ask' && s.t >= 0) {
      if (!plan) plan = humanPlan(s, r);
      if (s.t >= plan.at) { answer(s, 0, plan.pick); plan = null; continue; }
    }
    if (s.phase === 'reveal') plan = null;
    tick(s, 0.1);
  }
}

export function playLevel(level: number, bank: Q[], maxAttempts = 5) {
  let last: State | null = null;
  for (let a = 1; a <= maxAttempts; a++) {
    const s = newGame(level, a, bank);
    playOut(s, rng(hash(level, a, 41)));
    last = s;
    if (s.phase === 'won') return { level, won: true, attempts: a, stars: starsFor(s), score: scoreOf(s), right: s.players[0].right, goal: s.cfg.goal };
  }
  return { level, won: false, attempts: maxAttempts, stars: 0, score: scoreOf(last!), right: last!.players[0].right, goal: last!.cfg.goal };
}
