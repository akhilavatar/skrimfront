/** Snake level progress (see lib/levelProgress.ts). */
import { levelProgress } from '../levelProgress';
export { starsOf, type Progress } from '../levelProgress';

export const { cachedProgress, loadProgress, saveLevel } = levelProgress('snake', 'snake_progress_v1');
