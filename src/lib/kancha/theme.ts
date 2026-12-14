/**
 * The look of every Kancha level: place (with a real district/state), time
 * of day, weather and the goli colours. Worked out from the level number, so
 * a level always looks the same for everyone. Looks never change difficulty
 * (stones, puddles and dangers come from the engine).
 *
 * - Place: changes every 10 levels (12 places, the first is the village).
 * - District/state: changes every level.
 * - Time of day changes every level; tough levels play at sunset, every 50th
 *   at night. Rain (monsoon) now and then, never in the desert.
 */
import { hash } from './engine';

export type Place = 'village' | 'school' | 'temple' | 'terrace' | 'beach' | 'paddy' | 'city' | 'desert' | 'hills' | 'ghat' | 'tea' | 'festival';
export type Sky = 'morning' | 'noon' | 'sunset' | 'night';

export interface PlaceInfo {
  name: string; icon: string;
  /** ground colours (light, dark), border wall colour, ground pattern */
  ground: [string, string]; wall: string; pattern: 'mud' | 'tiles' | 'concrete' | 'sand' | 'grass';
  /** circle/line drawn in white chalk (hard floors) or scratched in the mud */
  chalk: boolean;
  places: [string, string][];
  rain: boolean;
}

export const PLACES: Record<Place, PlaceInfo> = {
  village: { name: 'Village street', icon: '🛖', ground: ['#b07a45', '#9a6436'], wall: '#7c4a22', pattern: 'mud', chalk: false, rain: true,
    places: [['Guntur', 'Andhra Pradesh'], ['Nellore', 'Andhra Pradesh'], ['Warangal', 'Telangana'], ['Mandya', 'Karnataka'], ['Thanjavur', 'Tamil Nadu'], ['Ludhiana', 'Punjab'], ['Nadia', 'West Bengal']] },
  school: { name: 'School ground', icon: '🏫', ground: ['#b5523b', '#a54833'], wall: '#f5e6c8', pattern: 'mud', chalk: true, rain: true,
    places: [['Madurai', 'Tamil Nadu'], ['Vijayawada', 'Andhra Pradesh'], ['Hubballi', 'Karnataka'], ['Nagpur', 'Maharashtra'], ['Bhopal', 'Madhya Pradesh'], ['Patna', 'Bihar']] },
  temple: { name: 'Temple courtyard', icon: '🛕', ground: ['#b9a27f', '#ad9672'], wall: '#8b5e34', pattern: 'tiles', chalk: true, rain: false,
    places: [['Hampi (Vijayanagara)', 'Karnataka'], ['Madurai', 'Tamil Nadu'], ['Tirupati', 'Andhra Pradesh'], ['Puri', 'Odisha'], ['Varanasi', 'Uttar Pradesh'], ['Thanjavur', 'Tamil Nadu']] },
  terrace: { name: 'Terrace (rooftop)', icon: '🏙️', ground: ['#a8a29e', '#9b958f'], wall: '#78716c', pattern: 'concrete', chalk: true, rain: true,
    places: [['Hyderabad', 'Telangana'], ['Mumbai', 'Maharashtra'], ['Chennai', 'Tamil Nadu'], ['Kolkata', 'West Bengal'], ['Bengaluru', 'Karnataka'], ['Jaipur', 'Rajasthan']] },
  beach: { name: 'Beach sand', icon: '🏖️', ground: ['#ecd9a6', '#e1cb92'], wall: '#0e7490', pattern: 'sand', chalk: false, rain: false,
    places: [['North Goa', 'Goa'], ['Puri', 'Odisha'], ['Visakhapatnam', 'Andhra Pradesh'], ['Kanyakumari', 'Tamil Nadu'], ['Udupi', 'Karnataka'], ['Thiruvananthapuram', 'Kerala']] },
  paddy: { name: 'Paddy field bund', icon: '🌾', ground: ['#8d6a3f', '#7d5d36'], wall: '#4d7c0f', pattern: 'mud', chalk: false, rain: true,
    places: [['West Godavari', 'Andhra Pradesh'], ['Thanjavur', 'Tamil Nadu'], ['Palakkad', 'Kerala'], ['Bardhaman', 'West Bengal'], ['Raipur', 'Chhattisgarh']] },
  city: { name: 'City lane', icon: '🏘️', ground: ['#8b8580', '#7d7772'], wall: '#b45309', pattern: 'concrete', chalk: true, rain: true,
    places: [['Pune', 'Maharashtra'], ['Lucknow', 'Uttar Pradesh'], ['Ahmedabad', 'Gujarat'], ['Indore', 'Madhya Pradesh'], ['Kochi', 'Kerala'], ['New Delhi', 'Delhi']] },
  desert: { name: 'Desert village', icon: '🐪', ground: ['#e2b673', '#d6a65f'], wall: '#a0522d', pattern: 'sand', chalk: false, rain: false,
    places: [['Jaisalmer', 'Rajasthan'], ['Bikaner', 'Rajasthan'], ['Barmer', 'Rajasthan'], ['Kutch', 'Gujarat']] },
  hills: { name: 'Hill station', icon: '🏔️', ground: ['#6b8e4e', '#5f7f45'], wall: '#57534e', pattern: 'grass', chalk: false, rain: true,
    places: [['Shimla', 'Himachal Pradesh'], ['Darjeeling', 'West Bengal'], ['Leh', 'Ladakh'], ['Ooty (Nilgiris)', 'Tamil Nadu'], ['Mussoorie (Dehradun)', 'Uttarakhand']] },
  ghat: { name: 'Riverside ghat', icon: '🛶', ground: ['#c4b49a', '#b5a58b'], wall: '#92400e', pattern: 'tiles', chalk: true, rain: false,
    places: [['Varanasi', 'Uttar Pradesh'], ['Haridwar', 'Uttarakhand'], ['Nashik', 'Maharashtra'], ['Rajahmundry', 'Andhra Pradesh'], ['Ujjain', 'Madhya Pradesh']] },
  tea: { name: 'Tea estate path', icon: '🍃', ground: ['#9a7148', '#8a643e'], wall: '#166534', pattern: 'mud', chalk: false, rain: true,
    places: [['Munnar (Idukki)', 'Kerala'], ['Jorhat', 'Assam'], ['Darjeeling', 'West Bengal'], ['Valparai (Coimbatore)', 'Tamil Nadu']] },
  festival: { name: 'Festival night', icon: '🪔', ground: ['#5b4636', '#4e3c2e'], wall: '#7c3aed', pattern: 'mud', chalk: true, rain: false,
    places: [['Mysuru', 'Karnataka'], ['Kolkata', 'West Bengal'], ['Jaipur', 'Rajasthan'], ['Amritsar', 'Punjab'], ['Mathura', 'Uttar Pradesh']] },
};

const ORDER: Place[] = ['village', 'school', 'temple', 'terrace', 'beach', 'paddy', 'city', 'desert', 'hills', 'ghat', 'tea', 'festival'];

/** Goli colour sets (8 colours each); the striker is always blue-white. */
const PALETTES = [
  ['#ef4444', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#f97316', '#84cc16'],
  ['#e11d48', '#0ea5e9', '#eab308', '#10b981', '#d946ef', '#fb923c', '#65a30d', '#8b5cf6'],
  ['#dc2626', '#16a34a', '#ca8a04', '#9333ea', '#db2777', '#0d9488', '#ea580c', '#4f46e5'],
];

export interface Theme {
  place: Place; info: PlaceInfo; sky: Sky; rain: boolean;
  district: string; state: string; label: string;
  colours: string[];
}

export function themeFor(level: number): Theme {
  const L = Math.max(1, Math.floor(level));
  const place = ORDER[Math.floor((L - 1) / 10) % ORDER.length];
  const info = PLACES[place];
  const h = hash(L, 4242);
  let sky: Sky = (['morning', 'noon', 'sunset', 'morning', 'noon'] as Sky[])[h % 5];
  if (L % 10 === 0) sky = 'sunset';
  if (L % 50 === 0 || place === 'festival') sky = 'night';
  const rain = info.rain && L > 6 && sky !== 'night' && (h >>> 8) % 5 === 0;
  const [district, state] = info.places[(h >>> 12) % info.places.length];
  return { place, info, sky, rain, district, state, label: `📍 ${district}, ${state}`, colours: PALETTES[(h >>> 16) % PALETTES.length] };
}

export const SKY_LIGHT: Record<Sky, { sky: string; sun: string; sunI: number; amb: number; tint: string }> = {
  morning: { sky: '#bfe3ff', sun: '#fff1cf', sunI: 2.0, amb: 0.95, tint: 'rgba(255,240,200,0.04)' },
  noon: { sky: '#a7d8f5', sun: '#ffffff', sunI: 2.2, amb: 1.0, tint: 'rgba(0,0,0,0)' },
  sunset: { sky: '#f59e6b', sun: '#ffb37a', sunI: 1.7, amb: 0.8, tint: 'rgba(255,120,40,0.13)' },
  night: { sky: '#0b1026', sun: '#9fb3ff', sunI: 0.6, amb: 0.45, tint: 'rgba(10,20,60,0.35)' },
};
