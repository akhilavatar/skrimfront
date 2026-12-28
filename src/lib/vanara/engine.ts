/**
 * Vanara Veer — the game rules (pure TypeScript: no drawing, no sound).
 *
 * Veer, a young monkey, runs, jumps (and jumps again in the air), swings by
 * his tail from branches, ropes and bells, and calms corrupted creatures with
 * his lathi. Beaten creatures are healed, never killed: they sit down and stop
 * being a danger. Levels end at a torana gate whose bell Veer rings.
 *
 * The same rules run the game, the replay clips and the level checker, so a
 * level the checker can finish can be finished by a player.
 *
 * Units: 1 unit ≈ Veer's height. Time: fixed steps of 1/60 s. Ground top is y = 0.
 *
 * Controls go in as one `Input` per step:
 * - dir: -1 left, 0 none, 1 right
 * - jump: held or not. A press jumps (a second press in the air jumps again);
 *   letting go early makes a lower jump; holding it near a branch, rope or bell
 *   grabs it with the tail. Letting go while swinging throws Veer off.
 * - attack: held or not; each press swings the lathi. Three quick swings make
 *   a combo: the third hit is a big one that cracks a stone beetle's shell.
 * - dash (optional): a press dashes forward fast for a moment (once per jump).
 * - special (optional): a press spins the lathi all around (hits everything
 *   close by, from any side), then needs a few seconds to charge again.
 * - weapon (optional): switch to this weapon (if it's open). The attack button
 *   uses whichever weapon is in hand (see weapons.ts).
 */

import { statsAt, WEAPONS, type WeaponDef, type WeaponId } from './weapons';
import { CHARGE_V, DIZZY_T, newBossState, POWER_CD, POWERS, SEED_R, WALK_T, WAVE_H, WAVE_LIFE, WAVE_V, WAVE_W, WIND_T, type BossDef, type BossState, type BraceletId, type Seed, type Wave } from './boss';

export const DT = 1 / 60;
export const G = 38;               // gravity, units / s²
export const RUN = 6.5;            // top running speed
export const ACCEL_GROUND = 70;    // how fast running speed builds on the ground
export const ACCEL_AIR = 40;       // steering in the air
export const JUMP_V = 12.5;        // first jump (about 2 units high)
export const JUMP2_V = 10.5;       // the jump in the air (about 1.45 more)
export const JUMP_CUT = 0.45;      // letting go while rising keeps this much speed
export const COYOTE = 0.08;        // a jump still works this long after running off an edge
export const BUFFER = 0.1;         // a jump pressed this long before landing happens on landing
export const HERO_W = 0.6;
export const HERO_H = 1.0;
export const HEARTS = 5;
export const INVULN = 1.2;         // seconds of safety after a hit
export const FALL_Y = -4;          // below this Veer has fallen
export const GRAB_R = 1.9;         // how far the tail reaches to grab a hook (from Veer's middle)
/** The teaching levels (Aranya 3 to 10) give the tail a longer reach, so the first swings are easier to catch. */
export const TEACH_GRAB = 1.3;
export const ROPE_MIN = 1.2;
export const ROPE_MAX = 1.9;
export const SWING_PUMP = 5;       // rad/s² added by holding left or right while swinging
export const SWING_DAMP = 0.12;
export const RELEASE_BOOST = 3.5;  // a small hop when letting go of a swing
export const RELEASE_FLING = 1.25; // letting go throws Veer a bit faster than he swung
export const AIR_DRAG = 3;         // flying faster than running slows down only this gently
export const REGRAB_T = 0.3;       // can't grab the same hook again for this long
export const ATTACK_T = 0.28;      // a lathi swing lasts this long
export const ATTACK_FROM = 0.04;   // …and hits from here
export const ATTACK_TO = 0.2;      // …to here
export const ATTACK_CD = 0.36;     // time between swings
export const LATHI_REACH = 1.3;
export const PICK_R = 0.45;        // shells and fruit are picked up this close
export const KNOCK_V = 6;
export const COMBO_WINDOW = 0.55;  // a swing this soon after the last one continues the combo
export const DASH_V = 15;
export const DASH_T = 0.17;
export const DASH_CD = 0.55;
export const SPIN_T = 0.45;        // the special spin lasts this long
export const SPIN_R = 1.9;         // and reaches this far around Veer
export const SPIN_CD = 4;          // seconds to charge again
export const TIGER_RUN = 1.35;     // Bagh the tiger: run this much faster
export const GLIDE_VMAX = 2.2;     // Mor the peacock: fall no faster than this while holding jump
export const CRANE_V = 11;         // Saras the crane: a third jump in the air
export const CAGE_W = 1.1, CAGE_H = 1.3;

/** Special ground: quicksand slows Veer down; ice makes him slide (slow to speed up and to stop). */
export const GROUND_FX: Record<string, { speed?: number; accel?: number }> = {
  quicksand: { speed: 0.5 },
  ice: { accel: 0.15 },
};

/** Animal friends, freed from bamboo cages; each stays for the rest of the level and helps. */
export type FriendId = 'haathi' | 'mor' | 'bagh' | 'saras';

export interface Input { dir: -1 | 0 | 1; jump: boolean; attack: boolean; dash?: boolean; special?: boolean; weapon?: WeaponId; power?: boolean }
export const IDLE: Input = { dir: 0, jump: false, attack: false };

/** Ground, rocks, platforms. `oneWay` platforms (tree branches) can be jumped up through and stood on. */
export interface Solid {
  x: number; y: number; w: number; h: number;
  skin: string;
  oneWay?: boolean;
  /** a cracked wall: Haathi the elephant smashes through it */
  breakable?: boolean;
  /** moves back and forth (sine), period in seconds */
  move?: { ax: number; ay: number; period: number; phase: number };
}
/** Something Veer's tail can grab: a branch, a hanging rope or a temple-style bell. */
export interface Hook { x: number; y: number; skin: 'branch' | 'rope' | 'bell' }
/** Thorns and the like: touching costs a heart. */
export interface Hazard { x: number; y: number; w: number; h: number; skin: string }
/** A corrupted creature: walks between x0 and x1 (or flies up and down); calmed when its hp reaches 0. */
export interface Creature {
  kind: string;
  x: number; y: number; w: number; h: number;
  x0: number; x1: number;
  speed: number;
  hp: number;
  /** flies: bobs up and down around y */
  fly?: { amp: number; period: number };
  /** a hard shell in front: only hits from behind, the third hit of a combo, or the spin count */
  armored?: boolean;
}
/** A bamboo cage with an animal friend inside; hit it with anything to free the friend. */
export interface Cage { x: number; y: number; friend: FriendId }
export interface Level {
  id: number;
  /** kingdom number, 1 to 10 */
  kingdom: number;
  name: string;
  start: { x: number; y: number };
  /** the torana gate: stand under it to ring its bell */
  finish: { x: number; y: number };
  solids: Solid[];
  hooks: Hook[];
  hazards: Hazard[];
  creatures: Creature[];
  kaudi: { x: number; y: number }[];
  jamun: { x: number; y: number }[];
  checkpoints: { x: number; y: number }[];
  /** a quiet "breather" level (easier) */
  breather?: boolean;
  cages?: Cage[];
  /** a boss in an arena before the gate (every 10th level) */
  boss?: BossDef;
}

export interface Swing { hook: number; len: number; ang: number; omega: number }
export interface Hero {
  x: number; y: number; vx: number; vy: number;
  onGround: boolean; standing: number; facing: 1 | -1;
  sinceGround: number; jumpBufferT: number; prevJump: boolean; jumpsUsed: number; rising: boolean;
  invulnT: number;
  attackT: number; attackCd: number; prevAttack: boolean; swingNo: number;
  /** 1, 2 or 3: which swing of a combo this is */
  combo: number; lastSwingT: number;
  dashT: number; dashCd: number; dashUsed: boolean; prevDash: boolean;
  spinT: number; spinCd: number; prevSpecial: boolean; spinNo: number;
  swing: Swing | null; regrabHook: number; regrabT: number;
}
/** Something thrown or shot: a pebble, a top, a valari, a tune, a splash, a chakri. */
export interface Projectile {
  weapon: WeaponId;
  x: number; y: number; vx: number; vy: number;
  t: number; life: number;
  damage: number; pierce: number; stun: number;
  /** creatures already hit (cleared when a valari turns back, and every 0.3 s for a hovering chakri) */
  hit: number[];
  returning?: boolean;
  dir: 1 | -1;
}

export interface CreatureState { x: number; y: number; dir: 1 | -1; hp: number; calmed: boolean; stunT: number; lastHitBy: number; lastSpinBy: number }
export interface State {
  t: number;
  hero: Hero;
  creatures: CreatureState[];
  hearts: number;
  hits: number;
  falls: number;
  kaudi: boolean[];
  kaudiCount: number;
  jamun: boolean[];
  jamunCount: number;
  calmedCount: number;
  checkpoint: { x: number; y: number };
  status: 'playing' | 'won' | 'lost';
  jumps: number;
  swings: number;
  dashes: number;
  /** times the player carried on from a flag after running out of hearts */
  continues: number;
  /** the weapon in hand, the weapons open, and their upgrade tiers */
  weapon: WeaponId;
  weapons: WeaponId[];
  tiers: Partial<Record<WeaponId, number>>;
  /** is the shield up (dhaal, attack held)? */
  blocking: boolean;
  projectiles: Projectile[];
  /** hits landed with each weapon (for the result card) */
  weaponHits: Partial<Record<WeaponId, number>>;
  /** cages opened, friends with Veer, and walls smashed (solid indexes) */
  cagesOpen: boolean[];
  friends: FriendId[];
  broken: number[];
  /** the boss, its shockwaves and seeds */
  boss: BossState | null;
  waves: Wave[];
  seeds: Seed[];
  /** bracelet powers Veer has, the one in use, and its charge */
  bracelets: BraceletId[];
  powerCd: number; powerT: number; powerNo: number; prevPower: boolean;
  /** creatures slowed by the sand power (seconds left, by creature) */
  slowT: number[];
  /** what just happened (for sounds and effects); cleared by the caller */
  events: GameEvent[];
  /** the free fall of the learning levels has been used (Aranya 1 to 20: the first fall costs no heart) */
  freeFallUsed: boolean;
}
export type GameEvent = 'jump' | 'jump2' | 'jump3' | 'glide' | 'free' | 'smash' | 'power' | 'bossStomp' | 'bossCharge' | 'bossSpit' | 'bossHit' | 'bossDizzy' | 'bossCalm' | 'land' | 'grab' | 'release' | 'swing' | 'combo3' | 'dash' | 'spin' | 'throw' | 'quake' | 'block' | 'switch' | 'hitCreature' | 'clang' | 'calm' | 'kaudi' | 'jamun' | 'hit' | 'fall' | 'checkpoint' | 'win' | 'lose' | 'freeFall';

export interface Loadout { weapons?: WeaponId[]; tiers?: Partial<Record<WeaponId, number>>; weapon?: WeaponId; bracelets?: BraceletId[] }

export function newState(level: Level, loadout: Loadout = {}): State {
  const weapons = loadout.weapons && loadout.weapons.length ? loadout.weapons.slice() : ['lathi' as WeaponId];
  const weapon = loadout.weapon && weapons.includes(loadout.weapon) ? loadout.weapon : weapons[0];
  return {
    t: 0,
    hero: {
      x: level.start.x, y: level.start.y, vx: 0, vy: 0, onGround: false, standing: -1, facing: 1,
      sinceGround: 0, jumpBufferT: 0, prevJump: false, jumpsUsed: 1, rising: false, invulnT: 0,
      attackT: 0, attackCd: 0, prevAttack: false, swingNo: 0, combo: 0, lastSwingT: -9,
      dashT: 0, dashCd: 0, dashUsed: false, prevDash: false, spinT: 0, spinCd: 0, prevSpecial: false, spinNo: 0,
      swing: null, regrabHook: -1, regrabT: 0,
    },
    creatures: level.creatures.map((c) => ({ x: c.x, y: c.y, dir: -1 as const, hp: c.hp, calmed: false, stunT: 0, lastHitBy: -1, lastSpinBy: -1 })),
    hearts: HEARTS, hits: 0, falls: 0,
    kaudi: level.kaudi.map(() => false), kaudiCount: 0,
    jamun: level.jamun.map(() => false), jamunCount: 0,
    calmedCount: 0,
    checkpoint: { ...level.start },
    status: 'playing', jumps: 0, swings: 0, dashes: 0, continues: 0, events: [],
    weapon, weapons, tiers: { ...(loadout.tiers ?? {}) }, blocking: false, projectiles: [], weaponHits: {},
    cagesOpen: (level.cages ?? []).map(() => false), friends: [], broken: [],
    boss: level.boss ? newBossState(level.boss) : null, waves: [], seeds: [],
    bracelets: (loadout.bracelets ?? []).slice(), powerCd: 0, powerT: 0, powerNo: 0, prevPower: false,
    slowT: level.creatures.map(() => 0),
    freeFallUsed: false,
  };
}

/** Learning levels (Aranya 1 to 20): the first fall into a gap costs no heart. */
export const FREE_FALL_UNTIL = 20;
export function hasFreeFall(level: Level): boolean { return level.kingdom === 1 && level.id >= 1 && level.id <= FREE_FALL_UNTIL; }

/** Is solid i still there (not a smashed wall)? */
export const solidHere = (s: State, i: number) => s.broken.length === 0 || !s.broken.includes(i);
export const hasFriend = (s: State, f: FriendId) => s.friends.includes(f);

/** The weapon in hand, with its upgrades. */
export function weaponStats(s: State): WeaponDef { return statsAt(s.weapon, s.tiers[s.weapon] ?? 0); }

/**
 * Out of hearts? Carry on from the last flag with full hearts. Shells,
 * fruit and calmed creatures stay as they were; the level then gives 1 star.
 */
export function continueFrom(s: State): State {
  const c = cloneState(s);
  const h = c.hero;
  c.status = 'playing'; c.hearts = HEARTS; c.continues += 1;
  h.x = c.checkpoint.x; h.y = c.checkpoint.y + 0.01; h.vx = 0; h.vy = 0; h.onGround = false; h.standing = -1;
  h.swing = null; h.jumpsUsed = 1; h.sinceGround = COYOTE; h.rising = false; h.invulnT = INVULN; h.dashT = 0; h.spinT = 0;
  return c;
}

/** Deep copy (the checker tries many futures from one state). */
export function cloneState(s: State): State {
  return {
    ...s,
    hero: { ...s.hero, swing: s.hero.swing ? { ...s.hero.swing } : null },
    creatures: s.creatures.map((c) => ({ ...c })),
    kaudi: s.kaudi.slice(), jamun: s.jamun.slice(),
    weapons: s.weapons, tiers: s.tiers, weaponHits: { ...s.weaponHits },
    cagesOpen: s.cagesOpen.slice(), friends: s.friends.slice(), broken: s.broken.slice(),
    boss: s.boss ? { ...s.boss } : null, waves: s.waves.map((w) => ({ ...w })), seeds: s.seeds.map((x) => ({ ...x })), slowT: s.slowT.slice(),
    projectiles: s.projectiles.map((p) => ({ ...p, hit: p.hit.slice() })),
    checkpoint: { ...s.checkpoint },
    events: [],
  };
}

/** Where a solid is at time t. */
export function solidAt(s: Solid, t: number): { x: number; y: number } {
  if (!s.move) return { x: s.x, y: s.y };
  const a = (2 * Math.PI * t) / s.move.period + s.move.phase;
  return { x: s.x + s.move.ax * Math.sin(a), y: s.y + s.move.ay * Math.sin(a) };
}

export const overlap = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) =>
  ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

/** The hand weapon's hit box (lathi, rassi, dhaal push) while a swing can hit, else null. */
export function lathiBox(h: Hero, reach = LATHI_REACH): { x: number; y: number; w: number; h: number } | null {
  if (h.attackT <= 0) return null;
  const into = ATTACK_T - h.attackT;
  if (into < ATTACK_FROM || into > ATTACK_TO) return null;
  return { x: h.facing > 0 ? h.x + HERO_W - 0.1 : h.x - reach + 0.1, y: h.y + 0.05, w: reach, h: 0.9 };
}

/** How far the tail reaches in this level (longer in Aranya's teaching levels 3 to 10). */
export function grabRadius(level: Level): number {
  return level.kingdom === 1 && level.id >= 3 && level.id <= 10 ? GRAB_R * TEACH_GRAB : GRAB_R;
}

/**
 * The hook the tail could grab right now if jump were held (or -1): in the air,
 * not swinging, a hook above Veer's head within reach. The picture makes it
 * glow; the teaching levels show "keep holding Jump".
 */
export function hookInReach(s: State, level: Level): number {
  const h = s.hero;
  if (h.onGround || h.swing) return -1;
  const cx = h.x + HERO_W / 2, cy = h.y + HERO_H / 2;
  let best = -1, bestD = grabRadius(level);
  for (let i = 0; i < level.hooks.length; i++) {
    if (i === h.regrabHook && h.regrabT > 0) continue;
    const k = level.hooks[i];
    if (k.y < cy + 0.5) continue;
    const d = Math.hypot(k.x - cx, k.y - cy);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

/** Gate box: Veer rings the bell by walking into the gate. */
export function gateBox(level: Level) { return { x: level.finish.x, y: level.finish.y, w: 1.2, h: 2.6 }; }

/** One step of the game. Changes `s` in place. */
export function step(s: State, level: Level, input: Input): void {
  if (s.status !== 'playing') return;
  const h = s.hero;
  const t0 = s.t;
  s.t += DT;

  const jumpPressed = input.jump && !h.prevJump;
  h.prevJump = input.jump;
  if (jumpPressed) h.jumpBufferT = BUFFER; else h.jumpBufferT = Math.max(0, h.jumpBufferT - DT);
  if (input.dir !== 0) h.facing = input.dir;
  if (h.regrabT > 0) h.regrabT -= DT;
  if (h.attackCd > 0) h.attackCd -= DT;
  if (h.attackT > 0) h.attackT -= DT;

  if (h.dashCd > 0) h.dashCd -= DT;
  if (h.spinCd > 0) h.spinCd -= DT;
  if (h.spinT > 0) h.spinT -= DT;

  // ---- switch weapon
  if (input.weapon && input.weapon !== s.weapon && s.weapons.includes(input.weapon)) {
    s.weapon = input.weapon; h.attackT = 0; h.combo = 0; s.events.push('switch');
  }
  // ---- attack with the weapon in hand (the lathi: three quick swings make a combo)
  const attackPressed = input.attack && !h.prevAttack;
  h.prevAttack = input.attack;
  const wpn = weaponStats(s);
  s.blocking = wpn.kind === 'shield' && input.attack && !h.swing;
  if (attackPressed && h.attackCd <= 0 && !h.swing && h.spinT <= 0) {
    h.attackCd = wpn.id === 'lathi' ? ATTACK_CD * (wpn.cooldown / WEAPONS.lathi.cooldown) : wpn.cooldown;
    if (wpn.kind === 'melee' || wpn.kind === 'reach' || wpn.kind === 'shield') {
      h.combo = wpn.kind === 'melee' && s.t - h.lastSwingT <= COMBO_WINDOW && h.combo < 3 ? h.combo + 1 : 1;
      h.lastSwingT = s.t;
      h.attackT = ATTACK_T; h.swingNo += 1;
      s.events.push(h.combo === 3 ? 'combo3' : 'swing');
    } else if (wpn.kind === 'quake') {
      quake(s, level, wpn);
    } else {
      throwProjectile(s, wpn);
    }
  }
  // ---- the spin
  const specialPressed = !!input.special && !h.prevSpecial;
  h.prevSpecial = !!input.special;
  if (specialPressed && h.spinCd <= 0 && !h.swing) {
    h.spinT = SPIN_T; h.spinCd = SPIN_CD; h.spinNo += 1; h.attackT = 0;
    s.events.push('spin');
  }
  // ---- the bracelet power (the newest bracelet)
  if (s.powerCd > 0) s.powerCd -= DT;
  if (s.powerT > 0) s.powerT -= DT;
  const powerPressed = !!input.power && !s.prevPower;
  s.prevPower = !!input.power;
  if (powerPressed && s.powerCd <= 0 && s.bracelets.length) usePower(s, level);
  // ---- the dash
  const dashPressed = !!input.dash && !h.prevDash;
  h.prevDash = !!input.dash;
  if (dashPressed && h.dashCd <= 0 && !h.dashUsed && !h.swing) {
    h.dashT = DASH_T; h.dashCd = DASH_CD; h.dashUsed = !h.onGround; s.dashes += 1;
    if (input.dir !== 0) h.facing = input.dir;
    s.events.push('dash');
  }

  if (h.swing) swingStep(s, level, input);
  else moveStep(s, level, input, jumpPressed, t0);

  // ---- creatures move, the lathi hits them, they hurt Veer
  creaturesStep(s, level);
  if (s.boss && level.boss) bossStep(s, level, level.boss);

  // ---- shells, fruit, checkpoints
  for (let i = 0; i < level.kaudi.length; i++) {
    if (s.kaudi[i]) continue;
    const k = level.kaudi[i];
    if (overlap(h.x, h.y, HERO_W, HERO_H, k.x - PICK_R, k.y - PICK_R, PICK_R * 2, PICK_R * 2)) { s.kaudi[i] = true; s.kaudiCount += 1; s.events.push('kaudi'); }
  }
  for (let i = 0; i < level.jamun.length; i++) {
    if (s.jamun[i]) continue;
    const k = level.jamun[i];
    if (overlap(h.x, h.y, HERO_W, HERO_H, k.x - PICK_R, k.y - PICK_R, PICK_R * 2, PICK_R * 2)) {
      s.jamun[i] = true; s.jamunCount += 1; s.events.push('jamun');
      if (s.hearts < HEARTS) s.hearts += 1; // fruit heals a heart
    }
  }
  for (const cp of level.checkpoints) {
    if (cp.x > s.checkpoint.x && h.x >= cp.x && h.onGround) { s.checkpoint = { x: cp.x, y: cp.y }; s.events.push('checkpoint'); }
  }

  // ---- thorns
  if (h.invulnT > 0) h.invulnT -= DT;
  else {
    for (const hz of level.hazards) {
      if (overlap(h.x + 0.08, h.y + 0.02, HERO_W - 0.16, HERO_H - 0.1, hz.x, hz.y, hz.w, hz.h)) { hurt(s, 'hit', hz.x + hz.w / 2); break; }
    }
  }

  // ---- fell
  if (h.y < FALL_Y && s.status === 'playing') {
    if (!s.freeFallUsed && hasFreeFall(level)) { s.freeFallUsed = true; s.events.push('fall', 'freeFall'); h.invulnT = INVULN; }
    else hurt(s, 'fall', h.x);
    if (s.status === 'playing') respawn(s);
  }

  // ---- ring the bell
  const g = gateBox(level);
  const bossDone = !s.boss || s.boss.phase === 'calm';
  if (s.status === 'playing' && bossDone && overlap(h.x, h.y, HERO_W, HERO_H, g.x, g.y, g.w, g.h)) { s.status = 'won'; s.events.push('win'); }
}

/** The newest bracelet's power: a gust, a shake, a flash… (boss.ts, POWERS). */
function usePower(s: State, level: Level) {
  const id = s.bracelets[s.bracelets.length - 1];
  const pw = POWERS[id];
  const h = s.hero;
  s.powerCd = POWER_CD; s.powerT = 0.5; s.powerNo += 1;
  s.events.push('power');
  const hcx = h.x + HERO_W / 2, hcy = h.y + HERO_H / 2;
  const inReach = (x: number, y: number, w: number, hh: number) => {
    const dx = x + w / 2 - hcx, dy = y + hh / 2 - hcy;
    if (Math.abs(dy) > 2) return false;
    return pw.around ? Math.abs(dx) <= pw.reach + w / 2 : dx * h.facing > -0.3 && Math.abs(dx) <= pw.reach + w / 2;
  };
  let chained = 0;
  level.creatures.forEach((def, i) => {
    const c = s.creatures[i];
    if (c.calmed || !inReach(c.x, c.y, def.w, def.h)) return;
    if (pw.chain !== undefined && chained >= pw.chain) return;
    chained++;
    if (pw.slow) { s.slowT[i] = 5; return; }
    const dir = c.x + def.w / 2 > hcx ? 1 : -1;
    if (pw.damage > 0) damage(s, def, c, pw.damage, dir, pw.push, pw.stun);
    else { c.stunT = Math.max(c.stunT, pw.stun); }
  });
  // seeds in reach are blown away
  s.seeds = s.seeds.filter((sd) => !inReach(sd.x - SEED_R, sd.y - SEED_R, SEED_R * 2, SEED_R * 2));
  const b = s.boss, bd = level.boss;
  if (b && bd && b.phase !== 'calm' && inReach(b.x, b.y, bd.w, bd.h) && b.lastPowerBy !== s.powerNo) {
    b.lastPowerBy = s.powerNo;
    if (pw.damage > 0) hitBoss(s, bd, pw.damage);
    else if (pw.stun >= 2 && b.phase !== 'dizzy') { b.phase = 'dizzy'; b.phaseT = 0; s.events.push('bossDizzy'); }
  }
}

/** A hit on the boss: only counts while it's dizzy. */
function hitBoss(s: State, def: BossDef, amount: number): boolean {
  const b = s.boss!;
  if (b.phase !== 'dizzy') { s.events.push('clang'); return false; }
  b.hp -= amount; b.flashT = 0.25;
  if (b.hp <= 0) {
    b.hp = 0; b.phase = 'calm'; s.calmedCount += 1;
    if (!s.broken.includes(def.lock)) s.broken.push(def.lock); // the stone closing the arena crumbles
    s.waves = []; s.seeds = [];
    s.events.push('bossCalm');
  } else s.events.push('bossHit');
  return true;
}

function bossStep(s: State, level: Level, def: BossDef) {
  const b = s.boss!;
  const h = s.hero;
  if (b.flashT > 0) b.flashT -= DT;
  // shockwaves roll along the ground; seeds fall
  for (const w of s.waves) { w.x += w.dir * WAVE_V * DT; w.t += DT; }
  s.waves = s.waves.filter((w) => w.t < WAVE_LIFE && w.x > def.x0 - 1 && w.x < def.x1 + 1);
  for (const sd of s.seeds) { sd.vy -= G * 0.6 * DT; sd.x += sd.vx * DT; sd.y += sd.vy * DT; }
  s.seeds = s.seeds.filter((sd) => sd.y > def.y - 0.2);
  if (b.phase === 'calm') return;
  b.phaseT += DT;
  const hcx = h.x + HERO_W / 2;
  const bcx = b.x + def.w / 2;
  const face = (hcx < bcx ? -1 : 1) as 1 | -1;
  // the boss wakes up only once Veer is in the arena
  if (h.x < def.x0 - 0.5) { b.phaseT = 0; return; }
  switch (b.phase) {
    case 'walk': {
      b.dir = face;
      if (Math.abs(hcx - bcx) > 2.6 + def.w / 2) b.x += face * def.speed * DT;
      if (b.phaseT >= WALK_T) { b.phase = 'wind'; b.phaseT = 0; }
      break;
    }
    case 'wind': {
      b.dir = face;
      if (b.phaseT >= WIND_T) {
        const mv = def.moves[b.next % def.moves.length]; b.next += 1;
        b.phase = mv; b.phaseT = 0;
        if (mv === 'stomp') {
          s.waves.push({ x: b.x - WAVE_W, y: def.y, dir: -1, t: 0 }, { x: b.x + def.w, y: def.y, dir: 1, t: 0 });
          s.events.push('bossStomp');
        } else if (mv === 'spit') {
          for (let i = 0; i < 3; i++) {
            const dx = hcx - bcx + (i - 1) * 1.5;
            const tFly = 1.1;
            s.seeds.push({ x: bcx, y: def.y + def.h, vx: dx / tFly, vy: 0.5 * G * 0.6 * tFly - (def.h - 0.5) / tFly });
          }
          s.events.push('bossSpit');
        } else s.events.push('bossCharge');
      }
      break;
    }
    case 'stomp': case 'spit': {
      if (b.phaseT >= 0.4) { b.phase = 'dizzy'; b.phaseT = 0; s.events.push('bossDizzy'); }
      break;
    }
    case 'charge': {
      b.x += b.dir * CHARGE_V * DT;
      const hitEdge = b.x <= def.x0 || b.x + def.w >= def.x1;
      b.x = Math.max(def.x0, Math.min(def.x1 - def.w, b.x));
      if (hitEdge || b.phaseT > 3) { b.phase = 'dizzy'; b.phaseT = 0; s.events.push('bossDizzy'); }
      break;
    }
    case 'dizzy': {
      if (b.phaseT >= DIZZY_T) { b.phase = 'walk'; b.phaseT = 0; }
      break;
    }
  }
  // Veer's weapons on the boss
  const wpn = weaponStats(s);
  const hand = wpn.kind === 'melee' || wpn.kind === 'reach' || wpn.kind === 'shield';
  const box = hand ? lathiBox(h, wpn.range) : null;
  if (box && b.lastHitBy !== h.swingNo && overlap(box.x, box.y, box.w, box.h, b.x, b.y, def.w, def.h)) {
    b.lastHitBy = h.swingNo;
    hitBoss(s, def, wpn.kind === 'melee' && h.combo === 3 ? 2 : wpn.damage);
  }
  if (h.spinT > 0 && b.lastSpinBy !== h.spinNo && Math.hypot(bcx - hcx, b.y + def.h / 2 - (h.y + HERO_H / 2)) <= SPIN_R + def.w / 2) {
    b.lastSpinBy = h.spinNo; hitBoss(s, def, 1);
  }
  if (s.weapon === 'dhol' && h.attackT > 0 && b.lastHitBy !== h.swingNo && Math.abs(bcx - hcx) <= wpn.range + def.w / 2) {
    b.lastHitBy = h.swingNo; hitBoss(s, def, wpn.damage);
  }
  s.projectiles = s.projectiles.filter((p) => {
    if (b.phase === 'calm' || !overlap(p.x - PROJ_R, p.y - PROJ_R, PROJ_R * 2, PROJ_R * 2, b.x, b.y, def.w, def.h)) return true;
    hitBoss(s, def, p.damage);
    return WEAPONS[p.weapon].kind === 'boomerang' && !p.returning ? (p.returning = true, p.hit = [], true) : false;
  });
  // the boss, its waves and seeds hurt Veer (not while it's dizzy or calm)
  if (h.invulnT <= 0 && h.dashT <= 0 && s.status === 'playing') {
    const ph = b.phase as BossState['phase']; // (a hit above may have calmed it)
    const touching = ph !== 'dizzy' && ph !== 'calm' && overlap(h.x + 0.08, h.y + 0.02, HERO_W - 0.16, HERO_H - 0.1, b.x, b.y, def.w, def.h);
    const wave = s.waves.some((w) => overlap(h.x + 0.08, h.y + 0.02, HERO_W - 0.16, HERO_H - 0.1, w.x, w.y, WAVE_W, WAVE_H));
    const seed = s.seeds.some((sd) => overlap(h.x + 0.08, h.y + 0.02, HERO_W - 0.16, HERO_H - 0.1, sd.x - SEED_R, sd.y - SEED_R, SEED_R * 2, SEED_R * 2));
    if (touching || wave || seed) hurt(s, 'hit', touching ? bcx : h.x + HERO_W / 2 + h.facing);
  }
}

function moveStep(s: State, level: Level, input: Input, jumpPressed: boolean, t0: number) {
  const h = s.hero;
  // a moving platform carries Veer along
  if (h.onGround && h.standing >= 0) {
    const sd = level.solids[h.standing];
    if (sd.move) { const a = solidAt(sd, t0), b = solidAt(sd, s.t); h.x += b.x - a.x; h.y = b.y + sd.h; }
  }

  // horizontal: build up to running speed; stop quickly when no direction is held
  const fx = h.onGround && h.standing >= 0 ? GROUND_FX[level.solids[h.standing]?.skin] : undefined;
  const run = (hasFriend(s, 'bagh') ? RUN * TIGER_RUN : RUN) * (fx?.speed ?? 1);
  const target = input.dir * run;
  const acc = h.onGround ? ACCEL_GROUND * (fx?.accel ?? 1) : ACCEL_AIR;
  if (h.dashT > 0) {
    h.dashT -= DT; h.vx = h.facing * DASH_V; h.vy = 0; // a dash flies flat
    if (h.dashT <= 0) h.vx = h.facing * RUN;
  } else if (!h.onGround && input.dir !== 0 && Math.sign(h.vx) === input.dir && Math.abs(h.vx) > run) {
    // flung by a swing: keep most of that speed while still steering the same way
    h.vx -= Math.sign(h.vx) * Math.min(Math.abs(h.vx) - run, AIR_DRAG * DT);
  } else if (h.vx < target) h.vx = Math.min(target, h.vx + acc * DT);
  else if (h.vx > target) h.vx = Math.max(target, h.vx - acc * DT);

  // jumps: from the ground (or just after leaving it), then once more in the air
  const canGroundJump = h.onGround || h.sinceGround < COYOTE;
  if (h.jumpBufferT > 0 && canGroundJump && h.jumpsUsed === 0) {
    h.vy = JUMP_V; h.onGround = false; h.standing = -1; h.jumpsUsed = 1; h.rising = true; h.jumpBufferT = 0;
    s.jumps += 1; s.events.push('jump');
  } else if (jumpPressed && !canGroundJump && h.jumpsUsed < 2) {
    h.vy = JUMP2_V; h.jumpsUsed = 2; h.rising = true; h.jumpBufferT = 0;
    s.jumps += 1; s.events.push('jump2');
  } else if (jumpPressed && !canGroundJump && h.jumpsUsed === 2 && hasFriend(s, 'saras')) {
    // Saras the crane lifts Veer once more
    h.vy = CRANE_V; h.jumpsUsed = 3; h.rising = true; h.jumpBufferT = 0;
    s.jumps += 1; s.events.push('jump3');
  }
  if (h.rising && (!input.jump || h.vy <= 0)) { if (h.vy > 0 && !input.jump) h.vy *= JUMP_CUT; h.rising = false; }

  // tail grab: in the air, jump held, a hook close by
  if (!h.onGround && input.jump) {
    const cx = h.x + HERO_W / 2, cy = h.y + HERO_H / 2;
    // only hooks above Veer's head, within the tail's reach
    const best = hookInReach(s, level);
    if (best >= 0) {
      const k = level.hooks[best];
      const len = Math.max(ROPE_MIN, Math.min(ROPE_MAX, Math.hypot(k.x - cx, k.y - cy)));
      const ang = Math.atan2(cx - k.x, k.y - cy);
      // keep the speed Veer had, turned into swinging speed
      const omega = (h.vx * Math.cos(ang) + h.vy * Math.sin(ang)) / len;
      h.swing = { hook: best, len, ang, omega };
      h.vx = 0; h.vy = 0; h.rising = false; h.jumpsUsed = 1; h.dashUsed = false; h.dashT = 0;
      s.swings += 1; s.events.push('grab');
      placeOnSwing(h, level);
      return;
    }
  }

  if (!h.onGround && h.dashT <= 0) {
    h.vy -= G * DT; if (h.vy < -24) h.vy = -24;
    // Mor the peacock: hold jump while falling to glide
    if (input.jump && !h.rising && h.vy < -GLIDE_VMAX && hasFriend(s, 'mor')) { h.vy = -GLIDE_VMAX; if (s.t % 0.5 < DT) s.events.push('glide'); }
  }

  // move and collide: x, then y
  const prevX = h.x, prevY = h.y;
  h.x += h.vx * DT;
  for (let i = 0; i < level.solids.length; i++) {
    const sd = level.solids[i];
    if (sd.oneWay || !solidHere(s, i)) continue;
    const p = solidAt(sd, s.t);
    if (overlap(h.x, h.y + 0.02, HERO_W, HERO_H - 0.04, p.x, p.y, sd.w, sd.h)) {
      if (sd.breakable && hasFriend(s, 'haathi')) { s.broken.push(i); s.events.push('smash'); continue; }
      if (prevX + HERO_W <= p.x + 0.05) h.x = p.x - HERO_W - 0.001;
      else if (prevX >= p.x + sd.w - 0.05) h.x = p.x + sd.w + 0.001;
      h.vx = 0;
    }
  }
  const wasGround = h.onGround;
  if (!h.onGround) {
    h.y += h.vy * DT;
    for (let i = 0; i < level.solids.length; i++) {
      const sd = level.solids[i];
      if (!solidHere(s, i)) continue;
      const p = solidAt(sd, s.t);
      const top = p.y + sd.h;
      if (h.x + HERO_W <= p.x + 0.02 || h.x >= p.x + sd.w - 0.02) continue;
      if (h.vy <= 0 && prevY >= top - 0.05 && h.y <= top) {
        h.y = top; h.vy = 0; h.onGround = true; h.standing = i; h.jumpsUsed = 0; h.rising = false; h.dashUsed = false;
        break;
      }
      if (!sd.oneWay && h.vy > 0 && prevY + HERO_H <= p.y + 0.05 && h.y + HERO_H > p.y) { h.y = p.y - HERO_H; h.vy = 0; h.rising = false; }
    }
    if (h.onGround && !wasGround) {
      s.events.push('land');
      if (h.jumpBufferT > 0) { h.vy = JUMP_V; h.onGround = false; h.standing = -1; h.jumpsUsed = 1; h.rising = true; h.jumpBufferT = 0; s.jumps += 1; s.events.push('jump'); }
    }
  } else {
    // walked off an edge?
    const sd = solidHere(s, h.standing) ? level.solids[h.standing] : undefined;
    const p = sd ? solidAt(sd, s.t) : null;
    const under = p && sd && h.x + HERO_W > p.x + 0.02 && h.x < p.x + sd.w - 0.02;
    if (!under) {
      let found = -1;
      for (let i = 0; i < level.solids.length; i++) {
        if (!solidHere(s, i)) continue;
        const q = level.solids[i], qp = solidAt(q, s.t);
        if (Math.abs(qp.y + q.h - h.y) < 0.05 && h.x + HERO_W > qp.x + 0.02 && h.x < qp.x + q.w - 0.02) { found = i; break; }
      }
      if (found >= 0) h.standing = found;
      else { h.onGround = false; h.standing = -1; h.sinceGround = 0; h.vy = 0; }
    }
  }
  if (h.onGround) h.sinceGround = 0;
  else { h.sinceGround += DT; if (h.sinceGround >= COYOTE && h.jumpsUsed === 0) h.jumpsUsed = 1; }
}

function placeOnSwing(h: Hero, level: Level) {
  const sw = h.swing!;
  const k = level.hooks[sw.hook];
  h.x = k.x + Math.sin(sw.ang) * sw.len - HERO_W / 2;
  h.y = k.y - Math.cos(sw.ang) * sw.len - HERO_H / 2;
}

function swingStep(s: State, level: Level, input: Input) {
  const h = s.hero;
  const sw = h.swing!;
  // a pendulum; holding left or right pumps it
  const alpha = -(G / sw.len) * Math.sin(sw.ang) + input.dir * SWING_PUMP * Math.cos(sw.ang) - SWING_DAMP * sw.omega;
  sw.omega += alpha * DT;
  const prevAng = sw.ang;
  sw.ang += sw.omega * DT;
  if (sw.ang > 2.4) { sw.ang = 2.4; sw.omega = 0; }
  if (sw.ang < -2.4) { sw.ang = -2.4; sw.omega = 0; }
  const px = h.x, py = h.y;
  placeOnSwing(h, level);
  // swung into a rock? bounce back a little
  for (let i = 0; i < level.solids.length; i++) {
    const sd = level.solids[i];
    if (sd.oneWay || !solidHere(s, i)) continue;
    const p = solidAt(sd, s.t);
    if (overlap(h.x, h.y, HERO_W, HERO_H, p.x, p.y, sd.w, sd.h)) { sw.ang = prevAng; sw.omega *= -0.3; h.x = px; h.y = py; break; }
  }
  if (Math.abs(sw.omega) > 0.01) h.facing = sw.omega > 0 ? 1 : -1;
  if (!input.jump) {
    // let go: fly off along the swing
    h.vx = sw.omega * sw.len * Math.cos(sw.ang) * RELEASE_FLING;
    h.vy = sw.omega * sw.len * Math.sin(sw.ang) * RELEASE_FLING + RELEASE_BOOST;
    h.regrabHook = sw.hook; h.regrabT = REGRAB_T;
    h.swing = null; h.onGround = false; h.standing = -1; h.sinceGround = COYOTE; h.jumpsUsed = 1; h.rising = false;
    s.events.push('release');
  }
}

function creaturesStep(s: State, level: Level) {
  const h = s.hero;
  const wpn = weaponStats(s);
  const hand = wpn.kind === 'melee' || wpn.kind === 'reach' || wpn.kind === 'shield';
  const box = hand ? lathiBox(h, wpn.range) : null;
  projectilesStep(s, level);
  // cages: any hit frees the friend inside
  (level.cages ?? []).forEach((cg, i) => {
    if (s.cagesOpen[i]) return;
    const cx = cg.x - CAGE_W / 2;
    const hcx = h.x + HERO_W / 2, hcy = h.y + HERO_H / 2;
    const hitBox = box && overlap(box.x, box.y, box.w, box.h, cx, cg.y, CAGE_W, CAGE_H);
    const hitSpin = h.spinT > 0 && Math.hypot(cg.x - hcx, cg.y + CAGE_H / 2 - hcy) <= SPIN_R + CAGE_W / 2;
    const hitQuake = s.weapon === 'dhol' && h.attackT > 0 && Math.abs(cg.x - hcx) <= wpn.range + 0.5 && Math.abs(cg.y - h.y) < 1.2;
    const hitShot = s.projectiles.some((p) => overlap(p.x - PROJ_R, p.y - PROJ_R, PROJ_R * 2, PROJ_R * 2, cx, cg.y, CAGE_W, CAGE_H));
    if (hitBox || hitSpin || hitQuake || hitShot) {
      s.cagesOpen[i] = true;
      if (!s.friends.includes(cg.friend)) s.friends.push(cg.friend);
      s.events.push('free');
    }
  });
  for (let i = 0; i < level.creatures.length; i++) {
    const def = level.creatures[i], c = s.creatures[i];
    if (c.calmed) continue;
    if (s.slowT[i] > 0) s.slowT[i] -= DT;
    if (c.stunT > 0) c.stunT -= DT;
    else if (s.slowT[i] > 0 && Math.floor(s.t * 60) % 3 !== 0) { /* sand: slowed to a third */ }
    else if (def.fly) {
      c.x += c.dir * def.speed * DT;
      if (c.x < def.x0) { c.x = def.x0; c.dir = 1; } else if (c.x + def.w > def.x1) { c.x = def.x1 - def.w; c.dir = -1; }
      c.y = def.y + def.fly.amp * Math.sin((2 * Math.PI * s.t) / def.fly.period);
    } else {
      c.x += c.dir * def.speed * DT;
      if (c.x < def.x0) { c.x = def.x0; c.dir = 1; } else if (c.x + def.w > def.x1) { c.x = def.x1 - def.w; c.dir = -1; }
    }
    // the spin hits everything close by, from any side
    const hcx = h.x + HERO_W / 2, hcy = h.y + HERO_H / 2;
    if (h.spinT > 0 && c.lastSpinBy !== h.spinNo && Math.hypot(c.x + def.w / 2 - hcx, c.y + def.h / 2 - hcy) <= SPIN_R + def.w / 2) {
      c.lastSpinBy = h.spinNo;
      damage(s, def, c, 1, (c.x + def.w / 2 > hcx ? 1 : -1));
      continue;
    }
    // the lathi
    if (box && c.lastHitBy !== h.swingNo && overlap(box.x, box.y, box.w, box.h, c.x, c.y, def.w, def.h)) {
      c.lastHitBy = h.swingNo;
      const big = wpn.kind === 'melee' && h.combo === 3;
      // a shell blocks hits from the front (the creature facing Veer) unless it's the big third hit
      const fromFront = c.dir === -h.facing;
      if (def.armored && fromFront && !big) {
        c.stunT = 0.35; c.x = Math.max(def.x0, Math.min(def.x1 - def.w, c.x + h.facing * 0.15));
        s.events.push('clang');
        continue;
      }
      const push = wpn.kind === 'shield' ? 1.5 : big ? 1.2 : 0.25;
      damage(s, def, c, big ? 3 : wpn.damage, h.facing, push, wpn.stun, s.weapon);
      continue;
    }
    // the shield, held up, stops a creature coming from the front
    if (s.blocking && h.invulnT <= 0 && overlap(h.x - 0.05, h.y, HERO_W + 0.1, HERO_H, c.x, c.y, def.w, def.h)) {
      const inFront = (c.x + def.w / 2 - (h.x + HERO_W / 2)) * h.facing > 0;
      if (inFront) {
        c.x = Math.max(def.x0, Math.min(def.x1 - def.w, c.x + h.facing * 0.6)); c.stunT = 0.5; c.dir = h.facing > 0 ? 1 : -1;
        s.events.push('block');
        continue;
      }
    }
    // touching an angry creature hurts (a dash slips past)
    if (h.invulnT <= 0 && h.dashT <= 0 && overlap(h.x + 0.08, h.y + 0.02, HERO_W - 0.16, HERO_H - 0.1, c.x, c.y, def.w, def.h)) hurt(s, 'hit', c.x + def.w / 2);
  }
}

function damage(s: State, def: Creature, c: CreatureState, amount: number, dir: number, push = 0.6, stun?: number, by?: WeaponId) {
  c.hp -= amount; c.stunT = Math.max(c.stunT, stun ?? 0.4);
  if (by) s.weaponHits[by] = (s.weaponHits[by] ?? 0) + 1;
  c.x = Math.max(def.x0, Math.min(def.x1 - def.w, c.x + dir * push));
  if (c.hp <= 0) { c.calmed = true; s.calmedCount += 1; s.events.push('calm'); }
  else s.events.push('hitCreature');
}

/** Dhol: a drum beat shakes the ground around Veer; hits every creature on the ground in reach, shell or not. */
function quake(s: State, level: Level, w: WeaponDef) {
  const h = s.hero;
  const cx = h.x + HERO_W / 2;
  s.events.push('quake');
  h.attackT = ATTACK_T; h.swingNo += 1;
  level.creatures.forEach((def, i) => {
    const c = s.creatures[i];
    if (c.calmed || def.fly) return;
    const d = Math.abs(c.x + def.w / 2 - cx);
    if (d <= w.range + def.w / 2 && Math.abs(c.y - h.y) < 1.2) damage(s, def, c, w.damage, c.x + def.w / 2 > cx ? 1 : -1, 0.5, 0.6, w.id);
  });
}

function throwProjectile(s: State, w: WeaponDef) {
  const h = s.hero;
  const dir = h.facing;
  const sp = w.speed ?? 10;
  const p: Projectile = {
    weapon: w.id, x: h.x + HERO_W / 2 + dir * 0.4, y: h.y + 0.55, vx: dir * sp, vy: 0,
    t: 0, life: w.range / sp, damage: w.damage, pierce: w.pierce ?? 1, stun: w.stun ?? 0.4, hit: [], dir,
  };
  if (w.kind === 'roll') { p.y = h.y + 0.2; }
  if (w.kind === 'spray') { p.vy = 3.2; p.life = (w.range / sp) * 1.3; }
  if (w.kind === 'boomerang') { p.life = 6; }
  if (w.kind === 'hover') { p.life = w.range / sp + 1.2; }
  s.projectiles.push(p);
  h.attackT = ATTACK_T * 0.6;
  s.events.push('throw');
}

export const PROJ_R = 0.25;

function projectilesStep(s: State, level: Level) {
  const h = s.hero;
  const keep: Projectile[] = [];
  for (const p of s.projectiles) {
    const w = WEAPONS[p.weapon];
    p.t += DT;
    if (w.kind === 'spray') p.vy -= G * 0.5 * DT;
    if (w.kind === 'boomerang') {
      const out = (w.range * (1 + Math.min(0.5, (s.tiers[p.weapon] ?? 0) * 0.05))) / Math.abs(p.vx || 1);
      if (!p.returning && p.t >= out) { p.returning = true; p.hit = []; }
      if (p.returning) {
        const tx = h.x + HERO_W / 2, ty = h.y + 0.55;
        const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
        const sp = w.speed ?? 11;
        p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
        if (d < 0.5) continue; // caught
      }
    }
    if (w.kind === 'hover') {
      const flyT = p.life - 1.2;
      if (p.t >= flyT) { p.vx = 0; if (Math.floor(p.t / 0.3) !== Math.floor((p.t - DT) / 0.3)) p.hit = []; }
    }
    p.x += p.vx * DT; p.y += p.vy * DT;
    if (p.t > p.life) continue;
    // walls stop most things (a valari turns back, a chakri stops and spins)
    let blocked = false;
    for (let i = 0; i < level.solids.length; i++) {
      const sd = level.solids[i];
      if (sd.oneWay || !solidHere(s, i)) continue;
      const q = solidAt(sd, s.t);
      if (p.x > q.x && p.x < q.x + sd.w && p.y > q.y && p.y < q.y + sd.h) { blocked = true; break; }
    }
    if (blocked) {
      if (w.kind === 'boomerang' && !p.returning) { p.returning = true; p.hit = []; }
      else if (w.kind === 'hover') { p.x -= p.vx * DT; p.vx = 0; }
      else continue;
    }
    // hit creatures
    let gone = false;
    const r = w.kind === 'hover' ? 0.9 : PROJ_R;
    for (let i = 0; i < level.creatures.length && !gone; i++) {
      const def = level.creatures[i], c = s.creatures[i];
      if (c.calmed || p.hit.includes(i)) continue;
      if (!overlap(p.x - r, p.y - r, r * 2, r * 2, c.x, c.y, def.w, def.h)) continue;
      p.hit.push(i);
      const travelDir = p.vx >= 0 ? 1 : -1;
      if (def.armored && c.dir === -travelDir && w.kind !== 'hover') {
        c.stunT = Math.max(c.stunT, 0.3); s.events.push('clang');
        if (w.kind !== 'boomerang') gone = true;
        continue;
      }
      damage(s, def, c, p.damage, travelDir, 0.3, p.stun, p.weapon);
      p.pierce -= 1;
      if (p.pierce <= 0) gone = true;
    }
    if (!gone) keep.push(p);
  }
  s.projectiles = keep;
}

function hurt(s: State, kind: 'hit' | 'fall', fromX: number) {
  const h = s.hero;
  s.hearts -= 1;
  if (kind === 'hit') {
    s.hits += 1;
    // knocked back, away from what hit him
    if (h.swing) h.swing = null;
    h.vx = (h.x + HERO_W / 2 < fromX ? -1 : 1) * KNOCK_V; h.vy = 6; h.onGround = false; h.standing = -1; h.jumpsUsed = 1;
  } else s.falls += 1;
  h.invulnT = INVULN;
  s.events.push(kind);
  if (s.hearts <= 0) { s.status = 'lost'; s.events.push('lose'); }
}

function respawn(s: State) {
  const h = s.hero;
  h.x = s.checkpoint.x; h.y = s.checkpoint.y + 0.01; h.vx = 0; h.vy = 0;
  h.onGround = false; h.standing = -1; h.swing = null; h.jumpsUsed = 1; h.sinceGround = COYOTE; h.rising = false; h.dashT = 0; h.dashUsed = false;
}

/** The three star goals, each met or not (shown on the level card before and after a run). */
export function starGoals(s: State, level: Level): { bell: boolean; hearts: boolean; fruit: boolean; fruitNeed: number } {
  const fruitNeed = Math.ceil(level.kaudi.length * 0.7);
  return { bell: s.status === 'won', hearts: s.continues === 0 && s.hits + s.falls <= 1, fruit: level.kaudi.length === 0 || s.kaudiCount >= fruitNeed, fruitNeed };
}
/**
 * 1 to 3 stars: ring the bell = 1; lose no more than one heart = +1; at least
 * 70% of the fruit = +1. Carrying on from a flag still lets the fruit star count (2 at most).
 */
export function starsFor(s: State, level: Level): 0 | 1 | 2 | 3 {
  if (s.status !== 'won') return 0;
  const g = starGoals(s, level);
  return (1 + (g.hearts ? 1 : 0) + (g.fruit ? 1 : 0)) as 1 | 2 | 3;
}

/** The weekly speed run's score: the faster the higher (only for a finished run without carrying on). */
export function speedScoreFor(s: State): number {
  if (s.status !== 'won' || s.continues > 0) return 0;
  return Math.max(1, Math.min(60_000, Math.round((600 - s.t) * 100)));
}

/** Points: shells 10, fruit 20, creatures calmed 40, hearts left 30, and a time bonus. */
export function scoreFor(s: State, level: Level): number {
  const base = s.kaudiCount * 10 + s.jamunCount * 20 + s.calmedCount * 40;
  if (s.status !== 'won') return base;
  const par = (level.finish.x - level.start.x) / RUN * 1.6 + 10;
  return base + s.hearts * 30 + Math.max(0, Math.round((par - s.t) * 10));
}
