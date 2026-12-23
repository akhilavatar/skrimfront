/**
 * Awaaz Uchhal — what each world is made of: its obstacles' looks, the order
 * in which its "new things" arrive (one per part of 100 levels), and what
 * chases you on every 100th level.
 *
 * The level maker (generator.ts) uses the same 16 kinds of piece in every
 * world; a world changes how they look and when each one first appears.
 */
import type { ChaserSkin, HazardSkin } from './skins';
export type Template =
  | 'flat' | 'low' | 'tall' | 'double' | 'gap' | 'longgap' | 'step' | 'stairs'
  | 'planks' | 'mover' | 'flyer' | 'charpai' | 'swing' | 'lift' | 'mud' | 'blockplank';

export const TEMPLATES: Template[] = ['flat', 'low', 'tall', 'double', 'gap', 'longgap', 'step', 'stairs', 'planks', 'mover', 'flyer', 'charpai', 'swing', 'lift', 'mud', 'blockplank'];

export interface WorldDef {
  world: number;
  ground: string;
  /** small things to hop over */
  low: HazardSkin[];
  /** tall things (need a held jump) */
  tall: HazardSkin[];
  /** things that roll or run at you (the second one is the fast one) */
  mover: HazardSkin[];
  /** things that fly at head height */
  flyer: HazardSkin[];
  /** a wall only a bounce clears */
  wall: HazardSkin;
  /** the bouncy thing (charpai in the village) */
  bouncer: string;
  plank: string;
  /** what chases you on level 100, 200 … 1,000 of this world */
  chasers: ChaserSkin[];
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
  {
    world: 2, ground: 'field',
    low: ['sack', 'pumpkin', 'duck'], tall: ['scarecrow', 'sugarcane'], mover: ['pipe', 'tractor'], flyer: ['crow', 'parrot'],
    wall: 'strawpile', bouncer: 'charpai', plank: 'plank',
    chasers: ['buffalo', 'ducks', 'buffalo', 'ducks', 'buffalo', 'ducks', 'buffalo', 'ducks', 'buffalo', 'buffalo'],
    intro: { flat: 0, low: 0, gap: 0, planks: 0, double: 1, longgap: 1, blockplank: 1, mover: 2, step: 2, tall: 3, stairs: 3, swing: 4, flyer: 5, charpai: 6, lift: 7, mud: 8 },
    fastFrom: 9,
    newThings: ['Sacks and canal planks', 'Wide canals', 'Rolling pipes', 'Sugarcane and scarecrows', 'Swinging planks', 'Parrots and crows', 'Bouncy charpai', 'Lifts at the well', 'Wet paddy mud', 'Fast tractors'],
  },
  {
    world: 3, ground: 'mela',
    low: ['toybox', 'dhol', 'sweetbox'], tall: ['balloonstand', 'stall'], mover: ['bigball', 'toytrain'], flyer: ['kite', 'balloon'],
    wall: 'tent', bouncer: 'charpai', plank: 'plank',
    chasers: ['elephant', 'monkeys', 'elephant', 'monkeys', 'elephant', 'monkeys', 'elephant', 'monkeys', 'elephant', 'elephant'],
    intro: { flat: 0, low: 0, gap: 0, step: 1, stairs: 1, double: 1, planks: 2, blockplank: 2, mover: 3, tall: 4, longgap: 4, flyer: 5, charpai: 6, swing: 7, lift: 7, mud: 8 },
    fastFrom: 9,
    newThings: ['Toy boxes and dhols', 'Stage steps', 'Planks between stalls', 'Rolling giant balls', 'Balloon sellers and toy stalls', 'Kites and loose balloons', 'Bouncy charpai', 'Swinging cabins and lifts', 'Sticky sherbet puddles', 'Fast toy trains'],
  },  {
    world: 4, ground: 'platform',
    low: ['suitcase', 'kettle', 'bedroll'], tall: ['trunks', 'parcels'], mover: ['portercart', 'trolley'], flyer: ['pigeon'],
    wall: 'mailbags', bouncer: 'charpai', plank: 'plank',
    chasers: ['dogs', 'engine', 'dogs', 'engine', 'dogs', 'engine', 'dogs', 'engine', 'dogs', 'engine'],
    intro: { flat: 0, low: 0, gap: 0, planks: 0, step: 1, stairs: 1, mover: 2, double: 3, longgap: 3, tall: 4, blockplank: 4, flyer: 5, swing: 6, lift: 6, charpai: 7, mud: 8 },
    fastFrom: 9,
    newThings: ['Suitcases and tea kettles', 'Footbridge steps', 'Porter carts', 'Gaps between platforms', 'Trunks and parcel stacks', 'Pigeons', 'Swinging boards and lifts', 'Bouncy charpai', 'Spilled tea puddles', 'Fast luggage trolleys'],
  },  {
    world: 5, ground: 'ghat',
    low: ['diya', 'flowerbasket', 'lota'], tall: ['umbrella', 'flowerstall'], mover: ['brasspot', 'rickshaw'], flyer: ['kite', 'pigeon'],
    wall: 'boat', bouncer: 'charpai', plank: 'plank',
    chasers: ['cows', 'monkeys', 'cows', 'monkeys', 'cows', 'monkeys', 'cows', 'monkeys', 'cows', 'cows'],
    intro: { flat: 0, low: 0, step: 0, stairs: 0, gap: 1, double: 1, tall: 2, planks: 3, blockplank: 3, flyer: 4, mover: 5, longgap: 6, swing: 6, charpai: 7, lift: 7, mud: 8 },
    fastFrom: 9,
    newThings: ['Ghat steps, diyas and flower baskets', 'Gaps in the old steps', 'Big umbrellas and flower stalls', 'Planks to the boats', 'Kites and pigeons', 'Rolling brass pots', 'Long jumps and swinging boards', 'Bouncy charpai and lifts', 'Wet river mud', 'Fast cycle rickshaws'],
  },  {
    world: 6, ground: 'rooftop',
    low: ['bucket', 'bluedrum', 'paperboat'], tall: ['blacktank', 'tarp'], mover: ['rollingumbrella', 'taxi'], flyer: ['umbrellafly', 'crow'],
    wall: 'tanktower', bouncer: 'charpai', plank: 'plank',
    chasers: ['bus', 'wave', 'bus', 'wave', 'bus', 'wave', 'bus', 'wave', 'bus', 'wave'],
    intro: { flat: 0, low: 0, gap: 0, double: 0, planks: 1, blockplank: 1, longgap: 2, mover: 3, step: 4, stairs: 4, tall: 4, flyer: 5, charpai: 6, swing: 7, lift: 7, mud: 8 },
    fastFrom: 9,
    newThings: ['Buckets and paper boats on the roof', 'Planks between rooftops', 'Big rooftop jumps', 'Umbrellas rolling in the wind', 'Water tanks and blue tarps', 'Flying umbrellas and crows', 'Bouncy charpai', 'Swinging boards and lifts', 'Waterlogged roads', 'Fast kaali-peeli taxis'],
  },  {
    world: 7, ground: 'hillroad',
    low: ['rock', 'milestone', 'firewood'], tall: ['boulder', 'logpile'], mover: ['rollingrock', 'jeep'], flyer: ['eagle'],
    wall: 'snowdrift', bouncer: 'charpai', plank: 'plank',
    chasers: ['yaks', 'landslide', 'yaks', 'landslide', 'yaks', 'landslide', 'yaks', 'landslide', 'yaks', 'landslide'],
    intro: { flat: 0, low: 0, step: 0, gap: 0, stairs: 1, double: 1, mover: 2, longgap: 3, planks: 3, tall: 4, blockplank: 5, flyer: 5, swing: 6, lift: 7, charpai: 7, mud: 8 },
    fastFrom: 9,
    newThings: ['Rocks and milestones', 'Hill steps', 'Landslide rocks', 'Gaps in the mountain road', 'Boulders and log piles', 'Eagles', 'Swinging bridges', 'Bouncy charpai and lifts', 'Snow slush', 'Fast mountain jeeps'],
  },  {
    world: 8, ground: 'sand',
    low: ['cactus', 'saddlebag', 'clayjars'], tall: ['tallcactus', 'chhatri'], mover: ['tumbleweed', 'camelcart'], flyer: ['peacock'],
    wall: 'sanddune', bouncer: 'charpai', plank: 'plank',
    chasers: ['camels', 'sandstorm', 'camels', 'sandstorm', 'camels', 'sandstorm', 'camels', 'sandstorm', 'camels', 'sandstorm'],
    intro: { flat: 0, low: 0, gap: 0, double: 0, step: 1, stairs: 1, mover: 2, tall: 3, longgap: 4, planks: 4, blockplank: 4, flyer: 5, swing: 6, charpai: 7, lift: 7, mud: 8 },
    fastFrom: 9,
    newThings: ['Cactus and saddle bags', 'Fort steps', 'Rolling tumbleweeds', 'Tall cactus and chhatris', 'Long jumps over sand pits', 'Peacocks', 'Swinging boards', 'Bouncy charpai and lifts', 'Soft sand', 'Fast camel carts'],
  },  {
    world: 9, ground: 'bank',
    low: ['coconuts', 'fishbasket', 'bananabunch'], tall: ['coirstack', 'coconutstall'], mover: ['rollingcoconut', 'scooter'], flyer: ['kingfisher', 'crow'],
    wall: 'houseboat', bouncer: 'charpai', plank: 'plank',
    chasers: ['snakeboat', 'ducks', 'snakeboat', 'ducks', 'snakeboat', 'ducks', 'snakeboat', 'ducks', 'snakeboat', 'snakeboat'],
    intro: { flat: 0, low: 0, gap: 0, planks: 0, double: 1, blockplank: 1, mover: 2, step: 3, stairs: 3, longgap: 3, tall: 4, flyer: 5, swing: 6, charpai: 7, lift: 7, mud: 8 },
    fastFrom: 9,
    newThings: ['Coconut piles and bank planks', 'Planks over the canals', 'Rolling coconuts', 'Steps and wide canals', 'Coir bales and coconut stalls', 'Kingfishers and crows', 'Swinging boards', 'Bouncy charpai and lifts', 'Muddy paddy banks', 'Fast scooters'],
  },  {
    world: 10, ground: 'skyway',
    low: ['solarpanel', 'deliverybot', 'evcharger'], tall: ['solartree', 'kiosk'], mover: ['robocart', 'podcar'], flyer: ['drone'],
    wall: 'cargopod', bouncer: 'charpai', plank: 'plank',
    // the last level of the last world is the final boss
    chasers: ['robots', 'droneswarm', 'robots', 'droneswarm', 'robots', 'droneswarm', 'robots', 'droneswarm', 'robots', 'mahayantra'],
    intro: { flat: 0, low: 0, gap: 0, double: 0, planks: 1, blockplank: 1, mover: 2, step: 3, stairs: 3, longgap: 4, tall: 4, flyer: 5, swing: 6, lift: 6, charpai: 7, mud: 8 },
    fastFrom: 9,
    newThings: ['Solar panels and delivery bots', 'Floating planks', 'Cleaning robots', 'Skyway steps', 'Solar trees and kiosks', 'Drones', 'Swinging boards and lifts', 'Bouncy charpai, even in 2047', 'Wet cement', 'Fast pod cars'],
  },







];

export function worldDef(world: number): WorldDef {
  return WORLD_DEFS[Math.max(0, Math.min(WORLD_DEFS.length - 1, world - 1))];
}
