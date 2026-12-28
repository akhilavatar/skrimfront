/**
 * Vanara Veer — what a player's progress has earned (pure, so it can be
 * tested without the server). Progress is one record per kingdom, each with
 * the highest level cleared in that kingdom (1 to 1,000).
 */
import { KINGDOM_SIZE } from './generator';

type Rec = { highestLevel?: number } | undefined;

/**
 * Levels cleared in all kingdoms together. Weapons, their upgrades and the
 * "a reward every 10 levels" rhythm count these, so opening the next kingdom
 * (whose first level is numbered 1,001) doesn't hand out 90 upgrades at once.
 */
export function levelsCleared(all: Rec[]): number {
  return all.reduce((t, p) => t + Math.min(KINGDOM_SIZE, p?.highestLevel ?? 0), 0);
}
/** Kingdoms whose last level (its big boss) has been cleared: 1 to 10. */
export function kingdomsHealed(all: Rec[]): number[] {
  const out: number[] = [];
  all.forEach((p, i) => { if ((p?.highestLevel ?? 0) >= KINGDOM_SIZE) out.push(i + 1); });
  return out;
}
/** Is overall level `level` a first clear (not played to the end before)? */
export function isFirstClear(all: Rec[], level: number): boolean {
  const k = kingdomOf(level);
  return level - (k - 1) * KINGDOM_SIZE > (all[k - 1]?.highestLevel ?? 0);
}
/** Kingdom of overall level n. */
function kingdomOf(level: number) { return Math.ceil(level / KINGDOM_SIZE); }
