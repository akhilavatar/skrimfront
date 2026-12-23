/**
 * Awaaz Uchhal — levels. Levels 1 to 5 of Gaon ki Gali (village lanes) are
 * hand-made teaching levels; the level maker (generator.ts) makes the rest,
 * 1,000 per world.
 */
import type { Level } from './engine';
import { LevelBuilder } from './build';
import { generateLevel, WORLD_SIZE } from './generator';
import { WORLD_DEFS } from './worlds';

export { WORLD_SIZE };

function level1(): Level {
  const b = new LevelBuilder('lane');
  b.ground(14).shells(10, 5);
  b.ground(10).block('haybale', 0.9, 0.6, 5).arc(7, 4, 1.2);
  b.ground(8).shells(6, 4);
  b.gap(1.6).ground(10).arc(12.4, 3.6, 1.0, 3).checkpoint(8);
  b.ground(8).block('pot', 0.7, 0.8, 4).arc(6, 4, 1.3);
  b.ground(8).shells(6, 4);
  return b.done({ id: 1, world: 1, name: 'Pehli Udaan' });
}

function level2(): Level {
  const b = new LevelBuilder('lane');
  b.ground(12).shells(8, 4);
  b.ground(6, 0.7).shells(5, 3, 0.9, 0.5);          // a step up
  b.ground(6, 1.4).shells(5, 3, 0.9, 0.5);          // and another
  b.ground(6, 0.4).checkpoint(4);                    // drop down
  b.gap(2.2).ground(8).arc(10.4, 4, 1.4);
  b.ground(8).block('haybale', 1.0, 0.7, 5);
  b.gap(2.6).ground(10).arc(12.8, 4.6, 1.6);
  return b.done({ id: 2, world: 1, name: 'Seedhiyan' });
}

function level3(): Level {
  const b = new LevelBuilder('lane');
  b.ground(12).shells(8, 4);
  b.ground(9).block('cart', 1.6, 1.2, 5).arc(7, 5, 2.0);           // hold to jump higher
  b.ground(8).shells(6, 4).checkpoint(4);
  b.ground(9).block('pots', 1.2, 1.6, 5).arc(7, 5, 2.4);            // hold longer
  b.gap(4.2).ground(10).arc(14.4, 6.4, 2.2, 6);                     // long jump: hold and glide
  b.ground(8).block('haybale', 0.9, 0.6, 4);
  return b.done({ id: 3, world: 1, name: 'Zor Se' });
}

function level4(): Level {
  const b = new LevelBuilder('lane');
  b.ground(14).shells(10, 4);
  b.ground(18).mover('tyre', 0.8, 0.8, 4, -3.5, 10, -999).shells(14, 5).checkpoint(16);
  b.gap(0).platform(1.0, 1.6, 3).platform(6.0, 2.2, 3);              // planks over a ditch
  b.shellAt(b.x + 2.5, 2.3).shellAt(b.x + 7.5, 2.9);
  b.gap(10).ground(10).checkpoint(5);
  b.ground(10).mover('tyre', 0.8, 0.8, 3, -4, 10, -999).shells(8, 4);
  return b.done({ id: 4, world: 1, name: 'Tyre Daud' });
}

function level5(): Level {
  const b = new LevelBuilder('lane');
  b.ground(12).shells(8, 4);
  b.ground(10).charpai(6).arc(5, 5, 3.5);                           // the charpai throws you up
  b.platform(-1, 3.6, 6).shellAt(b.x + 1, 4.1).shellAt(b.x + 3, 4.1);
  b.gap(5).ground(10).checkpoint(5);
  b.ground(10).block('dog', 1.2, 0.6, 5).arc(7, 4, 1.4);
  b.gap(3).ground(8).block('cart', 1.6, 1.2, 4);
  b.ground(8).shells(6, 4).checkpoint(4);
  b.gap(5.5).ground(10).arc(16, 7, 2.2, 6);
  return b.done({ id: 5, world: 1, name: 'Charpai Uchhal' });
}

const HAND_MADE: (() => Level)[] = [level1, level2, level3, level4, level5];

/** How many levels exist right now (never shown to players): 1,000 per finished world. */
export function levelsAvailable(): number { return WORLD_DEFS.length * WORLD_SIZE; }

const cache = new Map<number, Level>();
/** Level n (1-based, overall). */
export function getLevel(n: number): Level {
  const hit = cache.get(n);
  if (hit) return hit;
  if (n < 1 || n > levelsAvailable()) throw new Error(`No level ${n}`);
  const make = HAND_MADE[n - 1];
  const lvl = make ? make() : generateLevel(n).level;
  cache.set(n, lvl);
  return lvl;
}

/** Number of hand-made levels at the start of world 1. */
export const HAND_MADE_COUNT = HAND_MADE.length;
export function worldOf(level: number): number { return Math.ceil(level / WORLD_SIZE); }
export function localLevel(level: number): number { return level - (worldOf(level) - 1) * WORLD_SIZE; }
