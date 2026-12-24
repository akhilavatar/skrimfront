/**
 * Vanara Veer — the ten weapons. Every weapon calms creatures (they're healed,
 * never killed). A new weapon opens every 10 levels until level 91; after
 * level 100, every 10 levels upgrades one weapon in turn (more power, more
 * reach, faster), and from Kingdom 2 on the upgraded weapons take on the
 * kingdom's element look. Any opened weapon can be picked at the start of a
 * level and switched at any time. Every level can be finished with the lathi
 * alone (the level checker only ever uses the lathi).
 */
export const WEAPON_IDS = ['lathi', 'gulel', 'lattu', 'valari', 'rassi', 'dhol', 'bansuri', 'dhaal', 'pichkari', 'chakri'] as const;
export type WeaponId = (typeof WEAPON_IDS)[number];

export type WeaponKind = 'melee' | 'reach' | 'shield' | 'quake' | 'shot' | 'roll' | 'boomerang' | 'wave' | 'spray' | 'hover';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  emoji: string;
  /** the level you can first use it on */
  unlock: number;
  kind: WeaponKind;
  /** what it does, in one line */
  line: string;
  damage: number;
  /** reach (melee) or how far it flies */
  range: number;
  cooldown: number;
  /** projectile speed */
  speed?: number;
  /** creatures it can hit with one throw */
  pierce?: number;
  /** seconds a hit keeps a creature still */
  stun?: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  lathi:    { id: 'lathi',    name: 'Lathi',    emoji: '🪵', unlock: 1,  kind: 'melee',     damage: 1, range: 1.3, cooldown: 0.36, line: 'Bamboo staff. Three quick hits make a combo.' },
  gulel:    { id: 'gulel',    name: 'Gulel',    emoji: '🪃', unlock: 11, kind: 'shot',      damage: 1, range: 9,   cooldown: 0.45, speed: 14, pierce: 1, line: 'Slingshot. Hits from far away, in a straight line.' },
  lattu:    { id: 'lattu',    name: 'Lattu',    emoji: '🌀', unlock: 21, kind: 'roll',      damage: 1, range: 8,   cooldown: 0.7,  speed: 7, pierce: 3, line: 'Spinning top. Rolls along the ground through up to 3 creatures.' },
  valari:   { id: 'valari',   name: 'Valari',   emoji: '↩️', unlock: 31, kind: 'boomerang', damage: 1, range: 6.5, cooldown: 0.9,  speed: 11, pierce: 9, line: 'Tamil boomerang. Flies out and comes back, hitting both ways.' },
  rassi:    { id: 'rassi',    name: 'Rassi',    emoji: '➰', unlock: 41, kind: 'reach',     damage: 1, range: 2.6, cooldown: 0.6,  stun: 1.5, line: 'Rope lasso. Long reach, and holds a creature still.' },
  dhol:     { id: 'dhol',     name: 'Dhol',     emoji: '🥁', unlock: 51, kind: 'quake',     damage: 1, range: 2.8, cooldown: 0.9,  line: 'Drum beat. Shakes the ground all around, even under a shell.' },
  bansuri:  { id: 'bansuri',  name: 'Bansuri',  emoji: '🎶', unlock: 61, kind: 'wave',      damage: 1, range: 8,   cooldown: 0.8,  speed: 6, pierce: 9, stun: 1.2, line: 'Flute. A slow, calming tune that passes through everything.' },
  dhaal:    { id: 'dhaal',    name: 'Dhaal',    emoji: '🛡️', unlock: 71, kind: 'shield',    damage: 1, range: 1.0, cooldown: 0.5,  line: 'Shield. Hold to block from the front; press to push.' },
  pichkari: { id: 'pichkari', name: 'Pichkari', emoji: '💦', unlock: 81, kind: 'spray',     damage: 1, range: 5,   cooldown: 0.22, speed: 10, pierce: 1, line: 'Holi water squirter. Quick splashes in an arc.' },
  chakri:   { id: 'chakri',   name: 'Chakri',   emoji: '🎡', unlock: 91, kind: 'hover',     damage: 1, range: 3,   cooldown: 1.1,  speed: 8, pierce: 9, line: 'Pinwheel. Flies forward, then spins in the air hitting all around.' },
};

/** Weapons open on `level` (overall level number being played). */
export function unlockedFor(level: number): WeaponId[] {
  return WEAPON_IDS.filter((id) => WEAPONS[id].unlock <= level);
}

/** How many upgrades have been earned by clearing levels up to `highest`: one every 10 levels after 100. */
export function upgradesEarned(highest: number): number { return highest >= 110 ? Math.floor((highest - 100) / 10) : 0; }

/** Each weapon's upgrade tier, given the highest level cleared. Upgrades go round the ten weapons in order. */
export function tiersFor(highest: number): Record<WeaponId, number> {
  const n = upgradesEarned(highest);
  const out = {} as Record<WeaponId, number>;
  WEAPON_IDS.forEach((id, i) => { out[id] = Math.floor(n / 10) + (i < n % 10 ? 1 : 0); });
  return out;
}

/** Which weapon the upgrade earned for clearing `level` goes to (or null if none). */
export function upgradeAt(level: number): WeaponId | null {
  if (level < 110 || level % 10 !== 0) return null;
  return WEAPON_IDS[(upgradesEarned(level) - 1) % 10];
}

/** The weapon that opens on `level`, if any. */
export function weaponOpeningAt(level: number): WeaponId | null {
  return WEAPON_IDS.find((id) => WEAPONS[id].unlock === level) ?? null;
}

/** A weapon's numbers at an upgrade tier: +1 damage every 3 tiers (up to +2), more reach (up to +50%), faster (up to 30%). */
export function statsAt(id: WeaponId, tier: number): WeaponDef {
  const w = WEAPONS[id];
  const t = Math.max(0, tier);
  return {
    ...w,
    damage: w.damage + Math.min(2, Math.floor(t / 3)),
    range: w.range * (1 + Math.min(0.5, t * 0.05)),
    cooldown: w.cooldown * (1 - Math.min(0.3, t * 0.03)),
    stun: w.stun !== undefined ? w.stun * (1 + Math.min(0.5, t * 0.05)) : undefined,
  };
}

/** The element look an upgraded weapon takes on in each kingdom (Kingdom 1: plain). */
export const ELEMENTS = ['', 'Bhoomi', 'Prakash', 'Ret', 'Him', 'Jal', 'Agni', 'Vidyut', 'Toofan', 'Maha'] as const;
export const ELEMENT_COLORS = ['', '#a16207', '#fde047', '#e6c07b', '#bae6fd', '#38bdf8', '#f97316', '#a78bfa', '#94a3b8', '#f43f5e'];
export function weaponTitle(id: WeaponId, tier: number, kingdom: number): string {
  const el = tier > 0 ? ELEMENTS[Math.max(0, Math.min(9, kingdom - 1))] : '';
  return `${el ? el + ' ' : ''}${WEAPONS[id].name}${tier > 0 ? ` ★${tier}` : ''}`;
}

const PICK_KEY = 'vanara_weapon';
export function loadPicked(): WeaponId { try { const v = localStorage.getItem(PICK_KEY); if (v && (WEAPON_IDS as readonly string[]).includes(v)) return v as WeaponId; } catch { /* ignore */ } return 'lathi'; }
export function savePicked(id: WeaponId) { try { localStorage.setItem(PICK_KEY, id); } catch { /* ignore */ } }
