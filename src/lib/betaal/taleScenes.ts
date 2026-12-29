/**
 * Vikram aur Betaal — what each tale scene shows when it is painted as a card
 * (drawn by components/betaal/TaleArt.tsx). One hand-written row per scene of
 * every tale: a background, the people and animals in it, and a few props.
 * Where a row is missing, the scene's emoji cast is turned into pieces instead.
 *
 * The card is 320 wide and 180 tall. x is where a piece stands (0 to 320);
 * people and animals stand on the ground at y 158 unless a row says otherwise.
 */

export type Bg =
  | 'palace' | 'hall' | 'court' | 'chamber' | 'forest' | 'banyan' | 'temple' | 'river' | 'sea'
  | 'village' | 'road' | 'market' | 'field' | 'hermitage' | 'sky';

export type FigKind =
  | 'king' | 'queen' | 'princess' | 'prince' | 'youngMan' | 'youngWoman' | 'brahmin' | 'sage' | 'magician'
  | 'merchant' | 'thief' | 'washerman' | 'farmer' | 'soldier' | 'child' | 'girl' | 'oldMan' | 'oldWoman'
  | 'vikram' | 'betaal' | 'spirit'
  | 'lion' | 'tiger' | 'snake' | 'parrot' | 'myna' | 'horse' | 'elephant' | 'dog' | 'cow' | 'jackal' | 'eagle' | 'donkey';

export type PropKind =
  | 'pot' | 'lamp' | 'sword' | 'book' | 'herb' | 'crown' | 'jewels' | 'boat' | 'cart' | 'bed'
  | 'axe' | 'coins' | 'sack' | 'well' | 'tub' | 'fire' | 'bones' | 'mortar' | 'cloth' | 'painting' | 'bow'
  | 'rice' | 'lotus' | 'cage' | 'footprints' | 'baby' | 'straw' | 'cotton' | 'rock' | 'rain' | 'sparkle'
  | 'bubble' | 'tree' | 'scales' | 'mattresses' | 'basket';

/** What a person holds in their hand (people only). */
export type Hold =
  | 'sword' | 'spear' | 'staff' | 'axe' | 'basket' | 'sack' | 'scroll' | 'flute' | 'lamp' | 'bow' | 'bound'
  | 'hoe' | 'baby' | 'herb' | 'pot' | 'coins' | 'oar' | 'none';

export interface FigOpts {
  /** Feet height (default 158, the ground). */
  y?: number;
  /** Size (default 1). */
  s?: number;
  /** Face the other way (animals face right by default). */
  flip?: boolean;
  /** lie: asleep or lying down; bow: leaning forward; hang: Betaal hanging from a branch; howl: head up. */
  pose?: 'lie' | 'bow' | 'hang' | 'howl';
  /** A different main colour, so two people of one kind look apart. */
  tint?: string;
  hold?: Hold;
  /** Eyes closed (asleep). */
  sleep?: boolean;
}
export type FigPlace = [FigKind, number, FigOpts?];

export interface PropOpts {
  y?: number;
  s?: number;
  flip?: boolean;
  /** Turn by this many degrees (a rocking boat). */
  r?: number;
  /** Drawn in front of the people (a cage over its birds, a boat over its riders). */
  front?: boolean;
  /** A variant: gold, silver, iron (axes); magic (pot); big (lamp). */
  v?: string;
}
export type PropPlace = [PropKind, number, PropOpts?];

export interface SceneRow {
  bg: Bg;
  /** Daylight; scenes are moonlit unless this is set. */
  day?: boolean;
  figs: FigPlace[];
  props?: PropPlace[];
}

// A few colours used to tell two people of one kind apart.
const RUST = '#b8562b', INDIGO = '#3d4f8f', GREEN = '#4f7a3a', PLUM = '#7a3a6a';

/** SCENES[taleId][sceneIndex]: one row for every scene of all 25 tales. */
export const SCENES: Record<number, SceneRow[]> = {
  1: [
    { bg: 'chamber', figs: [['princess', 188, { y: 127, pose: 'lie', sleep: true }], ['brahmin', 262, { hold: 'scroll' }]], props: [['bed', 160], ['lamp', 78]] },
    { bg: 'forest', day: true, figs: [['youngMan', 96, { hold: 'pot', tint: INDIGO }], ['youngMan', 214, { hold: 'herb' }]], props: [['herb', 160, { y: 160 }]] },
    { bg: 'chamber', day: true, figs: [['youngMan', 70, { tint: RUST }], ['youngMan', 104, { tint: INDIGO }], ['princess', 170], ['youngMan', 250, { tint: GREEN }]], props: [['sparkle', 170, { y: 92 }]] },
  ],
  2: [
    { bg: 'temple', day: true, figs: [['youngMan', 116, { tint: RUST }], ['youngWoman', 156], ['youngMan', 196, { tint: INDIGO }]] },
    { bg: 'river', day: true, figs: [['youngMan', 120, { tint: RUST }], ['youngMan', 200, { tint: INDIGO }]], props: [['sparkle', 160, { y: 120 }]] },
    { bg: 'temple', day: true, figs: [['youngMan', 90, { tint: INDIGO }], ['youngWoman', 160], ['youngMan', 232, { tint: RUST }]], props: [['sparkle', 286, { y: 92 }], ['bubble', 182, { y: 84 }]] },
  ],
  3: [
    { bg: 'palace', day: true, figs: [['king', 110], ['queen', 186]], props: [['lotus', 204, { y: 112, s: 0.8 }]] },
    { bg: 'palace', figs: [['queen', 170, { tint: INDIGO }]], props: [['sparkle', 210, { y: 100 }]] },
    { bg: 'palace', day: true, figs: [['oldWoman', 52, { s: 0.6, y: 140 }], ['queen', 200, { tint: GREEN }]], props: [['mortar', 74, { s: 0.6, y: 140 }]] },
  ],
  4: [
    { bg: 'court', day: true, figs: [['oldMan', 70], ['youngMan', 128], ['king', 224]], props: [['rice', 156, { y: 150 }]] },
    { bg: 'chamber', figs: [['youngMan', 244, { tint: INDIGO }]], props: [['mattresses', 150], ['lamp', 300]] },
    { bg: 'court', figs: [['youngMan', 116, { hold: 'flute', tint: PLUM }], ['youngMan', 236, { flip: true, tint: GREEN }]], props: [['lamp', 64], ['lamp', 290]] },
  ],
  5: [
    { bg: 'sea', day: true, figs: [['snake', 168, { y: 132 }], ['eagle', 254, { y: 66, s: 0.8, flip: true }]], props: [['rock', 166, { y: 160 }]] },
    { bg: 'sea', day: true, figs: [['prince', 184, { y: 120, pose: 'lie', tint: '#b3262e' }], ['eagle', 230, { y: 58, flip: true }]], props: [['rock', 162, { y: 160 }]] },
    { bg: 'sea', day: true, figs: [['snake', 96, { y: 132 }], ['prince', 214, { y: 104, s: 0.6, pose: 'lie', tint: '#b3262e' }], ['eagle', 196, { y: 72 }]], props: [['rock', 94, { y: 160 }]] },
  ],
  6: [
    { bg: 'chamber', figs: [['youngWoman', 140, { tint: '#b3262e' }], ['youngMan', 200, { tint: RUST }]], props: [['lamp', 76], ['jewels', 262]] },
    { bg: 'road', figs: [['youngWoman', 118, { tint: '#b3262e' }], ['thief', 212, { hold: 'sword', flip: true }]] },
    { bg: 'village', figs: [['youngWoman', 120, { tint: '#b3262e' }], ['youngMan', 204, { pose: 'bow', flip: true, tint: GREEN }]], props: [['lamp', 262]] },
  ],
  7: [
    { bg: 'palace', figs: [['soldier', 150, { hold: 'spear' }]], props: [['lamp', 104], ['lamp', 216], ['rain', 0]] },
    { bg: 'temple', figs: [['soldier', 140, { pose: 'bow', hold: 'none' }]], props: [['lamp', 196], ['lamp', 232]] },
    { bg: 'temple', figs: [['king', 112], ['soldier', 172, { hold: 'none' }]], props: [['sparkle', 230, { y: 96 }], ['lamp', 270]] },
  ],
  8: [
    { bg: 'village', day: true, figs: [['youngMan', 70, { tint: RUST }], ['youngMan', 118, { tint: INDIGO }], ['youngMan', 166, { tint: PLUM }], ['youngMan', 214, { tint: GREEN }]], props: [['book', 262]] },
    { bg: 'forest', day: true, figs: [['youngMan', 100, { tint: RUST }], ['youngMan', 132, { tint: INDIGO }], ['youngMan', 238, { tint: GREEN }]], props: [['bones', 178]] },
    { bg: 'forest', day: true, figs: [['lion', 150], ['youngMan', 232, { tint: RUST }], ['youngMan', 278, { tint: INDIGO }], ['youngMan', 52, { y: 112, s: 0.7, tint: GREEN }]], props: [['tree', 52]] },
  ],
  9: [
    { bg: 'hall', day: true, figs: [['youngMan', 70, { tint: RUST }], ['princess', 160], ['youngMan', 250, { tint: INDIGO }]] },
    { bg: 'court', day: true, figs: [['youngMan', 56, { hold: 'bow', tint: GREEN }], ['youngMan', 132, { tint: RUST }], ['youngMan', 196, { tint: INDIGO }], ['parrot', 206, { y: 111, s: 0.6 }], ['youngMan', 266, { tint: PLUM }]], props: [['cloth', 104], ['painting', 296]] },
    { bg: 'palace', figs: [['princess', 92], ['thief', 216, { hold: 'sword', flip: true }], ['thief', 262, { hold: 'sword', flip: true, tint: '#4a2f2a' }]], props: [['lamp', 150]] },
  ],
  10: [
    { bg: 'market', day: true, figs: [['soldier', 112], ['thief', 160, { hold: 'bound' }], ['soldier', 208, { flip: true }], ['youngWoman', 270, { tint: PLUM }]] },
    { bg: 'hall', day: true, figs: [['merchant', 100], ['youngWoman', 160, { tint: PLUM }], ['thief', 240, { hold: 'bound' }]], props: [['coins', 204]] },
    { bg: 'market', day: true, figs: [['soldier', 110], ['thief', 160, { hold: 'bound' }], ['soldier', 210, { flip: true }]], props: [['coins', 58], ['sparkle', 160, { y: 84 }]] },
  ],
  11: [
    { bg: 'forest', figs: [['child', 140, { hold: 'flute' }], ['cow', 222, { s: 0.8 }]] },
    { bg: 'forest', figs: [['child', 108, { hold: 'flute' }], ['tiger', 222, { flip: true }]] },
    { bg: 'village', figs: [['child', 124, { hold: 'flute' }], ['tiger', 200, { flip: true }]], props: [['sparkle', 160, { y: 96 }]] },
  ],
  12: [
    { bg: 'field', day: true, figs: [['farmer', 112], ['farmer', 196, { tint: '#e6d2a8' }], ['child', 232], ['girl', 256]] },
    { bg: 'field', figs: [['farmer', 160, { hold: 'sack' }]], props: [['sack', 96], ['sack', 236]] },
    { bg: 'field', figs: [['farmer', 146, { hold: 'sack' }], ['farmer', 180, { hold: 'sack', flip: true, tint: '#e6d2a8' }]], props: [['sack', 100], ['sack', 226], ['sparkle', 163, { y: 82 }]] },
  ],
  13: [
    { bg: 'village', figs: [['donkey', 92], ['dog', 158], ['thief', 252, { flip: true }]], props: [['basket', 36]] },
    { bg: 'village', figs: [['donkey', 64, { pose: 'howl' }], ['dog', 128], ['thief', 214, { flip: true }]] },
    { bg: 'village', figs: [['donkey', 80], ['washerman', 156, { hold: 'staff', flip: true }], ['thief', 286, { s: 0.7, y: 150 }]] },
  ],
  14: [
    { bg: 'court', day: true, figs: [['youngWoman', 82, { hold: 'baby' }], ['king', 160], ['youngWoman', 238, { tint: RUST }]] },
    { bg: 'court', day: true, figs: [['youngWoman', 76, { hold: 'baby' }], ['king', 160], ['brahmin', 230, { hold: 'scroll' }]], props: [['scales', 280]] },
    { bg: 'court', day: true, figs: [['youngWoman', 118, { hold: 'baby' }], ['youngWoman', 214, { tint: RUST }]], props: [['sparkle', 118, { y: 96 }]] },
  ],
  15: [
    { bg: 'hall', day: true, figs: [['parrot', 148, { y: 116 }], ['myna', 174, { y: 116, flip: true }]], props: [['cage', 160, { y: 132, s: 1.25, front: true }]] },
    { bg: 'village', day: true, figs: [['youngMan', 110, { tint: RUST }], ['youngWoman', 214, { tint: PLUM }]] },
    { bg: 'court', figs: [['parrot', 100, { y: 116 }], ['myna', 126, { y: 116, flip: true }], ['king', 216]], props: [['cage', 112, { y: 132, s: 1.25, front: true }], ['lamp', 290]] },
  ],
  16: [
    { bg: 'hall', day: true, figs: [['oldMan', 104, { hold: 'coins' }], ['youngMan', 176, { tint: RUST }], ['youngMan', 214, { tint: INDIGO }], ['youngMan', 252, { tint: GREEN }]] },
    { bg: 'hall', day: true, figs: [['youngMan', 140, { tint: RUST }], ['youngMan', 258, { tint: INDIGO }]], props: [['straw', 88], ['cotton', 204]] },
    { bg: 'hall', figs: [['oldMan', 98], ['youngMan', 220, { tint: GREEN }]], props: [['lamp', 160, { v: 'big' }]] },
  ],
  17: [
    { bg: 'field', day: true, figs: [['farmer', 96], ['merchant', 224, { flip: true }]], props: [['pot', 160, { v: 'magic' }]] },
    { bg: 'village', day: true, figs: [['farmer', 104], ['merchant', 216, { flip: true }]], props: [['pot', 160, { v: 'magic' }]] },
    { bg: 'village', day: true, figs: [['farmer', 86], ['child', 140], ['merchant', 250, { flip: true }]], props: [['pot', 180, { v: 'magic' }], ['sparkle', 180, { y: 116 }]] },
  ],
  18: [
    { bg: 'river', day: true, figs: [['brahmin', 140, { y: 144, s: 0.8 }], ['youngMan', 184, { y: 144, s: 0.8, hold: 'oar' }]], props: [['boat', 162, { y: 148, s: 1.3, front: true }]] },
    { bg: 'river', figs: [['brahmin', 140, { y: 144, s: 0.8 }], ['youngMan', 184, { y: 144, s: 0.8, hold: 'oar' }]], props: [['boat', 162, { y: 148, s: 1.3, r: -8, front: true }], ['rain', 0]] },
    { bg: 'river', day: true, figs: [['brahmin', 116], ['youngMan', 176, { hold: 'oar' }]], props: [['boat', 262, { y: 146, s: 0.8, front: true }]] },
  ],
  19: [
    { bg: 'river', day: true, figs: [['youngMan', 120, { pose: 'bow', tint: '#d8c9a8' }]], props: [['tree', 40]] },
    { bg: 'river', day: true, figs: [['youngMan', 104, { tint: '#d8c9a8' }], ['spirit', 200, { y: 148, s: 0.9, hold: 'axe' }]], props: [['sparkle', 200, { y: 86 }]] },
    { bg: 'river', day: true, figs: [['youngMan', 116, { tint: '#d8c9a8', hold: 'axe' }], ['merchant', 252, { flip: true }]], props: [['axe', 152, { v: 'gold', s: 1.4 }], ['axe', 172, { v: 'silver', s: 1.4 }]] },
  ],
  20: [
    { bg: 'palace', figs: [['king', 160]], props: [['lamp', 104], ['lamp', 216], ['bubble', 182, { y: 82 }]] },
    { bg: 'hermitage', day: true, figs: [['sage', 116, { hold: 'hoe' }], ['king', 196, { hold: 'hoe' }]], props: [['herb', 150, { y: 162, s: 0.7 }]] },
    { bg: 'hermitage', day: true, figs: [['sage', 80, { hold: 'staff' }], ['king', 150], ['youngMan', 220, { pose: 'bow', flip: true, tint: '#6b5a48' }]] },
  ],
  21: [
    { bg: 'road', day: true, figs: [['oldMan', 70, { hold: 'staff' }], ['youngMan', 108, { hold: 'staff', tint: RUST }], ['farmer', 146, { hold: 'staff' }], ['elephant', 238, { flip: true }]] },
    { bg: 'road', day: true, figs: [['elephant', 166], ['oldMan', 136, { hold: 'staff' }], ['youngMan', 196, { hold: 'staff', tint: RUST }], ['farmer', 244, { hold: 'staff', flip: true }]] },
    { bg: 'village', day: true, figs: [['oldMan', 110, { hold: 'staff' }], ['youngMan', 160, { hold: 'staff', tint: RUST }], ['farmer', 210, { hold: 'staff' }]], props: [['bubble', 136, { y: 86 }], ['bubble', 186, { y: 86 }]] },
  ],
  22: [
    { bg: 'forest', figs: [['jackal', 124]], props: [['tub', 196]] },
    { bg: 'forest', day: true, figs: [['elephant', 62, { s: 0.75 }], ['jackal', 156, { y: 139, tint: '#3f74c9' }], ['lion', 232, { flip: true, pose: 'bow' }]], props: [['rock', 156, { y: 160, s: 0.7 }]] },
    { bg: 'forest', figs: [['jackal', 150, { pose: 'howl', tint: '#3f74c9' }], ['jackal', 262, { s: 0.55, y: 132, pose: 'howl' }], ['jackal', 290, { s: 0.5, y: 130, pose: 'howl', flip: true }]] },
  ],
  23: [
    { bg: 'village', day: true, figs: [['merchant', 104, { hold: 'coins' }], ['farmer', 228, { flip: true }]], props: [['well', 164]] },
    { bg: 'village', day: true, figs: [['merchant', 106], ['farmer', 230, { hold: 'pot', flip: true }]], props: [['well', 166]] },
    { bg: 'court', day: true, figs: [['merchant', 84], ['prince', 160, { hold: 'scroll' }], ['farmer', 240]] },
  ],
  24: [
    { bg: 'forest', day: true, figs: [['oldMan', 100, { hold: 'staff' }], ['youngMan', 142]], props: [['footprints', 230]] },
    { bg: 'forest', day: true, figs: [['oldMan', 74, { hold: 'staff' }], ['youngMan', 112], ['queen', 220, { tint: '#ece4d4' }], ['princess', 262]], props: [['footprints', 164]] },
    { bg: 'village', day: true, figs: [['oldMan', 52], ['princess', 86], ['child', 118], ['queen', 202, { tint: '#ece4d4' }], ['youngMan', 238], ['girl', 270]], props: [['bubble', 160, { y: 80 }]] },
  ],
  25: [
    { bg: 'hermitage', figs: [['magician', 96, { hold: 'staff' }], ['betaal', 240, { y: 114, s: 0.55 }], ['vikram', 228]], props: [['fire', 158]] },
    { bg: 'hermitage', figs: [['betaal', 202, { y: 114, s: 0.55 }], ['vikram', 190]], props: [['fire', 96], ['bubble', 234, { y: 74 }]] },
    { bg: 'road', day: true, figs: [['vikram', 140], ['betaal', 222, { y: 92, s: 0.8 }], ['magician', 292, { s: 0.6, y: 146, flip: true }]], props: [['sparkle', 222, { y: 70 }]] },
  ],
};

/** The four opening pictures: the king meets the magician; Betaal in the banyan;
 *  Vikram carries Betaal, who asks a riddle; the moonlit road. */
export const STORY_SCENES: SceneRow[] = [
  { bg: 'court', figs: [['magician', 108, { hold: 'staff', pose: 'bow' }], ['vikram', 204]], props: [['lamp', 52], ['lamp', 286]] },
  { bg: 'banyan', figs: [['betaal', 236, { y: 64, s: 1.3, pose: 'hang' }]] },
  { bg: 'road', figs: [['betaal', 162, { y: 114, s: 0.55 }], ['vikram', 150]], props: [['bubble', 200, { y: 74 }]] },
  { bg: 'road', figs: [['betaal', 122, { y: 118, s: 0.45 }], ['vikram', 112, { s: 0.8, y: 152 }]] },
];

/** Emoji from a tale's cast, mapped to drawn pieces (used when a scene has no row). */
const EMOJI_FIG: Record<string, FigKind> = {
  '👸': 'princess', '👑': 'king', '🤴': 'prince', '🧙': 'sage', '🦹': 'thief', '💂': 'soldier', '🧒': 'child', '👦': 'child',
  '👧': 'girl', '🧓': 'oldMan', '👴': 'oldMan', '👵': 'oldWoman', '🧔': 'merchant', '👩': 'youngWoman', '👰': 'youngWoman',
  '🧑': 'youngMan', '🧑‍🦱': 'youngMan', '👨‍🌾': 'farmer', '🧑‍✈️': 'youngMan', '🧑‍🦯': 'oldMan', '🧜': 'spirit', '👻': 'betaal',
  '🦁': 'lion', '🐅': 'tiger', '🐯': 'tiger', '🐍': 'snake', '🦜': 'parrot', '🐦': 'myna', '🐎': 'horse', '🐴': 'horse',
  '🐘': 'elephant', '🐕': 'dog', '🐶': 'dog', '🐄': 'cow', '🦊': 'jackal', '🦅': 'eagle', '🫏': 'donkey',
  '👂': 'youngMan', '🤗': 'farmer', '🙏': 'youngMan', '🤕': 'youngMan',
};
const EMOJI_PROP: Record<string, PropKind> = {
  '🏺': 'pot', '🪔': 'lamp', '🕯️': 'lamp', '🗡️': 'sword', '⚔️': 'sword', '📚': 'book', '📜': 'book', '🌿': 'herb', '🌱': 'herb',
  '💍': 'jewels', '💰': 'coins', '🪙': 'coins', '⛵': 'boat', '🛏️': 'bed', '🪓': 'axe', '🔥': 'fire', '🦴': 'bones', '🏹': 'bow',
  '🍚': 'rice', '🪷': 'lotus', '👣': 'footprints', '👶': 'baby', '🌾': 'straw', '🪣': 'tub', '🪨': 'rock', '⛈️': 'rain',
  '✨': 'sparkle', '❓': 'bubble', '🤔': 'bubble', '⚖️': 'scales', '🧺': 'basket', '🌳': 'tree', '🕳️': 'well', '🧶': 'cotton',
  '🎵': 'sparkle', '🎶': 'sparkle', '🔊': 'sparkle', '🗣️': 'bubble', '💤': 'bed',
};

/** Turn a scene's emoji cast into a simple row: people and animals spread across the card, props between. */
export function castToScene(cast: string[]): SceneRow {
  const figs: FigPlace[] = [];
  const props: PropPlace[] = [];
  // a cast entry may hold more than one emoji ('🪙🪙🪙'); take each one
  const items = cast.flatMap((c) => Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(c), (s) => s.segment));
  const known = items.filter((e) => EMOJI_FIG[e] || EMOJI_PROP[e]);
  const gap = 320 / (known.length + 1);
  known.forEach((e, i) => {
    const x = Math.round(gap * (i + 1));
    if (EMOJI_FIG[e]) figs.push([EMOJI_FIG[e], x, EMOJI_FIG[e] === 'eagle' ? { y: 70 } : EMOJI_FIG[e] === 'betaal' ? { y: 120 } : undefined]);
    else props.push([EMOJI_PROP[e], x, EMOJI_PROP[e] === 'sparkle' || EMOJI_PROP[e] === 'bubble' ? { y: 90 } : undefined]);
  });
  const day = items.includes('🌅') || items.includes('☀️');
  return { bg: items.includes('🌊') ? 'river' : items.includes('🛕') ? 'temple' : 'road', day, figs, props };
}

/** The row for a scene: the hand-written one, else one made from the cast. */
export function sceneFor(taleId: number, scene: number, cast: string[] = []): SceneRow {
  return SCENES[taleId]?.[scene] ?? castToScene(cast);
}
