/** Small shared helpers for the Emoji Guess screens (levels + friends). */
import { makeSfx } from '../sfx';
import type { Ev, LevelConfig } from './engine';

export const sfx = makeSfx('emoji_muted');

/** Sound for game events that just happened (`me` = your seat). */
export function playEvents(evs: Ev[], me: number) {
  for (const e of evs) {
    switch (e.k) {
      case 'ask': sfx.play('turn'); break;
      case 'place': sfx.play('tap'); break;
      case 'unplace': sfx.play('hop'); break;
      case 'wrong': sfx.play('mud'); break;
      case 'solved': sfx.play(e.p === me ? 'star' : 'hop'); break;
      case 'reveal': if (!e.solved[me]) sfx.play('mud'); break;
      case 'streak': sfx.play('ladder'); break;
      case 'heart': sfx.play('snake'); break;
      case 'hint': sfx.play('portal'); break;
      case 'letter': sfx.play('boost'); break;
      case 'decoys': sfx.play('shield'); break;
      case 'shuffle': sfx.play('hop'); break;
      case 'goal': sfx.play('six'); break;
      case 'won': sfx.play('win'); break;
      case 'lost': sfx.play('lose'); break;
      case 'over': sfx.play(e.winners.includes(me) ? 'win' : 'lose'); break;
    }
  }
}

/** Features a level brings that the player may not have seen ("New!" cards). */
export interface Feature { key: string; icon: string; title: string; text: string }
export function featuresOf(c: LevelConfig): Feature[] {
  const f: Feature[] = [];
  f.push({ key: 'hint', icon: '💡', title: 'Hint line', text: `Stuck? Show a one-line hint — ${c.hints} per level.` });
  if (c.reveals) f.push({ key: 'letter', icon: '🔠', title: 'Reveal a letter', text: 'Puts one right letter in place for you.' });
  if (c.removes) f.push({ key: 'decoys', icon: '🧹', title: 'Remove decoys', text: 'Clears away every tile you don\'t need.' });
  if (c.goal === 'race') f.push({ key: 'race', icon: '🏁', title: 'Race goal', text: 'A rival solves too — whoever solves first takes the puzzle.' });
  if (c.goal === 'score') f.push({ key: 'score', icon: '🎯', title: 'Score goal', text: 'Reach the target. Fast solves and long answers earn more.' });
  if (c.goal === 'boss') f.push({ key: 'boss', icon: '👑', title: 'Emoji Boss', text: 'A boss that solves fast — 10 puzzles to beat it.' });
  if (c.tough) f.push({ key: 'tough', icon: '🔥', title: 'Tough level', text: 'Fewer hearts, more decoys and less time on every 10th level.' });
  if (c.decoys >= 6) f.push({ key: 'decoys6', icon: '🔤', title: 'More decoys', text: 'More extra letters mixed into the tiles now.' });
  return f;
}

const SEEN_KEY = 'emoji_seen_features_v1';
export function seenFeatures(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { return new Set(); } }
export function markSeen(keys: string[]) { try { const s = seenFeatures(); keys.forEach((k) => s.add(k)); localStorage.setItem(SEEN_KEY, JSON.stringify([...s])); } catch { /* ignore */ } }

/** Puzzles this player has already had (so new levels bring new ones). */
const P_KEY = 'emoji_seen_p_v1', P_MAX = 7000;
let seenP: number[] | null = null;
function loadSeen(): number[] { if (seenP) return seenP; try { seenP = JSON.parse(localStorage.getItem(P_KEY) || '[]'); if (!Array.isArray(seenP)) seenP = []; } catch { seenP = []; } return seenP!; }
export function seenPuzzles(): Set<number> { return new Set(loadSeen()); }
export function markAsked(id: number) {
  const a = loadSeen();
  if (a.includes(id)) return;
  a.push(id); if (a.length > P_MAX) a.splice(0, a.length - P_MAX);
  try { localStorage.setItem(P_KEY, JSON.stringify(a)); } catch { /* ignore */ }
}

/** Attempt number per level: the puzzles and the rival come from it. */
const ATT_KEY = 'emoji_attempts_v1';
function attempts(): Record<string, number> { try { return JSON.parse(localStorage.getItem(ATT_KEY) || '{}'); } catch { return {}; } }
export const attemptOf = (level: number) => attempts()[level] ?? 0;
export function nextAttempt(level: number) {
  try { const a = attempts(); a[level] = (a[level] ?? 0) + 1; const keys = Object.keys(a); if (keys.length > 300) delete a[keys[0]]; localStorage.setItem(ATT_KEY, JSON.stringify(a)); } catch { /* ignore */ }
}

export const RIVAL_AVATARS = ['🤖', '🦊', '🦉', '🐯', '🐼', '🦄', '🧙'];
export const FRIEND_AVATARS = ['😎', '🦊', '🦉', '🐯', '🐼', '🦄', '🧙', '🐸'];
export const BOSS_AVATAR = '👑';
