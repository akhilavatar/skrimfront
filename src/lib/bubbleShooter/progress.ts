/** Bubble Shooter level progress (see lib/levelProgress.ts). */
import { levelProgress } from '../levelProgress';
export { starsOf, type Progress } from '../levelProgress';

export const { cachedProgress, loadProgress, saveLevel } = levelProgress('bubbleshooter', 'bubble_progress_v2');
