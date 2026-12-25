/**
 * The arcade kit: progress for a game of 10 parts of 1,000 levels (one
 * record per part on the server, for example bullet_l1 … bullet_l10). Level
 * numbers shown to players run on from part to part (part 2 starts at level
 * 1,001). A part opens once you've cleared level 100 of the one before.
 */
import { levelProgress, type Progress } from '../levelProgress';
import { PART_COUNT, PART_SIZE } from './parts';
export { PART_COUNT, PART_SIZE, UNLOCK_AFTER, type AllProgress } from './parts';


export function makeProgress(prefix: string) {
  type All = Progress[];
  const stores = Array.from({ length: PART_COUNT }, (_, i) => levelProgress(`${prefix}${i + 1}`, `${prefix}${i + 1}_progress`));
  const pOf = (level: number) => Math.ceil(level / PART_SIZE);
  return {
    cachedAll: (): All => stores.map((s) => s.cachedProgress()),
    loadAll: (): Promise<All> => Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress()))),
    saveLevel(level: number, stars: 1 | 2 | 3, score: number): Promise<Progress> { const p = pOf(level); return stores[p - 1].saveLevel(level - (p - 1) * PART_SIZE, stars, score); },
  };
}
export type ArcadeProgress = ReturnType<typeof makeProgress>;

export { partOpen, nextInPart, levelOpen, starsAt, totalStars, levelsDone, kindAt } from './parts';
