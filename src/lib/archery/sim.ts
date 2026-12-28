/**
 * Archery shot (kept from the removed Swayamvar Teer game because Dharmakshetra's fish-eye levels use it) — the rules of a shot. Pure code (no drawing), so the level
 * checker and the tests use exactly what the game uses.
 *
 * The picture the player sees is the reflection in the water bowl, looked at
 * from above: a circle of radius 1 ("bowl units"). The fish turns around the
 * middle on a wheel, so in the reflection it moves on a circle of radius R.
 * You aim at a point in the bowl and let go; the arrow takes `flight` seconds
 * to reach the wheel, so a good archer aims a little ahead of the fish.
 *
 * Nothing here knows about the screen: times are in seconds from the start of
 * the level, positions in bowl units.
 */

export type MotionKind = 'steady' | 'reverse' | 'stopgo' | 'wobble' | 'bob';

export interface Motion {
  kind: MotionKind;
  /** turning speed in radians a second (sign gives the direction) */
  speed: number;
  /** seconds in one cycle (reverse: one way; stopgo: move + stop; wobble/bob: one swing) */
  period?: number;
  /** wobble: extra angle in radians; bob: change of radius in bowl units; stopgo: share of the cycle spent still (0..1) */
  amp?: number;
}

export interface Fish {
  /** wheel radius in the reflection, bowl units (0.3 to 0.75) */
  radius: number;
  /** starting angle in radians */
  start: number;
  motion: Motion;
  /** body length in bowl units (smaller = harder) */
  length: number;
}

export interface LevelDef {
  /** overall level number (1 to 10,000) */
  id: number;
  arena: number;
  seed: number;
  fish: Fish[];
  /** seconds the arrow takes to reach the wheel */
  flight: number;
  /** wind across the bowl, bowl units a second (the flag shows it) */
  wind: { x: number; y: number };
  /** how much the wind comes and goes in gusts, 0 (steady) to 1 (from nothing to double); desert and festival arenas */
  gust?: number;
  /** ripples on the water: 0 calm, 1 rough (they shake the picture, not the fish) */
  ripple: number;
  arrows: number;
  /** seconds to shoot all arrows */
  time: number;
  /** a boss shot (every 100th level) or a challenge (every 10th) */
  kind: 'normal' | 'challenge' | 'boss';
}

export type HitKind = 'eye' | 'head' | 'fish' | 'miss';

export interface Shot {
  /** where the arrow was aimed, bowl units */
  aim: { x: number; y: number };
  /** seconds from the start of the level when the arrow was let go */
  at: number;
  /** extra push on the arrow from a shaking arm (round 2), bowl units */
  shake?: { x: number; y: number };
}

export interface ShotResult {
  hit: HitKind;
  points: number;
  /** where the arrow landed, bowl units */
  impact: { x: number; y: number };
  /** which fish it struck (-1 for a miss) */
  fish: number;
  /** distance from the nearest eye, bowl units */
  eyeDist: number;
}

/** How close counts as the eye, the head and the body (bowl units). */
export const EYE_R = 0.05;
export const HEAD_R = 0.11;
export const BODY_R = 0.065;
export const POINTS: Record<HitKind, number> = { eye: 100, head: 70, fish: 40, miss: 0 };
/** Extra points for the first eye in a level, and at most this many for time left. */
export const EYE_BONUS = 50;
export const TIME_BONUS = 50;

const TAU = Math.PI * 2;

/** The wheel angle of a fish at time t (radians). */
export function angleAt(f: Fish, t: number): number {
  const m = f.motion;
  const p = Math.max(0.2, m.period ?? 4);
  switch (m.kind) {
    case 'steady':
    case 'bob':
      return f.start + m.speed * t;
    case 'reverse': {
      // goes one way for `period` seconds, then back: a triangle wave
      const k = Math.floor(t / p), r = t - k * p;
      const dist = m.speed * p;
      return f.start + (k % 2 === 0 ? m.speed * r : dist - m.speed * r);
    }
    case 'stopgo': {
      const still = Math.min(0.8, Math.max(0, m.amp ?? 0.4));
      const move = p * (1 - still);
      const k = Math.floor(t / p), r = t - k * p;
      return f.start + m.speed * (k * move + Math.min(r, move));
    }
    case 'wobble':
      return f.start + m.speed * t + (m.amp ?? 0.4) * Math.sin((TAU * t) / p);
  }
}

/** The wheel radius of a fish at time t (it rises and falls in 'bob'). */
export function radiusAt(f: Fish, t: number): number {
  if (f.motion.kind !== 'bob') return f.radius;
  return f.radius + (f.motion.amp ?? 0.08) * Math.sin((TAU * t) / Math.max(0.2, f.motion.period ?? 3));
}

/** Which way the fish is heading at time t: +1 or -1 (it faces where it goes). */
export function headingAt(f: Fish, t: number): 1 | -1 {
  const d = angleAt(f, t + 0.02) - angleAt(f, t - 0.02);
  if (Math.abs(d) < 1e-9) return f.motion.speed >= 0 ? 1 : -1;
  return d > 0 ? 1 : -1;
}

/** The head, tail and eye of a fish at time t, in bowl units. */
export function fishPose(f: Fish, t: number): { head: { x: number; y: number }; tail: { x: number; y: number }; eye: { x: number; y: number }; angle: number; dir: 1 | -1; radius: number } {
  const a = angleAt(f, t), r = radiusAt(f, t), dir = headingAt(f, t);
  const half = f.length / 2 / r;
  const head = { x: r * Math.cos(a + dir * half), y: r * Math.sin(a + dir * half) };
  const tail = { x: r * Math.cos(a - dir * half), y: r * Math.sin(a - dir * half) };
  const e = half * 0.78;
  const eye = { x: r * Math.cos(a + dir * e), y: r * Math.sin(a + dir * e) };
  return { head, tail, eye, angle: a, dir, radius: r };
}

function distToSegment(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1e-9;
  const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + u * dx), p.y - (a.y + u * dy));
}

/** The wind at a moment: steady, or rising and falling in gusts. */
export function windAt(level: LevelDef, t: number): { x: number; y: number } {
  const g = level.gust ?? 0;
  if (!g) return level.wind;
  const k = 1 + g * Math.sin(t * 1.3 + level.seed * 0.7);
  return { x: level.wind.x * k, y: level.wind.y * k };
}

/** Where an arrow lands: the aim, pushed by the wind (as it blew when the arrow was let go) and by any shake. */
export function impactOf(level: LevelDef, shot: Shot): { x: number; y: number } {
  const w = windAt(level, shot.at);
  return {
    x: shot.aim.x + w.x * level.flight + (shot.shake?.x ?? 0),
    y: shot.aim.y + w.y * level.flight + (shot.shake?.y ?? 0),
  };
}

/** Scores one arrow. */
export function resolveShot(level: LevelDef, shot: Shot): ShotResult {
  const impact = impactOf(level, shot);
  const t = shot.at + level.flight;
  let best: ShotResult = { hit: 'miss', points: 0, impact, fish: -1, eyeDist: Infinity };
  const rank: Record<HitKind, number> = { eye: 3, head: 2, fish: 1, miss: 0 };
  level.fish.forEach((f, i) => {
    const pose = fishPose(f, t);
    const eyeDist = Math.hypot(impact.x - pose.eye.x, impact.y - pose.eye.y);
    let hit: HitKind = 'miss';
    if (eyeDist <= EYE_R) hit = 'eye';
    else if (Math.hypot(impact.x - pose.head.x, impact.y - pose.head.y) <= HEAD_R) hit = 'head';
    else if (distToSegment(impact, pose.tail, pose.head) <= BODY_R) hit = 'fish';
    const res: ShotResult = { hit, points: POINTS[hit], impact, fish: hit === 'miss' ? -1 : i, eyeDist };
    if (rank[hit] > rank[best.hit] || (rank[hit] === rank[best.hit] && eyeDist < best.eyeDist)) best = res;
  });
  return best;
}

/** Stars for a set of arrows: 3 for an eye, 2 for a head, 1 for any hit on a fish. */
export function starsFor(results: ShotResult[]): 0 | 1 | 2 | 3 {
  if (results.some((r) => r.hit === 'eye')) return 3;
  if (results.some((r) => r.hit === 'head')) return 2;
  if (results.some((r) => r.hit === 'fish')) return 1;
  return 0;
}

/** The level's score: arrow points, a bonus for an eye, and a bonus for time left. */
export function scoreFor(level: LevelDef, results: ShotResult[], timeLeft: number): number {
  const arrows = results.reduce((s, r) => s + r.points, 0);
  const eye = results.some((r) => r.hit === 'eye') ? EYE_BONUS : 0;
  const time = results.some((r) => r.hit !== 'miss') ? Math.round(TIME_BONUS * Math.max(0, Math.min(1, timeLeft / level.time))) : 0;
  return Math.min(1_000, arrows + eye + time);
}

/** The perfect aim for a shot let go at time `at` on fish `i`: lead the fish and allow for the wind. */
export function perfectAim(level: LevelDef, at: number, i = 0): { x: number; y: number } {
  const eye = fishPose(level.fish[i], at + level.flight).eye;
  const w = windAt(level, at);
  return { x: eye.x - w.x * level.flight, y: eye.y - w.y * level.flight };
}

/** How fast the eye of fish i moves at time t (bowl units a second). */
export function eyeSpeed(level: LevelDef, i: number, t: number): number {
  const a = fishPose(level.fish[i], t - 0.05).eye, b = fishPose(level.fish[i], t + 0.05).eye;
  return Math.hypot(b.x - a.x, b.y - a.y) / 0.1;
}

// ---------------------------------------------------------------- bow feel (round 2)

/** Seconds the bow can stay fully drawn before the arms begin to shake. */
export const STEADY_HOLD = 2;
/** Seconds of held breath, and seconds to get it back. */
export const BREATH_TIME = 2;
export const BREATH_REFILL = 4;

/**
 * How much the aim sways (bowl units). A little all the time; it grows once the
 * bow has been held fully drawn longer than STEADY_HOLD; holding the breath
 * calms it to a quarter.
 */
export function shakeAmount(heldFull: number, breath: boolean, bow: { steady: number; sway: number } = { steady: STEADY_HOLD, sway: 1 }): number {
  const base = 0.006;
  const tired = Math.max(0, heldFull - bow.steady) * 0.03;
  return Math.min(0.12, (base + tired) * bow.sway) * (breath ? 0.25 : 1);
}

/** The sway itself at a moment: smooth, and the same every time for the same level and time (so replays match). */
export function shakeAt(seed: number, t: number, amount: number): { x: number; y: number } {
  const a = seed * 0.37;
  return {
    x: amount * (Math.sin(t * 5.3 + a) * 0.6 + Math.sin(t * 11.7 + a * 2.1) * 0.4),
    y: amount * (Math.cos(t * 4.6 + a * 1.3) * 0.6 + Math.sin(t * 9.1 + a * 0.7) * 0.4),
  };
}

/** The breath meter: `left` seconds of breath, used while held, filled again while not. */
export function stepBreath(left: number, holding: boolean, dt: number, max = BREATH_TIME): number {
  if (holding && left > 0) return Math.max(0, left - dt);
  return Math.min(max, left + (dt * max) / BREATH_REFILL);
}
