/** Snakes & Ladders level progress + the half-played level saved on the server. */
import { levelProgress } from '../levelProgress';
import { levelSave } from '../levelSave';
import type { State } from './engine';
export { starsOf, type Progress } from '../levelProgress';

export const { cachedProgress, loadProgress, saveLevel } = levelProgress('snakesladders', 'snl_progress_v1');

/** What is saved: everything except the level config (rebuilt from the level number). */
export type SavedState = Omit<State, 'cfg' | 'events'> & { evCount: number };
export const snlSave = levelSave<SavedState>('snakesladders', 'snl_save_v1');
