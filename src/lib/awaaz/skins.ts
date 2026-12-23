/**
 * Awaaz Uchhal — every look an obstacle or a chaser can have, in every world.
 * models.ts must draw each one and render2d.ts must colour each one; the type
 * check fails if a world uses a look that isn't drawn.
 */
export const HAZARD_SKINS = [
  // world 1: Gaon ki Gali
  'haybale', 'pot', 'pots', 'cart', 'dog', 'tyre', 'handcart', 'haystack', 'crow',
  // world 2: Khet aur Nahar
  'sack', 'pumpkin', 'duck', 'scarecrow', 'sugarcane', 'pipe', 'tractor', 'parrot', 'strawpile',
  // world 3: Mela
  'toybox', 'dhol', 'sweetbox', 'balloonstand', 'stall', 'bigball', 'toytrain', 'kite', 'balloon', 'tent',
  // world 4: Railway Platform
  'suitcase', 'kettle', 'bedroll', 'trunks', 'parcels', 'portercart', 'trolley', 'pigeon', 'mailbags',
  // world 5: Ghat
  'diya', 'flowerbasket', 'lota', 'umbrella', 'flowerstall', 'brasspot', 'rickshaw', 'boat',
  // world 6: Monsoon Mumbai
  'bucket', 'bluedrum', 'paperboat', 'blacktank', 'tarp', 'rollingumbrella', 'taxi', 'umbrellafly', 'tanktower',
  // world 7: Pahadi Raste
  'rock', 'milestone', 'firewood', 'boulder', 'logpile', 'rollingrock', 'jeep', 'eagle', 'snowdrift',
  // world 8: Thar
  'cactus', 'saddlebag', 'clayjars', 'tallcactus', 'chhatri', 'tumbleweed', 'camelcart', 'peacock', 'sanddune',
  // world 9: Backwaters
  'coconuts', 'fishbasket', 'bananabunch', 'coirstack', 'coconutstall', 'rollingcoconut', 'scooter', 'kingfisher', 'houseboat',
  // world 10: Navabharat 2047
  'solarpanel', 'deliverybot', 'evcharger', 'solartree', 'kiosk', 'robocart', 'podcar', 'drone', 'cargopod',
] as const;
export type HazardSkin = (typeof HAZARD_SKINS)[number];

export const CHASER_SKINS = ['bull', 'goats', 'buffalo', 'ducks', 'elephant', 'monkeys', 'dogs', 'engine', 'cows', 'bus', 'wave', 'yaks', 'landslide', 'camels', 'sandstorm', 'snakeboat', 'robots', 'droneswarm', 'mahayantra'] as const;
export type ChaserSkin = (typeof CHASER_SKINS)[number];

/** Things that fly at head height (drawn thin, with flapping wings). */
export const FLYER_SKINS: readonly HazardSkin[] = ['crow', 'parrot', 'kite', 'balloon', 'pigeon', 'umbrellafly', 'eagle', 'peacock', 'kingfisher', 'drone'];

/** The chaser of the very last level: the final boss. */
export const FINAL_BOSS: ChaserSkin = 'mahayantra';
export function isFlyer(skin: string): boolean { return (FLYER_SKINS as readonly string[]).includes(skin); }
