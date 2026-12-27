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
import { seedSkip } from './seedSkips';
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

/**
 * How long a level is (round 3 of the improvements, December 2026). A level
 * is a row of stretches with a rest spot between each two. A piece takes
 * about 2.2 s at running speed, so:
 * - normal levels: 55 pieces at the start of a part up to 80 near its end
 *   (about 3 to 5 minutes with voice, 2 to 3 minutes for a clean touch run);
 * - world 1 levels 6 to 20 grow from 20 to 55 pieces, so new players learn first;
 * - breathers (every 10th level) are 70% as long, and easy;
 * - every 100th level is a long journey of 70 pieces with 2 chase stretches,
 *   and the final boss 90 pieces with 3.
 * The hand-made levels 1 to 5 stay short (levels.ts).
 */
export interface LengthPlan { pieces: number; stretches: number[]; chase: number[] }
export const PIECES_PER_STRETCH = 14;
export const REST_LEN = 12;
export function lengthFor(level: number): LengthPlan {
  const plan = planFor(level);
  const def = worldDef(plan.world);
  const boss = plan.chase && def.chasers[plan.part] === FINAL_BOSS;
  let pieces: number;
  if (plan.world === 1 && plan.local <= 20) pieces = Math.round(20 + ((Math.max(6, plan.local) - 6) * 35) / 14);
  else if (boss) pieces = 90;
  else if (plan.chase) pieces = 70;
  else { pieces = Math.round(55 + (25 * plan.inPart) / PART); if (plan.breather) pieces = Math.round(pieces * 0.7); }
  const n = Math.max(2, Math.min(6, Math.round(pieces / PIECES_PER_STRETCH)));
  const stretches = Array.from({ length: n }, (_, k) => Math.floor(pieces / n) + (k < pieces % n ? 1 : 0));
  const chase = !plan.chase ? [] : (boss ? [1, 3, 5] : [1, 3]).filter((k) => k < n);
  return { pieces, stretches, chase };
}

/** Adds stretch `k` of a level (its pieces only) to the builder. */
function addStretch(b: LevelBuilder, level: number, k: number, count: number, chase: boolean, seed: number) {
  const plan = planFor(level);
  const def = worldDef(plan.world);
  const r = rng(seed);
  const maxTier = Math.min(4, Math.floor(plan.difficulty * 5));
  const minTier = Math.max(0, maxTier - 2);
  const banned: Template[] = chase ? ['mud', 'lift', 'swing'] : [];
  const pool = catalog(plan.world).filter((p) => p.minPart <= plan.part && p.tier >= minTier && p.tier <= maxTier && !banned.includes(p.template));
  const fresh = pool.filter((p) => def.intro[p.template] === plan.part || (p.template === 'mover' && p.tier >= 3 && def.fastFrom === plan.part));
  let last: Template | null = null;
  for (let i = 0; i < count; i++) {
    if (i > 0 && i % 3 === 0) b.checkpoint(-1).ground(2);
    // the first levels of a part always show its new thing early (twice in its very first level)
    let choice: Piece;
    if (k === 0 && plan.part > 0 && plan.inPart <= 10 && fresh.length && (i === 1 || (plan.inPart === 1 && i === 3))) choice = pick(r, fresh);
    else {
      let tries = 0;
      do { choice = pick(r, pool); tries++; } while (choice.template === last && tries < 4);
    }
    addPiece(b, choice, def, r);
    last = choice.template;
  }
}

/** Seed tries per stretch; past this a plain stretch is used (never seen in the tests). */
export const SEED_TRIES = 8;
const seedFor = (level: number, k: number, t: number) => (level * 7919 + 104729 * t + 15485863 * k + 17) >>> 0;
function addPlain(b: LevelBuilder) { b.ground(30).shells(25, 12); }

/** Stretch `k` on its own (flat start, then its pieces): what the level checker checks. */
export function stretchLevel(level: number, k: number, t: number): Level {
  const plan = planFor(level);
  const def = worldDef(plan.world);
  const lp = lengthFor(level);
  const chase = lp.chase.includes(k);
  const b = new LevelBuilder(def.ground);
  b.ground(8);
  if (t >= SEED_TRIES) addPlain(b); else addStretch(b, level, k, lp.stretches[k], chase, seedFor(level, k, t));
  return b.done({ id: level * 10 + k, world: plan.world, name: 'stretch', ...(chase ? { chase: { skin: def.chasers[plan.part] } } : {}) });
}

/** Joins the stretches, with a rest spot between each two. `tries[k]` = which seed stretch k uses. */
function buildLevel(level: number, tries: number[]): Level {
  const plan = planFor(level);
  const def = worldDef(plan.world);
  const lp = lengthFor(level);
  const b = new LevelBuilder(def.ground);
  b.ground(8).shells(5, 3);
  lp.stretches.forEach((count, k) => {
    if (k > 0) b.rest(REST_LEN);
    const x0 = b.x;
    const chase = lp.chase.includes(k);
    const t = tries[k] ?? 0;
    if (t >= SEED_TRIES) addPlain(b); else addStretch(b, level, k, count, chase, seedFor(level, k, t));
    if (chase) b.chaseZone(x0);
  });
  return b.done({
    id: level, world: plan.world, name: def.newThings[plan.part],
    ...(plan.chase ? { chase: { skin: def.chasers[plan.part] } } : {}),
    ...(plan.breather ? { breather: true } : {}),
  });
}

/** Which seed each stretch of a level needs: the first one the level checker can finish. */
export function checkStretches(level: number): number[] {
  return lengthFor(level).stretches.map((_, k) => {
    for (let t = 0; t < SEED_TRIES; t++) if (solve(stretchLevel(level, k, t), { maxNodes: CHECK_BUDGET }).ok) return t;
    return SEED_TRIES;
  });
}

/**
 * Makes level `level` (overall number), every stretch checked by the level
 * checker. Used by the tests and the seed table; the game itself uses
 * makeLevel(), which is instant.
 */
export function generateLevel(level: number): { level: Level; tries: number[] } {
  const tries = checkStretches(level);
  return { level: buildLevel(level, tries), tries };
}

/**
 * Level `level` for the game: built straight from the seeds the checker
 * picked (seedSkips.ts), so a level opens instantly even on a slow phone,
 * with no checker run. The tests check every level against the table.
 */
export function makeLevel(level: number): Level {
  const n = lengthFor(level).stretches.length;
  return buildLevel(level, Array.from({ length: n }, (_, k) => seedSkip(level, k)));
}

/** Today's run (India date), the same for everyone: 4 easy stretches with rest spots (about 3 minutes). */
export function dailyLevel(dateKey: string, world = 1): Level {
  const n = Number(dateKey.replace(/\D/g, '')) || 1;
  const def = worldDef(world);
  const pool = catalog(world).filter((p) => p.tier <= 2 && p.template !== 'lift');
  const stretch = (b: LevelBuilder, k: number, t: number) => {
    const r = rng(n * 31 + t * 977 + k * 7907);
    for (let i = 0; i < 14; i++) { if (i > 0 && i % 3 === 0) b.checkpoint(-1).ground(2); addPiece(b, pick(r, pool), def, r); }
  };
  const tries = [0, 1, 2, 3].map((k) => {
    for (let t = 0; t < SEED_TRIES; t++) {
      const m = new LevelBuilder(def.ground); m.ground(8); stretch(m, k, t);
      if (solve(m.done({ id: 1, world, name: 'stretch' }), { maxNodes: CHECK_BUDGET }).ok) return t;
    }
    return SEED_TRIES;
  });
  const b = new LevelBuilder(def.ground);
  b.ground(8).shells(5, 3);
  tries.forEach((t, k) => { if (k > 0) b.rest(REST_LEN); if (t >= SEED_TRIES) addPlain(b); else stretch(b, k, t); });
  return b.done({ id: 900000 + (n % 100000), world, name: 'Aaj ki Daud' });
}

/** Stretches in a Lambi Daud run (about 15 minutes for a clean run: very few will see the end). */
export const ENDLESS_STRETCHES = 30;
/** Which world today's Lambi Daud runs through (it changes every day). */
export function endlessWorld(dateKey: string): number { return ((Number(dateKey.replace(/\D/g, '')) || 1) % 10) + 1; }

/**
 * Lambi Daud, today's endless run: the same course for everyone all day,
 * through one world (it changes daily), getting harder stretch by stretch,
 * with a rest spot after each. Every stretch is checked by the level checker.
 * The course is built a few stretches ahead of the hen while you play
 * (growEndless), so it opens at once.
 */
export interface EndlessRun { level: Level; built: number; key: number; b: LevelBuilder; date: string }
function endlessStretch(key: number, world: number, b: LevelBuilder, k: number, t: number) {
  const def = worldDef(world);
  const all = catalog(world).filter((p) => p.template !== 'lift');
  const d = Math.min(1, 0.15 + 0.06 * k);
  const maxTier = Math.min(4, Math.floor(d * 5)), minTier = Math.max(0, maxTier - 2);
  const pool = all.filter((p) => p.tier >= minTier && p.tier <= maxTier && p.minPart <= Math.min(9, Math.floor(k / 2)));
  const r = rng(key * 131 + k * 7907 + t * 977 + 3);
  for (let i = 0; i < 12; i++) { if (i > 0 && i % 3 === 0) b.checkpoint(-1).ground(2); addPiece(b, pick(r, pool.length ? pool : all), def, r); }
}
/** Which seed stretch `k` of today's run uses: the first one the level checker can finish. (Slow: run it in endlessWorker.ts.) */
export function endlessTryFor(dateKey: string, k: number): number {
  const key = Number(dateKey.replace(/\D/g, '')) || 1;
  const world = endlessWorld(dateKey);
  const def = worldDef(world);
  for (let t = 0; t < SEED_TRIES; t++) {
    const m = new LevelBuilder(def.ground); m.ground(8); endlessStretch(key, world, m, k, t);
    if (solve(m.done({ id: 1, world, name: 'stretch' }), { maxNodes: CHECK_BUDGET }).ok) return t;
  }
  return SEED_TRIES;
}
export function startEndless(dateKey: string, ahead = 2): EndlessRun {
  const key = Number(dateKey.replace(/\D/g, '')) || 1;
  const world = endlessWorld(dateKey);
  const def = worldDef(world);
  const b = new LevelBuilder(def.ground);
  b.ground(8).shells(5, 3);
  // the level shares the builder's lists, so stretches added later show up in it
  const level: Level = {
    id: 800000 + (key % 100000), world, name: 'Lambi Daud', start: { x: 1, y: 0 }, finish: Number.MAX_SAFE_INTEGER,
    solids: b.solids, hazards: b.hazards, kaudi: b.kaudi, checkpoints: b.checkpoints, zones: b.zones, rests: b.rests, endless: true,
  };
  const run: EndlessRun = { level, built: 0, key, b, date: dateKey };
  for (let i = 0; i < ahead; i++) growEndless(run);
  return run;
}
/**
 * Adds the next stretch (and the rest spot after it). Pass the game state to
 * keep its lists the same length as the level's. Returns false when the whole
 * course is built; the finish is then at the end of the last rest spot.
 */
export function growEndless(run: EndlessRun, s?: { collected: boolean[]; moverStart: (number | null)[] }, knownTry?: number): boolean {
  if (run.built >= ENDLESS_STRETCHES) return false;
  const k = run.built;
  const t = knownTry ?? endlessTryFor(run.date, k);
  if (t >= SEED_TRIES) addPlain(run.b); else endlessStretch(run.key, run.level.world, run.b, k, t);
  run.b.rest(REST_LEN);
  run.built += 1;
  if (run.built >= ENDLESS_STRETCHES) { run.b.ground(6); run.level.finish = run.b.x - 3; }
  if (s) {
    while (s.collected.length < run.level.kaudi.length) s.collected.push(false);
    while (s.moverStart.length < run.level.hazards.length) s.moverStart.push(null);
  }
  return true;
}
/** Where the built course ends (the hen must not get there before the next stretch is added). */
export const endlessEnd = (run: EndlessRun) => run.b.x;

/** Today's date in India as YYYY-MM-DD; the daily run changes at 6 AM IST. */
export function dailyKey(now = new Date()): string {
  const ist = new Date(now.getTime() + 5.5 * 3600_000 - 6 * 3600_000);
  return ist.toISOString().slice(0, 10);
}
