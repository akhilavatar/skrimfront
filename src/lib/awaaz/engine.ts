/**
 * Awaaz Uchhal — the game rules (pure TypeScript, no drawing, no sound).
 *
 * A side-scrolling run: the hero moves right along the ground and jumps over
 * gaps and obstacles. The same rules run the real game, the voice and touch
 * controls, and the automatic level checker (solver.ts), so a level the
 * checker can finish can be finished by a player.
 *
 * Units: 1 unit ≈ the hero's height. Time: fixed steps of 1/60 s.
 *
 * Controls go in as one `Input` per step:
 * - move: 0 = stand still, 1 = walk, 2 = run (touch always runs; voice: soft = walk, louder = run)
 * - jump: held or not. Pressing starts a jump; holding makes it higher, and
 *   holding while falling glides (a long shout = a long jump).
 * - strength: how hard the jump starts. Touch = 1 (the full jump the level
 *   checker proves). Voice = 1 to 1.5: the softest voice jump is the full jump,
 *   a loud shout adds up to 10% more take-off speed. A shout that gets louder in
 *   its first moment still counts (see JUMP_LATE).
 * - duck: crouch under flying things (touch only; never needed to finish a level)
 */

export const DT = 1 / 60;
export const G = 40;               // gravity, units / s²
export const RUN = 6;              // ground speed when running
export const WALK = 3.5;           // ground speed when walking
export const AIR_VX = 6;           // forward speed in the air (the same for every jump)
export const JUMP_V = 11;          // take-off speed at full strength
export const HOLD_RISE = 0.3;      // seconds a held jump keeps rising with less gravity
export const HOLD_G = 0.45;        // gravity factor while a held jump rises
export const GLIDE_G = 0.4;        // gravity factor while a held jump falls
export const GLIDE_VMAX = 4;       // fastest fall while gliding
export const HOLD_MAX = 1.5;       // a jump stops counting as held after this long
export const COYOTE = 0.08;        // a jump still works this long after running off an edge
export const BUFFER = 0.1;         // a jump pressed this long before landing happens on landing
export const BOUNCE_V = 17;        // a charpai (cot) throws you this fast
export const HERO_W = 0.6;
export const HERO_H = 0.9;
export const HERO_DUCK_H = 0.5;
export const FALL_Y = -3;          // below this you have fallen in
export const INVULN = 1.3;         // seconds of safety after a hit
export const HEARTS = 3;
export const CHASE_V = 5;          // a chasing bull's speed (slower than running)
export const CHASE_DELAY = 1.5;    // seconds before the chase starts
export const KAUDI_R = 0.35;
export const STRENGTH_MAX = 1.5;   // the loudest voice jump (touch is 1)
export const JUMP_LATE = 0.1;      // seconds after take-off in which a louder shout still lifts the jump

export interface Input {
  move: 0 | 1 | 2; jump: boolean; strength: number; duck: boolean;
  /** played by voice: the mic is a moment slower than a tap, so a jump just after running off an edge still counts a little longer */
  voice?: boolean;
}
export const COYOTE_VOICE = 0.15;
export const RUN_INPUT: Input = { move: 2, jump: false, strength: 1, duck: false };

/** Ground, steps, platforms: you can stand on them; running into the side stops you. */
export interface Solid {
  x: number; y: number; w: number; h: number;
  /** what it looks like (the drawing code picks a model by this name) */
  skin: string;
  /** a charpai: landing on it throws you up */
  bounce?: boolean;
  /** a moving plank: x/y move back and forth (sine), period in seconds */
  move?: { ax: number; ay: number; period: number; phase: number };
}
/** Things that hurt: touching one costs a heart. */
export interface Hazard {
  x: number; y: number; w: number; h: number; skin: string;
  /** starts moving left when the hero is this close (units); stops at `minX` */
  mover?: { vx: number; trigger: number; minX: number };
}
export interface Zone { x0: number; x1: number; kind: 'mud' }
/**
 * A rest spot between two stretches of a long level: no obstacles, the hero
 * walks by itself (a voice player can rest), the place is saved, and one lost
 * heart comes back. Running out of hearts later sends you back here.
 */
export interface Rest { x0: number; x1: number }
/** A stretch of a long level where something chases you (it starts when you enter, stops at x1). */
export interface ChaseZone { x0: number; x1: number }
export interface Level {
  id: number;
  /** world number, 1 to 10 */
  world: number;
  name: string;
  start: { x: number; y: number };
  finish: number;
  solids: Solid[];
  hazards: Hazard[];
  kaudi: { x: number; y: number }[];
  checkpoints: number[];
  zones: Zone[];
  /**
   * a chase level: something runs after you (a bull in world 1). With `zones`,
   * only inside those stretches (a long journey); without, the whole level.
   */
  chase?: { skin: string; zones?: ChaseZone[] };
  /** rest spots of a long level (left to right) */
  rests?: Rest[];
  /** Lambi Daud, the endless run: it ends when your hearts run out (rest spots still give one back) */
  endless?: boolean;
  /** a quiet "breather" level (easier) */
  breather?: boolean;
}

export interface Hero {
  x: number; y: number; vx: number; vy: number;
  onGround: boolean; standing: number; // index of the solid stood on, -1 = none
  ducking: boolean; airT: number; holdT: number; held: boolean;
  sinceGround: number; jumpBufferT: number; prevJump: boolean;
  invulnT: number; facing: 1;
  /** the strength this jump took off with (a louder shout just after can still lift it) */
  jumpStr: number;
  /** in the air because of a jump or a charpai (not just walked off an edge) */
  inJump: boolean;
}
export interface State {
  t: number;
  hero: Hero;
  hearts: number;
  hits: number;
  falls: number;
  collected: boolean[];
  kaudiCount: number;
  checkpoint: { x: number; y: number };
  moverStart: (number | null)[];   // time each mover started (null = not yet)
  chaserX: number;
  status: 'playing' | 'won' | 'lost';
  lostReason: '' | 'hearts' | 'caught';
  /** jumps made (for the result card) */
  jumps: number;
  /** recent event for sounds and effects; cleared by the caller */
  events: GameEvent[];
  /** the last rest spot reached (-1 = none yet), where it is, and how many times you were sent back there */
  restIndex: number;
  restPoint: { x: number; y: number } | null;
  restarts: number;
  /** the chase stretch you are in (-1 = none), and when it started */
  chaseZone: number;
  chaseT0: number;
  /** carried on from a saved rest spot (no time bonus then, since the clock started at the rest spot) */
  resumed: boolean;
  /** "Bal bal bache!": obstacles cleared by a hair (less than NEAR above them) */
  nearMisses: number;
  /** shells picked up in one jump; the best this run; and the bonus points they earned */
  combo: number; bestCombo: number; comboPoints: number;
  /** the obstacle under the hero right now (-1 = none), the closest it came, and hits before it */
  overHz: number; overMin: number; overHits: number;
}
/** How close (units) counts as a near miss over an obstacle. */
export const NEAR = 0.3;
export type GameEvent = 'jump' | 'land' | 'kaudi' | 'hit' | 'fall' | 'bounce' | 'checkpoint' | 'win' | 'lose' | 'rest' | 'restart' | 'nearmiss' | 'combo';

export function newState(level: Level): State {
  return {
    t: 0,
    hero: {
      x: level.start.x, y: level.start.y, vx: 0, vy: 0, onGround: false, standing: -1, ducking: false,
      airT: 0, holdT: 0, held: false, sinceGround: 0, jumpBufferT: 0, prevJump: false, invulnT: 0, facing: 1, jumpStr: 1, inJump: false,
    },
    hearts: HEARTS, hits: 0, falls: 0,
    collected: level.kaudi.map(() => false), kaudiCount: 0,
    checkpoint: { ...level.start },
    moverStart: level.hazards.map(() => null),
    chaserX: level.chase?.zones ? -999 : level.start.x - 9,
    status: 'playing', lostReason: '', jumps: 0, events: [],
    restIndex: -1, restPoint: null, restarts: 0, chaseZone: -1, chaseT0: 0, resumed: false,
    nearMisses: 0, combo: 0, bestCombo: 0, comboPoints: 0, overHz: -1, overMin: 99, overHits: 0,
  };
}

/** The rest spot the hero stands in, or -1. */
export function restAt(level: Level, x: number): number {
  const r = level.rests;
  if (!r) return -1;
  const c = x + HERO_W / 2;
  for (let i = 0; i < r.length; i++) if (c >= r[i].x0 && c <= r[i].x1) return i;
  return -1;
}

/**
 * Carry on a long level from rest spot `i` (a run saved on the phone):
 * shells already collected stay collected.
 */
export function resumeAt(level: Level, i: number, collected: boolean[]): State {
  const s = newState(level);
  const r = level.rests?.[i];
  if (!r) return s;
  let top = 0;
  for (const sd of level.solids) if (r.x0 + 0.5 >= sd.x && r.x0 + 0.5 < sd.x + sd.w && !sd.move) top = Math.max(top, sd.y + sd.h);
  s.hero.x = r.x0 + 0.5; s.hero.y = top + 0.01;
  s.restIndex = i; s.restPoint = { x: r.x0 + 0.5, y: top }; s.checkpoint = { x: r.x0 + 0.5, y: top }; s.resumed = true;
  for (let k = 0; k < s.collected.length && k < collected.length; k++) if (collected[k]) { s.collected[k] = true; s.kaudiCount += 1; }
  return s;
}

/** Where a solid is at time t (moving planks move). */
export function solidAt(s: Solid, t: number): { x: number; y: number } {
  if (!s.move) return { x: s.x, y: s.y };
  const a = (2 * Math.PI * t) / s.move.period + s.move.phase;
  return { x: s.x + s.move.ax * Math.sin(a), y: s.y + s.move.ay * Math.sin(a) };
}
/** Where a hazard is now. */
export function hazardAt(h: Hazard, started: number | null, t: number): number {
  if (!h.mover || started === null) return h.x;
  return Math.max(h.mover.minX, h.x + h.mover.vx * (t - started));
}

const overlap = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) =>
  ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

/** One step of the game. Changes `s` in place. */
export function step(s: State, level: Level, input: Input): void {
  if (s.status !== 'playing') return;
  const h = s.hero;
  const t0 = s.t;
  s.t += DT;

  // ---- controls
  const pressed = input.jump && !h.prevJump;
  h.prevJump = input.jump;
  if (pressed) h.jumpBufferT = BUFFER;
  else h.jumpBufferT = Math.max(0, h.jumpBufferT - DT);
  h.ducking = input.duck && h.onGround;

  // ---- standing on a moving plank carries you along
  if (h.onGround && h.standing >= 0) {
    const sd = level.solids[h.standing];
    if (sd.move) {
      const a = solidAt(sd, t0), b = solidAt(sd, s.t);
      h.x += b.x - a.x;
      h.y = b.y + sd.h;
    }
  }

  // ---- take off
  // touch: as before (the level checker's rules). Voice: after walking off an edge, a jump still
  // counts for COYOTE_VOICE seconds, since the mic hears a shout a moment later than a tap is felt.
  const coyote = input.voice ? COYOTE_VOICE : COYOTE;
  const canJump = input.voice
    ? h.onGround || (h.sinceGround < COYOTE_VOICE && !h.inJump)
    : (h.onGround || h.sinceGround < COYOTE) && h.airT === 0;
  if (h.jumpBufferT > 0 && canJump) {
    const str = Math.max(0, Math.min(STRENGTH_MAX, input.strength));
    h.vy = JUMP_V * (0.8 + 0.2 * str);
    h.jumpStr = str; h.inJump = true;
    h.onGround = false; h.standing = -1; h.airT = DT / 2; h.holdT = 0; h.held = true; h.jumpBufferT = 0;
    s.jumps += 1;
    s.events.push('jump');
  }

  // ---- horizontal (at a rest spot the hero walks by itself)
  const resting = h.onGround ? restAt(level, h.x) : -1;
  let speed = resting >= 0 ? WALK : input.move === 2 ? RUN : input.move === 1 ? WALK : 0;
  if (h.onGround && inMud(level, h.x)) speed *= 0.5;
  h.vx = h.onGround ? speed : AIR_VX;

  // ---- vertical
  if (!h.onGround) {
    if (h.held && (!input.jump || h.holdT >= HOLD_MAX)) h.held = false;
    // a voice shout often gets louder just after it starts: let that lift the jump a little
    if (h.held && h.vy > 0 && h.airT < JUMP_LATE) {
      const str = Math.max(0, Math.min(STRENGTH_MAX, input.strength));
      if (str > h.jumpStr) { h.vy += JUMP_V * 0.2 * (str - h.jumpStr); h.jumpStr = str; }
    }
    let g = G;
    if (h.held && h.vy > 0 && h.holdT < HOLD_RISE) g = G * HOLD_G;
    else if (h.held && h.vy <= 0) g = G * GLIDE_G;
    h.vy -= g * DT;
    if (h.held && h.vy < -GLIDE_VMAX) h.vy = -GLIDE_VMAX;
    if (h.vy < -24) h.vy = -24;
    h.holdT += DT;
    h.airT += DT;
  }

  // ---- move and collide: x first, then y
  const hh = h.ducking ? HERO_DUCK_H : HERO_H;
  const prevX = h.x, prevY = h.y;
  h.x += h.vx * DT;
  for (let i = 0; i < level.solids.length; i++) {
    const sd = level.solids[i];
    const p = solidAt(sd, s.t);
    if (overlap(h.x, h.y + 0.02, HERO_W, hh - 0.02, p.x, p.y, sd.w, sd.h) && prevX + HERO_W <= p.x + 0.05) {
      h.x = p.x - HERO_W - 0.001; // ran into its side: stop
    }
  }
  const wasGround = h.onGround;
  h.y += h.onGround ? 0 : h.vy * DT;
  {
    let landed = false;
    for (let i = 0; i < level.solids.length; i++) {
      const sd = level.solids[i];
      const p = solidAt(sd, s.t);
      const top = p.y + sd.h;
      if (h.x + HERO_W <= p.x + 0.02 || h.x >= p.x + sd.w - 0.02) continue;
      if (!h.onGround && h.vy <= 0 && prevY >= top - 0.05 && h.y <= top) {
        // landed on top
        if (sd.bounce) {
          h.y = top; h.vy = BOUNCE_V; h.held = input.jump; h.holdT = HOLD_RISE; h.airT = DT / 2; h.inJump = true;
          s.events.push('bounce');
          landed = false;
          break;
        }
        h.y = top; h.vy = 0; h.onGround = true; h.standing = i; h.airT = 0; h.holdT = 0; h.held = false; h.inJump = false;
        landed = true;
        break;
      }
      if (!h.onGround && h.vy > 0 && prevY + hh <= p.y + 0.05 && h.y + hh > p.y) {
        h.y = p.y - hh; h.vy = 0; // bumped head
      }
    }
    if (landed && !wasGround) {
      s.events.push('land');
      // shells picked up in one jump: 3 or more is a combo (5 points for each after the first)
      if (s.combo >= 3) { s.comboPoints += 5 * (s.combo - 1); s.events.push('combo'); }
      s.bestCombo = Math.max(s.bestCombo, s.combo);
      s.combo = 0;
    }
  }
  // still on the ground? (walked off an edge)
  if (h.onGround) {
    const sd = level.solids[h.standing];
    const p = sd ? solidAt(sd, s.t) : null;
    const under = p && h.x + HERO_W > p.x + 0.02 && h.x < p.x + sd.w - 0.02;
    if (!under) {
      // maybe stepped onto the next solid at the same height
      let found = -1;
      for (let i = 0; i < level.solids.length; i++) {
        const q = level.solids[i], qp = solidAt(q, s.t);
        if (Math.abs(qp.y + q.h - h.y) < 0.05 && h.x + HERO_W > qp.x + 0.02 && h.x < qp.x + q.w - 0.02) { found = i; break; }
      }
      if (found >= 0) h.standing = found;
      else { h.onGround = false; h.standing = -1; h.sinceGround = 0; h.airT = 0; h.held = false; h.vy = 0; }
    }
  }
  if (h.onGround) h.sinceGround = 0; else h.sinceGround += DT;
  // first moment off the ground without jumping: airT starts counting so a buffered jump can't fire twice
  if (!h.onGround && h.airT === 0 && h.sinceGround >= coyote) h.airT = DT / 2;

  // ---- movers wake up when the hero comes close
  for (let i = 0; i < level.hazards.length; i++) {
    const hz = level.hazards[i];
    if (hz.mover && s.moverStart[i] === null && hz.x - (h.x + HERO_W) <= hz.mover.trigger) s.moverStart[i] = s.t;
  }

  // ---- kaudi shells
  for (let i = 0; i < level.kaudi.length; i++) {
    if (s.collected[i]) continue;
    const k = level.kaudi[i];
    if (overlap(h.x, h.y, HERO_W, hh, k.x - KAUDI_R, k.y - KAUDI_R, KAUDI_R * 2, KAUDI_R * 2)) {
      s.collected[i] = true; s.kaudiCount += 1; s.events.push('kaudi');
      if (!h.onGround) s.combo += 1;
    }
  }

  // ---- rest spots: the place is saved and one lost heart comes back
  if (h.onGround) {
    const ri = restAt(level, h.x);
    if (ri > s.restIndex) {
      s.restIndex = ri;
      const r = level.rests![ri];
      s.restPoint = { x: r.x0 + 0.5, y: h.y };
      if (s.checkpoint.x < r.x0 + 0.5) s.checkpoint = { x: r.x0 + 0.5, y: h.y };
      if (s.hearts < HEARTS) s.hearts += 1;
      s.events.push('rest');
    }
  }

  // ---- checkpoints
  for (const cx of level.checkpoints) {
    if (cx > s.checkpoint.x && h.x >= cx && h.onGround) { s.checkpoint = { x: cx, y: h.y }; s.events.push('checkpoint'); }
  }

  // ---- near misses: passing over an obstacle with less than NEAR to spare, without touching it
  {
    let under = -1;
    if (!h.onGround) {
      for (let i = 0; i < level.hazards.length; i++) {
        const hz = level.hazards[i];
        const x = hazardAt(hz, s.moverStart[i], s.t);
        if (h.x + HERO_W > x && h.x < x + hz.w && h.y >= hz.y + hz.h - 0.05) { under = i; s.overMin = Math.min(s.overMin, h.y - (hz.y + hz.h)); break; }
      }
    }
    if (under !== s.overHz) {
      if (s.overHz >= 0 && s.overMin < NEAR && s.overMin > -0.05 && s.hits === s.overHits) { s.nearMisses += 1; s.events.push('nearmiss'); }
      s.overHz = under; s.overHits = s.hits;
      if (under >= 0) { const hz = level.hazards[under]; s.overMin = h.y - (hz.y + hz.h); } else s.overMin = 99;
    }
  }

  // ---- hazards
  if (h.invulnT > 0) h.invulnT -= DT;
  else {
    for (let i = 0; i < level.hazards.length; i++) {
      const hz = level.hazards[i];
      const x = hazardAt(hz, s.moverStart[i], s.t);
      if (overlap(h.x + 0.05, h.y + 0.02, HERO_W - 0.1, hh - 0.04, x, hz.y, hz.w, hz.h)) { hurt(s, 'hit', level); break; }
    }
  }

  // ---- fell in
  if (h.y < FALL_Y) {
    hurt(s, 'fall', level);
    if (s.status === 'playing') respawn(s, level);
  }

  // ---- the chase
  if (level.chase && s.status === 'playing') {
    const zones = level.chase.zones;
    if (!zones) {
      if (s.t > CHASE_DELAY) s.chaserX += CHASE_V * DT;
      if (s.chaserX + 1.2 >= h.x) { s.status = 'lost'; s.lostReason = 'caught'; s.events.push('lose'); return; }
    } else {
      // a long journey: the chase runs only inside its stretches
      if (s.chaseZone < 0) {
        for (let i = 0; i < zones.length; i++) if (h.x >= zones[i].x0 && h.x < zones[i].x1) { s.chaseZone = i; s.chaseT0 = s.t; s.chaserX = h.x - 9; break; }
      }
      if (s.chaseZone >= 0) {
        const z = zones[s.chaseZone];
        if (h.x >= z.x1) { s.chaseZone = -1; s.chaserX = -999; }
        else {
          if (s.t - s.chaseT0 > CHASE_DELAY) s.chaserX += CHASE_V * DT;
          if (s.chaserX + 1.2 >= h.x) {
            if (s.restIndex >= 0 && s.restPoint) { backToRest(s, level); }
            else { s.status = 'lost'; s.lostReason = 'caught'; s.events.push('lose'); return; }
          }
        }
      }
    }
  }

  // ---- finish
  if (h.x >= level.finish && s.status === 'playing') { s.status = 'won'; s.events.push('win'); }
}

function inMud(level: Level, x: number): boolean {
  for (const z of level.zones) if (z.kind === 'mud' && x + HERO_W / 2 >= z.x0 && x + HERO_W / 2 <= z.x1) return true;
  return false;
}

function hurt(s: State, kind: 'hit' | 'fall', level: Level) {
  s.hearts -= 1;
  if (kind === 'hit') s.hits += 1; else s.falls += 1;
  s.hero.invulnT = INVULN;
  s.events.push(kind);
  if (s.hearts <= 0) {
    // a long level: out of hearts sends you back to the last rest spot with full hearts
    if (s.restIndex >= 0 && s.restPoint && !level.endless) { backToRest(s, level); return; }
    s.status = 'lost'; s.lostReason = 'hearts'; s.events.push('lose');
  }
}

/** Back to the last rest spot with full hearts (long levels). */
function backToRest(s: State, level: Level) {
  s.hearts = HEARTS; s.restarts += 1;
  s.checkpoint = { ...s.restPoint! };
  s.chaseZone = -1;
  if (level.chase?.zones) s.chaserX = -999;
  respawn(s, level);
  s.events.push('restart');
}

function respawn(s: State, level: Level) {
  const h = s.hero;
  h.x = s.checkpoint.x; h.y = s.checkpoint.y + 0.01; h.vx = 0; h.vy = 0;
  h.onGround = false; h.standing = -1; h.airT = 0; h.held = false; h.sinceGround = COYOTE_VOICE; h.inJump = false;
  if (level.chase) {
    if (!level.chase.zones) s.chaserX = Math.min(s.chaserX, h.x - 9);
    else if (s.chaseZone >= 0) { s.chaserX = Math.min(s.chaserX, h.x - 9); s.chaseT0 = s.t; }
  }
}

/** The time badge: finished close to running all the way (a fresh run, not carried on). */
export function timeBadge(s: State, level: Level): boolean {
  return s.status === 'won' && !s.resumed && s.t <= (parTime(level) - 8) * 1.12;
}

/** A good time for the level: running all the way, walking through rest spots, plus 8 seconds. */
export function parTime(level: Level): number {
  const rest = (level.rests ?? []).reduce((t, r) => t + (r.x1 - r.x0), 0);
  return (level.finish - level.start.x) / RUN + rest * (1 / WALK - 1 / RUN) + 8;
}

/** 1 to 3 stars: finish = 1; no heart lost = +1; at least 70% of the kaudi shells = +1. */
export function starsFor(s: State, level: Level): 0 | 1 | 2 | 3 {
  if (s.status !== 'won') return 0;
  let stars = 1;
  // a long level: never sent back to a rest spot, and at most one heart lost per stretch
  const careful = level.rests?.length ? s.restarts === 0 && s.hits + s.falls <= level.rests.length : s.hits + s.falls === 0;
  if (careful) stars += 1;
  if (level.kaudi.length === 0 || s.kaudiCount >= Math.ceil(level.kaudi.length * 0.7)) stars += 1;
  return stars as 1 | 2 | 3;
}

/** Points: 10 per kaudi, 50 per heart left, plus a time bonus. */
export function scoreFor(s: State, level: Level): number {
  // Lambi Daud: how far you got (2 points a unit), plus shells, close calls and combos
  if (level.endless) return Math.max(0, Math.round((s.hero.x - level.start.x) * 2)) + s.kaudiCount * 10 + s.nearMisses * 25 + s.comboPoints;
  if (s.status !== 'won') return s.kaudiCount * 10;
  const par = parTime(level);
  return s.kaudiCount * 10 + s.hearts * 50 + s.nearMisses * 25 + s.comboPoints + (s.resumed ? 0 : Math.max(0, Math.round((par - s.t) * 10)));
}
