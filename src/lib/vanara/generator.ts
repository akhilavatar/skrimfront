/**
 * Vanara Veer — the level maker. Every level of every kingdom is made from a
 * seed: the same level number always makes the same level, on every phone.
 *
 * A level is a run of "pieces" (a rope over a gap, a boar on a ledge, branch
 * stairs over thorns, …) picked to suit how far into the kingdom it is:
 * - levels get longer and the harder pieces join in as the kingdom goes on
 *   (each kingdom has 10 parts of 100 levels);
 * - every 5th level is a breather (shorter, easier, more shells);
 * - every 10th level is a challenge: more creatures, and a boss arena before
 *   the gate (a mini-boss; every 100th level a guardian; the kingdom's boss on
 *   its last level).
 * Each level is checked by the level checker (solver.ts) with the basics only
 * (run, jump, swing, lathi). seedSkips.ts lists the few levels whose first
 * seed failed, so phones never run the checker.
 */
import type { Level } from './engine';
import { LevelBuilder } from './build';
import { kingdomDef, type KingdomDef } from './kingdoms';
import { solve } from './solver';
import { SEED_SKIPS } from './seedSkips';

export const KINGDOM_SIZE = 1000;
export const CHECK_BUDGET = 6000;

export type Rng = () => number;
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const between = (r: Rng, a: number, b: number) => a + (b - a) * r();
/** The tenth kingdom: its last level is the end of the game. */
const LAST_KINGDOM = 10;
const pick = <T,>(r: Rng, xs: T[]): T => xs[Math.floor(r() * xs.length)];

/** A piece of level. `tier` 1 shows up from the start, 2 from part 3, 3 from part 6. */
export interface Piece {
  name: string; tier: 1 | 2 | 3; make: (b: LevelBuilder, k: KingdomDef, r: Rng, d: number) => void;
  /** an animal-friend piece: shows up from this level of the kingdom */
  from?: number;
  /** a kingdom's own piece: only in these kingdoms */
  kingdoms?: number[];
}

/** d = difficulty 0..1 inside the kingdom. */
const gapPlain = (r: Rng, d: number) => between(r, 1.6, 2.4 + d * 1.0);   // one jump
const gapDouble = (r: Rng, d: number) => between(r, 4.4, 5 + d * 1.2);    // needs the second jump
const gapRope = (r: Rng, d: number) => between(r, 8.5, 9.5 + d * 3);      // needs the tail

export const PIECES: Piece[] = [
  { name: 'shells', tier: 1, make: (b, k, r) => { const n = 4 + Math.floor(r() * 4); b.ground(n * 0.8 + 3).shells(1.5, n); } },
  { name: 'smallGap', tier: 1, make: (b, k, r, d) => { const g = gapPlain(r, d); b.gap(g).ground(between(r, 5, 8)).arc(-g - 0.6, g + 1.2, 1.2, 3); } },
  { name: 'doubleGap', tier: 1, make: (b, k, r, d) => { const g = gapDouble(r, d); b.gap(g).ground(between(r, 6, 9)).arc(-g, g, 2.6, 5); } },
  { name: 'thornPatch', tier: 1, make: (b, k, r, d) => { const w = between(r, 1, 1.6 + d); b.ground(w + 7).thorns(3, w).arc(2, w + 2, 1.5, 4); } },
  { name: 'stepsUp', tier: 1, make: (b, k, r) => { const h = b.top; b.ground(4, h + between(r, 0.8, 1.5)).shells(1, 3, 0.6); b.ground(4, b.top + between(r, 0.6, 1.2)).shells(1, 3, 0.6); b.ground(6, h).shells(2, 3); } },
  { name: 'highLedge', tier: 1, make: (b, k, r) => { const h = b.top; b.ground(3); b.ground(5, h + between(r, 2.4, 3.0)).shells(1, 4, 0.6); b.ground(6, h); } },
  { name: 'rope', tier: 1, make: (b, k, r, d) => { const g = gapRope(r, d); b.hook(1.8, 4.2 + r() * 0.3, pick(r, k.hooks)).gap(g).ground(between(r, 7, 10)).arc(-g + 1.5, g - 3, 2, 5); } },
  { name: 'walker', tier: 1, make: (b, k) => { b.ground(12).creature(k.walker, 3, 11).shells(2, 4); } },
  { name: 'low', tier: 1, make: (b, k, r) => { b.ground(10).creature(k.low, 3, 8).arc(3, 4, 1.6, 4); } },
  { name: 'fruitRest', tier: 1, make: (b, k, r) => { b.ground(8).fruit(4).shells(1, 3, 0.6).shells(5.5, 3, 0.6); } },
  { name: 'branchStairs', tier: 1, make: (b, k, r) => { b.ground(14).branch(2, 2.2, 3).branch(6.5, 3.8, 3).branch(11, 2.2, 3).shells(2.5, 3, 2.8).shells(7, 3, 4.4); } },
  { name: 'rockWall', tier: 1, make: (b, k, r) => { const h = between(r, 1.2, 1.8); b.ground(10).rock(4, 1.2, h).arc(2.5, 4.2, h + 0.6, 5); } },
  { name: 'flyer', tier: 1, make: (b, k) => { b.ground(12).creature(k.flyer, 2, 10).shells(3, 5, 0.5); } },
  { name: 'stepsDown', tier: 1, make: (b, k, r) => { const h = b.top; b.ground(4, h + 1.8); b.ground(4, h + 0.9).shells(1, 3); b.ground(6, h).shells(1, 4); } },
  // tier 2: from part 3
  { name: 'ropeChain', tier: 2, make: (b, k, r, d) => { const g = between(r, 14, 16 + d * 4); b.hook(1.8, 4.3, 'rope').hook(g / 2 + 1, 4.5, pick(r, k.hooks)).gap(g).ground(9).shellAt(b.x - 9 - g / 2, 3.4); } },
  { name: 'twoWalkers', tier: 2, make: (b, k) => { b.ground(16).creature(k.walker, 2, 7).creature(k.walker, 9, 15).shells(1, 6, 1.6); } },
  { name: 'armored', tier: 2, make: (b, k) => { b.ground(12).creature(k.armored, 3, 11).shells(1.5, 3); } },
  { name: 'thornsUnderRope', tier: 2, make: (b, k, r) => { b.ground(3); b.hook(0.5, 4.4, 'rope'); b.ground(12).thorns(0.5, 9).shells(2, 6, 2.6); } },
  { name: 'branchOverThorns', tier: 2, make: (b, k, r) => { b.ground(14).thorns(2, 10).branch(2.5, 2.3, 3.5).branch(8, 2.3, 3.5).shells(3, 4, 2.8).shells(8.5, 4, 2.8); } },
  { name: 'walkerLedge', tier: 2, make: (b, k, r) => { const h = b.top; b.ground(3); b.ground(10, h + 1.4).creature(k.walker, 2, 9).shells(2, 5); b.ground(5, h); } },
  { name: 'flyerGap', tier: 2, make: (b, k, r, d) => { const g = gapPlain(r, d); b.ground(8).creature(k.flyer, 3, 8); b.gap(g).ground(7).shells(2, 3); } },
  { name: 'lowThorns', tier: 2, make: (b, k, r) => { b.ground(14).creature(k.low, 2, 6).thorns(8, 1.2).arc(7, 3.2, 1.5, 4); } },
  { name: 'logRide', tier: 2, make: (b, k, r) => { const g = between(r, 9, 11); b.log(1, b.top + 0.35, 3, 3, 0, 4, r() * 6).gap(g).ground(8); b.shellAt(b.x - 8 - g / 2, 1); } },
  // tier 3: from part 6
  { name: 'ropeChain3', tier: 3, make: (b, k, r) => { b.hook(1.8, 4.3, 'rope').hook(8.5, 4.6, 'rope').hook(15.5, 4.4, pick(r, k.hooks)).gap(21).ground(9).shellAt(b.x - 18, 3.3).shellAt(b.x - 11, 3.5); } },
  { name: 'gauntlet', tier: 3, make: (b, k) => { b.ground(20).creature(k.walker, 2, 7).creature(k.low, 8, 12).creature(k.flyer, 12, 19).shells(1, 10, 1.7); } },
  { name: 'armoredPair', tier: 3, make: (b, k) => { b.ground(18).creature(k.armored, 2, 8).creature(k.armored, 10, 17).fruit(9); } },
  { name: 'logLift', tier: 3, make: (b, k, r) => { const h = b.top; b.ground(3); b.log(0.5, h + 0.6, 2.5, 0, 1.6, 4, r() * 6); b.ground(4); b.ground(6, h + 3.6).shells(1, 4); b.ground(5, h); } },
  { name: 'ropeOverWalker', tier: 3, make: (b, k, r) => { b.ground(4); b.hook(1.5, 4.6, 'rope'); b.ground(12).creature(k.walker, 1, 11).thorns(5, 2).shells(3, 4, 2.6); } },
  { name: 'flyerRope', tier: 3, make: (b, k, r) => { b.hook(1.8, 4.3, 'rope').gap(10).ground(9).creature(k.flyer, 1, 8).arc(-8, 7, 2, 5); } },
  { name: 'bellSwing', tier: 3, make: (b, k, r) => { const h = b.top; b.ground(4); b.hook(1.6, h + 4.8, 'bell'); b.gap(9).ground(6, h + 1.8).shells(1, 3); b.ground(6, h); } },
  // round 7: shared pieces for every kingdom (each uses the kingdom's own creatures and hooks)
  { name: 'stepStones', tier: 1, make: (b, k, r) => { const h = b.top; b.ground(3); for (let i = 0; i < 3; i++) b.gap(1.9 + r() * 0.5).ground(1.6, h + (i % 2) * 0.5).shells(0.3, 1, 0.9); b.gap(2).ground(5, h); } },
  { name: 'treeTops', tier: 1, make: (b, k, r) => { const h = b.top; b.ground(3); b.ground(4, h + 1.6).shells(1, 3); b.gap(3.2 + r() * 0.6).ground(4, h + 1.6).arc(-3.6, 3.6, 1.2, 3); b.ground(5, h); } },
  { name: 'hiddenFruit', tier: 1, make: (b, k, r) => { b.ground(12).branch(4, 3.2, 3.2).shells(4.3, 4, 3.6, 0.75).fruit(1, 0.7); } },
  { name: 'bobbingLog', tier: 1, make: (b, k, r) => { b.log(1.5, b.top + 0.2, 2.6, 0, 0.8, 3.5, r() * 6).gap(6.5).ground(7).shellAt(b.x - 7 - 3.2, b.top + 1.8); } },
  { name: 'waterfallClimb', tier: 2, make: (b, k, r) => { const h = b.top; b.ground(9).branch(1.5, h + 1.8, 2.4).branch(4.5, h + 3.4, 2.4).branch(1.5, h + 5, 2.4).shells(1.9, 2, 2.4, 0.9).shells(4.9, 2, 4, 0.9).shells(1.9, 2, 5.6, 0.9); b.ground(6, h + 4.6).fruit(2.5); b.ground(3, h + 2.4); b.ground(5, h); } },
  { name: 'fallingBridge', tier: 2, make: (b, k, r) => { b.log(0.8, b.top + 0.1, 2, 0, 0.6, 2.6, 0, 'bridge').log(3.6, b.top + 0.1, 2, 0, 0.6, 2.6, 2, 'bridge').log(6.4, b.top + 0.1, 2, 0, 0.6, 2.6, 4, 'bridge').gap(9).ground(7).arc(-8.5, 8, 1.4, 6); } },
  { name: 'stampede', tier: 2, make: (b, k, r) => { const h = b.top; b.ground(20).creature(k.walker, 2, 19).rock(6, 1.2, 1.3).rock(13, 1.2, 1.3).shells(6.2, 2, 1.9).shells(13.2, 2, 1.9); b.ground(3, h); } },
  { name: 'ropeToLedge', tier: 2, make: (b, k, r) => { const h = b.top; b.hook(1.8, h + 4.6, pick(r, k.hooks)).gap(9).ground(6, h + 1.4).shells(1, 3); b.ground(5, h); } },
  { name: 'flyerSwarm', tier: 3, make: (b, k, r) => { b.ground(18).creature(k.flyer, 2, 9).creature(k.flyer, 9, 17).thorns(8, 1.4).arc(7, 3.4, 1.6, 4); } },
  { name: 'armoredLedge', tier: 3, make: (b, k, r, d) => { const g = gapPlain(r, d); b.gap(g).ground(12).creature(k.armored, 3, 11).shells(1, 3, 1.4); } },
  { name: 'gauntletRun', tier: 3, make: (b, k, r) => { const h = b.top; b.ground(10).creature(k.low, 2, 9); b.gap(2.2).ground(10).creature(k.walker, 2, 9).thorns(9.2, 0.6); b.ground(4, h).fruit(2); } },
  // Kingdom 2, Gramya: haystacks to hop, bullock carts across streams, mango groves
  { name: 'haystacks', tier: 1, kingdoms: [2], make: (b, k, r) => { b.ground(16).rock(2, 1.4, 1.2, 'hay').rock(6, 1.4, 2.2, 'hay').rock(10, 1.4, 1.2, 'hay').shells(2.2, 2, 1.6).shells(6.2, 2, 2.6).shells(10.2, 2, 1.6); } },
  { name: 'bullockCart', tier: 1, kingdoms: [2], make: (b, k, r) => { const g = between(r, 9.5, 11.5); b.log(1, b.top + 0.6, 2.6, 3, 0, 5, r() * 6, 'cart').gap(g).ground(8); b.shellAt(b.x - 8 - g / 2, 1.4); } },
  { name: 'mangoGrove', tier: 1, kingdoms: [2], make: (b, k, r) => { b.ground(16).branch(1.5, 2.3, 3).branch(6, 4, 3).branch(10.5, 2.3, 3).fruit(7.5, 4.8).shells(2, 3, 2.9).shells(11, 3, 2.9).creature(k.low, 4, 12); } },
  { name: 'wellRope', tier: 2, kingdoms: [2], make: (b, k, r) => { b.ground(3).shells(0.5, 2); b.hook(1.2, 4.3, 'rope'); b.gap(4).ground(3); b.hook(1.4, 4.4, 'rope'); b.gap(9).ground(8).arc(-9, 8, 2, 5); } },
  // Kingdom 3, Rajgarh: battlements to hop, ramparts with ropes, lifting drawbridges, palace crates
  { name: 'battlements', tier: 1, kingdoms: [3], make: (b, k, r) => { const h = b.top; b.ground(3); b.ground(2, h + 1.6); b.gap(2.2).ground(2, h + 2.2); b.gap(2.4).ground(2, h + 1.6).shells(0.5, 2, 0.6); b.gap(2.2).ground(5, h); } },
  { name: 'rampartRope', tier: 1, kingdoms: [3], make: (b, k, r) => { const h = b.top; b.ground(3); b.ground(6, h + 2.6).shells(1, 4); b.hook(1.8, h + 6.6, 'bell'); b.gap(10).ground(8, h).arc(-9, 8, 1.8, 5); } },
  { name: 'drawbridge', tier: 2, kingdoms: [3], make: (b, k, r) => { const h = b.top; b.ground(3); b.log(0.4, h + 0.8, 2.6, 0, 1.8, 4.5, r() * 6, 'bridge'); b.gap(3.2).ground(6, h + 3.8).shells(1, 4); b.ground(5, h); } },
  { name: 'palaceCrates', tier: 1, kingdoms: [3], make: (b, k, r) => { b.ground(16).rock(3, 1.2, 1.2, 'crate').rock(4.2, 1.2, 2.4, 'crate').rock(9, 1.2, 1.2, 'crate').creature(k.low, 10.5, 15).shells(3.5, 2, 1.8).shells(4.5, 2, 3); } },
  // Kingdom 4, Marubhumi: quicksand that slows you down, dunes, stepwells, oasis ropes
  { name: 'quicksand', tier: 1, kingdoms: [4], make: (b, k, r) => { b.ground(12, b.top, 'quicksand').shells(2, 6, 0.6, 1.2).thorns(8, 1, 0.9); } },
  { name: 'dunes', tier: 1, kingdoms: [4], make: (b, k, r) => { const h = b.top; b.ground(4, h + 0.8).shells(1, 2); b.ground(4, h + 1.6).shells(1, 2); b.ground(4, h + 0.8); b.gap(2.6).ground(6, h + 1.2); b.ground(4, h); } },
  { name: 'stepwell', tier: 2, kingdoms: [4], make: (b, k, r) => { const h = b.top; b.ground(3, h); b.ground(2.5, h - 1); b.ground(2.5, h - 2); b.gap(4.5).ground(2.5, h - 2).fruit(1.2); b.ground(2.5, h - 1); b.ground(4, h).shells(0.5, 3); } },
  { name: 'oasisRope', tier: 1, kingdoms: [4], make: (b, k, r) => { b.ground(5, b.top, 'quicksand').shells(1, 3); b.hook(1.2, b.top + 4.3, 'rope'); b.gap(9.5).ground(8).fruit(3).creature(k.low, 4, 8); } },
  // Kingdom 5, Himadri: icy slopes that slide, snowy ledges, rope bridges over gorges
  { name: 'icePatch', tier: 1, kingdoms: [5], make: (b, k, r) => { b.ground(10, b.top, 'ice').shells(2, 5, 0.6, 1.2); b.gap(2.4).ground(6).fruit(3); } },
  { name: 'snowLedges', tier: 1, kingdoms: [5], make: (b, k, r) => { const h = b.top; b.ground(3); b.gap(2).ground(3, h + 1.2).shells(1, 2); b.gap(2.2).ground(3, h + 2.2, 'ice'); b.gap(2.2).ground(3, h + 1.2); b.gap(2).ground(5, h); } },
  { name: 'gorgeRope', tier: 1, kingdoms: [5], make: (b, k, r) => { b.ground(5).shells(1, 3); b.hook(1.4, b.top + 4.4, 'rope'); b.hook(7.6, b.top + 4.6, 'rope'); b.gap(14).ground(8).arc(-13, 12, 1.6, 6); } },
  { name: 'iceRun', tier: 2, kingdoms: [5], make: (b, k, r) => { b.ground(14, b.top, 'ice').creature(k.low, 6, 12).shells(3, 4, 0.6); b.gap(3).ground(6, b.top + 0.6); } },
  // Kingdom 6, Sagarika: fishing boats that bob across the water, a wooden pier, coconut palms, rocks in the surf
  { name: 'fishingBoat', tier: 1, kingdoms: [6], make: (b, k, r) => { const g = between(r, 9.5, 11.5); b.log(1, b.top + 0.4, 3, 3, 0.3, 5, r() * 6, 'boat').gap(g).ground(8); b.shellAt(b.x - 8 - g / 2, 1.4); } },
  { name: 'pier', tier: 1, kingdoms: [6], make: (b, k, r) => { const h = b.top; b.ground(3); b.ground(10, h + 1, 'pier').shells(1, 6, 0.6, 1.2).creature(k.walker, 5, 9, h + 1); b.ground(4, h); } },
  { name: 'palmRope', tier: 1, kingdoms: [6], make: (b, k, r) => { b.ground(5).shells(1, 3); b.hook(1.3, b.top + 4.4, 'branch'); b.gap(9.5).ground(7).fruit(2.5); } },
  { name: 'surfRocks', tier: 2, kingdoms: [6], make: (b, k, r) => { const h = b.top; b.ground(3); b.gap(2.4).ground(1.6, h + 0.4, 'reef'); b.gap(2.6).ground(1.6, h + 0.9, 'reef').shells(0.3, 1, 1); b.gap(2.6).ground(1.6, h + 0.4, 'reef'); b.gap(2.4).ground(5, h); } },
  // Kingdom 7, Devgarh: chains of big bells to swing on, stone steps (ghats), pillars to hop, old stone gates
  { name: 'bellChain', tier: 2, kingdoms: [7], make: (b, k, r) => { b.ground(4).shells(1, 2); b.hook(1.6, b.top + 4.3, 'bell').hook(8.2, b.top + 4.6, 'bell'); b.gap(14).ground(8).arc(-13, 12, 1.8, 6); } },
  { name: 'ghatSteps', tier: 1, kingdoms: [7], make: (b, k, r) => { const h = b.top; for (let i = 1; i <= 3; i++) b.ground(2.2, h + i * 0.8).shells(0.6, 1, 0.6); b.ground(4, h + 2.4).fruit(2); for (let i = 2; i >= 0; i--) b.ground(2.2, h + i * 0.8); } },
  { name: 'pillarHop', tier: 1, kingdoms: [7], make: (b, k, r) => { const h = b.top; b.ground(3); for (let i = 0; i < 3; i++) { b.gap(2.3).ground(1.4, h + 0.8 + (i % 2) * 0.6, 'pillar').shells(0.2, 1, 1); } b.gap(2.3).ground(5, h); } },
  { name: 'stoneGate', tier: 1, kingdoms: [7], make: (b, k, r) => { b.ground(14).rock(4, 1.4, 1.6, 'crate').creature(k.low, 7, 13).shells(4.2, 1, 2.3).thorns(10, 1, 0.5); } },
  // Kingdom 8, Navabharat: metro cars that glide across, solar-panel steps, crane cables, cargo boxes
  { name: 'metroCar', tier: 1, kingdoms: [8], make: (b, k, r) => { const g = between(r, 9.5, 11.5); b.log(1, b.top + 0.5, 3.2, 3, 0, 4.5, r() * 6, 'train').gap(g).ground(8); b.shellAt(b.x - 8 - g / 2, 1.5); } },
  { name: 'solarSteps', tier: 1, kingdoms: [8], make: (b, k, r) => { const h = b.top; b.ground(3); b.gap(2).ground(2.5, h + 1, 'solar').shells(0.5, 2); b.gap(2.2).ground(2.5, h + 2, 'solar').fruit(1.2); b.gap(2.2).ground(2.5, h + 1, 'solar'); b.gap(2).ground(5, h); } },
  { name: 'craneCable', tier: 2, kingdoms: [8], make: (b, k, r) => { b.ground(5).shells(1, 3); b.hook(1.5, b.top + 4.4, 'rope').hook(8, b.top + 4.6, 'rope'); b.gap(14).ground(8).arc(-13, 12, 1.6, 6); } },
  { name: 'cargoBoxes', tier: 1, kingdoms: [8], make: (b, k, r) => { b.ground(16).rock(3, 1.3, 1.3, 'crate').rock(4.3, 1.3, 2.6, 'crate').creature(k.walker, 9, 15).shells(3.6, 2, 2).shells(4.6, 2, 3.3); } },
  // Kingdom 9, Akashlok: floating islands that rise and fall, cloud steps, kites to ride, rainbow ropes
  { name: 'floatingIslands', tier: 2, kingdoms: [9], make: (b, k, r) => { const h = b.top; b.ground(3); b.log(1.5, h + 0.6, 2.6, 0, 1.2, 4, r() * 6, 'island'); b.log(6.5, h + 1.2, 2.6, 0, 1.2, 4, r() * 6, 'island'); b.gap(10.5).ground(6).shells(1, 3); b.shellAt(b.x - 13.5, h + 3); } },
  { name: 'cloudSteps', tier: 1, kingdoms: [9], make: (b, k, r) => { const h = b.top; b.ground(3); b.gap(2.2).ground(2.2, h + 1).shells(0.5, 2); b.gap(2.4).ground(2.2, h + 1.8).fruit(1); b.gap(2.4).ground(2.2, h + 0.8); b.gap(2.2).ground(5, h); } },
  { name: 'kiteRide', tier: 1, kingdoms: [9], make: (b, k, r) => { const g = between(r, 9.5, 11.5); b.log(1, b.top + 0.8, 2.8, 3, 0.4, 5, r() * 6, 'kite').gap(g).ground(8); b.shellAt(b.x - 8 - g / 2, 2); } },
  { name: 'rainbowRope', tier: 1, kingdoms: [9], make: (b, k, r) => { b.ground(5).shells(1, 3); b.hook(1.4, b.top + 4.4, 'rope'); b.gap(9.5).ground(8).arc(-9, 8, 1.8, 5).creature(k.walker, 4, 7); } },
  // Kingdom 10, Mahayudh: crumbling ground, shadow gaps, a gauntlet of every trick from the nine kingdoms
  { name: 'crumbleRun', tier: 2, kingdoms: [10], make: (b, k, r) => { const h = b.top; b.ground(3); for (let i = 0; i < 4; i++) b.gap(2.3).ground(1.8, h + (i % 2) * 0.7, 'pillar').shells(0.3, 1, 1); b.gap(2.3).ground(5, h); } },
  { name: 'shadowSwing', tier: 2, kingdoms: [10], make: (b, k, r) => { b.ground(4).shells(1, 2); b.hook(1.6, b.top + 4.3, 'rope').hook(8.4, b.top + 4.6, 'bell'); b.gap(14).ground(8).arc(-13, 12, 1.8, 6).creature(k.flyer, 3, 7); } },
  { name: 'ashSlide', tier: 1, kingdoms: [10], make: (b, k, r) => { b.ground(10, b.top, 'ice').shells(2, 4, 0.6, 1.4); b.gap(2.4).ground(4); b.ground(8, b.top, 'quicksand').thorns(4, 1, 0.8); } },
  { name: 'lastRide', tier: 2, kingdoms: [10], make: (b, k, r) => { const g = between(r, 9.5, 11); b.log(1, b.top + 0.5, 2.8, 3, 0.3, 4.5, r() * 6, 'island').gap(g).ground(8).creature(k.walker, 4, 7); b.shellAt(b.x - 8 - g / 2, 1.6); } },
  // animal friends: free one from its cage, then it helps
  { name: 'haathiWall', tier: 1, from: 31, make: (b, k, r) => { b.ground(6).cage(3, 'haathi').shells(0.5, 2); b.ground(10).crackWall(3.5, 1.4, 4.4).shells(6, 4); } },
  { name: 'morDrop', tier: 1, from: 61, make: (b, k, r) => { const h = b.top; b.ground(6).cage(3, 'mor'); b.ground(4, h + 1.4); b.ground(5, h + 2.8).shells(1, 3); b.gap(8.5).ground(9, h).arc(-8, 7, 0.6, 5); } },
  { name: 'baghRun', tier: 1, from: 121, make: (b, k, r) => { b.ground(6).cage(3, 'bagh'); b.ground(16).creature(k.walker, 6, 15).shells(1, 12, 0.6, 1.2); } },
  { name: 'sarasGap', tier: 2, from: 201, make: (b, k, r) => { b.ground(6).cage(3, 'saras'); b.gap(9.2).ground(9).arc(-9, 8.5, 4, 6); } },
];

/** Pieces that need a tail swing. */
const SWING_PIECES = new Set(['rope', 'ropeChain', 'thornsUnderRope', 'ropeChain3', 'ropeOverWalker', 'flyerRope', 'bellSwing']);
/** Aranya levels up to this one put a flag before every swing. */
export const TEACH_FLAGS_UNTIL = 20;

/** The level of each kingdom where each animal friend first shows up (that level always has it). */
export const FRIEND_INTRO: Record<string, number> = { haathi: 31, mor: 61, bagh: 121, saras: 201 };

export interface LevelPlan { kingdom: number; local: number; part: number; breather: boolean; challenge: boolean; d: number }
/**
 * How hard a level of a kingdom is, 0 to 1: it climbs quickly through the
 * first 100 levels (where most players spend their time before the next
 * kingdom opens), then slowly to the kingdom's end. Later kingdoms start a
 * little harder.
 */
export function difficulty(local: number, kingdom: number): number {
  const inK = local <= 100 ? 0.6 * (local - 1) / 99 : 0.6 + 0.4 * (local - 100) / 900;
  return Math.min(1, inK + (kingdom - 1) * 0.04);
}
/** Harder pieces join early now: tier 2 from level 31 of a kingdom, tier 3 from level 81. */
export const TIER2_FROM = 31, TIER3_FROM = 81;
export function planFor(level: number): LevelPlan {
  const kingdom = Math.ceil(level / KINGDOM_SIZE);
  const local = level - (kingdom - 1) * KINGDOM_SIZE;
  const part = Math.floor((local - 1) / 100);
  return { kingdom, local, part, breather: local % 5 === 0 && local % 10 !== 0, challenge: local % 10 === 0, d: difficulty(local, kingdom) };
}

export function seedFor(level: number, skip: number): number { return level * 7919 + skip * 104729 + 12345; }

/** Level names, six for each kingdom (60 in all), so neighbouring levels rarely share one. */
export const NAMES: string[][] = [
  ['Van Path', 'Bel Jhool', 'Kaanto ka Raasta', 'Ghana Van', 'Jharna Kinara', 'Peepal Chhaon'],
  ['Gaon ki Galli', 'Aam ka Baag', 'Kuan Kinara', 'Khet ki Mend', 'Bail Gaadi', 'Panghat'],
  ['Kile ki Deewar', 'Burj Chadhai', 'Mahal Baag', 'Khai Paar', 'Sipahi Raah', 'Darwaza Daud'],
  ['Ret ke Teele', 'Baavdi Raah', 'Oont Chaal', 'Dhoop Daud', 'Nakhlistan', 'Taaron ki Raat'],
  ['Barf ki Dhalaan', 'Deodar Van', 'Jhanda Raah', 'Pahadi Pul', 'Hima Gufa', 'Badal Shikhar'],
  ['Lehar Kinara', 'Naav Ghat', 'Nariyal Van', 'Jhinga Daud', 'Deep Stambh', 'Samudra Setu'],
  ['Ghaat Seedhi', 'Ghanta Raah', 'Pathar Nagari', 'Diya Galli', 'Mandap Chhaon', 'Pahadi Mandir'],
  ['Metro Raah', 'Chhat Daud', 'Kaanch Nagar', 'Pul ke Neeche', 'Bijli Galli', 'Naya Bazaar'],
  ['Badal Raah', 'Udta Tapu', 'Patang Daud', 'Indradhanush', 'Hawa Setu', 'Chandni Dweep'],
  ['Raakh ki Raah', 'Laal Chaand', 'Chhaya Van', 'Antim Setu', 'Toofan Ghaati', 'Nau Deep'],
];

/** Builds level `level` from seed `seed` (no checking). */
export function build(level: number, seed: number): Level {
  const p = planFor(level);
  const k = kingdomDef(p.kingdom);
  const r = rng(seed);
  const maxTier = p.local >= TIER3_FROM ? 3 : p.local >= TIER2_FROM ? 2 : 1;
  const pool = PIECES.filter((x) => x.tier <= (p.breather ? Math.min(maxTier, 1) : maxTier) && (x.from === undefined || p.local >= x.from) && (!x.kingdoms || x.kingdoms.includes(p.kingdom)));
  const intro = PIECES.find((x) => x.from === p.local);
  const creaturePieces = pool.filter((x) => /walker|low|flyer|armored|gauntlet/i.test(x.name));
  const count = p.breather ? 4 + Math.floor(r() * 2) : 5 + Math.floor(p.d * 6) + Math.floor(r() * 3) + (p.challenge ? 2 : 0);
  const b = new LevelBuilder(k.ground, 8);
  b.shells(3, 3);
  let last = '';
  for (let i = 0; i < count; i++) {
    if (i > 0 && i % 3 === 0) { b.ground(4).checkpoint(1); }
    const src = p.challenge && i % 2 === 1 && creaturePieces.length ? creaturePieces : pool;
    let piece = i === 0 && intro ? intro : pick(r, src);
    for (let tries = 0; piece.name === last && tries < 4; tries++) piece = pick(r, src);
    last = piece.name;
    // early Aranya: a flag before every swing, so a missed grab costs only a short way back
    if (p.kingdom === 1 && p.local <= TEACH_FLAGS_UNTIL && i % 3 !== 0 && SWING_PIECES.has(piece.name)) b.ground(2).checkpoint(1);
    piece.make(b, k, r, p.d);
    if (p.breather && i % 2 === 1) b.ground(4).shells(0.5, 4);
  }
  if (p.challenge) {
    const tier = p.local === KINGDOM_SIZE ? 'kingdom' : p.local % 100 === 0 ? 'guardian' : 'mini';
    const [kind, bossName] = k.bosses[tier];
    // the very last level of the game: Kaalraksh, the biggest boss
    b.arena(kind, bossName, tier === 'kingdom' && k.kingdom === LAST_KINGDOM ? 'final' : tier);
  }
  const names = NAMES[p.kingdom - 1] ?? NAMES[0];
  const name = p.challenge ? k.bosses[p.local === KINGDOM_SIZE ? 'kingdom' : p.local % 100 === 0 ? 'guardian' : 'mini'][1] : names[(p.local * 7 + p.part) % names.length];
  return b.done({ id: level, kingdom: p.kingdom, name, breather: p.breather });
}

/** Makes a level and checks it, trying later seeds until the checker passes it. */
export function generateLevel(level: number, maxSkips = 12): { level: Level; skip: number } {
  for (let skip = 0; skip < maxSkips; skip++) {
    const lvl = build(level, seedFor(level, skip));
    if (solve(lvl, { maxNodes: CHECK_BUDGET }).ok) return { level: lvl, skip };
  }
  throw new Error(`level ${level}: no seed passed`);
}

/** Level `level` the fast way: the seed from the table, no checker. */
export function makeLevel(level: number): Level {
  const skip = SEED_SKIPS[level] ?? 0;
  if (skip < 0) return generateLevel(level).level;
  return build(level, seedFor(level, skip));
}

/** Today's daily level (India date, changes at 6 AM IST), the same for everyone. */
export function dailyLevel(dateKey: string): Level {
  const n = Number(dateKey.replace(/\D/g, '')) || 1;
  for (let t = 0; t < 8; t++) {
    const r = rng(n * 31 + t * 977);
    // a mid-kingdom level of Aranya with a daily seed
    const lvl = build(300 + Math.floor(r() * 400), n * 13 + t);
    lvl.id = 900000 + (n % 100000); lvl.name = 'Aaj ka Van';
    if (solve(lvl, { maxNodes: CHECK_BUDGET }).ok) return lvl;
  }
  const b = new LevelBuilder('jungle', 40); b.shells(4, 30);
  return b.done({ id: 900000, kingdom: 1, name: 'Aaj ka Van' });
}

/** This week's speed-run level: the same for everyone from Monday 6 AM IST to the next Monday. */
export function weeklyLevel(key: string): Level {
  const n = Number(key.replace(/\D/g, '')) || 1;
  for (let t = 0; t < 8; t++) {
    const r = rng(n * 17 + t * 1009);
    const lvl = build(201 + Math.floor(r() * 600), n * 7 + t);
    if (lvl.boss) continue; // speed runs have no boss arena
    lvl.id = 800000 + (n % 100000); lvl.name = 'Hafte ki Daud';
    if (solve(lvl, { maxNodes: CHECK_BUDGET }).ok) return lvl;
  }
  const b = new LevelBuilder('jungle', 60); b.shells(4, 40);
  return b.done({ id: 800000, kingdom: 1, name: 'Hafte ki Daud' });
}
/** This week's key: the Monday (India date) the week started on; weeks change at 6 AM IST on Monday. */
export function weekKey(now = new Date()): string {
  const ist = new Date(now.getTime() + 5.5 * 3600_000 - 6 * 3600_000);
  const day = (ist.getUTCDay() + 6) % 7; // Monday = 0
  const monday = new Date(ist.getTime() - day * 86400_000);
  return monday.toISOString().slice(0, 10);
}

export function dailyKey(now = new Date()): string {
  const ist = new Date(now.getTime() + 5.5 * 3600_000 - 6 * 3600_000);
  return ist.toISOString().slice(0, 10);
}
