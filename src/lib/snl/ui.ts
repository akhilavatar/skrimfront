/** Small shared helpers for the Snakes & Ladders screens (levels + friends). */
import { makeSfx } from '../sfx';
import { preview, type State } from './engine';
import type { FxNow } from './anim';

export const sfx = makeSfx('snl_muted');

/** Sound for an effect that just started. */
export function playFx(fx: FxNow[]) {
  for (const f of fx) {
    switch (f.kind) {
      case 'land': sfx.play('hop'); break;
      case 'ladder': sfx.play('ladder'); break;
      case 'snake': sfx.play('snake'); break;
      case 'star': sfx.play('star'); break;
      case 'shield': case 'getshield': sfx.play('shield'); break;
      case 'boost': sfx.play('boost'); break;
      case 'portal': sfx.play('portal'); break;
      case 'six': sfx.play('six'); break;
      case 'mud': sfx.play('mud'); break;
      case 'won': sfx.play('win'); break;
      case 'lost': sfx.play('lose'); break;
    }
  }
}

/** Dice colour: yours white; bots (and friends) a light tint of their piece colour. */
const TINTS = ['#fafafa', '#bfdbfe', '#bbf7d0', '#fef08a'];
const FRIEND_TINTS = ['#fecaca', '#bfdbfe', '#bbf7d0', '#fef08a'];
export const diceTint = (p: number, friends = false) => (friends ? FRIEND_TINTS : TINTS)[p] ?? '#fafafa';

/** Where each die would take player p: "🪜 → 56", "🐍 → 12", "→ 34". */
export function diceTags(s: State, p: number) {
  if (!s.dice) return [];
  const me = s.players[p];
  return s.dice.map((d) => {
    const r = preview(s, p, d);
    const bad = r.danger && !me.shield;
    const climbed = r.pos - me.pos > d;
    return { text: bad ? `🐍 → ${r.pos}` : climbed ? `🪜 → ${r.pos}` : `→ ${r.pos}`, tone: (bad ? 'bad' : climbed ? 'good' : 'plain') as 'bad' | 'good' | 'plain', cell: r.pos, good: !bad && r.pos >= me.pos };
  });
}

/** "rolled 4 → 23" / "rolled 3 and 5, used 5 → 41" */
export function rollText(vals: number[], pick: number, to: number) {
  if (vals.length < 2) return `rolled ${vals[0]} → square ${to}`;
  return `rolled ${vals[0]} and ${vals[1]}, used ${vals[pick]} → square ${to}`;
}

/** One-time "New!" cards: which features this phone has already explained. */
const SEEN_KEY = 'snl_seen_features_v1';
export function seenFeatures(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { return new Set(); }
}
export function markSeen(keys: string[]) {
  try { const s = seenFeatures(); keys.forEach((k) => s.add(k)); localStorage.setItem(SEEN_KEY, JSON.stringify([...s])); } catch { /* ignore */ }
}

/**
 * Attempt number per level: the dice come from it. Restarting in the middle
 * of a level replays the SAME dice (no re-rolling your luck); a new attempt
 * (and new dice) only starts after a level ends.
 */
const ATT_KEY = 'snl_attempts_v1';
function attempts(): Record<string, number> { try { return JSON.parse(localStorage.getItem(ATT_KEY) || '{}'); } catch { return {}; } }
export const attemptOf = (level: number) => attempts()[level] ?? 0;
export function nextAttempt(level: number) {
  try { const a = attempts(); a[level] = (a[level] ?? 0) + 1; const keys = Object.keys(a); if (keys.length > 300) delete a[keys[0]]; localStorage.setItem(ATT_KEY, JSON.stringify(a)); } catch { /* ignore */ }
}

const FAST_KEY = 'snl_fast';
export const fastPref = () => { try { return localStorage.getItem(FAST_KEY) === '1'; } catch { return false; } };
export const setFastPref = (v: boolean) => { try { localStorage.setItem(FAST_KEY, v ? '1' : '0'); } catch { /* ignore */ } };
