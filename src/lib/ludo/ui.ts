/** Small shared helpers for the Ludo screens (levels + friends). */
import { makeSfx } from '../sfx';
import { absOf, HOME, legalMoves, SAFE, type State } from './engine';
export { onlyChoice } from './engine';
import { boardXY, type FxNow } from './anim';
import { TOKEN } from './theme';

export const sfx = makeSfx('ludo_muted');

/** Sound for an effect that just started. */
export function playFx(fx: FxNow[]) {
  for (const f of fx) {
    switch (f.kind) {
      case 'land': sfx.play('hop'); break;
      case 'enter': sfx.play('shield'); break;
      case 'boost': sfx.play('boost'); break;
      case 'capture': sfx.play('snake'); break;
      case 'home': sfx.play('ladder'); break;
      case 'six': sfx.play('six'); break;
      case 'again': sfx.play('star'); break;
      case 'nomove': case 'threesix': sfx.play('mud'); break;
      case 'won': sfx.play('win'); break;
      case 'lost': sfx.play('lose'); break;
    }
  }
}

/** Dice colour: a light tint of the roller's colour (yours white in levels). */
export const diceTint = (s: State, p: number, friends = false) => (p === 0 && !friends ? '#fafafa' : TOKEN[s.players[p]?.color ?? 'red'].light);

/** What moving each token would do: "→ home column", "💥 capture", "🏠 home!" */
export function moveTags(s: State, p: number) {
  if (!s.dice || s.phase !== 'choose') return [];
  const pl = s.players[p];
  return legalMoves(s, p, s.dice).map((t) => {
    const rel = pl.tokens[t];
    if (rel < 0) return { t, text: 'Out of the yard', tone: 'good' as const };
    const to = rel + s.dice;
    if (to >= HOME) return { t, text: '🏠 Home!', tone: 'good' as const };
    if (to > 50) return { t, text: 'Into home lane', tone: 'good' as const };
    let to2 = to; const b0 = absOf(pl.color, to); if (b0 >= 0 && s.cfg.boosts.includes(b0) && to + 3 <= HOME) to2 += 3;
    const a = absOf(pl.color, to2);
    const victim = a >= 0 && !SAFE.has(a) && s.players.some((o, i) => i !== p && !o.left && o.tokens.some((r) => absOf(o.color, r) === a));
    return { t, text: victim ? '💥 Capture!' : to2 > to ? '⚡ Boost!' : SAFE.has(a) ? '⭐ Safe square' : `${s.dice} step${s.dice > 1 ? 's' : ''}`, tone: victim ? 'good' as const : 'plain' as const };
  });
}
/** One-time "New!" cards: which features this phone has already explained. */
const SEEN_KEY = 'ludo_seen_features_v1';
export function seenFeatures(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { return new Set(); }
}
export function markSeen(keys: string[]) {
  try { const s = seenFeatures(); keys.forEach((k) => s.add(k)); localStorage.setItem(SEEN_KEY, JSON.stringify([...s])); } catch { /* ignore */ }
}

/** Attempt number per level: the dice come from it (restart replays the same dice). */
const ATT_KEY = 'ludo_attempts_v1';
function attempts(): Record<string, number> { try { return JSON.parse(localStorage.getItem(ATT_KEY) || '{}'); } catch { return {}; } }
export const attemptOf = (level: number) => attempts()[level] ?? 0;
export function nextAttempt(level: number) {
  try { const a = attempts(); a[level] = (a[level] ?? 0) + 1; const keys = Object.keys(a); if (keys.length > 300) delete a[keys[0]]; localStorage.setItem(ATT_KEY, JSON.stringify(a)); } catch { /* ignore */ }
}

const FAST_KEY = 'ludo_fast';
export const fastPref = () => { try { return localStorage.getItem(FAST_KEY) !== '0'; } catch { return true; } };
export const setFastPref = (v: boolean) => { try { localStorage.setItem(FAST_KEY, v ? '1' : '0'); } catch { /* ignore */ } };

/** Where token t of player p would land with the current roll (board view coords). */
export function landingOf(s: State, p: number, t: number) {
  const pl = s.players[p], rel = pl.tokens[t];
  let to = rel < 0 ? 0 : Math.min(HOME, rel + s.dice);
  const b = absOf(pl.color, to); if (rel >= 0 && b >= 0 && s.cfg.boosts.includes(b) && to + 3 <= HOME) to += 3;
  const a = absOf(pl.color, to);
  const capture = a >= 0 && !SAFE.has(a) && s.players.some((o, i) => i !== p && !o.left && o.tokens.some((r) => absOf(o.color, r) === a));
  return { ...boardXY(pl.color, to, t), good: capture || to >= HOME };
}
