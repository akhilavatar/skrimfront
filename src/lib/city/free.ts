/**
 * Bharat 2047 City Builder — your free city: a bigger made-up map (a river
 * with flood-prone banks, green hills and a few old homes that always stay)
 * where you keep building with every block you have opened in the puzzles,
 * with no score to beat and no clock. It is saved on this phone and on the
 * server (as the city_free save), so it follows you to a new phone. Blocks
 * open as you go through the small town: a clinic after city 10, parks after
 * 20, a water plant after 40, solar roofs after 50, a place of worship after
 * 60 and a metro station after 70; you get more blocks to place as you earn
 * stars.
 */
import { BLOCKS, LAND as L, WATER as W, GREEN as G, FLOOD as F, OLD as O, type Block, type CityLevel } from './sim';

const N = 10;
const MAP = [
  '...^......',
  '..........',
  '.o....^...',
  '..........',
  '.....o....',
  ',,,,,,,,,,',
  '~~~~~~~~~~',
  ',,,,,,,,,,',
  '..^.......',
  '.......o..',
].join('');

export const FREE_LEVEL: CityLevel = {
  id: 0, part: 1, seed: 2047, n: N,
  ground: MAP.split('').map((ch) => ({ '.': L, '~': W, '^': G, ',': F, o: O } as Record<string, number>)[ch] ?? L),
  need: Object.fromEntries(BLOCKS.map((b) => [b, 99])) as Record<Block, number>,
  waterRange: 3, target: 0, par: 0, goal: { kind: 'time' }, kind: 'normal', look: 'town',
};

/** which blocks are open, from how far you've got in the small town */
export function openBlocks(done: number): Block[] {
  const at: Record<Block, number> = { h: 0, s: 0, c: 10, p: 20, w: 40, e: 50, t: 60, m: 70 };
  return BLOCKS.filter((b) => done >= at[b]);
}
/** how many blocks you can place in all: 12 to start, one more for every 3 stars, up to the whole map */
export const maxBlocks = (stars: number) => Math.min(N * N, 12 + Math.floor(stars / 3));

/** the layout as a short text, one letter (or a dot) per tile, for saving */
export const toText = (grid: string[]) => grid.map((b) => b || '.').join('');
export function fromText(s: unknown): string[] {
  const out = FREE_LEVEL.ground.map(() => '');
  if (typeof s !== 'string' || s.length !== N * N) return out;
  for (let i = 0; i < s.length; i++) if ((BLOCKS as readonly string[]).includes(s[i]) && (FREE_LEVEL.ground[i] === L || FREE_LEVEL.ground[i] === F)) out[i] = s[i];
  return out;
}
