/**
 * The look of every Lagori level: place, sky, festival, ground, both teams'
 * characters, stones and ball. Worked out from the level number, so a level
 * always looks the same for everyone, and no two nearby levels look alike.
 * Looks never change difficulty (wind/obstacles come from the engine).
 *
 * - Place: changes every 10 levels (12 places, never the same twice in a row).
 * - Sky: changes every level (sunrise, noon, sunset, night, monsoon, fog).
 * - Festivals: every few levels (Diwali, Holi, Sankranti kites, Onam).
 * - Teams: new colours every level; every kid is a different boy or girl
 *   (skin tone, hair, clothes).
 */
import { hash, rng } from './engine';

export type Place = 'village' | 'temple' | 'beach' | 'paddy' | 'desert' | 'tea' | 'himalaya' | 'rooftop' | 'school' | 'ghat' | 'forest' | 'fort';
export const PLACES: Place[] = ['village', 'temple', 'beach', 'paddy', 'desert', 'tea', 'himalaya', 'rooftop', 'school', 'ghat', 'forest', 'fort'];
export const PLACE_NAME: Record<Place, string> = {
  village: 'Village ground', temple: 'Temple courtyard', beach: 'Goa beach', paddy: 'Paddy fields', desert: 'Rajasthan desert',
  tea: 'Munnar tea garden', himalaya: 'Himalayan meadow', rooftop: 'City rooftop', school: 'School playground', ghat: 'Varanasi ghat',
  forest: 'Forest clearing', fort: 'Old fort',
};
export type Sky = 'sunrise' | 'noon' | 'sunset' | 'night' | 'monsoon' | 'fog';
export type Festival = '' | 'diwali' | 'holi' | 'sankranti' | 'onam';
export const FESTIVAL_NAME: Record<Festival, string> = { '': '', diwali: 'Diwali', holi: 'Holi', sankranti: 'Sankranti', onam: 'Onam' };
export type Ground = 'mud' | 'sand' | 'grass' | 'tiles' | 'snow' | 'concrete';
export type HairStyle = 'short' | 'spiky' | 'braid' | 'bun' | 'cap' | 'ponytail';
export type Bottom = 'shorts' | 'pants' | 'lungi' | 'skirt';

export interface Kid { skin: string; hair: HairStyle; hairColour: string; shirt: string; trim: string; bottom: Bottom; bottomColour: string; girl: boolean }
export interface Theme {
  place: Place; sky: Sky; festival: Festival; ground: Ground;
  /** your team / the other team */
  us: { colour: string; name: string }; them: { colour: string; name: string };
  you: Kid; fielders: [Kid, Kid];
  stones: 'river' | 'painted' | 'sandstone' | 'slate';
  ball: 'tennis' | 'rubber' | 'cloth';
}

const TEAMS = [
  { colour: '#2563eb', name: 'Blue' }, { colour: '#dc2626', name: 'Red' }, { colour: '#16a34a', name: 'Green' },
  { colour: '#ea580c', name: 'Orange' }, { colour: '#7c3aed', name: 'Purple' }, { colour: '#db2777', name: 'Pink' },
  { colour: '#0891b2', name: 'Teal' }, { colour: '#ca8a04', name: 'Yellow' }, { colour: '#4b5563', name: 'Grey' }, { colour: '#be123c', name: 'Maroon' },
];
const SKINS = ['#8d5524', '#a0662f', '#b57a45', '#c68e5b', '#6f4422', '#d4a373'];
const HAIR_COLOURS = ['#111111', '#1c1410', '#2a1a10', '#3b2414'];
const TRIMS = ['#ffffff', '#fde68a', '#111827', '#f1f5f9'];

const PLACE_GROUND: Record<Place, Ground> = {
  village: 'mud', temple: 'tiles', beach: 'sand', paddy: 'grass', desert: 'sand', tea: 'grass',
  himalaya: 'grass', rooftop: 'concrete', school: 'mud', ghat: 'tiles', forest: 'grass', fort: 'mud',
};

/** Place for a band of 10 levels — consecutive bands are always different places. */
export function placeFor(level: number): Place {
  const band = Math.floor((level - 1) / 10);
  return PLACES[(band * 5 + (hash(band, 3) % 3)) % PLACES.length];
}

function makeKid(r: () => number, shirt: string, place: Place): Kid {
  const girl = r() < 0.5;
  const hairs: HairStyle[] = girl ? ['braid', 'bun', 'ponytail', 'short'] : ['short', 'spiky', 'cap', 'short'];
  let bottom: Bottom = girl ? (r() < 0.55 ? 'skirt' : r() < 0.5 ? 'pants' : 'shorts') : (r() < 0.6 ? 'shorts' : r() < 0.5 ? 'pants' : 'lungi');
  if (place === 'himalaya') bottom = 'pants';
  return {
    skin: SKINS[Math.floor(r() * SKINS.length)], hair: hairs[Math.floor(r() * hairs.length)],
    hairColour: HAIR_COLOURS[Math.floor(r() * HAIR_COLOURS.length)], shirt, trim: TRIMS[Math.floor(r() * TRIMS.length)],
    bottom, bottomColour: bottom === 'lungi' ? (r() < 0.5 ? '#f8fafc' : '#1e3a8a') : ['#1f2937', '#334155', '#78350f', '#1e3a8a', '#7f1d1d'][Math.floor(r() * 5)], girl,
  };
}

export function themeFor(level: number): Theme {
  const r = rng(hash(level, 101));
  const place = placeFor(level);
  const skies: Sky[] = ['sunrise', 'noon', 'sunset', 'night', 'monsoon', 'fog'];
  let sky: Sky = level === 1 ? 'sunset' : skies[Math.floor(r() * skies.length)];
  if (place === 'desert' && sky === 'monsoon') sky = 'noon';
  let festival: Festival = '';
  if (level > 3 && hash(level, 7) % 7 === 0) festival = (['diwali', 'holi', 'sankranti', 'onam'] as Festival[])[hash(level, 8) % 4];
  if (festival === 'diwali') sky = 'night';
  if ((festival === 'holi' || festival === 'sankranti' || festival === 'onam') && (sky === 'night' || sky === 'monsoon' || sky === 'fog')) sky = 'noon';
  let ground = PLACE_GROUND[place];
  if (place === 'himalaya' && (sky === 'fog' || r() < 0.4)) ground = 'snow';
  const a = Math.floor(r() * TEAMS.length);
  let b = Math.floor(r() * (TEAMS.length - 1)); if (b >= a) b++;
  const us = level === 1 ? TEAMS[0] : TEAMS[a], them = level === 1 ? TEAMS[1] : TEAMS[b];
  const stones = festival === 'holi' || festival === 'onam' ? 'painted' : place === 'desert' || place === 'fort' ? 'sandstone' : place === 'himalaya' ? 'slate' : 'river';
  const balls: Theme['ball'][] = ['tennis', 'rubber', 'cloth'];
  return {
    place, sky, festival, ground, us, them,
    you: makeKid(r, us.colour, place), fielders: [makeKid(r, them.colour, place), makeKid(r, them.colour, place)],
    stones, ball: level === 1 ? 'tennis' : balls[Math.floor(r() * 3)],
  };
}
