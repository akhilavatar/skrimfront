/**
 * Human-like test player for Ludo levels: usually moves the best token
 * (captures, gets home, steps out of danger), but about 1 time in 6 moves
 * another one without thinking.
 */
import { bestMove, botTurn, hash, move, newGame, rng, roll, scoreOf, starsFor, type State } from './engine';

export function humanMove(s: State, r: () => number) { return bestMove(s, s.cur, 0.84, r); }

export function playOut(s: State, r: () => number) {
  let g = 0;
  while (s.phase !== 'won' && s.phase !== 'lost' && g++ < 5000) {
    if (s.phase === 'roll') roll(s);
    else if (s.phase === 'choose') move(s, humanMove(s, r)!);
    else if (s.phase === 'bot') botTurn(s);
  }
}

export function playLevel(level: number, maxAttempts = 5) {
  let last: State | null = null;
  for (let a = 1; a <= maxAttempts; a++) {
    const s = newGame(level, a);
    playOut(s, rng(hash(level, a, 31)));
    last = s;
    if (s.phase === 'won') return { level, won: true, attempts: a, stars: starsFor(s), score: scoreOf(s), turns: s.yourTurns };
  }
  return { level, won: false, attempts: maxAttempts, stars: 0, score: scoreOf(last!), turns: last!.yourTurns };
}
