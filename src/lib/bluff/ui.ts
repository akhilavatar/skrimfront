/** Small shared helpers for the Bluff Quiz screens (levels + friends). */
import { makeSfx } from '../sfx';
import type { Ev, LevelConfig } from './engine';

export const sfx = makeSfx('bluff_muted');

/** Sound for game events that just happened (`me` = your seat). */
export function playEvents(evs: Ev[], me: number) {
  for (const e of evs) {
    switch (e.k) {
      case 'ask': sfx.play('turn'); break;
      case 'wrote': sfx.play(e.p === me ? 'boost' : 'tap'); break;
      case 'cards': sfx.play('shield'); break;
      case 'voted': if (e.p === me) sfx.play('hop'); break;
      case 'reveal': sfx.play(e.votes[me] === e.truth ? 'star' : 'mud'); if (e.gained[me] > 0 && e.votes[me] !== e.truth) sfx.play('ladder'); break;
      case 'elim': case 'half': sfx.play('portal'); break;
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
  f.push({ key: 'bluff', icon: '✍️', title: 'Write a bluff', text: 'Type a fake answer that sounds real — typed bluffs score ×1.5 when they fool someone.' });
  if (c.elims) f.push({ key: 'elim', icon: '🔍', title: 'Remove a fake', text: `Knocks one fake card off the table — ${c.elims} per level.` });
  if (c.halves) f.push({ key: 'half', icon: '✂️', title: 'Half the fakes', text: 'Removes half of the fake cards at once.' });
  if (c.goal === 'fool') f.push({ key: 'fool', icon: '😈', title: 'Fool goal', text: 'Make the bots fall for your bluffs. Answers that look like the real thing work best.' });
  if (c.goal === 'win') f.push({ key: 'win', icon: '🏆', title: 'Win goal', text: 'Finish the level with more points than every bot.' });
  if (c.goal === 'boss') f.push({ key: 'boss', icon: '👑', title: 'Bluff Master', text: 'A boss that rarely falls for bluffs — out-score it over 8 rounds.' });
  if (c.tough) f.push({ key: 'tough', icon: '🔥', title: 'Tough level', text: 'An extra card on the table and less time on every 10th level.' });
  if (c.bots >= 4) f.push({ key: 'bots4', icon: '👥', title: 'Bigger table', text: 'More bots, more bluffs, more cards to choose from.' });
  return f;
}

const SEEN_KEY = 'bluff_seen_features_v1';
export function seenFeatures(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { return new Set(); } }
export function markSeen(keys: string[]) { try { const s = seenFeatures(); keys.forEach((k) => s.add(k)); localStorage.setItem(SEEN_KEY, JSON.stringify([...s])); } catch { /* ignore */ } }

/** Questions this player has already had (so new levels bring new ones). */
const Q_KEY = 'bluff_seen_q_v1', Q_MAX = 7000;
let seenQ: number[] | null = null;
function loadSeen(): number[] { if (seenQ) return seenQ; try { seenQ = JSON.parse(localStorage.getItem(Q_KEY) || '[]'); if (!Array.isArray(seenQ)) seenQ = []; } catch { seenQ = []; } return seenQ!; }
export function seenQuestions(): Set<number> { return new Set(loadSeen()); }
export function markAsked(id: number) {
  const a = loadSeen();
  if (a.includes(id)) return;
  a.push(id); if (a.length > Q_MAX) a.splice(0, a.length - Q_MAX);
  try { localStorage.setItem(Q_KEY, JSON.stringify(a)); } catch { /* ignore */ }
}

/** Attempt number per level: the questions and the bots come from it. */
const ATT_KEY = 'bluff_attempts_v1';
function attempts(): Record<string, number> { try { return JSON.parse(localStorage.getItem(ATT_KEY) || '{}'); } catch { return {}; } }
export const attemptOf = (level: number) => attempts()[level] ?? 0;
export function nextAttempt(level: number) {
  try { const a = attempts(); a[level] = (a[level] ?? 0) + 1; const keys = Object.keys(a); if (keys.length > 300) delete a[keys[0]]; localStorage.setItem(ATT_KEY, JSON.stringify(a)); } catch { /* ignore */ }
}

export const BOT_AVATARS = ['🤠', '🦊', '🤡', '🧐', '😼', '🥸', '🐒'];
export const FRIEND_AVATARS = ['😎', '🦊', '🦉', '🐯', '🐼', '🦄', '🧙', '🐸'];
export const BOSS_AVATAR = '🎩';
