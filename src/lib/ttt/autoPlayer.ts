/**
 * Human-like test player for Tic Tac Toe levels: usually plays the best
 * square (wins, blocks, builds lines), but about 1 move in 7 a weaker one.
 */
import { bestMove, botMove, hash, move, newGame, rng, scoreOf, starsFor, type State } from './engine';

export function humanMove(s: State, r: () => number) { return bestMove(s, 1, 0.86, r); }

export function playOut(s: State, r: () => number) {
  let g = 0;
  while (s.phase === 'play' && g++ < 800) {
    if (s.turn === 1) move(s, humanMove(s, r)!); else botMove(s);
  }
}

export function playLevel(level: number, maxAttempts = 5) {
  let last: State | null = null;
  for (let a = 1; a <= maxAttempts; a++) {
    const s = newGame(level, a);
    playOut(s, rng(hash(level, a, 41)));
    last = s;
    if (s.phase === 'won') return { level, won: true, attempts: a, stars: starsFor(s), score: scoreOf(s), moves: s.yourMoves };
  }
  return { level, won: false, attempts: maxAttempts, stars: 0, score: scoreOf(last!), moves: last!.yourMoves };
}
