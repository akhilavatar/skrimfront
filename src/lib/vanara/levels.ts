/**
 * Vanara Veer — levels. The first eight levels of Aranya (the jungle) are
 * hand-made teaching levels: run and jump, jump again in the air, swing by
 * the tail, calm a creature with the lathi, all of it together, snakes and
 * hornets, stone beetles (combos), and the dash and spin.
 * The level maker (generator.ts) makes the rest, 1,000 per kingdom.
 * Players never see a total.
 */
import type { Level } from './engine';
import { LevelBuilder } from './build';
import { KINGDOM_SIZE, makeLevel } from './generator';
import { KINGDOMS_BUILT } from './kingdoms';

export { KINGDOM_SIZE };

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

/** 6 · Saanp aur Bhanvre: vine snakes on the ground (jump over or hit), hornets in the air (jump and hit). */
function level6(): Level {
  const b = new LevelBuilder('jungle', 10);
  b.shells(4, 4);
  b.ground(10).creature('snake', 3, 8).arc(3, 4, 1.6);
  b.ground(8).checkpoint(3);
  b.ground(12).creature('hornet', 2, 10).shells(3, 6, 1.5);
  b.gap(3).ground(10).creature('snake', 1, 5).creature('hornet', 5, 9).fruit(8);
  b.ground(6).checkpoint(2);
  b.ground(12).creature('hornet', 1, 6).creature('hornet', 7, 11).shells(2, 8);
  return b.done({ id: 6, kingdom: 1, name: 'Saanp aur Bhanvre' });
}

/** 7 · Patthar Keeda: stone beetles block hits from the front. Three quick hits (a combo) crack the shell. */
function level7(): Level {
  const b = new LevelBuilder('jungle', 10);
  b.shells(4, 4);
  b.ground(12).creature('beetle', 4, 11).shells(2, 3);
  b.ground(8).checkpoint(3).fruit(5);
  b.ground(14).creature('boar', 1, 6).creature('beetle', 8, 13);
  b.gap(4).ground(10).arc(-4, 4, 2, 4).checkpoint(5);
  b.ground(12, 0.8).creature('beetle', 2, 11).creature('hornet', 4, 10).shells(3, 6);
  return b.done({ id: 7, kingdom: 1, name: 'Patthar Keeda' });
}

/** 8 · Tez Daud: the dash (Shift) and the spin (K). Neither is needed to finish, but they reach the hidden shells and get you out of trouble. */
function level8(): Level {
  const b = new LevelBuilder('jungle', 10);
  b.shells(3, 4);
  b.ground(10).creature('boar', 2, 9);
  b.gap(6).ground(10).arc(-6, 6, 3.2, 6).checkpoint(4);
  b.ground(12).creature('snake', 1, 4).creature('boar', 5, 8).creature('hornet', 8, 11).fruit(4);
  b.hook(1.8, 4.3).gap(11).ground(10).shellAt(b.x - 5, 6.2).shellAt(b.x - 4.2, 6.2);
  b.ground(6, 2).ground(10, 0).checkpoint(3).creature('beetle', 4, 9);
  b.ground(12).creature('boar', 1, 5).creature('boar', 7, 11).shells(1, 10);
  return b.done({ id: 8, kingdom: 1, name: 'Tez Daud' });
}

const HAND_MADE = [level1, level2, level3, level4, level5, level6, level7, level8];
export const HAND_MADE_COUNT = HAND_MADE.length;

/** How many levels exist so far (1,000 for each kingdom the level maker knows). */
export function levelsAvailable(): number { return KINGDOMS_BUILT * KINGDOM_SIZE; }

const cache = new Map<number, Level>();
// (only a few levels are kept: a level is quick to make again)
/** Level by its overall number (Kingdom 2 starts at 1,001). */
export function getLevel(n: number): Level {
  const hit = cache.get(n); if (hit) return hit;
  if (n < 1 || n > levelsAvailable()) throw new Error(`no level ${n}`);
  const lvl = n <= HAND_MADE_COUNT ? HAND_MADE[n - 1]() : makeLevel(n);
  if (cache.size > 20) cache.clear();
  cache.set(n, lvl);
  return lvl;
}
