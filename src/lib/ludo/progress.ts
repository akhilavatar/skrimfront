/** Ludo level progress + the half-played level saved on the server. */
import { levelProgress } from '../levelProgress';
import { levelSave } from '../levelSave';
import type { State } from './engine';
export { starsOf, type Progress } from '../levelProgress';

export const { cachedProgress, loadProgress, saveLevel } = levelProgress('ludo', 'ludo_progress_v1');

/** What is saved: everything except the level config (rebuilt from the level number). */
export type SavedState = Omit<State, 'cfg' | 'events'>;
export const ludoSave = levelSave<SavedState>('ludo', 'ludo_save_v1');
