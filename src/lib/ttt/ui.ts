/** Small shared helpers for the Tic Tac Toe screens (levels + friends). */
import { makeSfx } from '../sfx';
import type { Ev } from './engine';

export const sfx = makeSfx('ttt_muted');

/** Sound for game events that just happened. */
export function playEvents(evs: Ev[], mine: (p: number) => boolean) {
  for (const e of evs) {
    switch (e.k) {
      case 'place': sfx.play(mine(e.p) ? 'hop' : 'tap'); break;
      case 'bomb': sfx.play('snake'); break;
      case 'swap': sfx.play('portal'); break;
      case 'unlock': sfx.play('shield'); break;
      case 'sub': if (e.p !== 3) sfx.play(mine(e.p) ? 'star' : 'six'); break;
      case 'line': sfx.play(mine(e.p) ? 'ladder' : 'mud'); break;
      case 'won': sfx.play('win'); break;
      case 'lost': sfx.play('lose'); break;
    }
  }
}

const SEEN_KEY = 'ttt_seen_features_v1';
export function seenFeatures(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { return new Set(); } }
export function markSeen(keys: string[]) { try { const s = seenFeatures(); keys.forEach((k) => s.add(k)); localStorage.setItem(SEEN_KEY, JSON.stringify([...s])); } catch { /* ignore */ } }

/** Attempt number per level: the bot's choices come from it (restart replays the same bot). */
const ATT_KEY = 'ttt_attempts_v1';
function attempts(): Record<string, number> { try { return JSON.parse(localStorage.getItem(ATT_KEY) || '{}'); } catch { return {}; } }
export const attemptOf = (level: number) => attempts()[level] ?? 0;
export function nextAttempt(level: number) {
  try { const a = attempts(); a[level] = (a[level] ?? 0) + 1; const keys = Object.keys(a); if (keys.length > 300) delete a[keys[0]]; localStorage.setItem(ATT_KEY, JSON.stringify(a)); } catch { /* ignore */ }
}
