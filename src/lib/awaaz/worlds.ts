/**
 * Awaaz Uchhal — what each world is made of: its obstacles' looks, the order
 * in which its "new things" arrive (one per part of 100 levels), and what
 * chases you on every 100th level.
 *
 * The level maker (generator.ts) uses the same 16 kinds of piece in every
 * world; a world changes how they look and when each one first appears.
 */
export type Template =
  | 'flat' | 'low' | 'tall' | 'double' | 'gap' | 'longgap' | 'step' | 'stairs'
  | 'planks' | 'mover' | 'flyer' | 'charpai' | 'swing' | 'lift' | 'mud' | 'blockplank';

export const TEMPLATES: Template[] = ['flat', 'low', 'tall', 'double', 'gap', 'longgap', 'step', 'stairs', 'planks', 'mover', 'flyer', 'charpai', 'swing', 'lift', 'mud', 'blockplank'];

export interface WorldDef {
  world: number;
  ground: string;
  /** small things to hop over */
  low: string[];
  /** tall things (need a held jump) */
  tall: string[];
  /** things that roll or run at you */
  mover: string[];
  /** things that fly at head height */
  flyer: string[];
  /** a wall only a bounce clears */
  wall: string;
  /** the bouncy thing (charpai in the village) */
  bouncer: string;
  plank: string;
  /** what chases you on level 100, 200 … 1,000 of this world */
  chasers: string[];
  /** part (0 to 9) where each kind of piece first appears */
  intro: Record<Template, number>;
  /** part from which the fastest movers (tiers 3 and 4) appear */
  fastFrom: number;
  /** the "new thing" of each part, shown on the level map */
  newThings: string[];
}

export const WORLD_DEFS: WorldDef[] = [
  {
    world: 1, ground: 'lane',
    low: ['haybale', 'pot', 'dog'], tall: ['cart', 'pots'], mover: ['tyre', 'handcart'], flyer: ['crow'],
    wall: 'haystack', bouncer: 'charpai', plank: 'plank',
    chasers: ['bull', 'goats', 'bull', 'goats', 'bull', 'goats', 'bull', 'goats', 'bull', 'bull'],
    intro: { flat: 0, low: 0, gap: 0, double: 0, step: 1, stairs: 1, tall: 2, longgap: 2, mover: 3, planks: 4, blockplank: 4, charpai: 5, flyer: 6, swing: 7, lift: 7, mud: 8 },
    fastFrom: 9,
    newThings: ['Hay bales and drains', 'Village steps', 'Big jumps over canals', 'Rolling tyres', 'Planks over ditches', 'Bouncy charpai', 'Crows', 'Swinging planks and lifts', 'Mud patches', 'Fast handcarts'],
  },
];

export function worldDef(world: number): WorldDef {
  return WORLD_DEFS[Math.max(0, Math.min(WORLD_DEFS.length - 1, world - 1))];
}
