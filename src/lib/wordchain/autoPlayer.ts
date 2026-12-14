/**
 * Human-like test player for Word Chain levels. It knows every very common
 * word, about 1 in 3 common words and 60% of each category list (a normal
 * vocabulary, not the whole dictionary), takes a few seconds to think (longer
 * for hard letters or long words), sometimes blanks, and does not always pick
 * the best word.
 */
import type { Dict } from './dict';
import { check, hash, newGame, playYourTurn, rng, starsFor, strHash, type State } from './engine';

function knows(s: State, dict: Dict, w: string) {
  if (s.cfg.category) return strHash(w, 909) % 100 < 60;
  const l = dict.level(w);
  return l === 1 || (l === 2 && strHash(w, 555) % 100 < 34);
}

export function humanTurn(s: State, dict: Dict, r: () => number): { word: string | null; secs: number } {
  const pool = s.cfg.category ? dict.cat[s.cfg.category].get(s.letter) ?? [] : dict.common.get(s.letter) ?? [];
  const cands = pool.filter((w) => w.length <= 11 && knows(s, dict, w) && !check(s, dict, w));
  if (!cands.length || r() < 0.035) return { word: null, secs: s.cfg.fuse };
  const everyday = cands.filter((w) => w.length <= 8);
  const from = everyday.length ? everyday : cands;
  let pick = from[Math.floor(r() * from.length)];
  const long = cands.filter((w) => w.length >= s.cfg.longLen);
  if (s.cfg.goal === 'long' && long.length && r() < 0.75) pick = long[Math.floor(r() * long.length)];
  else if (r() < 0.3) { const w = from[Math.floor(r() * from.length)]; if (w.length > pick.length) pick = w; }
  const secs = 2.5 + r() * 5 + 0.45 * pick.length + (cands.length < 12 ? 2 + r() * 6 : 0) + (s.cfg.category ? 2 : 0);
  return { word: pick, secs };
}

export function playLevel(level: number, dict: Dict, maxAttempts = 5) {
  let last: State | null = null;
  for (let a = 1; a <= maxAttempts; a++) {
    const s = newGame(level);
    const r = rng(hash(level, a, 2024));
    let guard = 0;
    while ((s.phase === 'you') && guard++ < 80) {
      const { word, secs } = humanTurn(s, dict, r);
      playYourTurn(s, dict, word, secs);
    }
    last = s;
    if (s.phase === 'won') return { level, won: true, attempts: a, stars: starsFor(s), score: s.score, words: s.yourWords };
  }
  return { level, won: false, attempts: maxAttempts, stars: 0, score: last!.score, words: last!.yourWords };
}
