/** Small shared helpers for the Quiz Battle screens (levels + friends). */
import { makeSfx } from '../sfx';
import type { Ev, LevelConfig } from './engine';

export const sfx = makeSfx('quiz_muted');

/** Sound for game events that just happened (`me` = your seat). */
export function playEvents(evs: Ev[], me: number) {
  for (const e of evs) {
    switch (e.k) {
      case 'ask': sfx.play('turn'); break;
      case 'lock': if (e.p === me) sfx.play('tap'); else sfx.play('hop'); break;
      case 'reveal': sfx.play(e.right[me] ? 'star' : 'mud'); break;
      case 'streak': if (e.p === me) sfx.play('ladder'); break;
      case 'heart': sfx.play('snake'); break;
      case 'fifty': sfx.play('portal'); break;
      case 'skip': sfx.play('boost'); break;
      case 'freeze': sfx.play('shield'); break;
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
  if (c.fifty) f.push({ key: 'fifty', icon: '✂️', title: '50:50', text: 'Once per level, remove two wrong answers.' });
  if (c.skip) f.push({ key: 'skip', icon: '⏭️', title: 'Skip', text: 'Once per level, swap a question for a new one — no points lost.' });
  if (c.freeze) f.push({ key: 'freeze', icon: '⏸️', title: '+10 seconds', text: 'Once per level, freeze the clock for 10 extra seconds.' });
  if (c.bots >= 2) f.push({ key: 'bots2', icon: '🤖', title: 'More rivals', text: 'Two quiz bots on stage — beat them both.' });
  if (c.bots >= 3) f.push({ key: 'bots3', icon: '🎤', title: 'Full stage', text: 'Three bots now — every second counts.' });
  if (c.goal === 'score') f.push({ key: 'score', icon: '🎯', title: 'Score goal', text: 'Reach the target score. Fast answers earn more points.' });
  if (c.goal === 'streak') f.push({ key: 'streak', icon: '🔥', title: 'Streak goal', text: 'Get answers right one after another. A wrong answer resets the streak.' });
  if (c.goal === 'lives') f.push({ key: 'lives', icon: '❤️', title: 'Sudden death', text: 'Every wrong answer or timeout costs a heart.' });
  if (c.goal === 'boss') f.push({ key: 'boss', icon: '👑', title: 'Quiz Boss', text: 'A boss bot that knows a lot — 10 questions to beat it.' });
  if (c.tough) f.push({ key: 'tough', icon: '🔥', title: 'Tough level', text: 'Less time and sharper bots on every 10th level.' });
  return f;
}

const SEEN_KEY = 'quiz_seen_features_v1';
export function seenFeatures(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { return new Set(); } }
export function markSeen(keys: string[]) { try { const s = seenFeatures(); keys.forEach((k) => s.add(k)); localStorage.setItem(SEEN_KEY, JSON.stringify([...s])); } catch { /* ignore */ } }

/** Questions this player has already been asked (so new levels bring new ones). */
const Q_KEY = 'quiz_seen_q_v1', Q_MAX = 7000;
let seenQ: number[] | null = null;
function loadSeenQ(): number[] { if (seenQ) return seenQ; try { seenQ = JSON.parse(localStorage.getItem(Q_KEY) || '[]'); if (!Array.isArray(seenQ)) seenQ = []; } catch { seenQ = []; } return seenQ!; }
export function seenQuestions(): Set<number> { return new Set(loadSeenQ()); }
export function markAsked(id: number) {
  const a = loadSeenQ();
  if (a.includes(id)) return;
  a.push(id); if (a.length > Q_MAX) a.splice(0, a.length - Q_MAX);
  try { localStorage.setItem(Q_KEY, JSON.stringify(a)); } catch { /* ignore */ }
}

/** Attempt number per level: the questions and bots come from it. */
const ATT_KEY = 'quiz_attempts_v1';
function attempts(): Record<string, number> { try { return JSON.parse(localStorage.getItem(ATT_KEY) || '{}'); } catch { return {}; } }
export const attemptOf = (level: number) => attempts()[level] ?? 0;
export function nextAttempt(level: number) {
  try { const a = attempts(); a[level] = (a[level] ?? 0) + 1; const keys = Object.keys(a); if (keys.length > 300) delete a[keys[0]]; localStorage.setItem(ATT_KEY, JSON.stringify(a)); } catch { /* ignore */ }
}

/** Avatar emoji for a player seat (you, bots, friends). */
export const AVATARS = ['😎', '🤖', '🦉', '🧙', '🦊', '🐯', '🐼', '🦄'];
/** Avatars for friends in a room (no robots — they're people). */
export const FRIEND_AVATARS = ['😎', '🦊', '🦉', '🐯', '🐼', '🦄', '🧙', '🐸'];
export const BOSS_AVATAR = '👑';
