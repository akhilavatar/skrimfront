/**
 * Human-like test player for Snakes & Ladders levels: usually picks the
 * better of the two dice (spots the snake / the ladder), but about 1 time in
 * 6 just picks one without thinking. Bots play by the level's rules.
 */
import { bestDie, botTurn, choose, hash, newGame, rng, roll, scoreOf, starsFor, type State } from './engine';

export function humanPick(s: State, r: () => number) {
  if (!s.dice || s.dice.length < 2) return 0;
  return r() < 0.83 ? bestDie(s, 0) : Math.floor(r() * 2);
}

export function playOut(s: State, r: () => number) {
  let guard = 0;
  while (s.phase !== 'won' && s.phase !== 'lost' && guard++ < 3000) {
    if (s.phase === 'roll') { roll(s); choose(s, humanPick(s, r)); }
    else if (s.phase === 'bot') botTurn(s);
    else break;
  }
}

export function playLevel(level: number, maxAttempts = 5) {
  let last: State | null = null;
  for (let a = 1; a <= maxAttempts; a++) {
    const s = newGame(level, a);
    playOut(s, rng(hash(level, a, 99)));
    last = s;
    if (s.phase === 'won') return { level, won: true, attempts: a, stars: starsFor(s), score: scoreOf(s), turns: s.yourTurns };
  }
  return { level, won: false, attempts: maxAttempts, stars: 0, score: scoreOf(last!), turns: last!.yourTurns };
}
