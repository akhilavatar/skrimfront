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
import type { LevelDef as TeerLevel } from '../archery/sim';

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
export type FoeKind = 'dummy' | 'soldier' | 'shield' | 'target' | 'archer' | 'chariot' | 'elephant' | 'champion' | 'sentry';
export interface FoeDef {
  hp: number; speed: number; reach: number; windup: number; strike: number; recover: number; dmg: number; turn: number; blocks: boolean; r: number;
  orbit?: number;
  /** shoots blunt practice arrows from a distance, keeping about `keep` away */
  ranged?: { speed: number; keep: number; range: number };
  /** charges in a straight line for `time` seconds at `speed` (chariots) */
  charge?: { speed: number; time: number };
  /** the strike hits all round (an elephant's stamp) */
  area?: boolean;
  /** strikes this many times in a row before getting his breath back (named heroes) */
  combo?: number;
  /** a named hero in a story duel steps back and lowers his weapon when beaten, instead of kneeling */
  yields?: boolean;
}
export const FOES: Record<FoeKind, FoeDef> = {
  dummy: { hp: 3, speed: 0, reach: 0, windup: 0, strike: 0, recover: 0, dmg: 0, turn: 0, blocks: false, r: 0.4 },
  soldier: { hp: 4, speed: 2.6, reach: 1.25, windup: 0.6, strike: 0.12, recover: 0.65, dmg: 1, turn: 6, blocks: false, r: 0.4 },
  shield: { hp: 6, speed: 2.1, reach: 1.25, windup: 0.75, strike: 0.12, recover: 0.8, dmg: 1, turn: 3, blocks: true, r: 0.45 },
  // a straw target carried round the field on a turning frame (archery practice)
  target: { hp: 2, speed: 0, reach: 0, windup: 0, strike: 0, recover: 0, dmg: 0, turn: 0, blocks: false, r: 0.4, orbit: 0.45 },
  // the armies: archers who keep their distance, chariots that charge in a line, stylised elephants that stamp all round
  archer: { hp: 3, speed: 2.2, reach: 0, windup: 0.8, strike: 0.05, recover: 1.2, dmg: 1, turn: 5, blocks: false, r: 0.4, ranged: { speed: 9, keep: 5.5, range: 9 } },
  chariot: { hp: 8, speed: 1.2, reach: 7, windup: 0.9, strike: 1.1, recover: 1.3, dmg: 2, turn: 2.2, blocks: false, r: 0.8, charge: { speed: 9, time: 1.1 } },
  elephant: { hp: 14, speed: 1.1, reach: 2.1, windup: 1.1, strike: 0.15, recover: 1.3, dmg: 2, turn: 1.6, blocks: false, r: 0.95, area: true },
  // a sentry stands guard and looks from side to side; if he sees the brother he raises the alarm and fights like a soldier
  sentry: { hp: 4, speed: 0, reach: 1.25, windup: 0.6, strike: 0.12, recover: 0.65, dmg: 1, turn: 0.9, blocks: false, r: 0.4 },
  // a named hero in a hand-made story duel: the level sets his name, strength and style (see LevelDef.duel)
  champion: { hp: 12, speed: 2.6, reach: 1.5, windup: 0.55, strike: 0.12, recover: 0.9, dmg: 1, turn: 5, blocks: true, r: 0.45, combo: 2, yields: true },
};
/** How a wave's foes stand when they come on: spread round the edge, in a line, a wedge, or a block. */
export type Formation = 'ring' | 'line' | 'wedge' | 'block';

export interface Wave { kind: FoeKind; count: number; form?: Formation }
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
  /**
   * What wins the level: beat every wave (the usual), hold out until the time
   * runs out (foes keep coming), protect the camp in the middle, or reach the
   * flag at the far side (sentries raise the alarm if they see you).
   */
  goal?: 'beat' | 'survive' | 'protect' | 'reach';
  /** a night battle (darker picture) */
  night?: boolean;
  /** survive: foes to beat for the third star */
  par?: number;
  /** brothers who can fight here; with more than one, the player can switch in the battle (from part 6 on) */
  brothers?: BrotherId[];
  /** a short neutral title key (trial levels) */
  title?: string;
  /**
   * A story duel with a named hero (only in hand-made story levels): his name
   * key for the text, the weapon he fights with, and his strength.
   */
  duel?: { name: string; style: 'mace' | 'sword' | 'spear' | 'bow'; hp: number; dmg?: number; speed?: number; fades?: boolean };
  /**
   * A riddle level (Yudhishthira and the Yaksha): questions with four
   * answers, played on a card instead of in the arena. If the scholar's check
   * hasn't cleared its text yet, the level plays as its waves instead.
   */
  riddle?: { id: string; questions: { q: string; a: string[]; why: string }[]; need: number };
  /** an archery level at the turning fish target, played with the archery shot's rules (lib/archery) (see the FishEye shot) */
  fisheye?: TeerLevel;
}

/**
 * ax, az: where to shoot (Arjuna), a direction from the brother; left out (or
 * near zero) means the nearest foe, aiming ahead of a moving one.
 */
export interface Input { mx: number; mz: number; attack: boolean; dodge: boolean; special: boolean; ax?: number; az?: number; switchTo?: BrotherId }
export const NO_INPUT: Input = { mx: 0, mz: 0, attack: false, dodge: false, special: false };

export type FoeState = 'walk' | 'windup' | 'strike' | 'recover' | 'stun' | 'kneel';
export interface Foe { id: number; kind: FoeKind; x: number; z: number; face: number; hp: number; state: FoeState; t: number; vx: number; vz: number; hitBy: number; combo: number; hitHero: boolean }
export interface Hero { x: number; z: number; face: number; hp: number; invuln: number; swing: number; swingId: number; combo: number; comboT: number; cd: number; dodge: number; dodgeCd: number; dx: number; dz: number; special: number; big: boolean; drawT: number; brother: BrotherId; switchCd: number; foresight: number; dash: number; dashDir: number; dashHit: number[] }
export interface Arrow { x: number; z: number; vx: number; vz: number; dmg: number; left: number; pierce: boolean; hit: number[]; burst?: number }
/**
 * Astras: special moves given by the story (see astras.ts for who gives each
 * and when). In a battle an astra takes the place of the brother's special.
 */
export type AstraId = 'agneya' | 'varuna' | 'vayavya' | 'aindra' | 'hanuman' | 'dharma';
/** What the player carries into a battle: upgrades bought with punya, and the astra chosen. The level checker plays with none. */
export interface Kit { power: number; speed: number; hearts: number; astra?: AstraId }
export const NO_KIT: Kit = { power: 0, speed: 0, hearts: 0 };
export const ASTRA_FX: Record<AstraId, { brother: BrotherId; charge: number }> = {
  agneya: { brother: 'arjuna', charge: 9 }, varuna: { brother: 'arjuna', charge: 10 }, vayavya: { brother: 'arjuna', charge: 8 }, aindra: { brother: 'arjuna', charge: 12 },
  hanuman: { brother: 'bhima', charge: 6 }, dharma: { brother: 'yudhishthira', charge: 9 },
};
export type EventKind = 'alarm' | 'campHit' | 'switch' | 'heal' | 'swing' | 'hit' | 'block' | 'defeat' | 'hurt' | 'smash' | 'dodge' | 'special' | 'wave' | 'win' | 'lose' | 'shoot';
export interface GameEvent { kind: EventKind; x: number; z: number }
export interface State {
  kit: Kit; maxHp: number;
  /** protect: the camp's strength left; reach: where the flag stands */
  camp: number; goal: { x: number; z: number } | null; alarm: boolean;
  t: number; hero: Hero; foes: Foe[]; arrows: Arrow[]; foeArrows: Arrow[]; wave: number; defs: Record<FoeKind, FoeDef>; status: 'playing' | 'won' | 'lost';
  defeated: number; hurt: number; prev: Input; events: GameEvent[]; nextId: number; rnd: () => number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angDiff = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
/** The weapon in hand: the brother fighting now (he can change in a battle), else the level's brother. */
export const weaponOf = (l: LevelDef, s?: State): WeaponDef => WEAPONS[s?.hero.brother ?? l.brother];
export const SWITCH_CD = 1.5;
export const CAMP_HP = 8, CAMP_R = 0.9;
export const DASH_V = 16;

/** The foe table for a level: the usual foes, with the named hero of a story duel set from the level. */
export function defsFor(l: LevelDef): Record<FoeKind, FoeDef> {
  const d = { ...FOES };
  if (l.duel) {
    // a hero who yields steps back; a rakshasa of the story (fades) kneels and fades into light like the troops
    const c = { ...FOES.champion, hp: l.duel.hp, dmg: l.duel.dmg ?? 1, speed: l.duel.speed ?? FOES.champion.speed, yields: !l.duel.fades, r: l.duel.fades ? 0.7 : FOES.champion.r };
    if (l.duel.style === 'spear') { c.reach = 2.1; c.combo = 1; c.windup = 0.65; }
    if (l.duel.style === 'mace') { c.reach = 1.6; c.combo = 2; c.windup = 0.6; }
    if (l.duel.style === 'bow') { c.ranged = { speed: 11, keep: 6, range: 11 }; c.reach = 0; c.blocks = false; c.combo = 2; c.windup = 0.6; }
    d.champion = c;
  }
  return d;
}

function spawnWave(s: State, l: LevelDef, w: number) {
  const list = l.waves[w] ?? [];
  const total = list.reduce((a, x) => a + x.count, 0);
  let k = 0;
  const start = s.rnd() * Math.PI * 2;
  for (const g of list) {
    // a formation stands together on one side of the field, facing the brother
    const side = start + s.rnd() * 0.6, R0 = l.arenaR * 0.78;
    const fx = Math.cos(side), fz = Math.sin(side), px = -fz, pz = fx;
    for (let i = 0; i < g.count; i++, k++) {
      let x: number, z: number;
      if (g.form && g.form !== 'ring') {
        const n = g.count, c = i - (n - 1) / 2;
        let back = 0, across = c * 1.1;
        if (g.form === 'wedge') back = Math.abs(c) * 0.9;
        if (g.form === 'block') { const cols = Math.ceil(Math.sqrt(n)); across = ((i % cols) - (cols - 1) / 2) * 1.1; back = Math.floor(i / cols) * 1.1; }
        x = fx * (R0 + back * 0.6) + px * across; z = fz * (R0 + back * 0.6) + pz * across;
        const r = Math.hypot(x, z), m = l.arenaR - 0.6; if (r > m) { x *= m / r; z *= m / r; }
      } else if (g.kind === 'sentry') {
        // sentries stand across the middle of the field, between the brother and the flag
        const across = (i - (g.count - 1) / 2) * (l.arenaR * 1.4 / Math.max(1, g.count));
        x = across + (s.rnd() - 0.5); z = (s.rnd() - 0.5) * l.arenaR * 0.8 - w * 0.6;
      } else {
        const a = start + (k / Math.max(1, total)) * Math.PI * 2;
        const r = l.arenaR * (g.kind === 'dummy' ? 0.45 + s.rnd() * 0.25 : g.kind === 'target' ? 0.6 + s.rnd() * 0.2 : 0.82);
        x = Math.cos(a) * r; z = Math.sin(a) * r;
      }
      s.foes.push({ id: s.nextId++, kind: g.kind, x, z, face: Math.atan2(-z, -x), hp: s.defs[g.kind].hp, state: 'walk', t: s.rnd() * 0.5, vx: 0, vz: 0, hitBy: -1, combo: 0, hitHero: false });
    }
  }
  s.events.push({ kind: 'wave', x: 0, z: 0 });
}

export function newState(l: LevelDef, kit: Kit = NO_KIT): State {
  const maxHp = HEARTS + Math.max(0, Math.min(2, kit.hearts));
  const s: State = {
    kit, maxHp, camp: l.goal === 'protect' ? CAMP_HP : 0, goal: l.goal === 'reach' ? { x: 0, z: -(l.arenaR - 1) } : null, alarm: false,
    t: 0, foes: [], arrows: [], foeArrows: [], wave: 0, defs: defsFor(l), status: 'playing', defeated: 0, hurt: 0, prev: NO_INPUT, events: [], nextId: 1, rnd: rng(l.seed * 7919 + 13),
    hero: { x: 0, z: 0, face: -Math.PI / 2, hp: maxHp, invuln: 0, swing: -1, swingId: 0, combo: 0, comboT: 0, cd: 0, dodge: 0, dodgeCd: 0, dx: 0, dz: 0, special: 0, big: false, drawT: -1, brother: l.brother, switchCd: 0, foresight: 0, dash: 0, dashDir: 0, dashHit: [] },
  };
  if (l.goal === 'protect') s.hero.z = 2;
  if (l.goal === 'reach') s.hero.z = l.arenaR - 1.5;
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
  const W = kitWeapon(weaponOf(l, s), s.kit, h.brother);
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
      if (Math.hypot(f.x - h.x, f.z - h.z) <= W.special.r + s.defs[f.kind].r) {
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
  const closeFoe = bow ? s.foes.some((f) => alive(f) && s.defs[f.kind].speed > 0 && Math.hypot(f.x - h.x, f.z - h.z) < W.reach + s.defs[f.kind].r) : false;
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
        if (d > reach + s.defs[f.kind].r) continue;
        if (arc < Math.PI && Math.abs(angDiff(Math.atan2(dz, dx), h.face)) > arc) continue;
        hitFoe(s, f, dmg + (h.foresight > 0 ? 1 : 0), b ? b.knock : 2, !!(b && b.breaks), Math.atan2(dz, dx));
      }
    }
    if (h.swing >= W.swing) { h.swing = -1; h.big = false; }
  }
  const astra = s.kit.astra && ASTRA_FX[s.kit.astra].brother === 'arjuna' && h.brother === 'arjuna' ? s.kit.astra : null;
  if (pressed('special') && h.special >= W.special.charge && h.dodge === 0 && bow && astra) {
    h.special = 0;
    s.events.push({ kind: 'special', x: h.x, z: h.z });
    fireAstra(s, inp, astra, bow);
  } else if (pressed('special') && h.special >= W.special.charge && h.dodge === 0 && bow) {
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
    if (W.special.heal && h.hp < s.maxHp) { h.hp = Math.min(s.maxHp, h.hp + W.special.heal); s.events.push({ kind: 'heal', x: h.x, z: h.z }); }
    for (const f of s.foes) {
      if (!alive(f)) continue;
      const dx = f.x - h.x, dz = f.z - h.z;
      if (Math.hypot(dx, dz) <= W.special.r + s.defs[f.kind].r) { if (W.special.dmg > 0) hitFoe(s, f, W.special.dmg, 5, true, Math.atan2(dz, dx)); if (alive(f) && s.defs[f.kind].speed > 0) { f.state = 'stun'; f.t = W.special.stun; } }
    }
  }

  // arrows in flight
  for (const a of s.arrows) {
    a.x += a.vx * DT; a.z += a.vz * DT; a.left -= Math.hypot(a.vx, a.vz) * DT;
    for (const f of s.foes) {
      if (!alive(f) || a.hit.includes(f.id) || a.left <= 0) continue;
      if (Math.hypot(f.x - a.x, f.z - a.z) > s.defs[f.kind].r + 0.12) continue;
      a.hit.push(f.id);
      if (a.burst) { a.left = 0; break; }
      hitFoe(s, f, a.dmg, a.pierce ? 3 : 1.5, a.pierce, Math.atan2(a.vz, a.vx));
      if (!a.pierce) a.left = 0;
    }
    if (Math.hypot(a.x, a.z) > l.arenaR + 1) a.left = 0;
    // Agneyastra: a burst of light where the arrow stops
    if (a.burst && a.left <= 0) {
      s.events.push({ kind: 'smash', x: a.x, z: a.z });
      for (const f of s.foes) if (alive(f) && Math.hypot(f.x - a.x, f.z - a.z) <= a.burst + s.defs[f.kind].r) { hitFoe(s, f, a.dmg, 5, true, Math.atan2(f.z - a.z, f.x - a.x)); if (alive(f) && s.defs[f.kind].speed > 0) { f.state = 'stun'; f.t = 0.6; } }
    }
  }
  s.arrows = s.arrows.filter((a) => a.left > 0);

  // foes
  for (const f of s.foes) {
    const def = s.defs[f.kind];
    f.x += f.vx * DT; f.z += f.vz * DT;
    if (def.orbit && f.state !== 'kneel') {
      const a = Math.atan2(f.z, f.x) + def.orbit * (f.id % 2 ? 1 : -1) * DT, r = Math.hypot(f.x, f.z);
      f.x = Math.cos(a) * r; f.z = Math.sin(a) * r;
    }
    f.vx *= 1 - 8 * DT; f.vz *= 1 - 8 * DT;
    if (f.state === 'kneel') { f.t += DT; continue; }
    if (f.kind === 'sentry') {
      // look from side to side; seeing the brother close by raises the alarm
      f.face = (f.id * 1.3) + Math.sin(s.t * def.turn + f.id) * 1.1;
      const sx = h.x - f.x, sz = h.z - f.z, sd = Math.hypot(sx, sz);
      if (s.alarm || (sd < 4.2 && Math.abs(angDiff(Math.atan2(sz, sx), f.face)) < 0.55) || sd < 1.4) {
        if (!s.alarm) s.events.push({ kind: 'alarm', x: f.x, z: f.z });
        s.alarm = true; f.kind = 'soldier'; f.state = 'walk'; f.t = 0;
      }
      continue;
    }
    if (def.speed === 0) continue;
    // whom to go for: the brother, or the camp when it is nearer (protect levels)
    const onCamp = s.camp > 0 && Math.hypot(f.x, f.z) < Math.hypot(h.x - f.x, h.z - f.z) + 1.5;
    const tx = onCamp ? 0 : h.x, tz = onCamp ? 0 : h.z, tr = onCamp ? CAMP_R : HERO_R;
    const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz) - (onCamp ? CAMP_R - HERO_R : 0);
    const want = Math.atan2(dz, dx);
    const strikeTarget = (dmg: number) => { if (onCamp) { s.camp = Math.max(0, s.camp - dmg); s.events.push({ kind: 'campHit', x: 0, z: 0 }); } else hurtHero(s, dmg); };
    if (f.state === 'stun') { f.t -= DT; if (f.t <= 0) { f.state = 'walk'; f.t = 0; } continue; }
    // a charging chariot keeps its line; everyone else turns to face the brother
    if (f.state === 'walk' || (f.state === 'windup' && !def.charge)) {
      const turn = clamp(angDiff(want, f.face), -def.turn * DT, def.turn * DT);
      f.face += turn;
    } else if (f.state === 'windup' && def.charge) {
      f.face += clamp(angDiff(want, f.face), -def.turn * 0.5 * DT, def.turn * 0.5 * DT);
    }
    const slowBy = h.foresight > 0 ? 1.8 : 1;
    if (f.state === 'walk') {
      if (def.ranged) {
        // archers keep their distance
        const step = d > def.ranged.keep + 0.5 ? 1 : d < def.ranged.keep - 1.5 ? -0.8 : 0;
        f.x += Math.cos(want) * def.speed * step * DT; f.z += Math.sin(want) * def.speed * step * DT;
        f.t += DT;
        if (d <= def.ranged.range && f.t > 0.6 && Math.abs(angDiff(want, f.face)) < 0.3) { f.state = 'windup'; f.t = 0; }
      } else {
        if (d > def.reach * 0.85 || def.charge) { const sp = def.charge && d < 3 ? -def.speed : def.speed; f.x += Math.cos(f.face) * sp * DT; f.z += Math.sin(f.face) * sp * DT; }
        f.t += DT;
        const lined = !def.charge || Math.abs(angDiff(want, f.face)) < 0.25;
        if (d <= def.reach + 0.15 && f.t > (def.charge ? 1 : 0.35) && lined && (!def.charge || d > 2.5)) { f.state = 'windup'; f.t = 0; }
      }
    } else if (f.state === 'windup') {
      f.t += DT;
      if (f.t >= def.windup * slowBy) { f.state = 'strike'; f.t = 0; f.hitHero = false; }
    } else if (f.state === 'strike') {
      if (def.charge) {
        // the chariot rolls straight on; touching it hurts
        f.x += Math.cos(f.face) * def.charge.speed * DT; f.z += Math.sin(f.face) * def.charge.speed * DT;
        if (!f.hitHero && Math.hypot(tx - f.x, tz - f.z) <= def.r + tr) { f.hitHero = true; strikeTarget(def.dmg); }
        f.t += DT;
        const r = Math.hypot(f.x, f.z);
        if (f.t >= def.charge.time || r > l.arenaR - def.r - 0.05) { f.state = 'recover'; f.t = 0; }
      } else {
        if (f.t === 0) {
          if (def.ranged) {
            const sp = def.ranged.speed, dir = f.face;
            s.foeArrows.push({ x: f.x + Math.cos(dir) * 0.5, z: f.z + Math.sin(dir) * 0.5, vx: Math.cos(dir) * sp, vz: Math.sin(dir) * sp, dmg: def.dmg, left: def.ranged.range + 2, pierce: false, hit: [] });
            s.events.push({ kind: 'shoot', x: f.x, z: f.z });
          } else {
            const inFront = def.area || Math.abs(angDiff(want, f.face)) < Math.PI / 3;
            if (def.area) s.events.push({ kind: 'smash', x: f.x, z: f.z });
            if (d <= def.reach + HERO_R && inFront) strikeTarget(def.dmg);
          }
        }
        f.t += DT;
        if (f.t >= def.strike) {
          f.combo++;
          // a named hero strikes again before getting his breath back
          if (def.combo && f.combo < def.combo) { f.state = 'windup'; f.t = def.windup * 0.45 * slowBy; }
          else { f.state = 'recover'; f.t = 0; f.combo = 0; }
        }
      }
    } else if (f.state === 'recover') {
      f.t += DT;
      if (f.t >= def.recover) { f.state = 'walk'; f.t = 0; }
    }
  }
  // the army's practice arrows
  for (const a of s.foeArrows) {
    a.x += a.vx * DT; a.z += a.vz * DT; a.left -= Math.hypot(a.vx, a.vz) * DT;
    if (Math.hypot(h.x - a.x, h.z - a.z) <= HERO_R + 0.1 && a.left > 0) { a.left = 0; hurtHero(s, a.dmg); }
    if (s.camp > 0 && Math.hypot(a.x, a.z) <= CAMP_R && a.left > 0) { a.left = 0; s.camp = Math.max(0, s.camp - a.dmg); s.events.push({ kind: 'campHit', x: 0, z: 0 }); }
    if (Math.hypot(a.x, a.z) > l.arenaR + 1) a.left = 0;
  }
  s.foeArrows = s.foeArrows.filter((a) => a.left > 0);
  // foes keep apart, and inside the arena
  for (let i = 0; i < s.foes.length; i++) {
    const a = s.foes[i]; if (!alive(a)) continue;
    for (let j = i + 1; j < s.foes.length; j++) {
      const b = s.foes[j]; if (!alive(b)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-6, min = s.defs[a.kind].r + s.defs[b.kind].r;
      if (d < min) { const p = (min - d) / 2; a.x -= (dx / d) * p; a.z -= (dz / d) * p; b.x += (dx / d) * p; b.z += (dz / d) * p; }
    }
    const r = Math.hypot(a.x, a.z), m = l.arenaR - s.defs[a.kind].r;
    if (r > m) { a.x *= m / r; a.z *= m / r; }
  }
  // beaten foes fade away after kneeling
  s.foes = s.foes.filter((f) => !(f.state === 'kneel' && f.t > KNEEL_T && !s.defs[f.kind].yields));

  if (h.hp <= 0) { h.hp = 0; s.status = 'lost'; s.events.push({ kind: 'lose', x: h.x, z: h.z }); }
  else if (l.goal === 'protect' && s.camp <= 0) { s.status = 'lost'; s.events.push({ kind: 'lose', x: 0, z: 0 }); }
  else if (s.goal && Math.hypot(h.x - s.goal.x, h.z - s.goal.z) < 1.0) { s.status = 'won'; s.events.push({ kind: 'win', x: h.x, z: h.z }); }
  else if (l.goal === 'survive') {
    // foes keep coming until the time runs out
    if (!s.foes.some(alive)) { s.wave = (s.wave + 1) % Math.max(1, l.waves.length); spawnWave(s, l, s.wave); }
    if (s.t >= l.time) { s.status = 'won'; s.events.push({ kind: 'win', x: h.x, z: h.z }); }
  } else if (l.goal === 'reach') { /* only the flag wins */ }
  else if (!s.foes.some(alive)) {
    if (s.wave + 1 < l.waves.length) { s.wave++; spawnWave(s, l, s.wave); }
    else if (!s.foes.length || s.foes.every((f) => f.state === 'kneel' && (f.t > 0.6 || s.defs[f.kind].yields))) { s.status = 'won'; s.events.push({ kind: 'win', x: h.x, z: h.z }); }
  }
  if (s.status === 'playing' && s.t >= l.time) { s.status = 'lost'; s.events.push({ kind: 'lose', x: h.x, z: h.z }); }
  s.prev = inp;
}

function hitFoe(s: State, f: Foe, dmg: number, knock: number, breaks: boolean, dir: number) {
  const def = s.defs[f.kind];
  // a shield blocks a normal hit from the front, unless its bearer is getting his breath back
  if (def.blocks && !breaks && f.state !== 'recover' && f.state !== 'stun' && Math.abs(angDiff(dir + Math.PI, f.face)) < Math.PI / 3) {
    s.events.push({ kind: 'block', x: f.x, z: f.z });
    return;
  }
  f.hp -= dmg;
  f.vx += Math.cos(dir) * knock; f.vz += Math.sin(dir) * knock;
  s.events.push({ kind: 'hit', x: f.x, z: f.z });
  if (f.hp <= 0) { f.hp = 0; f.state = 'kneel'; f.t = 0; s.defeated++; s.events.push({ kind: 'defeat', x: f.x, z: f.z }); }
  else if (f.state === 'windup' && breaks) { f.state = 'stun'; f.t = 0.8; }
}

/** Upgrades bought with punya make a weapon a little stronger and its special charge sooner; Hanuman's blessing and Dharma's blessing change Bhima's and Yudhishthira's specials. */
export function kitWeapon(W: WeaponDef, kit: Kit, brother: BrotherId): WeaponDef {
  if (!kit.power && !kit.speed && !kit.astra) return W;
  const m = 1 + 0.1 * Math.max(0, Math.min(5, kit.power)), c = 1 - 0.06 * Math.max(0, Math.min(5, kit.speed));
  const out: WeaponDef = { ...W, dmg: W.dmg * m, big: { ...W.big, dmg: W.big.dmg * m }, special: { ...W.special, charge: W.special.charge * c }, bow: W.bow ? { ...W.bow, dmg: W.bow.dmg * m, fullDmg: W.bow.fullDmg * m } : undefined };
  if (kit.astra === 'hanuman' && brother === 'bhima') out.special = { ...out.special, r: out.special.r + 1.5, dmg: out.special.dmg + 2 };
  if (kit.astra === 'dharma' && brother === 'yudhishthira') out.special = { ...out.special, heal: 2, stun: out.special.stun + 0.7 };
  if (kit.astra && ASTRA_FX[kit.astra].brother === 'arjuna' && brother === 'arjuna') out.special = { ...out.special, charge: ASTRA_FX[kit.astra].charge * c };
  return out;
}

/** Arjuna's astras: light, water, wind and a rain of arrows. Nobody is hurt in the drawing sense: foes kneel and fade, as always. */
function fireAstra(s: State, inp: Input, astra: AstraId, bow: NonNullable<WeaponDef['bow']>) {
  const h = s.hero;
  const dir = aimOf(s, inp, bow.speed, bow.range) ?? h.face;
  h.face = dir;
  const push = (r: number, arc: number, dmg: number, knock: number, stun: number, cx = h.x, cz = h.z) => {
    for (const f of s.foes) {
      if (!alive(f)) continue;
      const dx = f.x - cx, dz = f.z - cz;
      if (Math.hypot(dx, dz) > r + s.defs[f.kind].r) continue;
      if (arc < Math.PI && Math.abs(angDiff(Math.atan2(dz, dx), dir)) > arc) continue;
      hitFoe(s, f, dmg, knock, true, Math.atan2(dz, dx));
      if (alive(f) && s.defs[f.kind].speed > 0) { f.state = 'stun'; f.t = stun; }
    }
  };
  if (astra === 'agneya') {
    const sp = bow.speed * 1.1;
    s.arrows.push({ x: h.x + Math.cos(dir) * 0.5, z: h.z + Math.sin(dir) * 0.5, vx: Math.cos(dir) * sp, vz: Math.sin(dir) * sp, dmg: 4, left: bow.range, pierce: false, hit: [], burst: 2.6 });
    s.events.push({ kind: 'shoot', x: h.x, z: h.z });
  } else if (astra === 'varuna') push(5, Math.PI, 1, 10, 2);
  else if (astra === 'vayavya') push(6.5, Math.PI / 4, 1, 14, 1.2);
  else if (astra === 'aindra') {
    let best: Foe | null = null, bd = bow.range;
    for (const f of s.foes) if (alive(f)) { const d = Math.hypot(f.x - h.x, f.z - h.z); if (d < bd) { bd = d; best = f; } }
    const cx = best?.x ?? h.x + Math.cos(dir) * 4, cz = best?.z ?? h.z + Math.sin(dir) * 4;
    s.events.push({ kind: 'smash', x: cx, z: cz });
    push(3, Math.PI, 4, 3, 1, cx, cz);
  }
}

function hurtHero(s: State, dmg: number) {
  const h = s.hero;
  if (h.invuln > 0 || h.dodge > 0 || h.dash > 0) return;
  h.hp -= dmg; s.hurt += dmg; h.invuln = INVULN;
  s.events.push({ kind: 'hurt', x: h.x, z: h.z });
}

/** The direction to shoot: the player's aim, else the nearest foe in range (leading a moving one), else null. */
function aimOf(s: State, inp: Input, speed: number, range: number): number | null {
  const h = s.hero;
  if (inp.ax !== undefined && inp.az !== undefined && Math.hypot(inp.ax, inp.az) > 0.25) return Math.atan2(inp.az, inp.ax);
  let best: Foe | null = null, bd = range;
  for (const f of s.foes) if (alive(f)) { const d = Math.hypot(f.x - h.x, f.z - h.z); if (d < bd) { bd = d; best = f; } }
  if (!best) return null;
  const v = velocityOf(s, best);
  const tt = bd / speed;
  return Math.atan2(best.z + v.z * tt - h.z, best.x + v.x * tt - h.x);
}
/** How a foe is moving right now (for leading a shot). */
function velocityOf(s: State, f: Foe): { x: number; z: number } {
  const def = s.defs[f.kind];
  if (def.orbit) { const r = Math.hypot(f.x, f.z), w = def.orbit * (f.id % 2 ? 1 : -1); return { x: -Math.sin(Math.atan2(f.z, f.x)) * r * w, z: Math.cos(Math.atan2(f.z, f.x)) * r * w }; }
  if (f.state === 'strike' && def.charge) return { x: Math.cos(f.face) * def.charge.speed, z: Math.sin(f.face) * def.charge.speed };
  if (f.state === 'walk' && def.speed > 0 && !def.ranged) return { x: Math.cos(f.face) * def.speed, z: Math.sin(f.face) * def.speed };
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
  const third = l.goal === 'survive' ? s.defeated >= (l.par ?? 0) : l.goal === 'protect' ? s.camp >= CAMP_HP / 2 : s.t <= l.time * 0.6;
  return (1 + (s.hurt <= 1 ? 1 : 0) + (third ? 1 : 0)) as 1 | 2 | 3;
}
/** 50 a beaten foe, 40 a heart left, up to 300 for time left, 150 for a win without a scratch. At most 3,000. */
export function scoreFor(s: State, l: LevelDef): number {
  const base = s.defeated * 50;
  if (s.status !== 'won') return Math.min(3000, base);
  const timeBonus = l.goal === 'survive' ? 300 * Math.min(1, s.defeated / Math.max(1, l.par ?? 1)) : 300 * Math.max(0, (l.time - s.t) / l.time);
  return Math.min(3000, base + s.hero.hp * 40 + Math.round(timeBonus) + (s.hurt === 0 ? 150 : 0) + s.camp * 20);
}
