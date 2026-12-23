/**
 * Awaaz Uchhal — the level maker.
 *
 * Every world has 80 hand-designed pieces (16 kinds × 5 sizes, see
 * worlds.ts). A level is a row of pieces picked with a seed made from the
 * level number, so level 3,737 is the same for everyone and nothing has to
 * be stored or downloaded.
 *
 * Inside each world: 10 parts of 100 levels. Difficulty rises slowly through
 * a part and a little from part to part; every 10th level is an easy
 * "breather"; every 100th is a chase. The first levels of a part always use
 * that part's new thing.
 *
 * Every level is checked by the level checker (solver.ts) before it is
 * played: if a pick ever can't be finished, the next seed is used. The tests
 * run the checker over every level of every world.
 */
import type { Level } from './engine';
import { LevelBuilder } from './build';
import { solve } from './solver';
import { TEMPLATES, worldDef, type Template, type WorldDef } from './worlds';
import { SEED_SKIPS } from './seedSkips';
import { FINAL_BOSS } from './skins';

export const WORLD_SIZE = 1000;
export const PART = 100;
/** Search budget of the level check done when a level is made (same on every phone, so the same level comes out). */
export const CHECK_BUDGET = 6000;

/** A small, fast seeded random (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type R = () => number;
const pick = <T,>(r: R, xs: T[]): T => xs[Math.floor(r() * xs.length) % xs.length];

export interface Piece { id: string; template: Template; tier: number; minPart: number }

/** The 80 pieces of a world. */
export function catalog(world: number): Piece[] {
  const def = worldDef(world);
  const out: Piece[] = [];
  for (const t of TEMPLATES) for (let tier = 0; tier < 5; tier++) {
    let minPart = def.intro[t];
    if (t === 'mover' && tier >= 3) minPart = Math.max(minPart, def.fastFrom);
    out.push({ id: `w${world}-${t}-${tier}`, template: t, tier, minPart });
  }
  return out;
}

/** Adds one piece to the level. Every piece starts and ends on flat ground at the same height. */
export function addPiece(b: LevelBuilder, p: Piece, def: WorldDef, r: R) {
  const T = b.top;
  const k = p.tier;
  switch (p.template) {
    case 'flat':
      b.ground(5 + k).shells(4 + k * 0.5, 3 + (k > 2 ? 1 : 0));
      break;
    case 'low': {
      const h = 0.5 + 0.15 * k;
      b.ground(3).ground(5).block(pick(r, def.low), 0.9, h, 3).arc(4.4, 3.2, h + 0.6, 4).ground(3);
      break;
    }
    case 'tall': {
      const h = 1.2 + 0.18 * k;
      b.ground(3).ground(6).block(pick(r, def.tall), 1.3, h, 3.5).arc(5.5, 4.5, h + 0.5, 5).ground(3);
      break;
    }
    case 'double': {
      const sp = 4.4 - 0.35 * k, h = 0.55 + 0.1 * k;
      b.ground(3).ground(3).block(pick(r, def.low), 0.8, h, 1.6).ground(sp).block(pick(r, def.low), 0.8, h, 1.6).shells(sp - 0.4, 2, 1, h + 1.2).ground(3);
      break;
    }
    case 'gap': {
      const g = 1.5 + 0.4 * k;
      b.ground(3).arc(0.6, g + 1.2, 1.2, 4).gap(g).ground(4);
      break;
    }
    case 'longgap': {
      const g = 3.6 + 0.6 * k;
      b.ground(3).arc(0.6, g + 1.2, 2.0, 6).gap(g).ground(4);
      break;
    }
    case 'step': {
      const up = 0.6 + 0.3 * k;
      b.ground(3).ground(4, T + up).shells(3.5, 3, 1, 0.5).ground(4, T);
      break;
    }
    case 'stairs': {
      const s = 0.55 + 0.08 * k, n = k >= 2 ? 3 : 2;
      b.ground(3);
      for (let i = 1; i <= n; i++) b.ground(2.6, T + i * s).shells(2, 1, 1, 0.5);
      b.arc(0.4, 2.4 + 0.3 * k, 1.0, 3).gap(1.4 + 0.3 * k).ground(4, T);
      break;
    }
    case 'planks': {
      const G = 7.5 + 0.9 * k;
      b.ground(3);
      if (k < 2) b.platform(G / 2 - 1.3, T + 1.1, 2.6, def.plank).shellAt(b.x + G / 2, T + 1.6);
      else { b.platform(G * 0.3 - 1.1, T + 1.1, 2.2, def.plank).platform(G * 0.68 - 1.1, T + 1.6 + 0.1 * k, 2.2, def.plank).shellAt(b.x + G * 0.3, T + 1.6).shellAt(b.x + G * 0.68, T + 2.2); }
      b.gap(G).ground(4);
      break;
    }
    case 'mover': {
      const fast = k >= 3;
      const skin = fast && def.mover[1] ? def.mover[1] : def.mover[0];
      b.ground(3);
      const startX = b.x;
      b.ground(14).mover(skin, 0.8, fast ? 0.9 : 0.8, 3, -(3 + 0.6 * k), 11, startX).shells(12, 4).ground(3);
      break;
    }
    case 'flyer': {
      b.ground(3);
      const startX = b.x;
      b.ground(10).flyer(pick(r, def.flyer), 4.5, 0.62, k >= 2 ? -(1.5 + 0.5 * k) : 0, 10, startX).shells(8, 3, 1.1, 1.8).ground(3);
      break;
    }
    case 'charpai': {
      b.ground(3).ground(7).charpai(5.5).block(def.wall, 0.9 + 0.2 * k, 2.6, 2.6).arc(5.8, 4.5, 3.2, 5).ground(4);
      break;
    }
    case 'swing': {
      const G = 9 + 0.5 * k;
      b.ground(3).platform(G / 2 - 1.5, T + 0.8, 3, def.plank, { ax: 1.6 + 0.2 * k, ay: 0, period: 3.2 - 0.2 * k, phase: 0 })
        .shellAt(b.x + G / 2, T + 1.5).gap(G).ground(4);
      break;
    }
    case 'lift': {
      b.ground(3).platform(0.2, T + 0.6, 2.2, def.plank, { ax: 0, ay: 1.5, period: 3.4 - 0.15 * k, phase: 0 })
        .shellAt(b.x + 1.3, T + 2.6).gap(2.6).ground(5, T + 3.0).shells(4, 3, 1, 0.5).ground(4, T);
      break;
    }
    case 'mud': {
      const len = 7 + k;
      b.ground(3).ground(len + 2).mud(len + 1, len).block(pick(r, def.low), 0.8, 0.55 + 0.08 * k, len / 2 + 1).shells(len, 3, 1.4, 1.5).ground(3);
      break;
    }
    case 'blockplank': {
      const G = 7 + 0.5 * k;
      b.ground(3);
      const px = b.x + G / 2 - 2.2;
      b.platform(G / 2 - 2.2, T + 1.0, 4.4, def.plank);
      b.hazards.push({ x: px + 1.8, y: T + 1.0, w: 0.8, h: 0.5 + 0.08 * k, skin: pick(r, def.low) });
      b.shellAt(px + 2.2, T + 2.4).gap(G).ground(4);
      break;
    }
  }
}

export interface LevelPlan { world: number; local: number; part: number; inPart: number; chase: boolean; breather: boolean; difficulty: number }

/** Where a level sits in its world and how hard it should be. */
export function planFor(level: number): LevelPlan {
  const world = Math.ceil(level / WORLD_SIZE);
  const local = level - (world - 1) * WORLD_SIZE;
  const part = Math.floor((local - 1) / PART);
  const inPart = ((local - 1) % PART) + 1;
  const chase = inPart === PART;
  const breather = !chase && inPart % 10 === 0;
  let d = 0.1 + 0.45 * (inPart / PART) + 0.035 * part + 0.04 * (world - 1);
  if (breather) d *= 0.45;
  if (chase) d = Math.min(d, 0.55);
  return { world, local, part, inPart, chase, breather, difficulty: Math.max(0.05, Math.min(1, d)) };
}

function build(level: number, seed: number): Level {
  const plan = planFor(level);
  const def = worldDef(plan.world);
  const r = rng(seed);
  const maxTier = Math.min(4, Math.floor(plan.difficulty * 5));
  const minTier = Math.max(0, maxTier - 2);
  const banned: Template[] = plan.chase ? ['mud', 'lift', 'swing'] : [];
  const pool = catalog(plan.world).filter((p) => p.minPart <= plan.part && p.tier >= minTier && p.tier <= maxTier && !banned.includes(p.template));
  const fresh = pool.filter((p) => def.intro[p.template] === plan.part || (p.template === 'mover' && p.tier >= 3 && def.fastFrom === plan.part));
  const boss = plan.chase && def.chasers[plan.part] === FINAL_BOSS;
  // the final boss run is longer than any other chase
  const count = boss ? 18 : plan.chase ? 9 + Math.round(plan.difficulty * 4) : 4 + Math.round(plan.difficulty * 7);
  const b = new LevelBuilder(def.ground);
  b.ground(8).shells(5, 3);
  let last: Template | null = null;
  for (let i = 0; i < count; i++) {
    if (i > 0 && i % 3 === 0) b.checkpoint(-1).ground(2);
    // the first levels of a part always show its new thing (twice in its very first level)
    let choice: Piece;
    if (plan.part > 0 && plan.inPart <= 10 && fresh.length && (i === 1 || (plan.inPart === 1 && i === 3))) choice = pick(r, fresh);
    else {
      let tries = 0;
      do { choice = pick(r, pool); tries++; } while (choice.template === last && tries < 4);
    }
    addPiece(b, choice, def, r);
    last = choice.template;
  }
  return b.done({
    id: level, world: plan.world, name: def.newThings[plan.part],
    ...(plan.chase ? { chase: { skin: def.chasers[plan.part] } } : {}),
    ...(plan.breather ? { breather: true } : {}),
  });
}

const seedFor = (level: number, t: number) => level * 7919 + 104729 * t + 17;

/**
 * Makes level `level` (overall number), checked by the level checker: tries
 * seeds in order until one passes. Used by the tests and the seed table;
 * the game itself uses makeLevel(), which is instant.
 */
export function generateLevel(level: number): { level: Level; seedTries: number } {
  for (let t = 0; t < 8; t++) {
    const lvl = build(level, seedFor(level, t));
    // a small search budget keeps this quick on any phone; a level that needs more search is skipped for the next seed
    if (solve(lvl, { maxNodes: CHECK_BUDGET }).ok) return { level: lvl, seedTries: t + 1 };
  }
  // never seen in the tests; a plain level so the game can't get stuck
  const b = new LevelBuilder(worldDef(planFor(level).world).ground);
  b.ground(30).shells(25, 12);
  return { level: b.done({ id: level, world: planFor(level).world, name: 'Seedhi Sadak' }), seedTries: 0 };
}

/**
 * Level `level` for the game: builds it straight from the seed the checker
 * picked (seedSkips.ts), so a level opens instantly even on a slow phone,
 * with no checker run. The tests check every level against the table.
 */
export function makeLevel(level: number): Level {
  const t = SEED_SKIPS[level] ?? 0;
  if (t < 0) return generateLevel(level).level;
  return build(level, seedFor(level, t));
}

/** Today's daily run (India date), the same for everyone. */
export function dailyLevel(dateKey: string, world = 1): Level {
  const n = Number(dateKey.replace(/\D/g, '')) || 1;
  const def = worldDef(world);
  for (let t = 0; t < 8; t++) {
    const r = rng(n * 31 + t * 977);
    const pool = catalog(world).filter((p) => p.tier <= 2 && p.template !== 'lift');
    const b = new LevelBuilder(def.ground);
    b.ground(8).shells(5, 3);
    for (let i = 0; i < 10; i++) { if (i > 0 && i % 3 === 0) b.checkpoint(-1).ground(2); addPiece(b, pick(r, pool), def, r); }
    const lvl = b.done({ id: 900000 + (n % 100000), world, name: 'Aaj ki Daud' });
    if (solve(lvl, { maxNodes: CHECK_BUDGET }).ok) return lvl;
  }
  const b = new LevelBuilder(def.ground); b.ground(40).shells(30, 15);
  return b.done({ id: 900000, world, name: 'Aaj ki Daud' });
}

/** Today's date in India as YYYY-MM-DD; the daily run changes at 6 AM IST. */
export function dailyKey(now = new Date()): string {
  const ist = new Date(now.getTime() + 5.5 * 3600_000 - 6 * 3600_000);
  return ist.toISOString().slice(0, 10);
}
