/** Lagori level progress (see lib/levelProgress.ts). */
import { levelProgress } from '../levelProgress';
export { starsOf, type Progress } from '../levelProgress';

export const { cachedProgress, loadProgress, saveLevel } = levelProgress('lagori', 'lagori_progress_v1');
