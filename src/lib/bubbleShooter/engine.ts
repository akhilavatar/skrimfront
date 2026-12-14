/**
 * Bubble Shooter engine — 10,000 levels, pure logic (no React, no DOM).
 *
 * Used by BOTH the game screen and the automated test player, so what the
 * test player proves about a level is exactly what a real player gets.
 *
 * - Every level is generated from its number (seeded random), so level 537
 *   is always the same board for everyone.
 * - Difficulty rises level by level: more colours (3 → 6), more rows
 *   (5 → 12), the ceiling pushes down after fewer missed shots, stone
 *   blockers (from 20), harder shapes, colours less clumped together, and
 *   special bubbles: 💣 bomb (from 8: a shot touching it blows up everything
 *   around it, stones too), 🌈 rainbow (from 15: matches any colour),
 *   🧊 ice (from 30: an iced bubble needs 2 pops). Every 10th level is a TOUGH level
 *   (more rows, faster drops, mixed colours, more stones and a limited
 *   number of shots — tuned so even a perfect aimer often fails the first
 *   try); every 50th is extra tough. Levels ending in 5 are a breather.
 * - Shots: a shot travels in a straight line, bounces off the side walls,
 *   and sticks next to the first bubble it touches (or the ceiling).
 *   3+ of the same colour pop; anything no longer hanging from the
 *   ceiling falls. Stones never pop — they only fall.
 * - Missed shots (nothing popped) count up; after `dropEvery` misses the
 *   whole board moves down one row. Reaching the danger line = game over.
 * - Win = every coloured bubble is gone (leftover stones, bombs and
 *   rainbows crumble).
 */

import { EASED_LEVELS, toughBudget } from './toughBudgets';

export const MAX_LEVEL = 10_000;
export const COLS = 9;
export const R = 22;
export const ROW_H = R * 1.72;
export const W = COLS * R * 2 + R; // 418
export const H = 670;
/** A bubble resting on this row (or lower) = game over. */
export const LOSE_ROW = 15;
export const MAX_ROWS = 19;
export const SHOOTER = { x: W / 2, y: H - 44 };
export const MIN_ANGLE = -1.40; // radians from straight up (about ±80°)
export const MAX_ANGLE = 1.40;

export const EMPTY = -1;
export const STONE = 9;
export const BOMB = 10;
export const RAINBOW = 11;
/** An iced bubble of colour c is stored as ICE + c; it needs 2 pops. */
export const ICE = 20;
export const isColoured = (v: number) => (v >= 0 && v < 6) || (v >= ICE && v < ICE + 6);
/** The colour of a (possibly iced) bubble, or -1. */
export const colourOf = (v: number) => (v >= 0 && v < 6 ? v : v >= ICE && v < ICE + 6 ? v - ICE : -1);
const matches = (v: number, colour: number) => v === RAINBOW || colourOf(v) === colour;
/** Colour + a symbol, so colour-blind players can tell bubbles apart. */
export const PALETTE = [
  { color: '#FF4444', symbol: '●' },
  { color: '#4488FF', symbol: '■' },
  { color: '#44CC44', symbol: '▲' },
  { color: '#FFCC00', symbol: '★' },
  { color: '#FF44CC', symbol: '♥' },
  { color: '#44CCCC', symbol: '◆' },
];

// ---------------------------------------------------------------- random

/** Small fast seeded random (mulberry32). Same seed → same numbers. */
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
const hash = (...n: number[]) => n.reduce((h, x) => Math.imul(h ^ (x >>> 0), 2654435761) >>> 0, 2166136261);

// ---------------------------------------------------------------- level design

export type Shape = 'full' | 'pyramid' | 'vee' | 'columns' | 'checker' | 'diamond' | 'zigzag' | 'island';
export interface LevelConfig {
  level: number;
  colors: number;      // 3..6
  rows: number;        // starting rows
  dropEvery: number;   // missed shots before the board moves down
  cluster: number;     // chance a bubble copies a neighbour's colour (higher = easier)
  stones: number;      // share of stone blockers
  shape: Shape;
  /** every 10th level */
  boss: boolean;
  /** every 50th level */
  superBoss: boolean;
  breather: boolean;
  /** shots allowed on this level; 0 = no limit */
  shotLimit: number;
  /** special bubbles placed on the starting board */
  bombs: number;
  rainbows: number;
  /** share of coloured bubbles that start iced */
  ice: number;
}

/** Only for re-measuring the limits with the test player (play tough levels with no limit). */
export const TOUGH_LIMITS_OFF = { off: false };

const SHAPES: Shape[] = ['full', 'pyramid', 'vee', 'columns', 'checker', 'diamond', 'zigzag', 'island'];

export function levelConfig(levelIn: number): LevelConfig {
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(levelIn)));
  const t = Math.log10(level) / 4; // 0 at level 1 → 1 at level 10,000
  const boss = level % 10 === 0;
  const superBoss = level % 50 === 0;
  const breather = level % 10 === 5;
  const colors = level <= 2 ? 3 : level <= 10 ? 4 : level <= 60 ? 5 : 6;
  let rows = level <= 2 ? 5 : level <= 10 ? (level < 6 ? 6 : 7) : Math.round(7.5 + t * 3.6); // 5 → 11
  let dropEvery = level <= 2 ? 7 : Math.round(6 - t * 3); // 7 → 3
  if (boss) { rows += superBoss ? 2 : 1; dropEvery -= superBoss ? 2 : 1; }
  if (breather) { rows -= 1; dropEvery += 1; }
  // a few tough levels the test player could not win in 10 tries are made a little gentler
  if (EASED_LEVELS.includes(level)) { rows -= 1; dropEvery += 1; }
  rows = Math.max(5, Math.min(12, rows));
  dropEvery = Math.max(3, Math.min(8, dropEvery));
  const cluster = level <= 2 ? 0.7 : Math.max(0.12, 0.6 - 0.45 * t - (boss ? 0.1 : 0));
  const stones = level < 20 ? 0 : Math.min(0.16, (0.03 + 0.1 * t) * (boss ? 1.4 : 1));
  // tough levels: a shot limit measured per level by the test player (toughBudgets.ts)
  const shotLimit = boss && !TOUGH_LIMITS_OFF.off ? toughBudget(level) : 0;
  const r = rng(hash(level, 7));
  const bombs = level < 8 ? 0 : Math.floor(r() * (2 + (boss ? 1 : 0)));
  const rainbows = level < 15 ? 0 : Math.floor(r() * (1.6 + (breather ? 1 : 0)));
  const ice = level < 30 ? 0 : Math.min(0.12, (0.02 + 0.08 * t) * (boss ? 1.3 : 1));
  const shape: Shape = level < 15 ? 'full' : SHAPES[Math.floor(r() * SHAPES.length)];
  return { level, colors, rows, dropEvery, cluster, stones, shape, boss, superBoss, breather, shotLimit, bombs, rainbows, ice };
}

function shapeKeeps(shape: Shape, c: number, r: number, rows: number, width: number): boolean {
  const mid = (width - 1) / 2;
  switch (shape) {
    case 'full': return true;
    case 'pyramid': return Math.abs(c - mid) <= (rows - r) * 0.9 + 0.5;
    case 'vee': return Math.abs(c - mid) >= r * 0.6 - 0.5 || r === 0;
    case 'columns': return r === 0 || c % 3 !== 2;
    case 'checker': return r === 0 || (c + r) % 2 === 0 || r < 2;
    case 'diamond': return r === 0 || Math.abs(c - mid) + Math.abs(r - rows / 2) <= rows / 2 + 1.5;
    case 'zigzag': return r === 0 || Math.abs(((c + r * 2) % 8) - 4) >= 1;
    case 'island': return r === 0 || !(Math.abs(c - mid) <= 1 && r > 0 && r < rows - 1);
  }
}

// ---------------------------------------------------------------- board

export interface State {
  level: number;
  cfg: LevelConfig;
  /** flat grid MAX_ROWS × COLS; EMPTY / colour 0..5 / STONE / BOMB / RAINBOW / ICE + colour */
  grid: Int8Array;
  /** row r is shifted half a bubble right when (r + parity) is odd (it then has COLS-1 cells) */
  parity: number;
  current: number;
  next: number;
  shots: number;
  misses: number;
  score: number;
  status: 'playing' | 'won' | 'lost';
  startColored: number;
  /** 0 = unlimited (normal levels); tough levels end when this runs out */
  shotLimit: number;
  /** random stream for the shooter queue and new rows (seeded per level + attempt) */
  rand: () => number;
  /** how many times the board moved down (keeps bubble designs stable as rows shift) */
  pushes: number;
}

export const isShifted = (r: number, parity: number) => ((r + parity) & 1) === 1;
export const rowWidth = (r: number, parity: number) => (isShifted(r, parity) ? COLS - 1 : COLS);
export const cellX = (c: number, r: number, parity: number) => (c + (isShifted(r, parity) ? 0.5 : 0)) * R * 2 + R;
export const cellY = (r: number) => r * ROW_H + R;
const at = (g: Int8Array, c: number, r: number) => g[r * COLS + c];
const set = (g: Int8Array, c: number, r: number, v: number) => { g[r * COLS + c] = v; };

export function neighbours(c: number, r: number, parity: number): [number, number][] {
  const s = isShifted(r, parity);
  const out: [number, number][] = [[c - 1, r], [c + 1, r]];
  // a shifted row sits between columns c and c+1 of the rows above/below
  const a = s ? c : c - 1;
  const b = s ? c + 1 : c;
  out.push([a, r - 1], [b, r - 1], [a, r + 1], [b, r + 1]);
  return out.filter(([x, y]) => y >= 0 && y < MAX_ROWS && x >= 0 && x < rowWidth(y, parity));
}

/** Colours still on the board (shooter only ever gets these). */
export function coloursOnBoard(s: Pick<State, 'grid'>): number[] {
  const seen = new Set<number>();
  for (let i = 0; i < s.grid.length; i++) { const v = colourOf(s.grid[i]); if (v >= 0) seen.add(v); }
  return [...seen].sort((a, b) => a - b);
}
export function colouredCount(g: Int8Array) { let n = 0; for (let i = 0; i < g.length; i++) if (isColoured(g[i])) n++; return n; }
export function lowestRow(g: Int8Array) {
  for (let r = MAX_ROWS - 1; r >= 0; r--) for (let c = 0; c < COLS; c++) if (at(g, c, r) !== EMPTY) return r;
  return -1;
}

function fillRow(g: Int8Array, r: number, parity: number, cfg: LevelConfig, rand: () => number, colours: number[], shapeRows = 0) {
  const w = rowWidth(r, parity);
  for (let c = 0; c < w; c++) {
    if (shapeRows && !shapeKeeps(cfg.shape, c, r, shapeRows, w)) continue;
    // Stones never wall a bubble in: not in the top two rows, not against a
    // side wall, never touching another stone. (Found by the test player:
    // two stones under a corner bubble made a level impossible.)
    if (cfg.stones > 0 && r >= 2 && c > 0 && c < w - 1 && rand() < cfg.stones
        && !neighbours(c, r, parity).some(([x, y]) => at(g, x, y) === STONE)) { set(g, c, r, STONE); continue; }
    // copy a neighbour's colour sometimes, so early levels have nice clumps
    let v = -1;
    if (rand() < cfg.cluster) {
      const near = neighbours(c, r, parity).filter(([x, y]) => (y < r || (y === r && x < c)) && isColoured(at(g, x, y)));
      if (near.length) { const [x, y] = near[Math.floor(rand() * near.length)]; v = colourOf(at(g, x, y)); }
    }
    if (v < 0) v = colours[Math.floor(rand() * colours.length)];
    set(g, c, r, v);
  }
}

/** Remove everything not hanging from the ceiling. Returns how many fell. */
export function dropFloating(g: Int8Array, parity: number): number {
  const keep = new Uint8Array(g.length);
  const stack: number[] = [];
  for (let c = 0; c < COLS; c++) if (at(g, c, 0) !== EMPTY) { keep[c] = 1; stack.push(c); }
  while (stack.length) {
    const i = stack.pop()!;
    const r = Math.floor(i / COLS), c = i % COLS;
    for (const [x, y] of neighbours(c, r, parity)) {
      const j = y * COLS + x;
      if (!keep[j] && g[j] !== EMPTY) { keep[j] = 1; stack.push(j); }
    }
  }
  let n = 0;
  for (let i = 0; i < g.length; i++) if (g[i] !== EMPTY && !keep[i]) { g[i] = EMPTY; n++; }
  return n;
}

function nextColour(s: State) {
  const cs = coloursOnBoard(s);
  if (!cs.length) return 0;
  return cs[Math.floor(s.rand() * cs.length)];
}

/** A fresh level. `attempt` changes only the shooter's colour order, not the board. */
export function newGame(level: number, attempt = 0): State {
  const cfg = levelConfig(level);
  const g = new Int8Array(MAX_ROWS * COLS).fill(EMPTY);
  const boardRand = rng(hash(cfg.level, 1));
  const colours = Array.from({ length: cfg.colors }, (_, i) => i);
  for (let r = 0; r < cfg.rows; r++) fillRow(g, r, 0, cfg, boardRand, colours, cfg.rows);
  dropFloating(g, 0);
  // make sure every colour in play appears at least 3 times (so it can be cleared)
  const counts = new Array(6).fill(0);
  for (let i = 0; i < g.length; i++) if (isColoured(g[i])) counts[g[i]]++;
  for (let col = 0; col < cfg.colors; col++) {
    if (counts[col] > 0 && counts[col] < 3) {
      for (let i = 0; i < g.length && counts[col] < 3; i++) {
        if (isColoured(g[i]) && g[i] !== col && counts[g[i]] > 3) { counts[g[i]]--; g[i] = col; counts[col]++; }
      }
    }
  }
  // special bubbles: bombs and rainbows replace a coloured bubble (never one a
  // colour needs to stay clearable); some bubbles start iced
  const sr = rng(hash(cfg.level, 3));
  const coloured = () => { const out: number[] = []; for (let i = 0; i < g.length; i++) if (g[i] >= 0 && g[i] < 6) out.push(i); return out; };
  for (const [kind, n] of [[BOMB, cfg.bombs], [RAINBOW, cfg.rainbows]] as [number, number][]) {
    for (let k = 0; k < n; k++) {
      const cells = coloured().filter((i) => counts[g[i]] > 4 && Math.floor(i / COLS) >= 1);
      if (!cells.length) break;
      const i = cells[Math.floor(sr() * cells.length)];
      counts[g[i]]--; g[i] = kind;
    }
  }
  if (cfg.ice > 0) for (const i of coloured()) if (sr() < cfg.ice) g[i] = ICE + g[i];
  const s: State = {
    level: cfg.level, cfg, grid: g, parity: 0, current: 0, next: 0, shots: 0, misses: 0, score: 0, status: 'playing',
    startColored: colouredCount(g), shotLimit: 0, rand: rng(hash(cfg.level, 2, attempt)), pushes: 0,
  };
  s.shotLimit = cfg.shotLimit;
  s.current = nextColour(s);
  s.next = nextColour(s);
  return s;
}

export function cloneState(s: State): State {
  return { ...s, grid: s.grid.slice() };
}

// ---------------------------------------------------------------- shooting

export interface Trace { cell: [number, number]; path: { x: number; y: number }[] }

const HIT = R * 2 * 0.86;

/**
 * Where a shot at `angle` (radians, 0 = straight up, negative = left) ends up.
 * `path` has the start, every wall bounce and the end point — the screen
 * animates along it and draws it as the aiming guide.
 */
export function traceShot(s: Pick<State, 'grid' | 'parity'>, angle: number): Trace {
  const a = Math.max(MIN_ANGLE, Math.min(MAX_ANGLE, angle));
  let x = SHOOTER.x, y = SHOOTER.y;
  let vx = Math.sin(a), vy = -Math.cos(a);
  const step = 5;
  const path = [{ x, y }];
  for (let i = 0; i < 2000; i++) {
    x += vx * step; y += vy * step;
    if (x < R) { x = 2 * R - x; vx = -vx; path.push({ x: R, y }); }
    if (x > W - R) { x = 2 * (W - R) - x; vx = -vx; path.push({ x: W - R, y }); }
    if (y <= R) { y = R; break; }
    // only rows near the shot can be touched
    const rc = Math.round((y - R) / ROW_H);
    let hit = false;
    for (let r = Math.max(0, rc - 1); r <= Math.min(MAX_ROWS - 1, rc + 1) && !hit; r++) {
      const w = rowWidth(r, s.parity);
      for (let c = 0; c < w; c++) {
        if (at(s.grid, c, r) === EMPTY) continue;
        const dx = cellX(c, r, s.parity) - x, dy = cellY(r) - y;
        if (dx * dx + dy * dy < HIT * HIT) { hit = true; break; }
      }
    }
    if (hit) break;
  }
  path.push({ x, y });
  return { cell: snapCell(s, x, y), path };
}

/** The nearest empty, attached cell to where the shot stopped. */
function snapCell(s: Pick<State, 'grid' | 'parity'>, x: number, y: number): [number, number] {
  let best: [number, number] = [0, 0], bestD = Infinity;
  const rc = Math.round((y - R) / ROW_H);
  for (let r = Math.max(0, rc - 2); r <= Math.min(MAX_ROWS - 1, rc + 2); r++) {
    const w = rowWidth(r, s.parity);
    for (let c = 0; c < w; c++) {
      if (at(s.grid, c, r) !== EMPTY) continue;
      const attached = r === 0 || neighbours(c, r, s.parity).some(([nx, ny]) => at(s.grid, nx, ny) !== EMPTY);
      if (!attached) continue;
      const dx = cellX(c, r, s.parity) - x, dy = cellY(r) - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = [c, r]; }
    }
  }
  return best;
}

export interface ShotResult { popped: number; dropped: number; pushedDown: boolean; gained: number; cracked: number; bombed: number; rainbow: boolean }

/** Put a `colour` bubble at `cell` and resolve pops, drops, push-down, win/lose. Mutates `s`. */
export function applyShot(s: State, cell: [number, number], colour: number): ShotResult {
  const [c, r] = cell;
  const g = s.grid;
  set(g, c, r, colour);
  s.shots++;
  let popped = 0, dropped = 0, cracked = 0, bombed = 0, rainbow = false;
  // 💣 touching a bomb: it blows up with everything around it (stones too)
  const bombs = neighbours(c, r, s.parity).filter(([x, y]) => at(g, x, y) === BOMB);
  if (bombs.length) {
    const blast = new Set<number>();
    for (const [bx, by] of bombs) { blast.add(by * COLS + bx); for (const [x, y] of neighbours(bx, by, s.parity)) blast.add(y * COLS + x); }
    for (const i of blast) if (g[i] !== EMPTY) { g[i] = EMPTY; bombed++; }
  } else {
    // flood-fill the same colour (iced bubbles of that colour and 🌈 rainbows count)
    const group: number[] = [];
    const seen = new Uint8Array(g.length);
    const stack = [r * COLS + c];
    seen[stack[0]] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      group.push(i);
      const rr = Math.floor(i / COLS), cc = i % COLS;
      for (const [x, y] of neighbours(cc, rr, s.parity)) {
        const j = y * COLS + x;
        if (!seen[j] && matches(g[j], colour)) { seen[j] = 1; stack.push(j); }
      }
    }
    if (group.length >= 3) {
      for (const i of group) {
        if (g[i] >= ICE) { g[i] = g[i] - ICE; cracked++; } // 🧊 the ice cracks first
        else { if (g[i] === RAINBOW) rainbow = true; g[i] = EMPTY; popped++; }
      }
    }
  }
  if (popped || bombed) dropped = dropFloating(g, s.parity);
  let pushedDown = false;
  if (popped || bombed || cracked) s.misses = 0;
  else if (++s.misses >= s.cfg.dropEvery) {
    s.misses = 0;
    pushedDown = pushDown(s);
  }
  const gained = popped * 10 + cracked * 5 + bombed * 15 + dropped * 25 + (dropped >= 5 ? dropped * 15 : 0);
  s.score += gained;
  if (colouredCount(g) === 0) {
    g.fill(EMPTY); // leftover stones / bombs / rainbows crumble
    s.status = 'won';
    s.score += 500 + Math.max(0, s.startColored * 2 - s.shots) * 20;
  } else if (lowestRow(g) >= LOSE_ROW || (s.shotLimit && s.shots >= s.shotLimit)) {
    s.status = 'lost';
  } else {
    s.current = s.next;
    s.next = nextColour(s);
    // the colour in hand may have vanished from the board — swap it for one that's left
    const cs = coloursOnBoard(s);
    if (!cs.includes(s.current)) s.current = nextColour(s);
  }
  return { popped, dropped, pushedDown, gained, cracked, bombed, rainbow };
}

/** Whole board moves down one row; a new row appears at the top. */
function pushDown(s: State): boolean {
  const g = s.grid;
  g.copyWithin(COLS, 0, (MAX_ROWS - 1) * COLS);
  for (let c = 0; c < COLS; c++) g[c] = EMPTY;
  s.parity ^= 1;
  s.pushes++;
  const cs = coloursOnBoard(s);
  fillRow(g, 0, s.parity, { ...s.cfg, stones: 0 }, s.rand, cs.length ? cs : [0]);
  return true;
}

export function swap(s: State) {
  if (s.status !== 'playing') return;
  [s.current, s.next] = [s.next, s.current];
}

/** 3 stars = very few shots, 2 = good, 1 = cleared. */
export function starsFor(s: Pick<State, 'shots' | 'startColored' | 'status'>): 0 | 1 | 2 | 3 {
  if (s.status !== 'won') return 0;
  const ratio = s.shots / Math.max(1, s.startColored);
  return ratio <= 0.45 ? 3 : ratio <= 0.75 ? 2 : 1;
}
