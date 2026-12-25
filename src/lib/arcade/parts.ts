/**
 * The arcade kit: 10 parts of 1,000 levels, and which levels are open. A part
 * opens once you've cleared level 100 of the one before.
 */
import type { Progress } from '../levelProgress';

const starsOf = (p: Progress | undefined, level: number) => Number(p?.stars?.[level - 1] || 0);

export const PART_SIZE = 1_000;
export const PART_COUNT = 10;
export const UNLOCK_AFTER = 100;
export type AllProgress = Progress[];

export function partOpen(all: AllProgress, p: number): boolean { return p === 1 || (all[p - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER; }
export function nextInPart(all: AllProgress, p: number): number { return (p - 1) * PART_SIZE + Math.min(PART_SIZE, (all[p - 1]?.highestLevel ?? 0) + 1); }
export function levelOpen(all: AllProgress, level: number): boolean { const p = Math.ceil(level / PART_SIZE); return partOpen(all, p) && level <= nextInPart(all, p); }
export function starsAt(all: AllProgress, level: number): number { const p = Math.ceil(level / PART_SIZE); return starsOf(all[p - 1], level - (p - 1) * PART_SIZE); }
export function totalStars(all: AllProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
export function levelsDone(all: AllProgress): number { return all.reduce((t, p) => t + (p?.highestLevel ?? 0), 0); }
/** The kind of a level from its number in its part: a challenge every 10th, a boss every 100th, the finale at 1,000. */
export function kindAt(local: number): 'normal' | 'challenge' | 'boss' | 'finale' {
  return local >= PART_SIZE ? 'finale' : local % 100 === 0 ? 'boss' : local % 10 === 0 ? 'challenge' : 'normal';
}
