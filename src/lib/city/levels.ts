/**
 * Bharat 2047 City Builder — the city puzzles. The first ones in the small
 * town are made by hand to teach homes and a school, then a clinic, parks,
 * a water plant, solar roofs, a metro station and a place of worship, old
 * homes that stay, a river with flood-prone banks, and a factory to keep
 * homes away from; the rest come from the puzzle maker (maker.ts). The
 * number of cities is never shown to players.
 */
import { fitted, LAND as L, WATER as W, GREEN as G, FLOOD as F, OLD as O, FACTORY as X, type Block, type CityLevel, type Goal } from './sim';

import { PLACE_SIZE, cityAt } from './maker';
import { weeklyCityOf } from './daily';

export { PLACE_SIZE };
export const PLACE_COUNT = 10;
/** Regions whose cities are made so far. */
export const PLACES_MADE = 10;

function lv(id: number, n: number, ground: string, need: Partial<Record<Block, number>>, goal: Goal, waterRange = 3): () => CityLevel {
  return () => {
    const g = ground.replace(/\s/g, '').split('').map((ch) => ({ '.': L, '~': W, '^': G, ',': F, 'o': O, 'F': X } as Record<string, number>)[ch] ?? L);
    if (g.length !== n * n) throw new Error(`Hand city ${id} has the wrong size`);
    const l: CityLevel = { id, part: 1, seed: id, n, ground: g, need, waterRange, target: 0, par: 60, goal, kind: id % 10 === 0 ? 'challenge' : 'normal', look: 'town' };
    const f = fitted(l);
    if (!f) throw new Error(`Hand city ${id} can't be done`);
    return f;
  };
}
const cat = (c: 'travel' | 'air' | 'water' | 'happy'): Goal => ({ kind: 'cat', cat: c, n: 0 });

const HAND: (() => CityLevel)[] = [
  lv(1, 4, '.... .... .... ....', { h: 3, s: 1 }, cat('travel')),
  lv(2, 4, '.... .^.. .... ....', { h: 4, s: 1, p: 1 }, cat('happy')),
  lv(3, 5, '..... ..... ..^.. ..... .....', { h: 5, s: 1, c: 1, p: 1 }, cat('travel')),
  lv(4, 5, '..... .o... ..... ...o. .....', { h: 3, s: 1, c: 1, p: 1 }, cat('happy')),
  lv(5, 5, '~~~~~ ,,,,, ..... ..... .....', { h: 5, s: 1, w: 1, p: 1 }, cat('water')),
  lv(6, 5, '..... ..... ..... ..... .....', { h: 6, s: 1, c: 1, e: 1, p: 1 }, cat('air')),
  lv(7, 5, 'F.... ..... ..... ..... .....', { h: 5, s: 1, c: 1, p: 2 }, cat('air')),
  lv(8, 6, '...... ...... ...... ...... ...... ......', { h: 7, s: 1, c: 1, m: 1, p: 1 }, cat('travel')),
  lv(9, 6, '...... .o.... ...... ....o. ...... ......', { h: 6, s: 1, c: 1, p: 1, t: 1 }, cat('happy')),
  lv(10, 6, '~~~~~~ ,,,,,, ...... ..^... ...... ......', { h: 7, s: 1, c: 1, w: 1, p: 1, t: 1 }, cat('water')),
  lv(11, 6, 'F..... ...... ...... ...... ...... .....^', { h: 7, s: 1, c: 1, e: 2, p: 2 }, cat('air')),
  lv(12, 6, '~~.... ,,..o. ...... .o.... ...... ....F.', { h: 7, s: 1, c: 1, m: 1, w: 1, e: 1, p: 2, t: 1 }, { kind: 'time' }),
];
export const HAND_COUNT = HAND.length;

export function levelsAvailable(): number { return Math.max(HAND.length, PLACES_MADE * PLACE_SIZE); }
const cache = new Map<number, CityLevel>();
export function getCity(n: number): CityLevel {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No city ${n}`);
  const hit = cache.get(n); if (hit) return hit;
  const region = Math.floor((n - 1) / PLACE_SIZE) + 1, local = ((n - 1) % PLACE_SIZE) + 1;
  const l = n <= HAND.length ? HAND[n - 1]() : cityAt(region, local);
  if (cache.size > 300) cache.clear();
  cache.set(n, l);
  return l;
}

/** This week's challenge: a challenge city from one of the made regions, the same for everyone. */
export function weeklyCity(week: string): CityLevel { return weeklyCityOf(week, PLACES_MADE); }
