/**
 * Gilli Danda engine: 10,000 levels of pure game logic, with no React and no
 * DOM. The game screen and the automated test player both use this code, so
 * what the test player proves about a level is exactly what a player gets.
 *
 * Played like real gilli danda: the gilli (a short stick sharpened at both
 * ends) lies over a small pit.
 * 1. AIM: a power meter swings; tap to choose your power — the danda flicks
 *    the gilli's tip and it jumps up out of the pit.
 * 2. STRIKE: while it is in the air, tap again. The timing needle follows
 *    the gilli: hitting near the top of its jump is PERFECT; early hits fly
 *    low and flat, late hits fly high. Too early/late = a miss.
 * The gilli then really flies — gravity, air drag and wind — and bounces and
 * rolls when it lands. The distance is where it actually stops, counted in
 * danda lengths (1 danda = 2 m). Trees, walls, carts and buffaloes block it;
 * puddles stop it rolling; fielders run to catch it (a catch scores 0).
 *
 * Level goals: TOTAL (add up the distance of your hits), LONGEST (one hit
 * past the mark) or ZONE (make the gilli stop inside the gold zone). Every
 * 10th level is tough, every 50th extra tough, levels ending in 5 are a
 * breather. Physics runs in fixed ticks (60 per second, 4 small steps each),
 * so every phone plays the same.
 */
import { EASED_LEVELS } from './levelFixes';
const EASED = new Set(EASED_LEVELS);

export const MAX_LEVEL = 10_000;
export const DANDA = 2;            // metres per danda length
export const STEP = 1 / 60;
const SUB = 4;
const G = 9.8;
const DRAG = 0.012;                // per metre (quadratic drag)
const PIT_X = 0.4;                 // where the gilli sits (m)
const POP_PEAK = 1.5;              // how high the pop goes (m)

// ---------------------------------------------------------------- random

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
export function hash(...n: number[]) {
  let h = 2166136261;
  for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; }
  return h >>> 0;
}

// ---------------------------------------------------------------- types

export type Goal = 'total' | 'longest' | 'zone';
export type ObstacleKind = 'tree' | 'wall' | 'cart' | 'buffalo';
export interface Obstacle { kind: ObstacleKind; x: number; w: number; h: number }
export interface Fielder { x: number; speed: number; reach: number; range: number }
export interface Puddle { x: number; w: number }
export type Rating = 'PERFECT' | 'GOOD' | 'OK' | 'MISS';

export interface LevelConfig {
  level: number; goal: Goal; tough: boolean; superTough: boolean; breather: boolean;
  hits: number;
  /** total/longest: metres to reach; zone: the zone [zoneFrom, zoneTo] */
  target: number; zoneFrom: number; zoneTo: number;
  /** wind for each hit (m/s², + = tailwind) */
  winds: number[];
  obstacles: Obstacle[]; fielders: Fielder[]; puddles: Puddle[];
  /** ticks for the power meter to go 0→1→0, and for the pop (whole jump) */
  meterTicks: number; popTicks: number;
}

export interface HitResult { distance: number; rating: Rating; caught: boolean; blocked: boolean; inZone: boolean }
export interface Effect { kind: 'pop' | 'strike' | 'land' | 'bounce' | 'block' | 'catch' | 'zone' | 'miss'; x: number; y: number; rating?: Rating }

export interface State {
  cfg: LevelConfig;
  phase: 'aim' | 'pop' | 'fly' | 'done' | 'won' | 'lost';
  t: number;
  /** tick the current phase started */
  phaseT: number;
  hit: number;                 // index of the current hit
  power: number;               // locked power for this hit
  gilli: { x: number; y: number; vx: number; vy: number; spin: number; landed: boolean };
  rating: Rating | null;
  /** the fielder running for the catch (index) and where they are */
  runner: { i: number; x: number } | null;
  results: HitResult[];
  score: number;
  /** ticks left to show the result of a hit before the next one */
  pause: number;
  effects: Effect[];
  /** per-hit flags: the gilli touched the ground / hit something; where the fielder runs */
  touched: boolean; blockedHit: boolean; runnerTarget: number;
}

// ---------------------------------------------------------------- levels

const EARLY: Goal[] = ['longest', 'longest', 'total', 'total', 'longest', 'zone', 'total', 'zone', 'longest', 'total', 'total', 'zone', 'longest', 'total', 'zone', 'longest', 'total', 'zone', 'total', 'longest'];
export function goalFor(level: number): Goal {
  if (level <= EARLY.length) return EARLY[level - 1];
  const r = (hash(level, 23) % 100) / 100;
  return r < 0.4 ? 'total' : r < 0.65 ? 'longest' : 'zone';
}

export function levelConfig(level: number): LevelConfig {
  const L = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  const t = Math.log10(L) / 4;
  const tough = L % 10 === 0, superTough = L % 50 === 0, breather = L % 10 === 5;
  const eased = EASED.has(L);
  const boss = superTough ? 2 : tough ? 1 : 0;
  const goal = goalFor(L);
  const r = rng(hash(L, 31));
  const k = Math.min(1, t + boss * 0.08 - (breather ? 0.08 : 0) - (eased ? 0.12 : 0)); // difficulty 0..1
  const hits = 3 + (breather ? 1 : 0) + (eased ? 1 : 0);
  // targets (metres) — a careful player (not a perfect one) can reach them
  let target = 0, zoneFrom = 0, zoneTo = 0;
  if (goal === 'longest') target = Math.round(22 + k * 28);
  if (goal === 'total') target = Math.round((20 + k * 24) * hits * 0.85);
  if (goal === 'zone') {
    const w = Math.max(5, 12 - k * 7);
    let c = 18 + r() * (18 + k * 26);
    if (eased) c = Math.min(c, 42); // eased levels keep the zone within easy reach
    zoneFrom = Math.round(c); zoneTo = Math.round(c + w);
  }
  const windMax = L < 5 ? 0 : (0.6 + k * 2.6) * (eased ? 0.5 : 1);
  const winds = Array.from({ length: hits }, () => Math.round((r() * 2 - 1) * windMax * 10) / 10);
  // obstacles stand between 14 m and 80 m; never inside a gold zone
  const obstacles: Obstacle[] = [];
  const nObs = L < 8 || eased ? 0 : Math.min(2 + (superTough ? 1 : 0), Math.floor(k * 2.2 + r() * 1.1) + (boss ? 1 : 0));
  const kinds: ObstacleKind[] = ['tree', 'wall', 'cart', 'buffalo'];
  for (let i = 0, tries = 0; i < nObs && tries < 50; tries++) {
    const kind = kinds[Math.floor(r() * 4)];
    const h = kind === 'tree' ? 4 + r() * 2 : kind === 'wall' ? 2 + r() * 1.5 : kind === 'cart' ? 1.8 : 1.6;
    const w = kind === 'tree' ? 0.8 : kind === 'wall' ? 0.6 : kind === 'cart' ? 2.4 : 2.6;
    const x = 14 + r() * 62;
    if (obstacles.some((o) => Math.abs(o.x - x) < 8)) continue;
    if (goal === 'zone' && x + w > zoneFrom - 2 && x < zoneTo + 2) continue;
    obstacles.push({ kind, x, w, h }); i++;
  }
  const fielders: Fielder[] = [];
  const nF = L < 12 || eased ? 0 : Math.min(2 + (superTough ? 1 : 0), Math.floor(k * 2.2 + r() * 0.9) + (boss ? 1 : 0));
  for (let i = 0, tries = 0; i < nF && tries < 40; tries++) {
    const x = 18 + i * 16 + r() * 10;
    if (goal === 'zone' && x > zoneFrom - 9 && x < zoneTo + 9) continue; // the gold zone is always reachable
    fielders.push({ x, speed: 2.5 + k * 2, reach: 1.3, range: 4 + k * 4 }); i++;
  }
  const pd: Puddle[] = L < 20 ? [] : r() < 0.35 + k * 0.3 ? [{ x: 20 + r() * 40, w: 3 + r() * 4 }] : [];
  const puddles = eased ? [] : pd; // eased levels: no puddle
  const meterTicks = Math.round(120 - k * 50);
  const popTicks = Math.round(72 - k * 22);
  return { level: L, goal, tough, superTough, breather, hits, target, zoneFrom, zoneTo, winds, obstacles, fielders, puddles, meterTicks, popTicks };
}

// ---------------------------------------------------------------- game

export function newGame(level: number): State {
  const cfg = levelConfig(level);
  return {
    cfg, phase: 'aim', t: 0, phaseT: 0, hit: 0, power: 0,
    gilli: { x: PIT_X, y: 0, vx: 0, vy: 0, spin: 0, landed: true },
    rating: null, runner: null, results: [], score: 0, pause: 0, effects: [],
    touched: false, blockedHit: false, runnerTarget: 0,
  };
}

/** Power meter value right now (0..1, swinging up and down). */
export function meterAt(s: State) {
  const p = ((s.t - s.phaseT) % s.cfg.meterTicks) / s.cfg.meterTicks;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}
/** Timing needle right now (0 → 1 while the gilli is in its pop). */
export function needleAt(s: State) { return Math.min(1, (s.t - s.phaseT) / s.cfg.popTicks); }
export function ratingFor(u: number): Rating {
  const d = Math.abs(u - 0.5);
  return d <= 0.06 ? 'PERFECT' : d <= 0.17 ? 'GOOD' : d <= 0.34 ? 'OK' : 'MISS';
}

/** Tap: in AIM it locks the power and pops the gilli; in POP it strikes. */
export function tap(s: State) {
  if (s.phase === 'aim' && s.pause === 0) pop(s, meterAt(s));
  else if (s.phase === 'pop') strike(s, needleAt(s));
}

export function pop(s: State, power: number) {
  s.power = Math.max(0, Math.min(1, power)); s.phase = 'pop'; s.phaseT = s.t; s.rating = null;
  s.effects.push({ kind: 'pop', x: PIT_X, y: 0 });
}

/** Strike at needle position u (0..1 of the pop). */
export function strike(s: State, u: number) {
  if (s.phase !== 'pop') return;
  const rating = ratingFor(u);
  s.rating = rating;
  const g = s.gilli;
  g.x = PIT_X; g.y = popHeight(u);
  if (rating === 'MISS') { endHit(s, { distance: 0, rating, caught: false, blocked: false, inZone: false }); s.effects.push({ kind: 'miss', x: g.x, y: g.y }); return; }
  const q = rating === 'PERFECT' ? 1.05 : rating === 'GOOD' ? 0.93 : 0.76;
  const v = (13 + 17 * s.power) * q;
  const ang = ((38 + (u - 0.5) * 50) * Math.PI) / 180;
  g.vx = v * Math.cos(ang); g.vy = v * Math.sin(ang); g.spin = 18 + v; g.landed = false;
  s.phase = 'fly'; s.phaseT = s.t; s.runner = null; s.touched = false; s.blockedHit = false;
  s.effects.push({ kind: 'strike', x: g.x, y: g.y, rating });
}

export const popHeight = (u: number) => Math.max(0, 4 * POP_PEAK * u * (1 - u));

/** Where the gilli would first touch the ground and how long it takes (for fielders). */
function landingFrom(x: number, y: number, vx: number, vy: number, wind: number) {
  let t = 0;
  const h = 1 / 120;
  while (t < 12) {
    const v = Math.hypot(vx, vy);
    vx += (wind - DRAG * v * vx) * h; vy += (-G - DRAG * v * vy) * h;
    x += vx * h; y += vy * h; t += h;
    if (y <= 0) break;
  }
  return { x, t };
}

function step(s: State, h: number) {
  const g = s.gilli, cfg = s.cfg, wind = cfg.winds[s.hit] ?? 0;
  if (!g.landed) {
    const v = Math.hypot(g.vx, g.vy);
    g.vx += (wind - DRAG * v * g.vx) * h; g.vy += (-G - DRAG * v * g.vy) * h;
    g.x += g.vx * h; g.y += g.vy * h; g.spin *= 0.999;
    // obstacles
    for (const o of cfg.obstacles) {
      if (g.x > o.x && g.x < o.x + o.w && g.y < o.h && g.vx > 0) {
        g.x = o.x - 0.05; g.vx = -Math.abs(g.vx) * 0.15; g.vy = Math.min(g.vy, 0) * 0.3;
        s.effects.push({ kind: 'block', x: g.x, y: g.y }); s.blockedHit = true;
      }
    }
    if (g.y <= 0) {
      g.y = 0;
      // first touch: can a fielder catch it?
      if (!s.touched) {
        s.touched = true;
        if (s.runner && Math.abs(s.runner.x - g.x) <= cfg.fielders[s.runner.i].reach) {
          s.effects.push({ kind: 'catch', x: g.x, y: 0 });
          endHit(s, { distance: 0, rating: s.rating!, caught: true, blocked: s.blockedHit, inZone: false });
          return;
        }
      }
      const inPuddle = cfg.puddles.some((p) => g.x > p.x && g.x < p.x + p.w);
      if (Math.abs(g.vy) > 2.5 && !inPuddle) { g.vy = -g.vy * 0.32; g.vx *= 0.55; s.effects.push({ kind: 'bounce', x: g.x, y: 0 }); }
      else { g.vy = 0; g.landed = true; g.vx *= inPuddle ? 0.1 : 0.6; s.effects.push({ kind: 'land', x: g.x, y: 0 }); }
    }
  } else {
    // rolling / sliding on the ground
    const inPuddle = cfg.puddles.some((p) => g.x > p.x && g.x < p.x + p.w);
    const dec = inPuddle ? 25 : 6.5;
    const sp = Math.abs(g.vx);
    const ns = Math.max(0, sp - dec * h);
    g.vx = Math.sign(g.vx) * ns; g.x += g.vx * h;
    for (const o of cfg.obstacles) if (g.x > o.x && g.x < o.x + o.w && g.vx > 0) { g.x = o.x - 0.05; g.vx = 0; }
    if (ns === 0) {
      const d = Math.max(0, g.x - PIT_X);
      const inZone = cfg.goal === 'zone' && g.x >= cfg.zoneFrom && g.x <= cfg.zoneTo;
      if (inZone) s.effects.push({ kind: 'zone', x: g.x, y: 0 });
      endHit(s, { distance: d, rating: s.rating!, caught: false, blocked: s.blockedHit, inZone });
    }
  }
}

function moveRunner(s: State) {
  // the nearest fielder runs to where the gilli will come down (after a short reaction)
  const cfg = s.cfg; if (!cfg.fielders.length || s.gilli.landed) return;
  const g = s.gilli, wind = cfg.winds[s.hit] ?? 0;
  if (!s.runner) {
    const land = landingFrom(g.x, g.y, g.vx, g.vy, wind);
    let best = -1, bd = 1e9;
    cfg.fielders.forEach((f, i) => { const d = Math.abs(f.x - land.x); if (d < bd) { bd = d; best = i; } });
    s.runner = { i: best, x: cfg.fielders[best].x };
    const fb = cfg.fielders[best];
    s.runnerTarget = Math.max(fb.x - fb.range, Math.min(fb.x + fb.range, land.x)); // a fielder only runs so far
  }
  const f = cfg.fielders[s.runner.i];
  if (s.t - s.phaseT > 20) { const dx = s.runnerTarget - s.runner.x; s.runner.x += Math.sign(dx) * Math.min(Math.abs(dx), f.speed * STEP); }
}

function endHit(s: State, r: HitResult) {
  s.results[s.hit] = r;
  s.score += Math.round(r.distance * 10) + (r.rating === 'PERFECT' ? 50 : 0) + (r.inZone ? 300 : 0);
  s.phase = 'done'; s.pause = 70; s.phaseT = s.t;
}

export function goalProgress(s: State): number {
  const c = s.cfg, ds = s.results.map((r) => r.distance);
  if (c.goal === 'total') return ds.reduce((a, b) => a + b, 0);
  if (c.goal === 'longest') return ds.length ? Math.max(...ds) : 0;
  return s.results.some((r) => r.inZone) ? 1 : 0;
}
export function goalReached(s: State) {
  const c = s.cfg;
  return c.goal === 'zone' ? goalProgress(s) >= 1 : goalProgress(s) >= c.target;
}

/** Advance one tick (1/60 s). */
export function tick(s: State) {
  if (s.phase === 'won' || s.phase === 'lost') return;
  s.t++;
  if (s.phase === 'pop' && needleAt(s) >= 1) { strike(s, 1); return; } // never struck: a miss
  if (s.phase === 'fly') {
    moveRunner(s);
    for (let k = 0; k < SUB && s.phase === 'fly'; k++) step(s, STEP / SUB);
    if (s.phase === 'fly' && s.t - s.phaseT > 60 * 20) { const g = s.gilli; endHit(s, { distance: Math.max(0, g.x - PIT_X), rating: s.rating!, caught: false, blocked: false, inZone: false }); }
    return;
  }
  if (s.phase === 'done') {
    if (--s.pause > 0) return;
    if (goalReached(s)) {
      s.phase = 'won';
      s.score += (s.cfg.hits - s.results.length) * 200 + (s.cfg.tough ? 300 : 0);
      return;
    }
    if (s.results.length >= s.cfg.hits) { s.phase = 'lost'; return; }
    s.hit++; s.phase = 'aim'; s.phaseT = s.t; s.runner = null;
    s.gilli = { x: PIT_X, y: 0, vx: 0, vy: 0, spin: 0, landed: true };
  }
}

export function starsFor(s: State): number {
  if (s.phase !== 'won') return 0;
  const left = s.cfg.hits - s.results.length;
  const c = s.cfg;
  const over = c.goal === 'zone' ? 1 : goalProgress(s) / c.target;
  if (left >= 2 || (left >= 1 && over >= 1.15)) return 3;
  if (left >= 1 || over >= 1.12) return 2;
  return 1;
}

/** One whole hit without drawing (test player): power, needle position. */
export function playHit(s: State, power: number, u: number) {
  if (s.phase !== 'aim') return;
  pop(s, power);
  const strikeTick = Math.max(0, Math.round(u * s.cfg.popTicks));
  s.t += Math.min(strikeTick, s.cfg.popTicks);
  strike(s, Math.min(1, (s.t - s.phaseT) / s.cfg.popTicks));
  let guard = 0;
  while ((s.phase as State['phase']) === 'fly' && guard++ < 3000) tick(s);
  s.effects.length = 0;
}

/** Skip the pause after a hit (test player). */
export function nextHit(s: State) {
  while (s.phase === 'done') tick(s);
  s.effects.length = 0;
}

export function cloneState(s: State): State {
  return { ...s, gilli: { ...s.gilli }, runner: s.runner ? { ...s.runner } : null, results: [...s.results], effects: [] };
}
