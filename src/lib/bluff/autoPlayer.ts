/**
 * Human-like test player for Bluff Quiz levels: plays one of the suggested
 * bluffs, then knows the truth on most easy trivia (less often on strange
 * facts); when unsure it uses a lifeline, then guesses among what's left —
 * favouring answers that look like the real thing.
 */
import { current, hash, newGame, rng, scoreOf, starsFor, takeElim, takeHalf, tick, vote, writeBluff, type State } from './engine';
import type { B } from './bank';

const KNOW_QUIZ = { 1: 0.82, 2: 0.6, 3: 0.4 } as const;
const KNOW_STRANGE = { 1: 0.5, 2: 0.32, 3: 0.2 } as const;

/** Write step: when to play which bluff. */
export function writePlan(s: State, r: () => number) { return { at: Math.min(s.limit - 1, 4 + r() * s.limit * 0.35), text: s.ideas[Math.floor(r() * s.ideas.length)] ?? 'Something' }; }

/** Vote step: decide which card and when. */
export function votePlan(s: State, r: () => number): { at: number; card: number } {
  const q = current(s);
  let knows = r() < (q.strange ? KNOW_STRANGE : KNOW_QUIZ)[q.d];
  if (!knows && s.left.halves > 0 && s.cards.length >= 5 && takeHalf(s)) knows = r() < 0.2;
  if (!knows && s.left.elims > 0 && takeElim(s)) knows = r() < 0.12;
  const at = Math.min(s.limit - 0.5, 2 + r() * s.limit * 0.45);
  const truth = s.cards.findIndex((c) => c.truth);
  if (knows) return { at, card: truth };
  const opts = s.cards.map((c, k) => k).filter((k) => !s.gone[k] && !s.cards[k].by.includes(0));
  return { at, card: opts[Math.floor(r() * opts.length)] };
}

export function playOut(s: State, r: () => number) {
  let wp: { at: number; text: string } | null = null, vp: { at: number; card: number } | null = null, g = 0, lastQ = -1;
  while (s.phase === 'write' || s.phase === 'vote' || s.phase === 'reveal') {
    if (g++ > 60000) break;
    if (s.qi !== lastQ) { lastQ = s.qi; wp = null; vp = null; }
    if (s.phase === 'write' && s.t >= 0) {
      if (!wp) wp = writePlan(s, r);
      if (s.t >= wp.at && s.players[0].bluff === null) { writeBluff(s, 0, wp.text, false); continue; }
    }
    if (s.phase === 'vote') {
      if (!vp) vp = votePlan(s, r);
      if (s.t >= vp.at && s.players[0].vote < 0) { vote(s, 0, vp.card); continue; }
    }
    tick(s, 0.1);
  }
}

export function playLevel(level: number, bank: B[], maxAttempts = 5) {
  let last: State | null = null;
  for (let a = 1; a <= maxAttempts; a++) {
    const s = newGame(level, a, bank);
    playOut(s, rng(hash(level, a, 77)));
    last = s;
    if (s.phase === 'won') return { won: true, attempts: a, stars: starsFor(s), score: scoreOf(s), state: s };
  }
  return { won: false, attempts: maxAttempts, stars: 0, score: last ? scoreOf(last) : 0, state: last! };
}
