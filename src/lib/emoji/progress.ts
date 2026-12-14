/** Emoji Guess level progress + the half-played level saved on the server. */
import { levelProgress } from '../levelProgress';
import { levelSave } from '../levelSave';
import type { State } from './engine';
export { starsOf, type Progress } from '../levelProgress';

export const { cachedProgress, loadProgress, saveLevel } = levelProgress('emoji_guess', 'emoji_progress_v1');

/** What is saved: everything except the level config (rebuilt from the level number). */
export type SavedState = Omit<State, 'cfg' | 'events'>;
export const emojiSave = levelSave<SavedState>('emoji_guess', 'emoji_save_v1');
