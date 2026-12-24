/**
 * Vanara Veer — what lives in each kingdom, for the level maker: the ground,
 * the hazard on the ground, what the tail can grab, and the four kinds of
 * creature (one that walks and charges, one low on the ground, one that
 * flies, one with a hard shell). Later rounds add kingdoms 2 to 10 here.
 */
export interface KingdomDef {
  kingdom: number;
  ground: string;
  hazard: string;
  hooks: ('branch' | 'rope' | 'bell')[];
  walker: string;
  low: string;
  flyer: string;
  armored: string;
}

export const KINGDOM_DEFS: KingdomDef[] = [
  { kingdom: 1, ground: 'jungle', hazard: 'thorns', hooks: ['rope', 'branch', 'rope', 'bell'], walker: 'boar', low: 'snake', flyer: 'hornet', armored: 'beetle' },
];

export function kingdomDef(k: number): KingdomDef { return KINGDOM_DEFS.find((d) => d.kingdom === k) ?? KINGDOM_DEFS[0]; }
/** Kingdoms whose levels can be made so far. */
export const KINGDOMS_BUILT = KINGDOM_DEFS.length;
