/**
 * India Unbound — the stake-out: people come out of a door one by one; one of
 * them matches the description (shirt colour, bag, cap). Decoys match at most
 * two of the three.
 */
import { hash, int, pick, rng } from '../rng';
import type { Colour } from '../case/types';

const COLS: Colour[] = ['blue', 'red', 'green', 'yellow', 'white', 'black', 'grey', 'orange'];
export interface Walker { at: number; top: Colour; bag: boolean; cap: boolean; him: boolean }

export function stakeoutPlan(seed: number): { walkers: Walker[]; top: Colour; bag: boolean; cap: boolean } {
  const r = rng(hash('stakeout') ^ seed);
  const top = pick(r, COLS), bag = r() < 0.5, cap = r() < 0.5;
  const himAt = int(r, 6, 11);
  const walkers: Walker[] = [];
  for (let i = 0; i < 14; i++) {
    if (i === himAt) { walkers.push({ at: i * 3.2, top, bag, cap, him: true }); continue; }
    // decoys match at most two of the three things
    let w: Walker = { at: i * 3.2, top: pick(r, COLS), bag: r() < 0.5, cap: r() < 0.5, him: false };
    if (w.top === top && w.bag === bag && w.cap === cap) w = { ...w, cap: !cap };
    walkers.push(w);
  }
  return { walkers, top, bag, cap };
}

