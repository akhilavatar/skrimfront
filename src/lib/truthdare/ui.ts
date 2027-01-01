/** Small shared helpers for the Truth or Dare screens (levels + friends). */
import { makeSfx } from '../sfx';
import type { Ev, LevelConfig } from './engine';

export const sfx = makeSfx('truthdare_muted');

export function playEvents(evs: Ev[], me: number) {
  for (const e of evs) {
    switch (e.k) {
      case 'spin': sfx.play('dice'); break;
      case 'chose': sfx.play(e.kind === 'D' ? 'boost' : 'portal'); break;
      case 'vote': sfx.play('tap'); break;
      case 'result': sfx.play(e.chicken ? 'mud' : e.ok ? (e.who === me ? 'star' : 'hop') : 'snake'); break;
      case 'heart': sfx.play('lose'); break;
      case 'goal': sfx.play('six'); break;
      case 'won': sfx.play('win'); break;
      case 'lost': sfx.play('lose'); break;
      case 'over': sfx.play(e.winners.includes(me) ? 'win' : 'lose'); break;
    }
  }
}

export interface Feature { key: string; icon: string; title: string; text: string }
export function featuresOf(c: LevelConfig): Feature[] {
  const f: Feature[] = [{ key: 'spot', icon: '🔍', title: 'Spot dare', text: 'Find the one emoji that is different before time runs out.' }, { key: 'memory', icon: '🧠', title: 'Memory dare', text: 'Remember the row of emojis, then tap them back in order.' }];
  if (c.types.includes('quick')) f.push({ key: 'quick', icon: '⚡', title: 'Quick-fire dare', text: 'Quick maths and odd-one-out questions against the clock.' });
  if (c.types.includes('reaction')) f.push({ key: 'reaction', icon: '🚦', title: 'Reaction dare', text: 'Tap the moment the light turns green — too early fails.' });
  if (c.types.includes('scramble')) f.push({ key: 'scramble', icon: '🔤', title: 'Scramble dare', text: 'Rebuild the jumbled word before time runs out.' });
  if (c.goal === 'streak') f.push({ key: 'streak', icon: '🔥', title: 'Streak goal', text: 'Complete dares in a row — a failed or skipped dare resets it.' });
  if (c.goal === 'score') f.push({ key: 'score', icon: '🎯', title: 'Score goal', text: 'Dares score 100+, truths 40. Reach the target.' });
  if (c.goal === 'boss') f.push({ key: 'boss', icon: '😈', title: 'Dare Devil', text: 'A boss that rarely fails a dare — out-score it.' });
  if (c.tough) f.push({ key: 'tough', icon: '💪', title: 'Tough level', text: 'Two hearts and harder dares on every 10th level.' });
  return f;
}
const SEEN_KEY = 'truthdare_seen_features_v1';
export function seenFeatures(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { return new Set(); } }
export function markSeen(keys: string[]) { try { const s = seenFeatures(); keys.forEach((k) => s.add(k)); localStorage.setItem(SEEN_KEY, JSON.stringify([...s])); } catch { /* ignore */ } }

const ATT_KEY = 'truthdare_attempts_v1';
function attempts(): Record<string, number> { try { return JSON.parse(localStorage.getItem(ATT_KEY) || '{}'); } catch { return {}; } }
export const attemptOf = (level: number) => attempts()[level] ?? 0;
export function nextAttempt(level: number) {
  try { const a = attempts(); a[level] = (a[level] ?? 0) + 1; const keys = Object.keys(a); if (keys.length > 300) delete a[keys[0]]; localStorage.setItem(ATT_KEY, JSON.stringify(a)); } catch { /* ignore */ }
}

export const BOT_AVATARS = ['🤪', '😜', '🥳', '😎', '🤠', '🦸', '🐵'];
export const FRIEND_AVATARS = ['😎', '🦊', '🦉', '🐯', '🐼', '🦄', '🧙', '🐸'];
export const BOSS_AVATAR = '😈';
