/**
 * Lagori (Seven Stones) engine: 10,000 levels of pure game logic, with no
 * React and no DOM.
 *
 * The game screen and the automated test player both use this code, so what
 * the test player proves about a level is exactly what a real player gets.
 * Physics runs in fixed steps (60 per second), so the same throw always does
 * the same thing.
 *
 * A level, like real Lagori:
 * 1. THROW: your team throws the ball at the stack of stones. You have a few
 *    balls; if none of them knocks the stack down, you lose.
 * 2. SCATTER: the stones fly across the ground.
 * 3. REBUILD: tap the stones back onto the tower, biggest first, before time
 *    runs out. Meanwhile the other team's fielder picks up the ball and
 *    throws it at you. Dodge (swipe up / DODGE button) at the right moment.
 *    Each hit costs a life; no lives left = OUT.
 * 4. Tower complete = "LAGORI!", level cleared.
 *
 * Difficulty rises level by level:
 * - more stones that are smaller and closer in size; the stack is further away;
 * - the stack slides (from level 20);
 * - a haystack, wall or cart sits in the way (from level 15);
 * - wind (from level 40);
 * - a shorter aim guide;
 * - less time to rebuild, faster and more frequent throws, two fielders later,
 *   fewer lives;
 * - no "next stone" highlight after level 30.
 * Every 10th level is TOUGH (fewer balls, wind, obstacle, more stones, less
 * time, fewer lives); every 50th is extra tough; levels ending in 5 are a
 * breather.
 */

export const MAX_LEVEL = 10_000;

export const W = 400;
export const H = 600;
/** Where the field meets the sky. */
export const HORIZON = 345;
/** The ground line the ball bounces on and the stack stands on. */
export const FLOOR = 470;
export const BALL_R = 9;
export const BALL_START = { x: 108, y: 432 };
export const G = 900;          // gravity, px/s²
export const STEP = 1 / 60;    // seconds per tick
export const MAX_DRAG = 110;   // px of drag for full power
export const POWER = 7.5;      // speed per px of drag
/** Field area where scattered stones land (screen coordinates). */
export const FIELD = { x0: 26, x1: 374, y0: 392, y1: 584 };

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

export type ObstacleKind = 'hay' | 'wall' | 'cart';
export interface Obstacle { kind: ObstacleKind; x: number; w: number; h: number }

export interface LevelConfig {
  level: number;
  tough: boolean;
  superTough: boolean;
  breather: boolean;
  stones: number;
  /** stone size multiplier (smaller = harder to hit) */
  scale: number;
  /** px between neighbouring stone widths (smaller = harder to judge "biggest") */
  sizeStep: number;
  balls: number;
  stackX: number;
  /** stack sliding: amplitude (px) and period (ticks); 0 = still */
  slideAmp: number;
  slidePeriod: number;
  /** horizontal wind on the ball, px/s² (+ = to the right) */
  wind: number;
  obstacle: Obstacle | null;
  /** how many ticks of the ball's path the aim guide shows */
  guideTicks: number;
  /** highlight the next stone to tap */
  hint: boolean;
  rebuildTicks: number;
  lives: number;
  fielders: 1 | 2;
  /** ticks between throws, wind-up warning, ball flight, how long a dodge lasts */
  throwEvery: number;
  windup: number;
  flight: number;
  dodgeTicks: number;
}

export function levelConfig(level: number): LevelConfig {
  const L = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  const r = rng(hash(L, 31));
  const d = Math.log10(L) / 4; // 0 at level 1 … 1 at level 10,000
  const tough = L % 10 === 0, superTough = L % 50 === 0, breather = L % 10 === 5;

  let stones = L < 100 ? 7 : L < 1000 ? 8 : 9;
  if (superTough && L >= 20) stones += 2; else if (tough && L >= 20) stones += 1;
  stones = Math.min(10, stones);

  const scale = Math.max(0.68, 1 - 0.26 * d - (tough ? 0.04 : 0));
  const sizeStep = Math.max(3.5, 8 - 4 * d - (tough ? 0.8 : 0));
  const balls = tough ? 2 : 3;
  const stackX = Math.min(338, Math.round(255 + 62 * d + r() * 18));

  let slideAmp = 0, slidePeriod = 240;
  if (L >= 20 && !breather) {
    slideAmp = Math.round(Math.min(80, (16 + 62 * d) * (0.6 + 0.4 * r()) * (tough ? 1.15 : 1)));
    slidePeriod = Math.round(250 - 110 * d - r() * 20);
  }
  let wind = 0;
  if (L >= 40 && !breather && (tough || r() < 0.35 + 0.5 * d)) wind = Math.round((r() < 0.5 ? -1 : 1) * (50 + 150 * d) * (0.55 + 0.45 * r()));

  let obstacle: Obstacle | null = null;
  if (L >= 15 && !breather && (tough || r() < 0.3 + 0.5 * d)) {
    const kinds: ObstacleKind[] = ['hay', 'wall', 'cart'];
    const kind = kinds[Math.floor(r() * 3)];
    // a fast-sliding stack gets a lower obstacle, so the two never add up to an unfair level
    const h = Math.round(Math.min(32 + (45 + 25 * r()) * d, 112 - slideAmp * 0.55));
    const w = kind === 'wall' ? 18 : kind === 'cart' ? 46 : 56;
    const x = Math.round(175 + r() * Math.max(10, stackX - slideAmp - 75 - 175));
    obstacle = { kind, x, w, h };
  }

  const guideTicks = Math.max(26, Math.round((L < 20 ? 80 : 80 - 52 * d) * (tough ? 0.8 : 1)));
  // seconds per stone to rebuild: relaxed on normal levels, tight on tough ones
  const perStone = 60 * (tough ? (1.2 - 0.38 * d) * (superTough ? 0.97 : 1) : (2.6 - 1.35 * d) * (breather ? 1.2 : 1));
  const rebuildTicks = Math.round(stones * perStone + 110);
  let lives = L < 30 ? 3 : L < 300 ? 2 : 1;
  if (tough) lives = Math.max(1, lives - 1);
  if (breather) lives = Math.max(lives, 2);

  return {
    level: L, tough, superTough, breather, stones, scale, sizeStep, balls, stackX, slideAmp, slidePeriod, wind, obstacle,
    guideTicks, hint: L < 30 || breather, rebuildTicks, lives,
    fielders: L >= 300 || (tough && L >= 40) ? 2 : 1,
    throwEvery: Math.round(60 * (3.2 - 1.55 * d) * (tough ? 0.85 : 1)),
    windup: Math.round(60 * (0.95 - 0.45 * d)),
    flight: Math.round(60 * (1.25 - 0.6 * d) * (tough ? 0.85 : 1)),
    dodgeTicks: Math.round(60 * (0.75 - 0.3 * d) * (tough ? 0.8 : 1)),
  };
}

/** Width/height of stone i (0 = biggest). */
export function stoneSize(cfg: LevelConfig, i: number) {
  return { w: Math.round((92 - i * cfg.sizeStep) * cfg.scale), h: Math.round(19 * cfg.scale) };
}

// ---------------------------------------------------------------- game state

export type Phase = 'aim' | 'throw' | 'scatter' | 'rebuild' | 'won' | 'lost';
export type Cause = 'balls' | 'time' | 'out';

export interface StoneState {
  id: number; w: number; h: number;
  /** where it lies on the field after scattering */
  x: number; y: number;
  /** flight animation (scatter / to the tower): from → to over [t0, t1] */
  fx: number; fy: number; tx: number; ty: number; t0: number; t1: number;
  placed: boolean;
  shake: number;
}

export interface Ball { x: number; y: number; vx: number; vy: number; flying: boolean; ticks: number }

export interface Throw {
  /** which fielder throws (0 / 1) */
  from: 0 | 1;
  /** tick the wind-up starts, the ball leaves, the ball arrives */
  start: number; release: number; arrive: number;
  done: boolean;
  /** result once arrived */
  result?: 'dodged' | 'hit';
}

export interface State {
  cfg: LevelConfig;
  attempt: number;
  phase: Phase;
  cause?: Cause;
  t: number;              // ticks since the level started
  ball: Ball;
  ballsUsed: number;
  stones: StoneState[];
  towerX: number;
  placed: number;
  timeLeft: number;       // rebuild ticks left
  lives: number;
  hits: number;
  wrongTaps: number;
  dodgeStart: number;
  dodgeEnd: number;
  dodgeReadyAt: number;
  throws: Throw[];
  nextThrowAt: number;
  rebuildStart: number;
  score: number;
  /** set for one tick when something happened (sounds / effects) */
  event: '' | 'throw' | 'miss' | 'smash' | 'place' | 'wrong' | 'dodged' | 'hit' | 'won' | 'lost';
}

export const kidX = (s: State) => Math.max(40, s.towerX - 64);
/** Where your kid's feet are while rebuilding. */
export const KID_Y = FLOOR + 70;
/** The other team: one at the right edge, one far back behind the stack. */
export const fielderPos = (i: 0 | 1) => (i === 0 ? { x: W - 26, y: FLOOR + 66 } : { x: W - 125, y: HORIZON + 46 });

export function newGame(level: number, attempt = 0): State {
  const cfg = levelConfig(level);
  const stones: StoneState[] = [];
  for (let i = 0; i < cfg.stones; i++) {
    const { w, h } = stoneSize(cfg, i);
    stones.push({ id: i, w, h, x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, t0: 0, t1: 0, placed: true, shake: 0 });
  }
  return {
    cfg, attempt, phase: 'aim', t: 0,
    ball: { x: BALL_START.x, y: BALL_START.y, vx: 0, vy: 0, flying: false, ticks: 0 },
    ballsUsed: 0, stones, towerX: cfg.stackX, placed: cfg.stones, timeLeft: cfg.rebuildTicks,
    lives: cfg.lives, hits: 0, wrongTaps: 0, dodgeStart: -999, dodgeEnd: -999, dodgeReadyAt: 0,
    throws: [], nextThrowAt: 0, rebuildStart: 0, score: 0, event: '',
  };
}

/** Where the stack is at tick t (it may slide). */
export function stackXAt(cfg: LevelConfig, t: number) {
  return cfg.slideAmp ? cfg.stackX + cfg.slideAmp * Math.sin((2 * Math.PI * t) / cfg.slidePeriod) : cfg.stackX;
}

/** Centre of stone i in the standing stack (x given). */
export function stackStoneY(cfg: LevelConfig, i: number) {
  const h = stoneSize(cfg, 0).h;
  return FLOOR - h * 0.5 - i * h * 0.86;
}

/** Ball speed from a drag (finger moved by dx, dy from where it started). */
export function dragToVelocity(dx: number, dy: number) {
  const len = Math.hypot(dx, dy);
  const k = len > MAX_DRAG ? MAX_DRAG / len : 1;
  return { vx: -dx * k * POWER, vy: -dy * k * POWER };
}

/**
 * Aim as angle + power (used by the keyboard and the 3D view):
 * angle in degrees above flat (5–80), power 0–1. Returns the matching drag.
 */
export const AIM_MIN = 5, AIM_MAX = 80;
export function aimToDrag(angleDeg: number, power: number) {
  const a = (Math.max(AIM_MIN, Math.min(AIM_MAX, angleDeg)) * Math.PI) / 180;
  const len = Math.max(0, Math.min(1, power)) * MAX_DRAG;
  return { dx: -Math.cos(a) * len, dy: Math.sin(a) * len };
}
export function dragToAim(dx: number, dy: number) {
  return { angle: (Math.atan2(dy, -dx) * 180) / Math.PI, power: Math.min(1, Math.hypot(dx, dy) / MAX_DRAG) };
}

function hitsObstacle(o: Obstacle, x: number, y: number) {
  if (y > FLOOR) return false;
  if (o.kind === 'hay') {
    // a dome: half-ellipse on the ground
    const nx = (x - o.x) / (o.w / 2 + BALL_R), ny = (FLOOR - y) / (o.h + BALL_R);
    return nx * nx + ny * ny < 1;
  }
  return Math.abs(x - o.x) < o.w / 2 + BALL_R && y > FLOOR - o.h - BALL_R;
}

function hitsStack(cfg: LevelConfig, sx: number, x: number, y: number) {
  for (let i = 0; i < cfg.stones; i++) {
    const { w, h } = stoneSize(cfg, i), cy = stackStoneY(cfg, i);
    if (Math.abs(x - sx) < w / 2 + BALL_R * 0.8 && Math.abs(y - cy) < h / 2 + BALL_R * 0.8) return true;
  }
  return false;
}

/** Move a ball one tick. Returns 'hit' (the stack), 'dead' (missed) or ''. */
function moveBall(cfg: LevelConfig, b: Ball, t: number, withStack: boolean): 'hit' | 'dead' | '' {
  b.vx += cfg.wind * STEP;
  b.vy += G * STEP;
  b.x += b.vx * STEP;
  b.y += b.vy * STEP;
  b.ticks++;
  if (b.y + BALL_R > FLOOR) {
    b.y = FLOOR - BALL_R;
    b.vy = Math.abs(b.vy) < 60 ? 0 : -b.vy * 0.45;
    b.vx *= b.vy === 0 ? 0.97 : 0.8;
  }
  if (withStack && hitsStack(cfg, stackXAt(cfg, t), b.x, b.y)) return 'hit';
  if (cfg.obstacle && hitsObstacle(cfg.obstacle, b.x, b.y)) return 'dead';
  if (b.x > W + 30 || b.x < -30 || b.ticks > 360) return 'dead';
  if (b.y >= FLOOR - BALL_R - 0.5 && b.vy === 0 && Math.abs(b.vx) < 10) return 'dead';
  return '';
}

/**
 * Where a throw goes (for the aim guide and the test player).
 * `t` = the tick it is thrown at (the stack may be sliding).
 */
export function simulateThrow(cfg: LevelConfig, t: number, vx: number, vy: number, maxTicks = 360, withStack = true) {
  const b: Ball = { x: BALL_START.x, y: BALL_START.y, vx, vy, flying: true, ticks: 0 };
  const path: { x: number; y: number }[] = [];
  for (let k = 1; k <= maxTicks; k++) {
    const r = moveBall(cfg, b, t + k, withStack);
    path.push({ x: b.x, y: b.y });
    if (r) return { result: r, ticks: k, path };
  }
  return { result: '' as const, ticks: maxTicks, path };
}

// ---------------------------------------------------------------- player actions

/** Let go of the ball. Returns false if the drag was too small / backwards. */
export function release(s: State, dx: number, dy: number): boolean {
  if (s.phase !== 'aim') return false;
  const { vx, vy } = dragToVelocity(dx, dy);
  if (vx < 60 || Math.hypot(vx, vy) < 150) return false;
  s.ball = { x: BALL_START.x, y: BALL_START.y, vx, vy, flying: true, ticks: 0 };
  s.ballsUsed++;
  s.phase = 'throw';
  s.event = 'throw';
  return true;
}

/** The stone you should tap next (the biggest one not on the tower). */
export const nextStone = (s: State) => s.stones.find((st) => !st.placed)?.id ?? -1;

/** Tap a stone while rebuilding. */
export function tapStone(s: State, id: number): 'placed' | 'wrong' | 'ignored' {
  if (s.phase !== 'rebuild') return 'ignored';
  const st = s.stones[id];
  if (!st || st.placed) return 'ignored';
  if (id !== nextStone(s)) {
    s.timeLeft = Math.max(0, s.timeLeft - 60); // wrong stone: lose a second
    s.wrongTaps++;
    st.shake = 20;
    s.event = 'wrong';
    return 'wrong';
  }
  st.placed = true;
  st.fx = st.x; st.fy = st.y;
  st.tx = s.towerX; st.ty = stackStoneY(s.cfg, id);
  st.t0 = s.t; st.t1 = s.t + 14;
  s.placed++;
  s.score += 10;
  s.event = 'place';
  if (s.placed === s.cfg.stones) win(s);
  return 'placed';
}

/** Dodge the fielder's ball (jump / swerve for a moment). */
export function dodge(s: State): boolean {
  if (s.phase !== 'rebuild' || s.t < s.dodgeReadyAt) return false;
  s.dodgeStart = s.t;
  s.dodgeEnd = s.t + s.cfg.dodgeTicks;
  s.dodgeReadyAt = s.dodgeEnd + 12;
  return true;
}
export const dodging = (s: State) => s.t >= s.dodgeStart && s.t <= s.dodgeEnd;

function win(s: State) {
  s.phase = 'won';
  s.event = 'won';
  const secsLeft = Math.floor(s.timeLeft / 60);
  s.score += 100 + secsLeft * 5 + (s.cfg.balls - s.ballsUsed) * 40 + (s.cfg.tough ? 100 : 0) + (s.hits === 0 ? 50 : 0);
}
function lose(s: State, cause: Cause) { s.phase = 'lost'; s.cause = cause; s.event = 'lost'; }

// ---------------------------------------------------------------- one tick

function scatter(s: State) {
  const r = rng(hash(s.cfg.level, s.attempt, s.ballsUsed, 5));
  s.towerX = Math.round(Math.max(180, Math.min(345, stackXAt(s.cfg, s.t))));
  const kx = kidX(s);
  const taken: { x: number; y: number; w: number; h: number }[] = [
    { x: s.towerX, y: FLOOR - 20, w: 120, h: 80 },   // the tower spot
    { x: kx, y: KID_Y - 50, w: 64, h: 110 },         // you
    { x: W - 30, y: FLOOR + 20, w: 70, h: 110 },     // the fielder at the edge
  ];
  for (const st of s.stones) {
    let x = 0, y = 0;
    for (let tries = 0; tries < 400; tries++) {
      x = FIELD.x0 + st.w / 2 + r() * (FIELD.x1 - FIELD.x0 - st.w);
      y = FIELD.y0 + st.h / 2 + r() * (FIELD.y1 - FIELD.y0 - st.h);
      if (!taken.some((o) => Math.abs(o.x - x) < (o.w + st.w) / 2 + 8 && Math.abs(o.y - y) < (o.h + st.h) / 2 + 10)) break;
    }
    taken.push({ x, y, w: st.w, h: st.h });
    st.placed = false;
    st.fx = s.towerX; st.fy = stackStoneY(s.cfg, st.id);
    st.x = st.tx = Math.round(x); st.y = st.ty = Math.round(y);
    st.t0 = s.t; st.t1 = s.t + 40 + Math.floor(r() * 18);
  }
  s.placed = 0;
  s.phase = 'scatter';
  s.event = 'smash';
}

function planThrow(s: State) {
  const r = rng(hash(s.cfg.level, s.attempt, s.throws.length, 9));
  const from = (s.cfg.fielders === 2 ? s.throws.length % 2 : 0) as 0 | 1;
  const start = s.nextThrowAt;
  const release = start + s.cfg.windup;
  s.throws.push({ from, start, release, arrive: release + s.cfg.flight, done: false });
  s.nextThrowAt = release + s.cfg.flight + Math.round(s.cfg.throwEvery * (0.8 + 0.4 * r()));
}

/** Advance the game by one tick (1/60 s). */
export function tick(s: State) {
  if (s.phase === 'won' || s.phase === 'lost') return;
  s.event = '';
  s.t++;
  for (const st of s.stones) if (st.shake > 0) st.shake--;

  if (s.phase === 'throw') {
    const r = moveBall(s.cfg, s.ball, s.t, true);
    if (r === 'hit') { s.ball.flying = false; scatter(s); return; }
    if (r === 'dead') {
      s.ball.flying = false;
      s.event = 'miss';
      if (s.ballsUsed >= s.cfg.balls) lose(s, 'balls');
      else { s.phase = 'aim'; s.ball = { x: BALL_START.x, y: BALL_START.y, vx: 0, vy: 0, flying: false, ticks: 0 }; }
    }
    return;
  }

  if (s.phase === 'scatter') {
    if (s.stones.every((st) => s.t >= st.t1)) {
      s.phase = 'rebuild';
      s.rebuildStart = s.t;
      s.nextThrowAt = s.t + 75;
    }
    return;
  }

  if (s.phase === 'rebuild') {
    s.timeLeft--;
    // the fielders keep throwing at you
    if (s.t >= s.nextThrowAt && !s.throws.some((th) => !th.done)) planThrow(s);
    for (const th of s.throws) {
      if (th.done || s.t < th.arrive) continue;
      th.done = true;
      if (dodging(s)) { th.result = 'dodged'; s.event = 'dodged'; s.score += 5; }
      else {
        th.result = 'hit'; s.event = 'hit'; s.hits++; s.lives--;
        if (s.lives <= 0) { lose(s, 'out'); return; }
      }
    }
    if (s.timeLeft <= 0) lose(s, 'time');
  }
}

/** Ball position of a fielder's throw at tick t (for drawing and the test player). */
export function fielderBallAt(s: State, th: Throw, t: number) {
  const f = fielderPos(th.from);
  const from = { x: f.x - 18, y: f.y - (th.from === 0 ? 120 : 70) };
  const to = { x: kidX(s), y: KID_Y - 75 };
  const u = Math.max(0, Math.min(1, (t - th.release) / (th.arrive - th.release)));
  return { x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u - Math.sin(u * Math.PI) * 50 };
}

/** 3 stars: one ball, no hits, plenty of time. */
export function starsFor(s: State): 0 | 1 | 2 | 3 {
  if (s.phase !== 'won') return 0;
  let n = 1;
  if (s.ballsUsed === 1) n++;
  if (s.hits === 0 && s.timeLeft / s.cfg.rebuildTicks >= 0.3) n++;
  return n as 1 | 2 | 3;
}
