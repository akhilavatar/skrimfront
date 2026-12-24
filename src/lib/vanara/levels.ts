/**
 * Vanara Veer — levels. The first five levels of Aranya (the jungle) are
 * hand-made teaching levels: run and jump, jump again in the air, swing by
 * the tail, calm a creature with the lathi, then all of it together.
 * (The level maker for the rest of the 1,000 levels of each kingdom comes in
 * a later round; until then only these levels exist, and players never see a
 * total.)
 */
import type { Level } from './engine';
import { LevelBuilder } from './build';

export const KINGDOM_SIZE = 1000;

/** 1 · Pehla Kadam: run, jump over little gaps and thorns, ring the bell. */
function level1(): Level {
  const b = new LevelBuilder('jungle', 10);
  b.shells(3, 5);
  b.ground(10).thorns(4, 1.2).arc(3, 3, 1.4);
  b.gap(2.2).ground(10).arc(-2.2, 2.2, 1.2, 3).shells(3, 4);
  b.ground(6, 0.8).shells(1, 4, 0.6);
  b.ground(8).checkpoint(3).thorns(5, 1.4).arc(4, 3.4, 1.5);
  b.gap(3).ground(10).arc(-3, 3, 1.4, 4).fruit(5);
  return b.done({ id: 1, kingdom: 1, name: 'Pehla Kadam' });
}

/** 2 · Do Chhalaang: jump again in the air to cross wide gaps and reach high ledges. */
function level2(): Level {
  const b = new LevelBuilder('jungle', 10);
  b.shells(4, 4);
  b.gap(5).ground(10).arc(-5, 5, 2.6, 5);
  b.ground(6, 2.6).shells(1, 4, 0.6);               // a high ledge: jump twice
  b.ground(8, 0).checkpoint(4);
  b.branch(2, 2.2, 3).branch(6, 3.8, 3).shells(2.4, 3, 2.8).shells(6.4, 3, 4.4);
  b.ground(12);
  b.gap(6).ground(10).arc(-6, 6, 3, 6).fruit(4);
  return b.done({ id: 2, kingdom: 1, name: 'Do Chhalaang' });
}

/** 3 · Poonch ka Jhoola: hold jump near a rope to grab it with the tail; let go to fly. */
function level3(): Level {
  const b = new LevelBuilder('jungle', 10);
  b.shells(4, 4);
  b.hook(1.8, 4.2, 'branch').gap(9).ground(10).arc(-7, 6, 1.6, 5);
  b.checkpoint(3);
  b.hook(1.8, 4.4, 'rope').gap(11).ground(10).arc(-9, 8, 2, 6);
  b.checkpoint(3);
  b.hook(1.8, 4.2, 'rope').hook(8, 4.6, 'rope').gap(15).ground(12).arc(-13, 6, 1.8, 4).shellAt(b.x - 7.5, 3);
  b.fruit(5);
  return b.done({ id: 3, kingdom: 1, name: 'Poonch ka Jhoola' });
}

/** 4 · Lathi: thorn boars block the path; hit each twice with the lathi (J) to calm it. */
function level4(): Level {
  const b = new LevelBuilder('jungle', 10);
  b.shells(4, 4);
  b.ground(12).creature('boar', 2, 10).shells(3, 6);
  b.ground(6).checkpoint(3);
  b.ground(14).creature('boar', 1, 6).creature('boar', 8, 13).fruit(7);
  b.gap(3).ground(8).checkpoint(4);
  b.ground(10, 1).creature('boar', 2, 9).shells(2, 5, 0.6);
  return b.done({ id: 4, kingdom: 1, name: 'Lathi' });
}

/** 5 · Aranya Daud: everything together. */
function level5(): Level {
  const b = new LevelBuilder('jungle', 10);
  b.shells(3, 5);
  b.ground(8).thorns(3, 1.6).arc(2, 3.6, 1.5);
  b.gap(5).ground(12).creature('boar', 3, 11).shells(2, 6);
  b.checkpoint(1);
  b.hook(1.8, 4.3, 'rope').gap(11).ground(9).arc(-9, 8, 2, 6);
  b.ground(6, 2.4).ground(8, 0).checkpoint(4);
  b.branch(2, 2.4, 3).hook(7, 5.6, 'bell').gap(0).ground(4);
  b.gap(6).ground(12).creature('boar', 4, 11).fruit(2).shells(5, 5);
  b.hook(1.8, 4.4, 'rope').hook(8.5, 4.6, 'rope').gap(16).ground(10).shellAt(b.x - 8, 3.4);
  return b.done({ id: 5, kingdom: 1, name: 'Aranya Daud' });
}

const HAND_MADE = [level1, level2, level3, level4, level5];
export const HAND_MADE_COUNT = HAND_MADE.length;

/** How many levels exist so far (the level maker raises this in a later round). */
export function levelsAvailable(): number { return HAND_MADE_COUNT; }

const cache = new Map<number, Level>();
/** Level by its overall number (Kingdom 2 starts at 1,001). */
export function getLevel(n: number): Level {
  const hit = cache.get(n); if (hit) return hit;
  if (n < 1 || n > HAND_MADE_COUNT) throw new Error(`no level ${n}`);
  const lvl = HAND_MADE[n - 1]();
  cache.set(n, lvl);
  return lvl;
}
