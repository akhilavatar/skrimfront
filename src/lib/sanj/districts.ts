/**
 * Sanjeevani — districts. Each region is 10 districts of 100 missions; the
 * 100th mission of a district is its boss. All district names are made up
 * (real states, made-up towns), and none is a place of worship.
 *
 * A district's state follows the player's progress there:
 * - Abandoned: no mission won yet.
 * - Contested: some missions won.
 * - Secured: the district's boss is beaten.
 * - Recovering: secured, with half the stars there.
 * - Rebuilt: secured, with most of the stars there.
 * The number of missions in a district is never shown to players.
 */
import { REGION_SIZE } from './levels';

export const DISTRICTS_PER_REGION = 10;
export const DISTRICT_SIZE = REGION_SIZE / DISTRICTS_PER_REGION;
export type DistrictState = 'abandoned' | 'contested' | 'secured' | 'recovering' | 'rebuilt';
export const STATE_COLOUR: Record<DistrictState, string> = { abandoned: '#44403c', contested: '#b45309', secured: '#0f766e', recovering: '#4d7c0f', rebuilt: '#65a30d' };
export const STATE_EMOJI: Record<DistrictState, string> = { abandoned: '🏚️', contested: '⚔️', secured: '🛡️', recovering: '🌱', rebuilt: '🏡' };

/** Made-up district names, 10 for each region. */
export const DISTRICT_NAMES: string[][] = [
  // 1 Deccan Nagar (inspired by Hyderabad)
  ['Chai Gali', 'Purana Bazaar', 'Mill Colony', 'Talab Kinara', 'Ghanta Chowk', 'Pathar Ghat', 'Railway Colony', 'Bagicha Nagar', 'Kila Tekri', 'Nayi Basti'],
  // 2 Telangana villages
  ['Pedda Cheruvu', 'Mamidi Thota', 'Rayi Palli', 'Kotha Peta', 'Gorre Gudem', 'Pasupu Palli', 'Ganta Gudem', 'Pandu Konda', 'Velugu Palli', 'Neeli Banda'],
  // 3 Godavari delta
  ['Kaluva Revu', 'Kobbari Lanka', 'Padava Peta', 'Allam Lanka', 'Pasupu Revu', 'Chepa Palem', 'Gattu Lanka', 'Arati Thota', 'Vanthena Revu', 'Doni Palem'],
  // 4 Kerala backwaters
  ['Kayal Kara', 'Thengin Thottam', 'Vallam Kadavu', 'Chakara Teeram', 'Kurumulak Kunnu', 'Neerkoli Kara', 'Pacha Thuruth', 'Ozhukku Kara', 'Meen Chantha', 'Ola Kudil'],
  // 5 Konkan and Western Ghats
  ['Kaju Wadi', 'Ambe Ghat', 'Machhi Bandar', 'Dhuke Khind', 'Supari Baag', 'Lal Mati', 'Kokum Wadi', 'Dongar Wada', 'Khadi Kinara', 'Dhabdhaba Pada'],
  // 6 Rajasthan desert
  ['Retila Dhani', 'Oont Bas', 'Baori Pura', 'Pili Mitti Bas', 'Kair Dhani', 'Dhora Gaon', 'Nimbu Bas', 'Hawa Dhani', 'Kesar Dhani', 'Sukhi Nadi'],
  // 7 Punjab and Haryana farmland
  ['Sarson Pind', 'Tubewell Kheda', 'Kanak Majra', 'Nahar Kinara', 'Gur Mandi', 'Lassi Wala Pind', 'Tractor Colony', 'Dhaba Chowk', 'Bajra Kheda', 'Sufaid Pul'],
  // 8 Bengal delta and Sundarbans
  ['Nouka Ghat', 'Dhaan Para', 'Mach Bazaar', 'Golpata Char', 'Mishti Para', 'Kakra Char', 'Jute Kol', 'Nodi Kul', 'Kada Mati Char', 'Notun Gram'],
  // 9 Assam and Brahmaputra
  ['Cha Bagan', 'Bhoot Jolokia Gaon', 'Nau Ghat', 'Bihu Pathar', 'Bah Kuti', 'Bali Char', 'Pitha Gaon', 'Gamosa Para', 'Kopou Phul Gaon', 'Xonali Char'],
  // 10 Himalaya and the cure
  ['Deodar Dhar', 'Pashmina Gaon', 'Seb Bagicha', 'Barf Pani', 'Patthar Pul', 'Bugyal Dera', 'Chilgoza Gaon', 'Megh Dhar', 'Sanjeevani Kund', 'Sooraj Shikhar'],
];

export const districtOf = (level: number) => Math.floor(((level - 1) % REGION_SIZE) / DISTRICT_SIZE) + 1;
export const districtFirst = (region: number, d: number) => (region - 1) * REGION_SIZE + (d - 1) * DISTRICT_SIZE + 1;
export const districtName = (region: number, d: number) => DISTRICT_NAMES[region - 1]?.[d - 1] ?? '';

export interface DistrictInfo { d: number; state: DistrictState; stars: number; boss: boolean }
/** `starsAt(n)`: the stars won on mission n (0 if not won). */
export function districtInfo(starsAt: (n: number) => number, region: number, d: number): DistrictInfo {
  const first = districtFirst(region, d);
  let won = 0, stars = 0;
  for (let n = first; n < first + DISTRICT_SIZE; n++) { const s = starsAt(n); if (s > 0) { won++; stars += s; } }
  const boss = starsAt(first + DISTRICT_SIZE - 1) > 0;
  const max = DISTRICT_SIZE * 3;
  const state: DistrictState = !won ? 'abandoned' : !boss ? 'contested' : stars >= max * 0.85 ? 'rebuilt' : stars >= max * 0.5 ? 'recovering' : 'secured';
  return { d, state, stars, boss };
}
export const regionDistricts = (starsAt: (n: number) => number, region: number) => Array.from({ length: DISTRICTS_PER_REGION }, (_, i) => districtInfo(starsAt, region, i + 1));
