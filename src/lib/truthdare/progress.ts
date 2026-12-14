/** Truth or Dare level progress + the half-played level saved on the server. */
import { levelProgress } from '../levelProgress';
import { levelSave } from '../levelSave';
import type { State } from './engine';
export { starsOf, type Progress } from '../levelProgress';

export const { cachedProgress, loadProgress, saveLevel } = levelProgress('truthdare', 'truthdare_progress_v1');
export type SavedState = Omit<State, 'cfg' | 'events'>;
export const todSave = levelSave<SavedState>('truthdare', 'truthdare_save_v1');
