/** Word Chain level progress + the half-played level saved on the server. */
import { levelProgress } from '../levelProgress';
import { levelSave } from '../levelSave';
import type { State } from './engine';
export { starsOf, type Progress } from '../levelProgress';

export const { cachedProgress, loadProgress, saveLevel } = levelProgress('wordchain', 'wordchain_progress_v1');
/** A level in progress, as plain JSON (no Set / random function / effects). */
export type SavedState = Omit<State, 'cfg' | 'used' | 'rand' | 'fx' | 'friend'> & { used: string[] };
export const wcSave = levelSave<SavedState>('wordchain', 'wordchain_save_v1');
