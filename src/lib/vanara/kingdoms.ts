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
  /** bosses: every 10th level, every 100th level, and the kingdom's last level */
  bosses: { mini: [string, string]; guardian: [string, string]; kingdom: [string, string] };
}

export const KINGDOM_DEFS: KingdomDef[] = [
  { kingdom: 1, ground: 'jungle', hazard: 'thorns', hooks: ['rope', 'branch', 'rope', 'bell'], walker: 'boar', low: 'snake', flyer: 'hornet', armored: 'beetle',
    bosses: { mini: ['kantaRaja', 'Kaanta Raja'], guardian: ['pattharGaj', 'Patthar Gaj'], kingdom: ['vanRakshak', 'Van Rakshak'] } },
  { kingdom: 2, ground: 'village', hazard: 'brambles', hooks: ['rope', 'branch', 'rope'], walker: 'bull', low: 'rat', flyer: 'crow', armored: 'tortoise',
    bosses: { mini: ['saandSardar', 'Saand Sardar'], guardian: ['kachhuaRaja', 'Kachhua Raja'], kingdom: ['bargadBaba', 'Bargad Baba'] } },
  { kingdom: 3, ground: 'fort', hazard: 'caltrops', hooks: ['rope', 'bell', 'rope'], walker: 'warhorse', low: 'monitor', flyer: 'bat', armored: 'pangolin',
    bosses: { mini: ['ashwaSenapati', 'Ashwa Senapati'], guardian: ['shalkRaja', 'Shalk Raja'], kingdom: ['garhDwarpal', 'Garh Dwarpal'] } },
  { kingdom: 4, ground: 'sand', hazard: 'cactus', hooks: ['rope', 'bell', 'rope'], walker: 'camel', low: 'scorpion', flyer: 'vulture', armored: 'scarab',
    bosses: { mini: ['oontRaja', 'Oont Raja'], guardian: ['bichhuRaja', 'Bichhu Raja'], kingdom: ['retRakshas', 'Ret Rakshas'] } },
  { kingdom: 5, ground: 'snow', hazard: 'icicles', hooks: ['rope', 'branch', 'rope'], walker: 'yak', low: 'marmot', flyer: 'eagle', armored: 'iceBeetle',
    bosses: { mini: ['yakRaja', 'Yak Raja'], guardian: ['himKeet', 'Him Keet'], kingdom: ['himaYeti', 'Hima Yeti'] } },
  { kingdom: 6, ground: 'beach', hazard: 'urchins', hooks: ['rope', 'branch', 'rope'], walker: 'crab', low: 'eel', flyer: 'gull', armored: 'seaTurtle',
    bosses: { mini: ['kekdaRaja', 'Kekda Raja'], guardian: ['sagarKachhap', 'Sagar Kachhap'], kingdom: ['jalDaitya', 'Jal Daitya'] } },
  { kingdom: 7, ground: 'stone', hazard: 'rubble', hooks: ['bell', 'rope', 'bell'], walker: 'wildGoat', low: 'gecko', flyer: 'mynah', armored: 'stoneTurtle',
    bosses: { mini: ['pahadiBakra', 'Pahadi Bakra'], guardian: ['shilaKachhap', 'Shila Kachhap'], kingdom: ['shilaYaksha', 'Shila Yaksha'] } },
  { kingdom: 8, ground: 'metro', hazard: 'sparks', hooks: ['rope', 'rope', 'bell'], walker: 'patrolBot', low: 'rover', flyer: 'drone', armored: 'shieldBot',
    bosses: { mini: ['yantraSipahi', 'Yantra Sipahi'], guardian: ['lohaKavach', 'Loha Kavach'], kingdom: ['vidyutRaja', 'Vidyut Raja'] } },
  { kingdom: 9, ground: 'cloud', hazard: 'lightning', hooks: ['rope', 'bell', 'rope'], walker: 'cloudRam', low: 'mistEel', flyer: 'stormBird', armored: 'skyTurtle',
    bosses: { mini: ['meghRaja', 'Megh Raja'], guardian: ['vayuKachhap', 'Vayu Kachhap'], kingdom: ['toofanRakshas', 'Toofan Rakshas'] } },
  { kingdom: 10, ground: 'ash', hazard: 'shadowThorns', hooks: ['rope', 'bell', 'branch', 'rope'], walker: 'shadowBoar', low: 'shadowSnake', flyer: 'shadowHornet', armored: 'shadowBeetle',
    bosses: { mini: ['chhayaSenapati', 'Chhaya Senapati'], guardian: ['andhkarKavach', 'Andhkar Kavach'], kingdom: ['kaalraksh', 'Kaalraksh'] } },
];

export function kingdomDef(k: number): KingdomDef { return KINGDOM_DEFS.find((d) => d.kingdom === k) ?? KINGDOM_DEFS[0]; }
/** Kingdoms whose levels can be made so far. */
export const KINGDOMS_BUILT = KINGDOM_DEFS.length;
