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
  // Kingdom 3: Rajgarh
  warhorse: { base: 'boar', hide: '#7c2d12', accent: '#fde68a', extras: ['crest', 'tail'] },
  monitor: { base: 'snake', hide: '#57534e', accent: '#a8a29e', extras: ['claws'] },
  bat: { base: 'hornet', hide: '#3b0764', accent: '#a855f7', extras: ['ears'] },
  pangolin: { base: 'beetle', hide: '#92400e', accent: '#78350f', extras: ['spikes'] },
  // Kingdom 4: Marubhumi
  camel: { base: 'boar', hide: '#c8a465', accent: '#78350f', extras: ['hump', 'tail'] },
  scorpion: { base: 'snake', hide: '#451a03', accent: '#1c1917', extras: ['claws', 'tail'] },
  vulture: { base: 'hornet', hide: '#57534e', accent: '#fca5a5', extras: ['beak'] },
  scarab: { base: 'beetle', hide: '#0f766e', accent: '#facc15', extras: ['antenna'] },
  // Kingdom 5: Himadri
  yak: { base: 'boar', hide: '#292524', accent: '#e7e5e4', extras: ['horns', 'wool'] },
  marmot: { base: 'snake', hide: '#a16207', accent: '#fde68a', extras: ['ears'] },
  eagle: { base: 'hornet', hide: '#78350f', accent: '#fbbf24', extras: ['beak', 'crest'] },
  iceBeetle: { base: 'beetle', hide: '#7dd3fc', accent: '#e0f2fe', extras: ['spikes'] },
  // Kingdom 6: Sagarika
  crab: { base: 'boar', hide: '#dc2626', accent: '#fecaca', extras: ['claws'] },
  eel: { base: 'snake', hide: '#0e7490', accent: '#67e8f9', extras: ['fins'] },
  gull: { base: 'hornet', hide: '#f8fafc', accent: '#f59e0b', extras: ['beak'] },
  seaTurtle: { base: 'beetle', hide: '#047857', accent: '#a7f3d0', extras: ['fins'] },
  // Kingdom 7: Devgarh
  wildGoat: { base: 'boar', hide: '#a8a29e', accent: '#44403c', extras: ['horns'] },
  gecko: { base: 'snake', hide: '#84cc16', accent: '#fef08a', extras: ['claws'] },
  mynah: { base: 'hornet', hide: '#1c1917', accent: '#fbbf24', extras: ['beak'] },
  stoneTurtle: { base: 'beetle', hide: '#78716c', accent: '#d6d3d1', extras: ['spikes'] },
  // Kingdom 8: Navabharat (machines)
  patrolBot: { base: 'boar', hide: '#475569', accent: '#38bdf8', extras: ['robot'] },
  rover: { base: 'snake', hide: '#334155', accent: '#f97316', extras: ['antenna'] },
  drone: { base: 'hornet', hide: '#1e293b', accent: '#22d3ee', extras: ['antenna'] },
  shieldBot: { base: 'beetle', hide: '#64748b', accent: '#facc15', extras: ['robot'] },
  // Kingdom 9: Akashlok
  cloudRam: { base: 'boar', hide: '#e0e7ff', accent: '#a5b4fc', extras: ['horns', 'wool'] },
  mistEel: { base: 'snake', hide: '#c7d2fe', accent: '#818cf8', extras: ['fins'] },
  stormBird: { base: 'hornet', hide: '#4338ca', accent: '#fde047', extras: ['beak', 'crest'] },
  skyTurtle: { base: 'beetle', hide: '#a5b4fc', accent: '#f8fafc', extras: ['wool'] },
  // Kingdom 10: Mahayudh (shadow copies)
  shadowBoar: { base: 'boar', hide: '#1e1b4b', accent: '#a855f7', extras: ['horns'] },
  shadowSnake: { base: 'snake', hide: '#2e1065', accent: '#c084fc' },
  shadowHornet: { base: 'hornet', hide: '#3b0764', accent: '#e879f9' },
  shadowBeetle: { base: 'beetle', hide: '#1e1b4b', accent: '#a855f7', extras: ['spikes'] },
};

/** Kingdom bosses: a giant with its own colours and head. Smaller bosses are a crowned creature of their kingdom. */
export interface GiantLook { body: string; head: string; eyes: string; top: 'leaves' | 'horns' | 'stone' | 'crown' | 'flames' | 'snow' | 'wires' | 'clouds' | 'shadow' }
export const GIANTS: Record<string, GiantLook> = {
  vanRakshak: { body: '#5b3a1e', head: '#166534', eyes: '#facc15', top: 'leaves' },
  bargadBaba: { body: '#6b4423', head: '#3f6212', eyes: '#fde68a', top: 'leaves' },
  garhDwarpal: { body: '#a8a29e', head: '#78716c', eyes: '#f97316', top: 'stone' },
  retRakshas: { body: '#d6a35c', head: '#b7793f', eyes: '#f97316', top: 'horns' },
  himaYeti: { body: '#f1f5f9', head: '#cbd5e1', eyes: '#38bdf8', top: 'snow' },
  jalDaitya: { body: '#0e7490', head: '#155e75', eyes: '#fde047', top: 'crown' },
  shilaYaksha: { body: '#57534e', head: '#44403c', eyes: '#fbbf24', top: 'stone' },
  vidyutRaja: { body: '#334155', head: '#1e293b', eyes: '#22d3ee', top: 'wires' },
  toofanRakshas: { body: '#6366f1', head: '#4338ca', eyes: '#fde047', top: 'clouds' },
  kaalraksh: { body: '#1e1b4b', head: '#0f0a2e', eyes: '#ef4444', top: 'shadow' },
};

/** Which creature each smaller boss is a crowned, bigger version of. */
export const BOSS_BASE: Record<string, string> = {
  kantaRaja: 'boar', pattharGaj: 'beetle',
  saandSardar: 'bull', kachhuaRaja: 'tortoise',
  ashwaSenapati: 'warhorse', shalkRaja: 'pangolin',
  oontRaja: 'camel', bichhuRaja: 'scorpion',
  yakRaja: 'yak', himKeet: 'iceBeetle',
  kekdaRaja: 'crab', sagarKachhap: 'seaTurtle',
  pahadiBakra: 'wildGoat', shilaKachhap: 'stoneTurtle',
  yantraSipahi: 'patrolBot', lohaKavach: 'shieldBot',
  meghRaja: 'cloudRam', vayuKachhap: 'skyTurtle',
  chhayaSenapati: 'shadowBoar', andhkarKavach: 'shadowBeetle',
};

/** Ground hazards: thorns, brambles and the like. Each kingdom names its own. */
export const HAZARD_LOOKS: Record<string, { colors: [string, string]; shape: 'cone' | 'box' | 'ball' }> = {
  thorns: { colors: ['#166534', '#3f6212'], shape: 'cone' },
  brambles: { colors: ['#713f12', '#4d7c0f'], shape: 'cone' },
  caltrops: { colors: ['#52525b', '#3f3f46'], shape: 'cone' },
  cactus: { colors: ['#4d7c0f', '#3f6212'], shape: 'box' },
  icicles: { colors: ['#bae6fd', '#e0f2fe'], shape: 'cone' },
  urchins: { colors: ['#4c1d95', '#7c3aed'], shape: 'ball' },
  rubble: { colors: ['#78716c', '#57534e'], shape: 'box' },
  sparks: { colors: ['#facc15', '#22d3ee'], shape: 'ball' },
  lightning: { colors: ['#fde047', '#facc15'], shape: 'cone' },
  shadowThorns: { colors: ['#4c1d95', '#1e1b4b'], shape: 'cone' },
};
