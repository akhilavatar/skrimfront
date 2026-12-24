/**
 * Dharmakshetra — the levels. Round 1 has the first levels of part 1, the
 * practice field at Hastinapur, made by hand to teach Bhima's gada. The
 * level maker comes in round 6. The number of levels is never shown to players.
 */
import type { LevelDef, Wave } from './engine';

export const PART_SIZE = 1000;
const w = (...g: Wave[]): Wave[] => g;
const lvl = (id: number, waves: Wave[][], time: number, o: Partial<LevelDef> = {}): LevelDef => ({
  id, part: 1, seed: id, brother: 'bhima', waves, time, arenaR: 9, kind: id % 10 === 0 ? 'challenge' : 'normal', title: `trial_${id}`, ...o,
});

/** The practice field at Hastinapur: straw targets first, then practice soldiers, then shields. */
export const HAND_MADE: LevelDef[] = [
  lvl(1, [w({ kind: 'dummy', count: 3 })], 25),
  lvl(2, [w({ kind: 'dummy', count: 4 }), w({ kind: 'dummy', count: 3 })], 35),
  lvl(3, [w({ kind: 'soldier', count: 1 })], 20),
  lvl(4, [w({ kind: 'soldier', count: 2 })], 25),
  lvl(5, [w({ kind: 'dummy', count: 2 }, { kind: 'soldier', count: 1 }), w({ kind: 'soldier', count: 2 })], 35),
  lvl(6, [w({ kind: 'soldier', count: 3 })], 30),
  lvl(7, [w({ kind: 'shield', count: 1 })], 25),
  lvl(8, [w({ kind: 'soldier', count: 2 }), w({ kind: 'shield', count: 1 }, { kind: 'soldier', count: 1 })], 40),
  lvl(9, [w({ kind: 'soldier', count: 3 }), w({ kind: 'soldier', count: 3 })], 40),
  lvl(10, [w({ kind: 'soldier', count: 2 }, { kind: 'shield', count: 1 }), w({ kind: 'shield', count: 2 }, { kind: 'soldier', count: 2 })], 50),
];

/** How many levels exist so far (players never see this number). */
export function levelsAvailable(): number { return HAND_MADE.length; }
export function getLevel(n: number): LevelDef {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No level ${n}`);
  return HAND_MADE[n - 1];
}
export const partOf = (n: number) => Math.ceil(n / PART_SIZE);
