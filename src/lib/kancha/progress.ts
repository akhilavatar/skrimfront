/** Kancha level progress (see lib/levelProgress.ts). */
import { levelProgress } from '../levelProgress';
export { starsOf, type Progress } from '../levelProgress';

export const { cachedProgress, loadProgress, saveLevel } = levelProgress('kancha', 'kancha_progress_v1');
