/**
 * Vanara Veer — bosses and bracelet powers (pure rules, used by engine.ts).
 *
 * Every 10th level ends in an arena with a mini-boss, every 100th with a
 * guardian, and the last level of a kingdom with the kingdom's boss. A boss
 * can only be calmed while it's dizzy (after a stomp, or after a charge);
 * at other times hits just bounce off. Its stomp sends shockwaves along the
 * ground (jump over them); a charge runs at Veer (jump over the boss); some
 * bosses spit seeds that fall in arcs. Once calmed, the stone that closes
 * the arena crumbles and the gate's bell can be rung.
 *
 * Beating a kingdom's boss gives its bracelet: a power (the Power button, or
 * L) that works in every level after that.
 */
export type BossMove = 'stomp' | 'charge' | 'spit';

export interface BossDef {
  kind: string;
  name: string;
  /** where it stands at the start, its size, its health */
  x: number; y: number; w: number; h: number; hp: number;
  /** the arena: the boss stays between x0 and x1 */
  x0: number; x1: number;
  /** what it does, in order, over and over */
  moves: BossMove[];
  speed: number;
  /** index of the solid that closes the arena until the boss is calmed */
  lock: number;
  tier: 'mini' | 'guardian' | 'kingdom' | 'final';
}

export interface BossState {
  x: number; y: number; dir: 1 | -1; hp: number;
  phase: 'walk' | 'wind' | 'stomp' | 'charge' | 'spit' | 'dizzy' | 'calm';
  phaseT: number; next: number;
  lastHitBy: number; lastSpinBy: number; lastPowerBy: number; flashT: number;
}

export interface Wave { x: number; y: number; dir: 1 | -1; t: number }
export interface Seed { x: number; y: number; vx: number; vy: number }

export const WAVE_V = 6, WAVE_H = 0.45, WAVE_W = 0.6, WAVE_LIFE = 2.6;
export const DIZZY_T = 1.9, WIND_T = 0.7, WALK_T = 1.4, CHARGE_V = 8.5;
export const SEED_R = 0.22;

export function newBossState(b: BossDef): BossState {
  return { x: b.x, y: b.y, dir: -1, hp: b.hp, phase: 'walk', phaseT: 0, next: 0, lastHitBy: -1, lastSpinBy: -1, lastPowerBy: -1, flashT: 0 };
}

/** Bracelets: one per kingdom, won by calming its boss. */
export const BRACELETS = [
  { id: 'pavan', name: 'Pavan Kangan', emoji: '🌬️', line: 'Wind push: a gust that pushes and calms creatures ahead.' },
  { id: 'bhoomi', name: 'Bhoomi Kangan', emoji: '🪨', line: 'Earth: the ground shakes all around.' },
  { id: 'prakash', name: 'Prakash Kangan', emoji: '☀️', line: 'Light: a flash that stuns every creature nearby.' },
  { id: 'ret', name: 'Ret Kangan', emoji: '🏜️', line: 'Sand: creatures nearby slow right down.' },
  { id: 'him', name: 'Him Kangan', emoji: '❄️', line: 'Ice: freezes creatures ahead for a while.' },
  { id: 'jal', name: 'Jal Kangan', emoji: '🌊', line: 'Water: a wave rolls ahead and washes creatures back.' },
  { id: 'agni', name: 'Agni Kangan', emoji: '🔥', line: 'Fire: a strong blast ahead.' },
  { id: 'vidyut', name: 'Vidyut Kangan', emoji: '⚡', line: 'Lightning: jumps from creature to creature.' },
  { id: 'toofan', name: 'Toofan Kangan', emoji: '🌪️', line: 'Storm: a wide, strong gust all around.' },
  { id: 'maha', name: 'Maha Kangan', emoji: '✨', line: 'All the powers at once.' },
] as const;
export type BraceletId = (typeof BRACELETS)[number]['id'];

/** Bracelets earned, given the highest level cleared (the boss is the last level of each kingdom). */
export function braceletsFor(highest: number): BraceletId[] {
  return BRACELETS.filter((_, i) => highest >= (i + 1) * 1000).map((b) => b.id);
}
/** The bracelets of the kingdoms whose big boss has been healed (kingdom numbers, 1 to 10). */
export function braceletsOf(healed: number[]): BraceletId[] {
  return BRACELETS.filter((_, i) => healed.includes(i + 1)).map((b) => b.id);
}

export const POWER_CD = 6;
/** What a bracelet's power does: reach ahead (or all round), damage, push, stun. */
export const POWERS: Record<BraceletId, { reach: number; around: boolean; damage: number; push: number; stun: number; chain?: number; slow?: boolean }> = {
  pavan:   { reach: 4.5, around: false, damage: 1, push: 2.2, stun: 0.8 },
  bhoomi:  { reach: 3.5, around: true,  damage: 1, push: 0.6, stun: 1.0 },
  prakash: { reach: 6,   around: true,  damage: 0, push: 0,   stun: 2.5 },
  ret:     { reach: 5,   around: true,  damage: 0, push: 0,   stun: 0, slow: true },
  him:     { reach: 5,   around: false, damage: 0, push: 0,   stun: 3.5 },
  jal:     { reach: 6,   around: false, damage: 1, push: 3,   stun: 0.6 },
  agni:    { reach: 4,   around: false, damage: 2, push: 1,   stun: 0.6 },
  vidyut:  { reach: 6,   around: true,  damage: 1, push: 0.3, stun: 0.8, chain: 4 },
  toofan:  { reach: 5,   around: true,  damage: 1, push: 2.5, stun: 0.8 },
  maha:    { reach: 6,   around: true,  damage: 2, push: 2,   stun: 2 },
};
