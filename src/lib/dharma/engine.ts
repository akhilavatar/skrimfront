/**
 * Dharmakshetra — the battle rules (pure TypeScript: no drawing, no sound).
 *
 * A brother of the Pandavas fights in a round arena seen from above at a
 * tilt. The arena lies on the ground plane: x across, z towards the viewer.
 * Foes come in waves; a level is won when every wave is beaten. Nobody is
 * hurt in the drawing sense: a foe who is beaten kneels, falls back and fades
 * into light. No blood anywhere.
 *
 * The same rules run the game, the replay clips and the level checker (a bot
 * that plays every trial level), so a level the checker can win can be won
 * by a player.
 *
 * Controls go in as one `Input` per fixed step of 1/60 s:
 * - mx, mz: where to move, each -1 … 1 (a joystick or the arrow keys)
 * - attack: held or not; each press swings the weapon. Three quick swings
 *   make a combo: the third is a big hit (Bhima's ground smash) that breaks a
 *   shield's guard.
 * - dodge: a press rolls quickly in the moving direction (safe while rolling)
 * - special: a press uses the brother's special move when it is charged
 */
import { rng } from './rng';
import type { LevelDef as TeerLevel } from '../teer/sim';

export const DT = 1 / 60;
export const HEARTS = 5;
export const RUN = 5;
export const HERO_R = 0.4;
export const INVULN = 0.8;
export const DODGE_V = 14, DODGE_T = 0.2, DODGE_CD = 0.7;
export const COMBO_WINDOW = 0.75;
/** Attacks turn to the nearest foe this close (helps on a phone). */
export const AIM_ASSIST = 2.8;
export const KNEEL_T = 1.4;

export type BrotherId = 'bhima' | 'arjuna' | 'yudhishthira' | 'nakula' | 'sahadeva';
export interface WeaponDef {
  reach: number; arc: number; dmg: number; swing: number; hitFrom: number; hitTo: number; cd: number;
  /** the third hit of a combo */
  big: { reach: number; arc: number; dmg: number; knock: number; breaks: boolean };
  /** the special move: reach all round, damage, how long foes are stunned, seconds to charge */
  special: { r: number; dmg: number; stun: number; charge: number; heal?: number; dash?: number; foresight?: number };
  /** running speed compared with walking on foot (Nakula rides) */
  run?: number;
  /**
   * A bow instead of a swing (Arjuna): hold Strike to draw, let go to shoot.
   * A full draw (draw seconds) flies fastest, hits hardest and goes through
   * a shield; the special looses a fan of arrows.
   */
  bow?: { draw: number; speed: number; dmg: number; fullDmg: number; range: number; fan: number };
}
export const WEAPONS: Record<BrotherId, WeaponDef> = {
  // Bhima's gada (mace): heavy, a wide swing; the third swing smashes the ground all round
  bhima: { reach: 1.7, arc: 110, dmg: 2, swing: 0.36, hitFrom: 0.1, hitTo: 0.22, cd: 0.46, big: { reach: 2.3, arc: 360, dmg: 3, knock: 6, breaks: true }, special: { r: 3.3, dmg: 3, stun: 1.6, charge: 6 } },
  // the other brothers come in the next rounds; until then they share Bhima's
  // Arjuna's bow: shoot from a distance; up close a quick push with the bow (the swing) keeps foes off
  arjuna: { reach: 1.3, arc: 100, dmg: 1, swing: 0.28, hitFrom: 0.08, hitTo: 0.18, cd: 0.36, big: { reach: 1.6, arc: 140, dmg: 1, knock: 7, breaks: false }, special: { r: 0, dmg: 3, stun: 0, charge: 7 }, bow: { draw: 0.55, speed: 16, dmg: 1, fullDmg: 3, range: 12, fan: 5 } },
  // Yudhishthira's spear: the longest reach, a narrow thrust; his special is a calm, steady stance that
  // gives back a heart and makes every foe nearby pause
  yudhishthira: { reach: 2.3, arc: 44, dmg: 2, swing: 0.32, hitFrom: 0.1, hitTo: 0.2, cd: 0.42, big: { reach: 2.8, arc: 60, dmg: 3, knock: 5, breaks: true }, special: { r: 3.4, dmg: 0, stun: 1.8, charge: 9, heal: 1 } },
  // Nakula's sword, on horseback: quick cuts, runs faster; his special is a mounted charge straight ahead
  nakula: { reach: 1.5, arc: 110, dmg: 1, swing: 0.22, hitFrom: 0.05, hitTo: 0.14, cd: 0.24, big: { reach: 1.8, arc: 170, dmg: 2, knock: 5, breaks: true }, special: { r: 1.2, dmg: 3, stun: 0.6, charge: 6, dash: 5 }, run: 1.35 },
  // Sahadeva's sword and foresight: his special shows every foe's next move for a few seconds and slows their strikes
  sahadeva: { reach: 1.5, arc: 110, dmg: 1, swing: 0.24, hitFrom: 0.06, hitTo: 0.15, cd: 0.28, big: { reach: 1.8, arc: 170, dmg: 2, knock: 4, breaks: true }, special: { r: 0, dmg: 0, stun: 0, charge: 8, foresight: 5 } },
};

/**
 * Foes in the practice field: a straw target that stands still, a practice
 * soldier with a wooden sword, and a soldier with a shield that blocks hits
 * from the front (except while he gets his breath back after a strike, or
 * against a big hit).
 */
export type FoeKind = 'dummy' | 'soldier' | 'shield' | 'target';
export interface FoeDef { hp: number; speed: number; reach: number; windup: number; strike: number; recover: number; dmg: number; turn: number; blocks: boolean; r: number; orbit?: number }
export const FOES: Record<FoeKind, FoeDef> = {
  dummy: { hp: 3, speed: 0, reach: 0, windup: 0, strike: 0, recover: 0, dmg: 0, turn: 0, blocks: false, r: 0.4 },
  soldier: { hp: 4, speed: 2.6, reach: 1.25, windup: 0.6, strike: 0.12, recover: 0.65, dmg: 1, turn: 6, blocks: false, r: 0.4 },
  shield: { hp: 6, speed: 2.1, reach: 1.25, windup: 0.75, strike: 0.12, recover: 0.8, dmg: 1, turn: 3, blocks: true, r: 0.45 },
  // a straw target carried round the field on a turning frame (archery practice)
  target: { hp: 2, speed: 0, reach: 0, windup: 0, strike: 0, recover: 0, dmg: 0, turn: 0, blocks: false, r: 0.4, orbit: 0.45 },
};

export interface Wave { kind: FoeKind; count: number }
export type LevelKind = 'normal' | 'challenge' | 'boss' | 'finale' | 'story';
export interface LevelDef {
  id: number;
  part: number;
  seed: number;
  brother: BrotherId;
  /** foes come wave by wave; the next wave comes when this one is beaten */
  waves: Wave[][];
  /** seconds */
  time: number;
  arenaR: number;
  kind: LevelKind;
  /** brothers who can fight here; with more than one, the player can switch in the battle (from part 6 on) */
  brothers?: BrotherId[];
  /** a short neutral title key (trial levels) */
  title?: string;
  /** an archery level at the turning fish target, played with Swayamvar Teer's rules (see the FishEye shot) */
  fisheye?: TeerLevel;
}

/**
 * ax, az: where to shoot (Arjuna), a direction from the brother; left out (or
 * near zero) means the nearest foe, aiming ahead of a moving one.
 */
export interface Input { mx: number; mz: number; attack: boolean; dodge: boolean; special: boolean; ax?: number; az?: number; switchTo?: BrotherId }
export const NO_INPUT: Input = { mx: 0, mz: 0, attack: false, dodge: false, special: false };

export type FoeState = 'walk' | 'windup' | 'strike' | 'recover' | 'stun' | 'kneel';
export interface Foe { id: number; kind: FoeKind; x: number; z: number; face: number; hp: number; state: FoeState; t: number; vx: number; vz: number; hitBy: number }
export interface Hero { x: number; z: number; face: number; hp: number; invuln: number; swing: number; swingId: number; combo: number; comboT: number; cd: number; dodge: number; dodgeCd: number; dx: number; dz: number; special: number; big: boolean; drawT: number; brother: BrotherId; switchCd: number; foresight: number; dash: number; dashDir: number; dashHit: number[] }
export interface Arrow { x: number; z: number; vx: number; vz: number; dmg: number; left: number; pierce: boolean; hit: number[] }
export type EventKind = 'switch' | 'heal' | 'swing' | 'hit' | 'block' | 'defeat' | 'hurt' | 'smash' | 'dodge' | 'special' | 'wave' | 'win' | 'lose' | 'shoot';
export interface GameEvent { kind: EventKind; x: number; z: number }
export interface State {
  t: number; hero: Hero; foes: Foe[]; arrows: Arrow[]; wave: number; status: 'playing' | 'won' | 'lost';
  defeated: number; hurt: number; prev: Input; events: GameEvent[]; nextId: number; rnd: () => number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angDiff = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
/** The weapon in hand: the brother fighting now (he can change in a battle), else the level's brother. */
export const weaponOf = (l: LevelDef, s?: State): WeaponDef => WEAPONS[s?.hero.brother ?? l.brother];
export const SWITCH_CD = 1.5;
export const DASH_V = 16;

function spawnWave(s: State, l: LevelDef, w: number) {
  const list = l.waves[w] ?? [];
  const total = list.reduce((a, x) => a + x.count, 0);
  let k = 0;
  const start = s.rnd() * Math.PI * 2;
  for (const g of list) for (let i = 0; i < g.count; i++, k++) {
    const a = start + (k / Math.max(1, total)) * Math.PI * 2;
    const r = l.arenaR * (g.kind === 'dummy' ? 0.45 + s.rnd() * 0.25 : g.kind === 'target' ? 0.6 + s.rnd() * 0.2 : 0.82);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    s.foes.push({ id: s.nextId++, kind: g.kind, x, z, face: Math.atan2(-z, -x), hp: FOES[g.kind].hp, state: 'walk', t: s.rnd() * 0.5, vx: 0, vz: 0, hitBy: -1 });
  }
  s.events.push({ kind: 'wave', x: 0, z: 0 });
}

export function newState(l: LevelDef): State {
  const s: State = {
    t: 0, foes: [], arrows: [], wave: 0, status: 'playing', defeated: 0, hurt: 0, prev: NO_INPUT, events: [], nextId: 1, rnd: rng(l.seed * 7919 + 13),
    hero: { x: 0, z: 0, face: -Math.PI / 2, hp: HEARTS, invuln: 0, swing: -1, swingId: 0, combo: 0, comboT: 0, cd: 0, dodge: 0, dodgeCd: 0, dx: 0, dz: 0, special: 0, big: false, drawT: -1, brother: l.brother, switchCd: 0, foresight: 0, dash: 0, dashDir: 0, dashHit: [] },
  };
  spawnWave(s, l, 0);
  return s;
}

const alive = (f: Foe) => f.state !== 'kneel';

/** One fixed step of the battle. */
export function step(s: State, l: LevelDef, inp: Input): void {
  if (s.status !== 'playing') return;
  const h = s.hero;
  // switching brothers (only where the level allows more than one)
  if (inp.switchTo && inp.switchTo !== h.brother && h.switchCd === 0 && (l.brothers ?? []).includes(inp.switchTo) && h.dodge === 0 && h.dash === 0) {
    h.brother = inp.switchTo; h.switchCd = SWITCH_CD; h.swing = -1; h.drawT = -1; h.combo = 0; h.special = Math.min(h.special, WEAPONS[h.brother].special.charge);
    s.events.push({ kind: 'switch', x: h.x, z: h.z });
  }
  const W = weaponOf(l, s);
  const pressed = (k: 'attack' | 'dodge' | 'special') => inp[k] && !s.prev[k];
  s.t += DT;

  // timers
  h.invuln = Math.max(0, h.invuln - DT);
  h.cd = Math.max(0, h.cd - DT);
  h.dodgeCd = Math.max(0, h.dodgeCd - DT);
  h.comboT = Math.max(0, h.comboT - DT);
  h.switchCd = Math.max(0, h.switchCd - DT);
  h.foresight = Math.max(0, h.foresight - DT);
  if (h.comboT === 0) h.combo = 0;
  h.special = Math.min(W.special.charge, h.special + DT);

  // moving
  const mlen = Math.hypot(inp.mx, inp.mz);
  const mx = mlen > 1 ? inp.mx / mlen : inp.mx, mz = mlen > 1 ? inp.mz / mlen : inp.mz;
  if (pressed('dodge') && h.dodgeCd === 0 && h.dodge === 0 && h.dash === 0) {
    const d = mlen > 0.1 ? [mx / Math.max(1e-6, Math.hypot(mx, mz)), mz / Math.max(1e-6, Math.hypot(mx, mz))] : [-Math.cos(h.face), -Math.sin(h.face)];
    h.dx = d[0]; h.dz = d[1]; h.dodge = DODGE_T; h.dodgeCd = DODGE_CD; h.swing = -1;
    s.events.push({ kind: 'dodge', x: h.x, z: h.z });
  }
  if (h.dash > 0) {
    // Nakula's mounted charge: straight ahead, striking every foe in the way once
    h.x += Math.cos(h.dashDir) * DASH_V * DT; h.z += Math.sin(h.dashDir) * DASH_V * DT; h.dash = Math.max(0, h.dash - DT);
    for (const f of s.foes) {
      if (!alive(f) || h.dashHit.includes(f.id)) continue;
      if (Math.hypot(f.x - h.x, f.z - h.z) <= W.special.r + FOES[f.kind].r) {
        h.dashHit.push(f.id);
        hitFoe(s, f, W.special.dmg, 6, true, h.dashDir);
        if (alive(f)) { f.state = 'stun'; f.t = W.special.stun; }
      }
    }
  } else if (h.dodge > 0) {
    h.x += h.dx * DODGE_V * DT; h.z += h.dz * DODGE_V * DT; h.dodge = Math.max(0, h.dodge - DT);
  } else {
    const slow = h.swing >= 0 ? 0.35 : h.drawT >= 0 ? 0.5 : 1;
    h.x += mx * RUN * (W.run ?? 1) * slow * DT; h.z += mz * RUN * (W.run ?? 1) * slow * DT;
    if (mlen > 0.1 && h.swing < 0 && h.drawT < 0) h.face = Math.atan2(mz, mx);
  }
  const hr = Math.hypot(h.x, h.z), maxR = l.arenaR - HERO_R;
  if (hr > maxR) { h.x *= maxR / hr; h.z *= maxR / hr; }

  // the bow: hold to draw, let go to shoot
  const bow = W.bow;
  const closeFoe = bow ? s.foes.some((f) => alive(f) && FOES[f.kind].speed > 0 && Math.hypot(f.x - h.x, f.z - h.z) < W.reach + FOES[f.kind].r) : false;
  if (bow && !closeFoe) {
    if (inp.attack && h.drawT < 0 && h.cd === 0 && h.dodge === 0) h.drawT = 0;
    if (h.drawT >= 0) {
      if (h.dodge > 0) h.drawT = -1;
      else if (inp.attack) h.drawT += DT;
      else {
        const power = Math.min(1, h.drawT / bow.draw);
        h.drawT = -1; h.cd = 0.18;
        const dir = aimOf(s, inp, bow.speed * (0.6 + 0.4 * power), bow.range);
        if (dir !== null) h.face = dir;
        shootArrow(s, h.face, bow, power);
      }
    }
  } else if (bow) h.drawT = -1;
  // attacking: aim at the nearest foe close by, then swing
  if (pressed('attack') && h.cd === 0 && h.dodge === 0 && (!bow || closeFoe)) {
    let best: Foe | null = null, bd = AIM_ASSIST;
    for (const f of s.foes) if (alive(f)) { const d = Math.hypot(f.x - h.x, f.z - h.z); if (d < bd) { bd = d; best = f; } }
    if (best) h.face = Math.atan2(best.z - h.z, best.x - h.x);
    h.combo = h.comboT > 0 ? h.combo + 1 : 1;
    h.big = h.combo >= 3;
    if (h.big) h.combo = 0;
    h.comboT = COMBO_WINDOW;
    h.swing = 0; h.swingId++; h.cd = W.cd + (h.big ? 0.15 : 0);
    s.events.push({ kind: 'swing', x: h.x, z: h.z });
  }
  if (h.swing >= 0) {
    const t0 = h.swing;
    h.swing += DT;
    if (t0 < W.hitFrom && h.swing >= W.hitFrom) {
      // the blow lands (once per swing)
      const b = h.big ? W.big : null;
      const reach = b ? b.reach : W.reach, arc = ((b ? b.arc : W.arc) * Math.PI) / 360, dmg = b ? b.dmg : W.dmg;
      if (b) s.events.push({ kind: 'smash', x: h.x, z: h.z });
      for (const f of s.foes) {
        if (!alive(f)) continue;
        const dx = f.x - h.x, dz = f.z - h.z, d = Math.hypot(dx, dz);
        if (d > reach + FOES[f.kind].r) continue;
        if (arc < Math.PI && Math.abs(angDiff(Math.atan2(dz, dx), h.face)) > arc) continue;
        hitFoe(s, f, dmg + (h.foresight > 0 ? 1 : 0), b ? b.knock : 2, !!(b && b.breaks), Math.atan2(dz, dx));
      }
    }
    if (h.swing >= W.swing) { h.swing = -1; h.big = false; }
  }
  if (pressed('special') && h.special >= W.special.charge && h.dodge === 0 && bow) {
    // a fan of full-strength arrows at the nearest foe
    h.special = 0;
    s.events.push({ kind: 'special', x: h.x, z: h.z });
    const dir = aimOf(s, inp, bow.speed, bow.range) ?? h.face;
    h.face = dir;
    for (let i = 0; i < bow.fan; i++) shootArrow(s, dir + (i - (bow.fan - 1) / 2) * 0.16, bow, 1, W.special.dmg);
  } else if (pressed('special') && h.special >= W.special.charge && h.dodge === 0 && W.special.dash) {
    h.special = 0;
    s.events.push({ kind: 'special', x: h.x, z: h.z });
    let best: Foe | null = null, bd = 6;
    for (const f of s.foes) if (alive(f)) { const d = Math.hypot(f.x - h.x, f.z - h.z); if (d < bd) { bd = d; best = f; } }
    h.dashDir = best ? Math.atan2(best.z - h.z, best.x - h.x) : h.face;
    h.face = h.dashDir; h.dash = W.special.dash / DASH_V; h.dashHit = []; h.invuln = Math.max(h.invuln, h.dash + 0.1);
  } else if (pressed('special') && h.special >= W.special.charge && h.dodge === 0 && W.special.foresight) {
    h.special = 0; h.foresight = W.special.foresight;
    s.events.push({ kind: 'special', x: h.x, z: h.z });
  } else if (pressed('special') && h.special >= W.special.charge && h.dodge === 0) {
    h.special = 0;
    s.events.push({ kind: 'special', x: h.x, z: h.z });
    if (W.special.heal && h.hp < HEARTS) { h.hp = Math.min(HEARTS, h.hp + W.special.heal); s.events.push({ kind: 'heal', x: h.x, z: h.z }); }
    for (const f of s.foes) {
      if (!alive(f)) continue;
      const dx = f.x - h.x, dz = f.z - h.z;
      if (Math.hypot(dx, dz) <= W.special.r + FOES[f.kind].r) { if (W.special.dmg > 0) hitFoe(s, f, W.special.dmg, 5, true, Math.atan2(dz, dx)); if (alive(f) && FOES[f.kind].speed > 0) { f.state = 'stun'; f.t = W.special.stun; } }
    }
  }

  // arrows in flight
  for (const a of s.arrows) {
    a.x += a.vx * DT; a.z += a.vz * DT; a.left -= Math.hypot(a.vx, a.vz) * DT;
    for (const f of s.foes) {
      if (!alive(f) || a.hit.includes(f.id) || a.left <= 0) continue;
      if (Math.hypot(f.x - a.x, f.z - a.z) > FOES[f.kind].r + 0.12) continue;
      a.hit.push(f.id);
      hitFoe(s, f, a.dmg, a.pierce ? 3 : 1.5, a.pierce, Math.atan2(a.vz, a.vx));
      if (!a.pierce) a.left = 0;
    }
    if (Math.hypot(a.x, a.z) > l.arenaR + 1) a.left = 0;
  }
  s.arrows = s.arrows.filter((a) => a.left > 0);

  // foes
  for (const f of s.foes) {
    const def = FOES[f.kind];
    f.x += f.vx * DT; f.z += f.vz * DT;
    if (def.orbit && f.state !== 'kneel') {
      const a = Math.atan2(f.z, f.x) + def.orbit * (f.id % 2 ? 1 : -1) * DT, r = Math.hypot(f.x, f.z);
      f.x = Math.cos(a) * r; f.z = Math.sin(a) * r;
    }
    f.vx *= 1 - 8 * DT; f.vz *= 1 - 8 * DT;
    if (f.state === 'kneel') { f.t += DT; continue; }
    if (def.speed === 0) continue;
    const dx = h.x - f.x, dz = h.z - f.z, d = Math.hypot(dx, dz);
    const want = Math.atan2(dz, dx);
    if (f.state === 'stun') { f.t -= DT; if (f.t <= 0) { f.state = 'walk'; f.t = 0; } continue; }
    if (f.state === 'walk' || f.state === 'windup') {
      const turn = clamp(angDiff(want, f.face), -def.turn * DT, def.turn * DT);
      f.face += turn;
    }
    if (f.state === 'walk') {
      if (d > def.reach * 0.85) { f.x += Math.cos(f.face) * def.speed * DT; f.z += Math.sin(f.face) * def.speed * DT; }
      f.t += DT;
      if (d <= def.reach + 0.15 && f.t > 0.35) { f.state = 'windup'; f.t = 0; }
    } else if (f.state === 'windup') {
      f.t += DT;
      if (f.t >= def.windup * (h.foresight > 0 ? 1.8 : 1)) { f.state = 'strike'; f.t = 0; }
    } else if (f.state === 'strike') {
      if (f.t === 0) {
        const inFront = Math.abs(angDiff(want, f.face)) < Math.PI / 3;
        if (d <= def.reach + HERO_R && inFront && h.invuln === 0 && h.dodge === 0 && h.dash === 0) {
          h.hp -= def.dmg; s.hurt += def.dmg; h.invuln = INVULN;
          s.events.push({ kind: 'hurt', x: h.x, z: h.z });
        }
      }
      f.t += DT;
      if (f.t >= def.strike) { f.state = 'recover'; f.t = 0; }
    } else if (f.state === 'recover') {
      f.t += DT;
      if (f.t >= def.recover) { f.state = 'walk'; f.t = 0; }
    }
  }
  // foes keep apart, and inside the arena
  for (let i = 0; i < s.foes.length; i++) {
    const a = s.foes[i]; if (!alive(a)) continue;
    for (let j = i + 1; j < s.foes.length; j++) {
      const b = s.foes[j]; if (!alive(b)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-6, min = FOES[a.kind].r + FOES[b.kind].r;
      if (d < min) { const p = (min - d) / 2; a.x -= (dx / d) * p; a.z -= (dz / d) * p; b.x += (dx / d) * p; b.z += (dz / d) * p; }
    }
    const r = Math.hypot(a.x, a.z), m = l.arenaR - FOES[a.kind].r;
    if (r > m) { a.x *= m / r; a.z *= m / r; }
  }
  // beaten foes fade away after kneeling
  s.foes = s.foes.filter((f) => !(f.state === 'kneel' && f.t > KNEEL_T));

  if (h.hp <= 0) { h.hp = 0; s.status = 'lost'; s.events.push({ kind: 'lose', x: h.x, z: h.z }); }
  else if (!s.foes.some(alive)) {
    if (s.wave + 1 < l.waves.length) { s.wave++; spawnWave(s, l, s.wave); }
    else if (!s.foes.length || s.foes.every((f) => f.state === 'kneel')) { s.status = 'won'; s.events.push({ kind: 'win', x: h.x, z: h.z }); }
  }
  if (s.status === 'playing' && s.t >= l.time) { s.status = 'lost'; s.events.push({ kind: 'lose', x: h.x, z: h.z }); }
  s.prev = inp;
}

function hitFoe(s: State, f: Foe, dmg: number, knock: number, breaks: boolean, dir: number) {
  const def = FOES[f.kind];
  // a shield blocks a normal hit from the front, unless its bearer is getting his breath back
  if (def.blocks && !breaks && f.state !== 'recover' && f.state !== 'stun' && Math.abs(angDiff(dir + Math.PI, f.face)) < Math.PI / 3) {
    s.events.push({ kind: 'block', x: f.x, z: f.z });
    return;
  }
  f.hp -= dmg;
  f.vx += Math.cos(dir) * knock; f.vz += Math.sin(dir) * knock;
  s.events.push({ kind: 'hit', x: f.x, z: f.z });
  if (f.hp <= 0) { f.state = 'kneel'; f.t = 0; s.defeated++; s.events.push({ kind: 'defeat', x: f.x, z: f.z }); }
  else if (f.state === 'windup' && breaks) { f.state = 'stun'; f.t = 0.8; }
}

/** The direction to shoot: the player's aim, else the nearest foe in range (leading a moving one), else null. */
function aimOf(s: State, inp: Input, speed: number, range: number): number | null {
  const h = s.hero;
  if (inp.ax !== undefined && inp.az !== undefined && Math.hypot(inp.ax, inp.az) > 0.25) return Math.atan2(inp.az, inp.ax);
  let best: Foe | null = null, bd = range;
  for (const f of s.foes) if (alive(f)) { const d = Math.hypot(f.x - h.x, f.z - h.z); if (d < bd) { bd = d; best = f; } }
  if (!best) return null;
  const v = velocityOf(best);
  const tt = bd / speed;
  return Math.atan2(best.z + v.z * tt - h.z, best.x + v.x * tt - h.x);
}
/** How a foe is moving right now (for leading a shot). */
function velocityOf(f: Foe): { x: number; z: number } {
  const def = FOES[f.kind];
  if (def.orbit) { const r = Math.hypot(f.x, f.z), w = def.orbit * (f.id % 2 ? 1 : -1); return { x: -Math.sin(Math.atan2(f.z, f.x)) * r * w, z: Math.cos(Math.atan2(f.z, f.x)) * r * w }; }
  if (f.state === 'walk' && def.speed > 0) return { x: Math.cos(f.face) * def.speed, z: Math.sin(f.face) * def.speed };
  return { x: 0, z: 0 };
}
function shootArrow(s: State, dir: number, bow: NonNullable<WeaponDef['bow']>, power: number, dmg?: number) {
  const h = s.hero, sp = bow.speed * (0.6 + 0.4 * power);
  s.arrows.push({ x: h.x + Math.cos(dir) * 0.5, z: h.z + Math.sin(dir) * 0.5, vx: Math.cos(dir) * sp, vz: Math.sin(dir) * sp, dmg: dmg ?? (power >= 1 ? bow.fullDmg : bow.dmg), left: bow.range * (0.5 + 0.5 * power), pierce: power >= 1, hit: [] });
  s.events.push({ kind: 'shoot', x: h.x, z: h.z });
}

export const foesIn = (l: LevelDef) => l.waves.flat().reduce((a, w) => a + w.count, 0);

/** Stars: win; lose at most 1 heart; win within the par time (60% of the time allowed). */
export function starsFor(s: State, l: LevelDef): 0 | 1 | 2 | 3 {
  if (s.status !== 'won') return 0;
  return (1 + (s.hurt <= 1 ? 1 : 0) + (s.t <= l.time * 0.6 ? 1 : 0)) as 1 | 2 | 3;
}
/** 50 a beaten foe, 40 a heart left, up to 300 for time left, 150 for a win without a scratch. At most 3,000. */
export function scoreFor(s: State, l: LevelDef): number {
  const base = s.defeated * 50;
  if (s.status !== 'won') return Math.min(3000, base);
  return Math.min(3000, base + s.hero.hp * 40 + Math.round(300 * Math.max(0, (l.time - s.t) / l.time)) + (s.hurt === 0 ? 150 : 0));
}
