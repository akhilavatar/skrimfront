/**
 * Vanara Veer — the look tables (plain data, no 3D): which shape and colours
 * each creature has, each boss, and each ground hazard. looks.ts builds the
 * models from these; tests check every kingdom has its rows.
 */
export type Extra = 'horns' | 'hump' | 'claws' | 'beak' | 'ears' | 'antenna' | 'fins' | 'spikes' | 'robot' | 'wool' | 'tail' | 'crest';
export interface Look { base: 'boar' | 'snake' | 'hornet' | 'beetle'; hide: string; accent?: string; extras?: Extra[] }

export const CREATURE_LOOKS: Record<string, Look> = {
  // Kingdom 1: Aranya (the base shapes as they are)
  boar: { base: 'boar', hide: '#3f3f46' },
  snake: { base: 'snake', hide: '#4d7c0f' },
  hornet: { base: 'hornet', hide: '#facc15' },
  beetle: { base: 'beetle', hide: '#57534e' },
  // Kingdom 2: Gramya
  bull: { base: 'boar', hide: '#78350f', accent: '#f5f5f4', extras: ['horns', 'hump'] },
  rat: { base: 'snake', hide: '#78716c', accent: '#fda4af', extras: ['ears', 'tail'] },
  crow: { base: 'hornet', hide: '#111827', accent: '#facc15', extras: ['beak'] },
  tortoise: { base: 'beetle', hide: '#65a30d', accent: '#a16207' },
};

/** Kingdom bosses: a giant with its own colours and head. Smaller bosses are a crowned creature of their kingdom. */
export interface GiantLook { body: string; head: string; eyes: string; top: 'leaves' | 'horns' | 'stone' | 'crown' | 'flames' | 'snow' | 'wires' | 'clouds' | 'shadow' }
export const GIANTS: Record<string, GiantLook> = {
  vanRakshak: { body: '#5b3a1e', head: '#166534', eyes: '#facc15', top: 'leaves' },
  bargadBaba: { body: '#6b4423', head: '#3f6212', eyes: '#fde68a', top: 'leaves' },
};

/** Which creature each smaller boss is a crowned, bigger version of. */
export const BOSS_BASE: Record<string, string> = {
  kantaRaja: 'boar', pattharGaj: 'beetle',
  saandSardar: 'bull', kachhuaRaja: 'tortoise',
};

/** Ground hazards: thorns, brambles and the like. Each kingdom names its own. */
export const HAZARD_LOOKS: Record<string, { colors: [string, string]; shape: 'cone' | 'box' | 'ball' }> = {
  thorns: { colors: ['#166534', '#3f6212'], shape: 'cone' },
  brambles: { colors: ['#713f12', '#4d7c0f'], shape: 'cone' },
};
