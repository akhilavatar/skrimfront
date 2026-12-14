/**
 * Kancha (goli / gotilu / kanche — glass marbles) engine: 10,000 levels of
 * pure game logic, with no React and no DOM.
 *
 * The game screen and the automated test player both use this code, so what
 * the test player proves about a level is exactly what a real player gets.
 * Physics runs in fixed ticks (60 per second) split into 8 small steps, so
 * a fast shot can never jump over a marble or a wall, the same shot always
 * does the same thing, and every phone plays at the same speed.
 *
 * Like real kancha you flick your striker goli, and you shoot the next shot
 * from wherever it stopped. Three classic ways to play, mixed through the
 * levels:
 * - CIRCLE (gol): knock every goli out of the circle drawn in the mud.
 * - PIT (gacchi): roll golis into the small hole (too fast and they skip
 *   over it).
 * - RAJA: knock the golden Raja goli out of the circle. If your striker
 *   touches another goli first, that is a foul and costs an extra shot.
 *
 * Difficulty rises level by level: more golis, spread further; stones (from
 * level 8), wooden planks (from 15), muddy puddles that slow golis (from 20)
 * and a moving danger crossing the ground — a cycle tyre, a hen or a cricket
 * ball (from 30) — fewer spare shots. Every 10th level is TOUGH (shot limit
 * set from what the test player needed), every 50th extra tough, levels
 * ending in 5 are a breather.
 */
import { toughBudget, EASED_LEVELS } from './toughBudgets';

export const MAX_LEVEL = 10_000;
export const W = 400;
export const H = 600;
/** Low walls around the ground: golis bounce back in. */
export const EDGE = 10;
export const R_TARGET = 11;
export const R_STRIKER = 13;
export const R_KING = 13.5;
export const CIRCLE = { x: 200, y: 232, r: 112 };
export const PIT = { x: 200, y: 232, r: 15 };
/** The shooting line (lakeer) the striker starts on. */
export const LINE_Y = 500;
export const MAX_SPEED = 1500;    // px/s at full power
export const MAX_PULL = 140;      // px of pull-back for full power
export const STEP = 1 / 60;
export const SUB = 8;
const STOP = 7;                   // px/s: slower than this = stopped
const PIT_CATCH_SPEED = 600;      // faster golis roll over the pit
const FRICTION = { a: 300, b: 1.6 };        // deceleration = a + b·v  (px/s²)
const PUDDLE = { a: 900, b: 4.0 };

// ---------------------------------------------------------------- random

/** Small fast seeded random (mulberry32). */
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

export type Mode = 'circle' | 'pit' | 'king';
export type DangerKind = 'tyre' | 'hen' | 'ball';
export interface Marble { id: number; x: number; y: number; vx: number; vy: number; r: number; kind: 'striker' | 'target' | 'king'; gone: boolean; colour: number }
export interface Stone { x: number; y: number; r: number }
export interface Block { x: number; y: number; w: number; h: number }
export interface Puddle { x: number; y: number; rx: number; ry: number }
export interface Danger { kind: DangerKind; y: number; x0: number; x1: number; r: number; speed: number; phase: number }

export interface LevelConfig {
  level: number; mode: Mode; tough: boolean; superTough: boolean; breather: boolean;
  /** number of target golis (raja mode: the others around the Raja) */
  targets: number;
  /** pit mode: how many golis must go in */
  need: number;
  shots: number;
  stones: number; blocks: number; puddles: number; dangers: number;
  /** how far apart the golis start (0 tight .. 1 spread out) */
  spread: number;
}

export interface Hit { x: number; y: number; power: number; kind: 'goli' | 'wall' | 'stone' | 'danger' | 'out' | 'pit' | 'foul' }
export interface State {
  cfg: LevelConfig;
  marbles: Marble[];
  stones: Stone[]; blocks: Block[]; puddles: Puddle[]; dangers: Danger[];
  /** ticks since the level started (dangers keep moving while you aim) */
  t: number;
  phase: 'aim' | 'roll' | 'won' | 'lost';
  shotsUsed: number;
  fouls: number;
  potted: number;
  outCount: number;
  score: number;
  /** what the striker touched first this shot (-1 nothing yet) */
  firstHit: number;
  /** golis scored in the current shot (combo bonus) */
  shotGain: number;
  /** effects since the last tick (the screen draws/vibrates, then clears) */
  hits: Hit[];
  cause?: 'shots';
}

// ---------------------------------------------------------------- levels

const EARLY: Mode[] = ['circle', 'circle', 'circle', 'circle', 'circle', 'pit', 'pit', 'circle', 'pit', 'circle', 'king', 'king', 'circle', 'pit', 'circle', 'king', 'pit', 'circle', 'king', 'circle'];

export function modeFor(level: number): Mode {
  if (level <= EARLY.length) return EARLY[level - 1];
  const r = (hash(level, 17) % 100) / 100;
  return r < 0.45 ? 'circle' : r < 0.75 ? 'pit' : 'king';
}

export function levelConfig(level: number): LevelConfig {
  const L = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  const t = Math.log10(L) / 4;                    // 0 → 1 over 10,000 levels
  const tough = L % 10 === 0, superTough = L % 50 === 0, breather = L % 10 === 5;
  const mode = modeFor(L);
  const boss = superTough ? 2 : tough ? 1 : 0;
  const r = rng(hash(L, 5));
  let targets = 0, need = 0;
  if (mode === 'circle') targets = Math.round(3 + t * 9) + boss * 2 - (breather ? 1 : 0);
  const eased = EASED_LEVELS.includes(L);
  if (mode === 'pit') { need = Math.round(2 + t * 3.5) + boss - (breather ? 1 : 0) - (eased ? 1 : 0); targets = need + 1 + (eased ? 1 : 0) + Math.round(t * 2); }
  if (mode === 'king') targets = Math.round(2 + t * 8) + boss * 2 - (breather ? 1 : 0);
  targets = Math.max(mode === 'pit' ? 3 : 2, Math.min(15, targets));
  need = Math.max(mode === 'pit' ? 2 : 0, Math.min(targets - 1, need));
  const stones = L < 8 ? 0 : Math.min(5, Math.floor(t * 4.5 + r() * 1.5) + boss) - (eased ? 2 : 0);
  const blocks = L < 15 ? 0 : Math.min(2, Math.floor(t * 2 + r() * 0.9 + boss * 0.5)) - (eased ? 1 : 0);
  const puddles = L < 20 ? 0 : r() < 0.3 + t * 0.4 ? 1 + (r() < t * 0.6 ? 1 : 0) : 0;
  const dangers = L < 30 || eased ? 0 : r() < 0.2 + t * 0.35 + boss * 0.3 ? 1 : 0;
  const spread = Math.min(1, 0.15 + t * 0.85 + boss * 0.1);
  // normal levels: a friendly number of spare shots; tough levels: what the test player needed + a margin
  let shots: number;
  if (mode === 'circle') shots = targets + 1 + Math.max(1, Math.round(4 - t * 3)) + (breather ? 2 : 0);
  else if (mode === 'pit') shots = Math.ceil(need * 2.6) + 3 + Math.max(2, Math.round(5 - t * 2.5)) + (breather ? 2 : 0);
  else shots = 6 + Math.round(targets * 0.45) + Math.max(1, Math.round(3 - t * 1.5)) + (breather ? 2 : 0);
  if (eased) shots += 4;
  if (tough) shots = toughBudget(L) || shots;
  return { level: L, mode, tough, superTough, breather, targets, need, shots, stones: Math.max(0, stones), blocks: Math.max(0, blocks), puddles, dangers, spread };
}

// ---------------------------------------------------------------- new game

const inBoard = (x: number, y: number, r: number) => x > EDGE + r && x < W - EDGE - r && y > EDGE + r && y < H - EDGE - r;

/** A level always has the same layout. `attempt` is unused for layout (kept for symmetry with other games). */
export function newGame(level: number, _attempt = 0): State {
  const cfg = levelConfig(level);
  const r = rng(hash(cfg.level, 99));
  const marbles: Marble[] = [];
  const free = (x: number, y: number, rad: number, gap = 4) =>
    marbles.every((m) => Math.hypot(m.x - x, m.y - y) >= m.r + rad + gap);
  const add = (x: number, y: number, kind: Marble['kind'], rad: number) =>
    marbles.push({ id: marbles.length, x, y, vx: 0, vy: 0, r: rad, kind, gone: false, colour: marbles.length % 8 });

  // striker on the shooting line
  add(200 + (r() - 0.5) * 80, LINE_Y, 'striker', R_STRIKER);

  if (cfg.mode === 'circle' || cfg.mode === 'king') {
    if (cfg.mode === 'king') add(CIRCLE.x + (r() - 0.5) * 30, CIRCLE.y + (r() - 0.5) * 30, 'king', R_KING);
    const maxR = (CIRCLE.r - R_TARGET - 8) * (0.45 + 0.55 * cfg.spread);
    const pattern = cfg.level <= 2 ? 0 : cfg.mode === 'king' && cfg.level > 12 ? 3 : Math.floor(r() * 4);
    let placed = 0, tries = 0;
    while (placed < cfg.targets && tries < 4000) {
      tries++;
      let x: number, y: number;
      const k = placed / Math.max(1, cfg.targets);
      if (pattern === 0 && tries < 200) { // a neat row (first levels) / cluster
        x = CIRCLE.x + (placed - (cfg.targets - 1) / 2) * 30; y = CIRCLE.y + (cfg.mode === 'king' ? 40 : 0);
      } else if (pattern === 1 && tries < 400) { // ring
        const a = k * Math.PI * 2 + r() * 0.2, d = maxR * (0.65 + r() * 0.3);
        x = CIRCLE.x + Math.cos(a) * d; y = CIRCLE.y + Math.sin(a) * d;
      } else if (cfg.mode === 'king' && placed < 3 + Math.floor(cfg.spread * 3) && tries < 1500) { // a few guards around the Raja (more later on), the rest scattered
        const kg = marbles[1], a = r() * Math.PI * 2, d = 30 + (1 - cfg.spread) * 10 + r() * (18 + 30 * (1 - cfg.spread));
        x = kg.x + Math.cos(a) * d; y = kg.y + Math.sin(a) * d;
      } else { // scattered
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * maxR;
        x = CIRCLE.x + Math.cos(a) * d; y = CIRCLE.y + Math.sin(a) * d;
      }
      const minFromKing = cfg.mode === 'king' ? 8 : 4;
      if (Math.hypot(x - CIRCLE.x, y - CIRCLE.y) > CIRCLE.r - R_TARGET - 6) continue;
      if (!free(x, y, R_TARGET, minFromKing)) continue;
      add(x, y, 'target', R_TARGET); placed++;
    }
  } else {
    // pit: golis around the hole, never in it
    let placed = 0, tries = 0;
    const maxD = 55 + cfg.spread * 90;
    while (placed < cfg.targets && tries < 4000) {
      tries++;
      const a = r() * Math.PI * 2, d = 45 + r() * maxD;
      const x = PIT.x + Math.cos(a) * d, y = PIT.y + Math.sin(a) * d;
      if (!inBoard(x, y, R_TARGET + 6) || y > LINE_Y - 70) continue;
      if (!free(x, y, R_TARGET, 6)) continue;
      add(x, y, 'target', R_TARGET); placed++;
    }
  }

  // stones, planks, puddles, dangers — never on top of golis, never on the line
  const stones: Stone[] = [], blocks: Block[] = [], puddles: Puddle[] = [], dangers: Danger[] = [];
  const clear = (x: number, y: number, rad: number) =>
    marbles.every((m) => Math.hypot(m.x - x, m.y - y) > m.r + rad + 14) &&
    stones.every((s) => Math.hypot(s.x - x, s.y - y) > s.r + rad + 24) &&
    Math.abs(y - LINE_Y) > rad + 26 && Math.hypot(x - PIT.x, y - PIT.y) > rad + 40;
  for (let i = 0, tries = 0; i < cfg.stones && tries < 500; tries++) {
    const rad = 12 + r() * 8;
    // stones sit around the play area: inside the circle edge zone or between the circle and the line
    const x = EDGE + 30 + r() * (W - 2 * EDGE - 60), y = 60 + r() * (LINE_Y - 110);
    if (cfg.mode !== 'pit' && Math.abs(Math.hypot(x - CIRCLE.x, y - CIRCLE.y) - CIRCLE.r) < rad + 4) continue; // not on the circle line
    if (!clear(x, y, rad)) continue;
    stones.push({ x, y, r: rad }); i++;
  }
  for (let i = 0, tries = 0; i < cfg.blocks && tries < 500; tries++) {
    const w = 60 + r() * 40, h = 14;
    const x = EDGE + 20 + r() * (W - 2 * EDGE - 40 - w), y = CIRCLE.y + CIRCLE.r + 25 + r() * (LINE_Y - 70 - (CIRCLE.y + CIRCLE.r + 25));
    const okM = marbles.every((m) => m.x < x - m.r - 12 || m.x > x + w + m.r + 12 || m.y < y - m.r - 12 || m.y > y + h + m.r + 12);
    const okB = blocks.every((b) => Math.abs(b.y - y) > 40 || x > b.x + b.w + 30 || x + w < b.x - 30);
    if (!okM || !okB) continue;
    blocks.push({ x, y, w, h }); i++;
  }
  for (let i = 0; i < cfg.puddles; i++) {
    puddles.push({ x: 70 + r() * (W - 140), y: 90 + r() * (LINE_Y - 160), rx: 34 + r() * 26, ry: 20 + r() * 16 });
  }
  for (let i = 0; i < cfg.dangers; i++) {
    const kinds: DangerKind[] = ['tyre', 'hen', 'ball'];
    const lo = cfg.mode === 'pit' ? PIT.y + 70 : CIRCLE.y + CIRCLE.r + 18, hi = LINE_Y - 45;
    dangers.push({
      kind: kinds[Math.floor(r() * 3)], y: lo + r() * Math.max(0, hi - lo), x0: EDGE + 22, x1: W - EDGE - 22, r: 17,
      speed: 60 + Math.log10(cfg.level) / 4 * 110 + (cfg.tough ? 20 : 0), phase: r(),
    });
  }
  return {
    cfg, marbles, stones, blocks, puddles, dangers, t: 0, phase: 'aim', shotsUsed: 0, fouls: 0, potted: 0, outCount: 0,
    score: 0, firstHit: -1, shotGain: 0, hits: [],
  };
}

export const striker = (s: State) => s.marbles[0];

/** Where a moving danger is at tick t (it walks back and forth along its lane). */
export function dangerPos(d: Danger, t: number) {
  const len = d.x1 - d.x0, period = (2 * len) / d.speed;
  const p = (((t * STEP) / period + d.phase) % 1 + 1) % 1;
  const x = p < 0.5 ? d.x0 + p * 2 * len : d.x1 - (p - 0.5) * 2 * len;
  return { x, y: d.y, vx: (p < 0.5 ? 1 : -1) * d.speed };
}

// ---------------------------------------------------------------- playing

/** Shoot: angle in radians (0 = right, -π/2 = up the screen), power 0..1. */
export function shoot(s: State, angle: number, power: number): boolean {
  if (s.phase !== 'aim' || s.shotsUsed >= s.cfg.shots) return false;
  const p = Math.max(0.05, Math.min(1, power));
  const st = striker(s);
  st.vx = Math.cos(angle) * MAX_SPEED * p; st.vy = Math.sin(angle) * MAX_SPEED * p;
  s.shotsUsed++; s.phase = 'roll'; s.firstHit = -1; s.shotGain = 0;
  return true;
}

/** Convert a pull-back (finger moved by dx,dy from where it touched) into a shot. */
export function pullToShot(dx: number, dy: number) {
  const len = Math.hypot(dx, dy);
  return { angle: Math.atan2(-dy, -dx), power: Math.min(1, len / MAX_PULL), len };
}

function inPuddle(s: State, x: number, y: number) {
  for (const p of s.puddles) { const a = (x - p.x) / p.rx, b = (y - p.y) / p.ry; if (a * a + b * b < 1) return true; }
  return false;
}

function collide(s: State, a: Marble, b: Marble) {
  const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, rr = a.r + b.r;
  if (d2 >= rr * rr || d2 === 0) return;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
  const ma = a.r * a.r, mb = b.r * b.r;
  // push apart
  const over = rr - d;
  a.x -= nx * over * (mb / (ma + mb)); a.y -= ny * over * (mb / (ma + mb));
  b.x += nx * over * (ma / (ma + mb)); b.y += ny * over * (ma / (ma + mb));
  const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rv >= 0) return;
  const j = (-(1 + 0.93) * rv) / (1 / ma + 1 / mb);
  a.vx -= (j / ma) * nx; a.vy -= (j / ma) * ny;
  b.vx += (j / mb) * nx; b.vy += (j / mb) * ny;
  if (a.kind === 'striker' && s.firstHit < 0) s.firstHit = b.id;
  if (b.kind === 'striker' && s.firstHit < 0) s.firstHit = a.id;
  if (-rv > 60) s.hits.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.min(1, -rv / 900), kind: 'goli' });
}

function bounceStatic(s: State, m: Marble, nx: number, ny: number, over: number, e: number, kind: Hit['kind'], ux = 0, uy = 0) {
  m.x += nx * over; m.y += ny * over;
  const rv = (m.vx - ux) * nx + (m.vy - uy) * ny;
  if (rv < 0) {
    m.vx -= (1 + e) * rv * nx; m.vy -= (1 + e) * rv * ny;
    if (-rv > 80) s.hits.push({ x: m.x - nx * m.r, y: m.y - ny * m.r, power: Math.min(1, -rv / 900), kind });
  }
}

/** One small physics step (h seconds). */
function step(s: State, h: number) {
  const ms = s.marbles;
  // move + friction
  for (const m of ms) {
    if (m.gone) continue;
    const v = Math.hypot(m.vx, m.vy);
    if (v === 0) continue;
    const f = inPuddle(s, m.x, m.y) ? PUDDLE : FRICTION;
    const nv = Math.max(0, v - (f.a + f.b * v) * h);
    if (nv < STOP) { m.vx = 0; m.vy = 0; continue; }
    m.vx *= nv / v; m.vy *= nv / v;
    m.x += m.vx * h; m.y += m.vy * h;
  }
  // golis hitting golis (only pairs where something moves)
  for (let i = 0; i < ms.length; i++) {
    const a = ms[i]; if (a.gone) continue;
    const am = a.vx !== 0 || a.vy !== 0;
    for (let j = i + 1; j < ms.length; j++) {
      const b = ms[j]; if (b.gone) continue;
      if (!am && b.vx === 0 && b.vy === 0) continue;
      collide(s, a, b);
    }
  }
  // walls, stones, planks, dangers
  for (const m of ms) {
    if (m.gone) continue;
    if (m.x < EDGE + m.r) bounceStatic(s, m, 1, 0, EDGE + m.r - m.x, 0.55, 'wall');
    if (m.x > W - EDGE - m.r) bounceStatic(s, m, -1, 0, m.x - (W - EDGE - m.r), 0.55, 'wall');
    if (m.y < EDGE + m.r) bounceStatic(s, m, 0, 1, EDGE + m.r - m.y, 0.55, 'wall');
    if (m.y > H - EDGE - m.r) bounceStatic(s, m, 0, -1, m.y - (H - EDGE - m.r), 0.55, 'wall');
    for (const st of s.stones) {
      const dx = m.x - st.x, dy = m.y - st.y, d = Math.hypot(dx, dy), rr = m.r + st.r;
      if (d < rr && d > 0) bounceStatic(s, m, dx / d, dy / d, rr - d, 0.6, 'stone');
    }
    for (const b of s.blocks) {
      const cx = Math.max(b.x, Math.min(m.x, b.x + b.w)), cy = Math.max(b.y, Math.min(m.y, b.y + b.h));
      const dx = m.x - cx, dy = m.y - cy, d = Math.hypot(dx, dy);
      if (d < m.r) {
        if (d > 0) bounceStatic(s, m, dx / d, dy / d, m.r - d, 0.55, 'stone');
        else bounceStatic(s, m, 0, m.y < b.y + b.h / 2 ? -1 : 1, m.r, 0.55, 'stone');
      }
    }
  }
}

function dangerStep(s: State, tt: number) {
  for (const d of s.dangers) {
    const p = dangerPos(d, tt);
    for (const m of s.marbles) {
      if (m.gone) continue;
      const dx = m.x - p.x, dy = m.y - p.y, dist = Math.hypot(dx, dy), rr = m.r + d.r;
      if (dist < rr && dist > 0) {
        bounceStatic(s, m, dx / dist, dy / dist, rr - dist, 0.85, 'danger', p.vx, 0);
        // the danger also gives the goli a little push along its way
        if (m.vx === 0 && m.vy === 0) m.vx = p.vx * 1.2;
      }
    }
  }
}

/** Remove golis that left the circle / fell in the pit; score them. */
function checkGoals(s: State) {
  for (const m of s.marbles) {
    if (m.gone) continue;
    if (s.cfg.mode === 'pit') {
      const d = Math.hypot(m.x - PIT.x, m.y - PIT.y);
      if (d < PIT.r && Math.hypot(m.vx, m.vy) < PIT_CATCH_SPEED) {
        if (m.kind === 'target') {
          m.gone = true; s.potted++; s.shotGain++;
          s.score += 150 + (s.shotGain - 1) * 75;
          s.hits.push({ x: PIT.x, y: PIT.y, power: 1, kind: 'pit' });
        } else if (m.kind === 'striker') {
          // your goli fell in: it comes back to the line
          m.x = 200; m.y = LINE_Y; m.vx = 0; m.vy = 0;
          s.hits.push({ x: PIT.x, y: PIT.y, power: 0.5, kind: 'foul' });
        }
      }
    } else if (m.kind !== 'striker') {
      if (s.cfg.mode === 'king' && m.kind !== 'king') continue;
      if (Math.hypot(m.x - CIRCLE.x, m.y - CIRCLE.y) > CIRCLE.r + 2) {
        m.gone = true; s.outCount++; s.shotGain++;
        s.score += (m.kind === 'king' ? 600 : 100) + (s.shotGain - 1) * 50;
        s.hits.push({ x: m.x, y: m.y, power: 1, kind: 'out' });
      }
    }
  }
}

export function goalReached(s: State) {
  if (s.cfg.mode === 'pit') return s.potted >= s.cfg.need;
  if (s.cfg.mode === 'king') return s.marbles.some((m) => m.kind === 'king' && m.gone);
  return s.marbles.every((m) => m.kind === 'striker' || m.gone);
}

const moving = (s: State) => s.marbles.some((m) => !m.gone && (m.vx !== 0 || m.vy !== 0));

/** Advance one tick (1/60 s). Dangers move in every phase; golis only while rolling. */
export function tick(s: State, sub = SUB) {
  if (s.phase === 'won' || s.phase === 'lost') return;
  const h = STEP / sub;
  for (let k = 0; k < sub; k++) {
    const tt = s.t + k / sub;
    if (s.dangers.length) dangerStep(s, tt);
    if (s.phase === 'roll' || moving(s)) { step(s, h); checkGoals(s); }
  }
  s.t++;
  if (s.phase === 'roll' && !moving(s)) settle(s);
  else if (s.phase === 'aim' && moving(s)) s.phase = 'roll'; // a danger pushed a goli
}

/** Everything stopped: next shot, win or lose. */
function settle(s: State) {
  const st = striker(s);
  if (s.cfg.mode === 'king' && s.firstHit >= 0 && s.marbles[s.firstHit].kind !== 'king' && !goalReached(s)) {
    s.fouls++; s.shotsUsed = Math.min(s.cfg.shots, s.shotsUsed + 1);
    s.hits.push({ x: st.x, y: st.y, power: 0.6, kind: 'foul' });
  }
  // a striker that stopped inside the circle goes back to the line (real kancha rule)
  if (s.cfg.mode !== 'pit' && Math.hypot(st.x - CIRCLE.x, st.y - CIRCLE.y) < CIRCLE.r + st.r) placeOnLine(s, st);
  if (goalReached(s)) {
    s.phase = 'won';
    s.score += (s.cfg.shots - s.shotsUsed) * 150 + (s.cfg.tough ? 300 : 0);
  } else if (s.shotsUsed >= s.cfg.shots) { s.phase = 'lost'; s.cause = 'shots'; }
  else s.phase = 'aim';
}

function placeOnLine(s: State, st: Marble) {
  let x = Math.max(EDGE + 30, Math.min(W - EDGE - 30, st.x));
  for (let i = 0; i < 40; i++) {
    const ok = s.marbles.every((m) => m === st || m.gone || Math.hypot(m.x - x, m.y - LINE_Y) > m.r + st.r + 2)
      && s.stones.every((o) => Math.hypot(o.x - x, o.y - LINE_Y) > o.r + st.r + 2);
    if (ok) break;
    x = 200 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * 18);
  }
  st.x = x; st.y = LINE_Y; st.vx = 0; st.vy = 0;
}

export function starsFor(s: State): number {
  if (s.phase !== 'won') return 0;
  const left = s.cfg.shots - s.shotsUsed;
  const spare = s.cfg.tough ? left / s.cfg.shots : left / Math.max(1, s.cfg.shots - (s.cfg.mode === 'circle' ? s.cfg.targets * 0.6 : s.cfg.mode === 'pit' ? s.cfg.need : 1));
  return spare >= 0.45 ? 3 : spare >= 0.2 ? 2 : 1;
}

/** How many golis are still to go (for the HUD). */
export function remaining(s: State) {
  if (s.cfg.mode === 'pit') return Math.max(0, s.cfg.need - s.potted);
  if (s.cfg.mode === 'king') return goalReached(s) ? 0 : 1;
  return s.marbles.filter((m) => m.kind === 'target' && !m.gone).length;
}

/** Run a shot to the end without drawing (test player). Returns ticks used. */
export function simulate(s: State, maxTicks = 900, sub = SUB) {
  let n = 0;
  while (s.phase === 'roll' && n < maxTicks) { tick(s, sub); s.hits.length = 0; n++; }
  return n;
}

export function cloneState(s: State): State {
  return {
    ...s, marbles: s.marbles.map((m) => ({ ...m })), hits: [],
    // static parts are shared (never changed)
    stones: s.stones, blocks: s.blocks, puddles: s.puddles, dangers: s.dangers,
  };
}
