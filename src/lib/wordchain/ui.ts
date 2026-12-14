/** Small helpers for the Word Chain screens: "New!" cards and saving a level in progress. */
import { hash, levelConfig, rng, type LevelConfig, type State } from './engine';
import { CATEGORY_INFO } from './categories';
import type { SavedState } from './progress';

export interface Feature { key: string; icon: string; title: string; text: string }
/** Things a level brings that the player may not have seen yet (shown once, on the level intro). */
export function featuresOf(c: LevelConfig): Feature[] {
  const f: Feature[] = [];
  if (c.goal === 'words') f.push({ key: 'goal-words', icon: '🔗', title: 'Keep it going', text: 'Play the number of words shown — every miss costs a ❤️.' });
  if (c.goal === 'score') f.push({ key: 'goal-score', icon: '🎯', title: 'Score goal', text: 'Long words, rare letters (J, Q, X, Z) and quick answers score more.' });
  if (c.goal === 'long') f.push({ key: 'goal-long', icon: '📏', title: 'Long words', text: `Play words of ${c.longLen}+ letters to reach the goal.` });
  if (c.goal === 'beat') f.push({ key: 'goal-beat', icon: '🤖', title: 'Beat the bot', text: 'Score more than the bot over your turns.' });
  f.push({ key: 'hint', icon: '💡', title: 'Hints', text: 'Stuck? A hint fills in the start of a word (−30 points).' });
  if (c.minLen >= 4) f.push({ key: `len${c.minLen}`, icon: '🔠', title: `${c.minLen}+ letter words`, text: `Short words don't count any more — ${c.minLen} letters or more.` });
  if (c.category) f.push({ key: `cat-${c.category}`, icon: CATEGORY_INFO[c.category].icon, title: `${CATEGORY_INFO[c.category].label} level`, text: `Only ${CATEGORY_INFO[c.category].label.toLowerCase()} count — no other words.` });
  if (c.tough) f.push({ key: 'tough', icon: '🔥', title: 'Tough level', text: 'Every 10th level is harder — a shorter fuse and a sharper bot.' });
  if (c.superTough) f.push({ key: 'supertough', icon: '👑', title: 'Extra tough', text: 'Every 50th level is the hardest of all. Use your hint well!' });
  return f;
}
const SEEN_KEY = 'wordchain_seen_features_v1';
export function seenFeatures(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { return new Set(); } }
export function markSeen(keys: string[]) { try { const s = seenFeatures(); keys.forEach((k) => s.add(k)); localStorage.setItem(SEEN_KEY, JSON.stringify([...s])); } catch { /* ignore */ } }

/** A level in progress → plain JSON for saving. */
export function snapshot(s: State): SavedState {
  const { cfg: _c, used, rand: _r, fx: _f, friend: _fr, ...rest } = s; void _c; void _r; void _f; void _fr;
  return JSON.parse(JSON.stringify({ ...rest, used: [...used] })) as SavedState;
}
/** A saved level → playable again (the bot's thinking time restarts). */
export function restore(level: number, sv: SavedState): State {
  const cfg = levelConfig(level);
  return {
    ...(sv as unknown as State), cfg, friend: false, used: new Set(sv.used ?? []), fx: [],
    rand: rng(hash(level, 7, 31337, (sv.chain?.length ?? 0) + 1)),
    phase: sv.phase === 'bot' ? 'bot' : 'you', turnT: sv.phase === 'bot' ? 0 : Math.min(sv.turnT ?? 0, cfg.fuse - 1),
  };
}
export const validSave = (sv: SavedState | null | undefined) => !!sv && Array.isArray(sv.chain) && Array.isArray(sv.used) && typeof sv.letter === 'string' && (sv.phase === 'you' || sv.phase === 'bot');
