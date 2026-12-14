/**
 * Snake engine: 10,000 levels of pure game logic, with no React and no DOM.
 *
 * The game screen and the automated test player both use this code, so what
 * the test player proves about a level is exactly what a real player gets.
 *
 * Levels:
 * - Every level is generated from its number (seeded random), so a given
 *   level always has the same walls for everyone.
 * - Goal: eat N pieces of food. The level is cleared when you reach N.
 * - Difficulty rises level by level:
 *   - more food to eat and a faster snake;
 *   - a bigger board, with more mud walls (a maze);
 *   - deadly edges from level 12 (before that the snake wraps around);
 *   - mongooses that run back and forth (from level 60);
 *   - food that runs away if you are too slow (from level 150).
 * - Every 10th level is TOUGH: more food, a faster snake and a time limit.
 *   The limit is measured by the test player, so it is tight but proven
 *   winnable. Every 50th level is extra tough. Levels ending in 5 are a
 *   breather (easier, edges wrap).
 * - Fairness rules checked on every level:
 *   - every open cell is reachable;
 *   - no open cell is a dead-end, and there is no one-door pocket (closing
 *     any single cell never cuts the board in two);
 *   - the snake starts with a clear runway;
 *   - mongoose lanes never cross the start row and only run through open
 *     ground (never a narrow corridor).
 *
 * Rules:
 * - The snake moves one cell per tick. Turns are queued (up to 2), so two
 *   quick swipes are never lost.
 * - Moving into the cell the tail is leaving is allowed (no false death).
 * - Hitting a wall, a deadly edge, your own body or a mongoose ends the run.
 *   A shield saves you once: the snake stops for one tick so you can turn.
 * - Power-ups (from level 8):
 *   - 🛡 shield;
 *   - 🐢 slow motion;
 *   - ✨ double points;
 *   - ✂ shrink (the tail gets shorter).
 *   Food and power-ups never spawn on top of each other.
 */

import { toughBudget } from './toughBudgets';

export const MAX_LEVEL = 10_000;

export type Dir = 0 | 1 | 2 | 3; // up, right, down, left
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
export const OPPOSITE = (d: Dir) => ((d + 2) % 4) as Dir;

export type PowerType = 'shield' | 'slow' | 'double' | 'shrink';
export const POWER_TYPES: PowerType[] = ['shield', 'slow', 'double', 'shrink'];
export const POWER_ICON: Record<PowerType, string> = { shield: '🛡', slow: '🐢', double: '✨', shrink: '✂' };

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
export const hash = (...n: number[]) => n.reduce((h, x) => Math.imul(h ^ (x >>> 0), 2654435761) >>> 0, 2166136261);

// ---------------------------------------------------------------- level design

export interface LevelConfig {
  level: number;
  size: number;        // board is size × size
  goal: number;        // food to eat
  speed: number;       // ms per tick
  edgesKill: boolean;  // false = snake wraps around the edges
  wallPieces: number;  // mud-wall pieces in the maze
  mongooses: number;
  mongooseEvery: number; // mongoose moves one cell every N ticks
  foodLife: number;    // ticks before uneaten food runs away (0 = never)
  powerUps: boolean;
  tough: boolean;      // every 10th level
  superTough: boolean; // every 50th level
  breather: boolean;   // levels ending in 5
  /** Tough levels: ticks allowed (0 = no limit). */
  timeLimit: number;
}

/** Only for re-measuring the limits with the test player (play tough levels with no limit). */
export const TIME_LIMITS_OFF = { off: false };

export function levelConfig(level: number): LevelConfig {
  const L = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  const r = rng(hash(L, 11));
  const d = Math.log10(L) / 4; // 0 at level 1 … 1 at level 10,000
  const tough = L % 10 === 0;
  const superTough = L % 50 === 0;
  const breather = L % 10 === 5;
  const size = L < 10 ? 12 : L < 100 ? 14 : L < 1000 ? 16 : 18;

  let goal = 4 + Math.round(d * 22) + Math.floor(r() * 3);
  if (superTough) goal = Math.round(goal * 1.45);
  else if (tough) goal = Math.round(goal * 1.3);
  else if (breather) goal = Math.max(4, Math.round(goal * 0.7));

  let speed = 220 - 120 * d;
  if (superTough) speed *= 0.85; else if (tough) speed *= 0.9; else if (breather) speed *= 1.1;

  const wallPieces = L < 4 ? 0 : Math.min(16, Math.round(1 + d * 11 + r() * 2 + (tough ? 2 : 0) + (superTough ? 2 : 0) - (breather ? 3 : 0)));
  let mongooses = L < 60 ? 0 : Math.min(3, 1 + Math.floor((L - 60) / 2500) + (superTough ? 1 : 0));
  if (breather) mongooses = Math.max(0, mongooses - 1);
  const foodLife = L < 150 || breather ? 0 : Math.max(Math.round(size * 1.8), Math.round(size * (4.2 - 2.4 * d)));

  return {
    level: L, size, goal, speed: Math.round(speed),
    edgesKill: L >= 12 && !breather,
    wallPieces: Math.max(0, wallPieces), mongooses, mongooseEvery: L >= 3000 ? 2 : 3,
    foodLife, powerUps: L >= 8, tough, superTough, breather,
    timeLimit: tough && !TIME_LIMITS_OFF.off ? toughBudget(L) : 0,
  };
}

export interface Mongoose { lane: number[]; i: number; dir: 1 | -1; phase: number; every: number }
export interface Board { size: number; walls: Uint8Array; start: number[]; startDir: Dir; lanes: number[][] }

const boardCache = new Map<number, Board>();

/** The fixed layout of a level (walls, start, mongoose lanes). */
export function buildBoard(level: number): Board {
  const hit = boardCache.get(level);
  if (hit) return hit;
  const cfg = levelConfig(level);
  const N = cfg.size;
  const r = rng(hash(level, 23));
  const walls = new Uint8Array(N * N);
  const row0 = Math.floor(N / 2);
  const start = [row0 * N + 3, row0 * N + 2, row0 * N + 1];
  const reserved = new Uint8Array(N * N);
  for (let x = 0; x < Math.min(N, 10); x++) reserved[row0 * N + x] = 1; // clear runway

  const open = (c: number) => !walls[c];
  const nbrs = (c: number) => {
    const x = c % N, y = (c / N) | 0, out: number[] = [];
    for (let k = 0; k < 4; k++) {
      let nx = x + DX[k], ny = y + DY[k];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) {
        if (cfg.edgesKill) continue;
        nx = (nx + N) % N; ny = (ny + N) % N;
      }
      out.push(ny * N + nx);
    }
    return out;
  };
  const fair = () => {
    // every open cell reachable from the start, and no dead-end pockets
    const seen = new Uint8Array(N * N);
    const q = [start[0]]; seen[start[0]] = 1;
    let reached = 0;
    while (q.length) { const c = q.pop()!; reached++; for (const n of nbrs(c)) if (!seen[n] && open(n)) { seen[n] = 1; q.push(n); } }
    let total = 0;
    for (let c = 0; c < N * N; c++) if (open(c)) { total++; if (nbrs(c).filter(open).length < 2) return false; }
    if (reached !== total) return false;
    // no single "door" cell: closing any one open cell never cuts the board
    // in two, so there are no one-way-in pockets where a long snake gets trapped
    const disc = new Int32Array(N * N).fill(-1), low = new Int32Array(N * N);
    let time = 0, cut = false;
    const dfs = (u: number, parent: number) => {
      disc[u] = low[u] = time++;
      let kids = 0;
      for (const v of nbrs(u)) {
        if (!open(v) || cut) continue;
        if (disc[v] < 0) {
          kids++; dfs(v, u);
          low[u] = Math.min(low[u], low[v]);
          if (parent >= 0 && low[v] >= disc[u]) cut = true;
        } else if (v !== parent) low[u] = Math.min(low[u], disc[v]);
      }
      if (parent < 0 && kids > 1) cut = true;
    };
    dfs(start[0], -1);
    return !cut;
  };

  // mud-wall pieces: straight lines and L-shapes, sometimes mirrored
  let placed = 0, tries = 0;
  while (placed < cfg.wallPieces && tries++ < cfg.wallPieces * 40) {
    const len = 2 + Math.floor(r() * 4);
    const horiz = r() < 0.5;
    const x0 = Math.floor(r() * N), y0 = Math.floor(r() * N);
    const cells: number[] = [];
    for (let k = 0; k < len; k++) {
      const x = horiz ? x0 + k : x0, y = horiz ? y0 : y0 + k;
      if (x >= N || y >= N) break;
      cells.push(y * N + x);
    }
    if (r() < 0.35 && cells.length) { // L-shape
      const last = cells[cells.length - 1], lx = last % N, ly = (last / N) | 0;
      const ex = horiz ? lx : lx + 1, ey = horiz ? ly + 1 : ly;
      if (ex < N && ey < N) cells.push(ey * N + ex);
    }
    const mirror = r() < 0.5;
    if (mirror) for (const c of cells.slice()) { const m = (N - 1 - ((c / N) | 0)) * N + (N - 1 - (c % N)); if (!cells.includes(m)) cells.push(m); }
    if (cells.length < 2 || cells.some((c) => reserved[c] || walls[c])) continue;
    for (const c of cells) walls[c] = 1;
    if (fair()) placed++;
    else for (const c of cells) walls[c] = 0;
  }

  // mongoose lanes: runs of open cells along a row or column, never on the start row
  const lanes: number[][] = [];
  const used = new Uint8Array(N * N);
  tries = 0;
  while (lanes.length < cfg.mongooses && tries++ < 200) {
    const horiz = r() < 0.5;
    const fixed = Math.floor(r() * N);
    if (horiz && Math.abs(fixed - row0) < 2) continue;
    const want = 4 + Math.floor(r() * 5);
    const s0 = Math.floor(r() * (N - want));
    const lane: number[] = [];
    for (let k = 0; k < want; k++) {
      const x = horiz ? s0 + k : fixed, y = horiz ? fixed : s0 + k;
      const c = y * N + x;
      if (x === 0 || y === 0 || x === N - 1 || y === N - 1) break; // never along the edge
      if (walls[c] || used[c] || reserved[c] || Math.abs(y - row0) < 2 && x < 10) break;
      // only in open ground: both cells beside the lane must be open, so a
      // mongoose never blocks a narrow corridor
      const sides = horiz ? [[x, y - 1], [x, y + 1]] : [[x - 1, y], [x + 1, y]];
      if (sides.some(([sx, sy]) => sx < 0 || sy < 0 || sx >= N || sy >= N || walls[sy * N + sx])) break;
      lane.push(c);
    }
    if (lane.length < 4) continue;
    for (const c of lane) used[c] = 1;
    lanes.push(lane);
  }

  const b: Board = { size: N, walls, start, startDir: 1, lanes };
  boardCache.set(level, b);
  return b;
}

// ---------------------------------------------------------------- game state

export type Status = 'ready' | 'playing' | 'won' | 'lost';
export type Cause = 'wall' | 'edge' | 'self' | 'mongoose' | 'time';

export interface State {
  cfg: LevelConfig;
  board: Board;
  N: number;
  snake: number[];        // cell indexes, head first
  prevSnake: number[];    // last tick's snake (for smooth drawing)
  dir: Dir;
  queue: Dir[];
  food: number;
  foodTtl: number;        // ticks left before the food runs away (0 = stays)
  power: { cell: number; type: PowerType; ttl: number } | null;
  shield: boolean;
  slow: number;           // ticks of slow motion left
  double: number;         // ticks of double points left
  mongooses: Mongoose[];
  eaten: number;
  score: number;
  ticks: number;
  sinceFood: number;
  status: Status;
  cause?: Cause;
  /** set for one tick when something happened (for sounds / effects) */
  event: '' | 'eat' | 'power' | 'shield' | 'won' | 'lost';
  rand: () => number;
}

export function newGame(level: number, attempt = 0): State {
  const cfg = levelConfig(level);
  const board = buildBoard(cfg.level);
  const s: State = {
    cfg, board, N: board.size, snake: board.start.slice(), prevSnake: board.start.slice(), dir: board.startDir, queue: [],
    food: -1, foodTtl: 0, power: null, shield: false, slow: 0, double: 0,
    mongooses: board.lanes.map((lane, k) => ({ lane, i: k % 2 ? lane.length - 1 : 0, dir: k % 2 ? -1 : 1, phase: 0, every: cfg.mongooseEvery })),
    eaten: 0, score: 0, ticks: 0, sinceFood: 0, status: 'ready', event: '', rand: rng(hash(cfg.level, attempt, 77)),
  };
  spawnFood(s);
  return s;
}

/** The cell one step from `cell` in `dir`, or -1 if that is off a deadly edge. */
export function step(s: State, cell: number, dir: Dir): number {
  const N = s.N;
  let x = (cell % N) + DX[dir], y = ((cell / N) | 0) + DY[dir];
  if (x < 0 || y < 0 || x >= N || y >= N) {
    if (s.cfg.edgesKill) return -1;
    x = (x + N) % N; y = (y + N) % N;
  }
  return y * N + x;
}

export function mongooseCell(m: Mongoose) { return m.lane[m.i]; }
export function advanceMongoose(m: Mongoose) {
  m.phase++;
  if (m.phase % m.every) return;
  if (m.i + m.dir < 0 || m.i + m.dir >= m.lane.length) m.dir = (-m.dir) as 1 | -1;
  m.i += m.dir;
}
const laneCells = (s: State) => { const set = new Set<number>(); for (const l of s.board.lanes) for (const c of l) set.add(c); return set; };

function freeCells(s: State, avoidLanes: boolean): number[] {
  const busy = new Uint8Array(s.N * s.N);
  for (const c of s.snake) busy[c] = 1;
  if (s.power) busy[s.power.cell] = 1;
  if (s.food >= 0) busy[s.food] = 1;
  if (avoidLanes) for (const c of laneCells(s)) busy[c] = 1;
  const out: number[] = [];
  for (let c = 0; c < s.N * s.N; c++) if (!busy[c] && !s.board.walls[c]) out.push(c);
  return out;
}

/** Shortest distance on the open board (ignores the body). */
function distance(s: State, from: number, to: number): number {
  const N2 = s.N * s.N, seen = new Int32Array(N2).fill(-1);
  const q = [from]; seen[from] = 0;
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    if (c === to) return seen[c];
    for (let d = 0; d < 4; d++) { const n = step(s, c, d as Dir); if (n >= 0 && seen[n] < 0 && !s.board.walls[n]) { seen[n] = seen[c] + 1; q.push(n); } }
  }
  return s.N * 2;
}

function spawnFood(s: State) {
  let cells = freeCells(s, true);
  if (!cells.length) cells = freeCells(s, false);
  const old = s.food;
  if (cells.length > 1 && old >= 0) cells = cells.filter((c) => c !== old);
  s.food = cells.length ? cells[Math.floor(s.rand() * cells.length)] : -1;
  s.foodTtl = s.cfg.foodLife && s.food >= 0 ? Math.max(s.cfg.foodLife, distance(s, s.snake[0], s.food) + Math.ceil(s.N / 2)) : 0;
}

function spawnPower(s: State) {
  if (!s.cfg.powerUps || s.power || s.rand() > 0.22) return;
  const cells = freeCells(s, true);
  if (!cells.length) return;
  s.power = { cell: cells[Math.floor(s.rand() * cells.length)], type: POWER_TYPES[Math.floor(s.rand() * 4)], ttl: 45 };
}

/** Queue a turn. Ignores reversing into yourself and repeating the same direction. */
export function turn(s: State, d: Dir) {
  if (s.status === 'won' || s.status === 'lost') return;
  const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
  if (d === last || d === OPPOSITE(last)) { if (s.status === 'ready' && d !== OPPOSITE(s.dir)) s.status = 'playing'; return; }
  if (s.queue.length < 2) s.queue.push(d);
  if (s.status === 'ready') s.status = 'playing';
}

export const timeLeft = (s: State) => (s.cfg.timeLimit ? Math.max(0, s.cfg.timeLimit - s.ticks) : Infinity);
/** ms per tick right now (slow motion makes it 50% slower). */
export const tickMs = (s: State) => Math.round(s.cfg.speed * (s.slow > 0 ? 1.5 : 1));

function lose(s: State, cause: Cause): boolean {
  if (cause !== 'time' && s.shield) {
    s.shield = false; s.queue = []; s.event = 'shield';
    return false;
  }
  s.status = 'lost'; s.cause = cause; s.event = 'lost';
  return true;
}

/** Advance the game by one tick. */
export function tick(s: State) {
  if (s.status !== 'playing') return;
  s.event = '';
  if (s.queue.length) s.dir = s.queue.shift()!;
  s.prevSnake = s.snake.slice();
  const head = s.snake[0];
  const next = step(s, head, s.dir);
  const oldMongoose = s.mongooses.map(mongooseCell);

  let blocked: Cause | null = null;
  if (next < 0) blocked = 'edge';
  else if (s.board.walls[next]) blocked = 'wall';
  else {
    const eating = next === s.food;
    // the tail moves away this tick unless we grow, so moving into it is fine
    const bodyEnd = eating ? s.snake.length : s.snake.length - 1;
    for (let k = 0; k < bodyEnd; k++) if (s.snake[k] === next) { blocked = 'self'; break; }
  }

  // mongooses move every tick (even if the shield stops the snake)
  for (const m of s.mongooses) advanceMongoose(m);

  if (blocked) {
    if (lose(s, blocked)) return;
  } else {
    s.snake.unshift(next);
    if (next === s.food) {
      s.eaten++;
      const quick = Math.max(0, 10 - Math.floor(s.sinceFood / 3));
      s.score += (10 + quick) * (s.double > 0 ? 2 : 1);
      s.sinceFood = 0;
      s.event = 'eat';
      if (s.eaten >= s.cfg.goal) {
        s.status = 'won'; s.event = 'won';
        s.score += 50 + (s.cfg.tough ? 100 : 0) + (s.cfg.timeLimit ? Math.floor((s.cfg.timeLimit - s.ticks) / 2) : 0);
        s.ticks++;
        return;
      }
      spawnFood(s);
      spawnPower(s);
    } else {
      s.snake.pop();
      s.sinceFood++;
    }
    if (s.power && next === s.power.cell) {
      const t = s.power.type;
      s.power = null; s.event = 'power'; s.score += 5;
      if (t === 'shield') s.shield = true;
      else if (t === 'slow') s.slow = 40;
      else if (t === 'double') s.double = 40;
      else if (t === 'shrink' && s.snake.length > 6) s.snake.length -= 3;
    }
  }

  // mongoose bite: on the head, or swapping places with it
  const h = s.snake[0];
  for (let k = 0; k < s.mongooses.length; k++) {
    const now = mongooseCell(s.mongooses[k]);
    if (now === h || (!blocked && oldMongoose[k] === h && now === head)) { if (lose(s, 'mongoose')) return; }
  }

  s.ticks++;
  if (s.slow > 0) s.slow--;
  if (s.double > 0) s.double--;
  if (s.power && --s.power.ttl <= 0) s.power = null;
  if (s.foodTtl && --s.foodTtl <= 0) spawnFood(s);
  if (s.cfg.timeLimit && s.ticks >= s.cfg.timeLimit) lose(s, 'time');
}

/** 3 stars for a quick clear, 2 for a steady one, 1 for just clearing it. */
export function starsFor(s: State): 0 | 1 | 2 | 3 {
  if (s.status !== 'won') return 0;
  if (s.cfg.timeLimit) {
    const left = (s.cfg.timeLimit - s.ticks) / s.cfg.timeLimit;
    return left >= 0.3 ? 3 : left >= 0.12 ? 2 : 1;
  }
  const perFood = s.ticks / s.cfg.goal;
  return perFood <= s.N * 0.9 ? 3 : perFood <= s.N * 1.5 ? 2 : 1;
}

// ---------------------------------------------------------------- snakes you can unlock

export interface Skin { id: string; name: string; unlockAt: number; note: string }
/** Real Indian snakes. `unlockAt` = levels cleared needed. */
export const SKINS: Skin[] = [
  { id: 'cobra', name: 'Indian Cobra (Naag)', unlockAt: 0, note: 'Spectacle hood' },
  { id: 'king', name: 'King Cobra', unlockAt: 50, note: 'Olive-black with pale bands' },
  { id: 'viper', name: "Russell's Viper", unlockAt: 100, note: 'Chain of dark spots' },
  { id: 'rat', name: 'Indian Rat Snake (Dhaman)', unlockAt: 200, note: 'Fast village snake' },
  { id: 'vine', name: 'Green Vine Snake', unlockAt: 300, note: 'Slender and bright green' },
];
