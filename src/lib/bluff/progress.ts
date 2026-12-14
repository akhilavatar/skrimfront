/** Bluff Quiz level progress + the half-played level saved on the server. */
import { levelProgress } from '../levelProgress';
import { levelSave } from '../levelSave';
import type { State } from './engine';
export { starsOf, type Progress } from '../levelProgress';

export const { cachedProgress, loadProgress, saveLevel } = levelProgress('bluff', 'bluff_progress_v1');

/** What is saved: everything except the level config (rebuilt from the level number). */
export type SavedState = Omit<State, 'cfg' | 'events'>;
export const bluffSave = levelSave<SavedState>('bluff', 'bluff_save_v1');
