/** Gilli Danda level progress (see lib/levelProgress.ts). */
import { levelProgress } from '../levelProgress';
export { starsOf, type Progress } from '../levelProgress';

export const { cachedProgress, loadProgress, saveLevel } = levelProgress('gilli', 'gilli_progress_v1');
