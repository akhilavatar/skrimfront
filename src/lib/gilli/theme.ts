/**
 * The look of every Gilli Danda level: place (with a real district/state),
 * time of day and rain. Worked out from the level number, so a level always
 * looks the same for everyone. Looks never change difficulty.
 * - Place changes every 10 levels (12 places, the first is the village lane).
 * - District/state changes every level.
 * - Tough levels play at sunset, every 50th level at night (festival lights).
 */
import { hash } from './engine';

export type Place = 'village' | 'school' | 'paddy' | 'temple' | 'beach' | 'ghat' | 'desert' | 'hills' | 'tea' | 'orchard' | 'maidan' | 'festival';
export type Sky = 'morning' | 'noon' | 'sunset' | 'night';
export interface PlaceInfo {
  name: string; icon: string;
  lane: string; grass: string; far: string;
  props: 'huts' | 'school' | 'paddy' | 'temple' | 'palms' | 'ghat' | 'desert' | 'pines' | 'tea' | 'mango' | 'town' | 'lamps';
  places: [string, string][];
  rain: boolean;
}

export const PLACES: Record<Place, PlaceInfo> = {
  village: { name: 'Village lane', icon: '🛖', lane: '#b07a45', grass: '#6aa83f', far: '#4d7c0f', props: 'huts', rain: true,
    places: [['Guntur', 'Andhra Pradesh'], ['Nellore', 'Andhra Pradesh'], ['Karimnagar', 'Telangana'], ['Mandya', 'Karnataka'], ['Sangrur', 'Punjab'], ['Gaya', 'Bihar'], ['Nadia', 'West Bengal']] },
  school: { name: 'School ground', icon: '🏫', lane: '#b5523b', grass: '#5f9e4a', far: '#3f6212', props: 'school', rain: true,
    places: [['Madurai', 'Tamil Nadu'], ['Warangal', 'Telangana'], ['Dharwad', 'Karnataka'], ['Kolhapur', 'Maharashtra'], ['Jabalpur', 'Madhya Pradesh'], ['Cuttack', 'Odisha']] },
  paddy: { name: 'Paddy field', icon: '🌾', lane: '#8d6a3f', grass: '#7aa33b', far: '#65a30d', props: 'paddy', rain: true,
    places: [['West Godavari', 'Andhra Pradesh'], ['Thanjavur', 'Tamil Nadu'], ['Palakkad', 'Kerala'], ['Bardhaman', 'West Bengal'], ['Raipur', 'Chhattisgarh'], ['Kurukshetra', 'Haryana']] },
  temple: { name: 'Temple maidan', icon: '🛕', lane: '#c4a77d', grass: '#86a85a', far: '#a16207', props: 'temple', rain: false,
    places: [['Hampi (Vijayanagara)', 'Karnataka'], ['Tirupati', 'Andhra Pradesh'], ['Puri', 'Odisha'], ['Madurai', 'Tamil Nadu'], ['Ujjain', 'Madhya Pradesh']] },
  beach: { name: 'Beach', icon: '🏖️', lane: '#ecd9a6', grass: '#d9c48c', far: '#0ea5e9', props: 'palms', rain: false,
    places: [['North Goa', 'Goa'], ['Visakhapatnam', 'Andhra Pradesh'], ['Puri', 'Odisha'], ['Kanyakumari', 'Tamil Nadu'], ['Udupi', 'Karnataka'], ['Kozhikode', 'Kerala']] },
  ghat: { name: 'Riverside ghat', icon: '🛶', lane: '#c4b49a', grass: '#7c9a5a', far: '#0d9488', props: 'ghat', rain: false,
    places: [['Varanasi', 'Uttar Pradesh'], ['Haridwar', 'Uttarakhand'], ['Rajahmundry', 'Andhra Pradesh'], ['Nashik', 'Maharashtra'], ['Patna', 'Bihar']] },
  desert: { name: 'Desert village', icon: '🐪', lane: '#e2b673', grass: '#d6a65f', far: '#c2410c', props: 'desert', rain: false,
    places: [['Jaisalmer', 'Rajasthan'], ['Bikaner', 'Rajasthan'], ['Barmer', 'Rajasthan'], ['Kutch', 'Gujarat']] },
  hills: { name: 'Hill meadow', icon: '🏔️', lane: '#8b6b47', grass: '#5f8f3e', far: '#475569', props: 'pines', rain: true,
    places: [['Shimla', 'Himachal Pradesh'], ['Kullu', 'Himachal Pradesh'], ['Darjeeling', 'West Bengal'], ['Nainital', 'Uttarakhand'], ['Leh', 'Ladakh']] },
  tea: { name: 'Tea estate', icon: '🍃', lane: '#9a7148', grass: '#3f8f46', far: '#166534', props: 'tea', rain: true,
    places: [['Idukki (Munnar)', 'Kerala'], ['Jorhat', 'Assam'], ['Nilgiris (Ooty)', 'Tamil Nadu'], ['Darjeeling', 'West Bengal']] },
  orchard: { name: 'Mango orchard', icon: '🥭', lane: '#9c7448', grass: '#4f8f3a', far: '#365314', props: 'mango', rain: true,
    places: [['Ratnagiri', 'Maharashtra'], ['Malda', 'West Bengal'], ['Krishna', 'Andhra Pradesh'], ['Lucknow (Malihabad)', 'Uttar Pradesh'], ['Chittoor', 'Andhra Pradesh']] },
  maidan: { name: 'Town maidan', icon: '🏙️', lane: '#a68a64', grass: '#6b9a4a', far: '#64748b', props: 'town', rain: true,
    places: [['Hyderabad', 'Telangana'], ['Pune', 'Maharashtra'], ['Kolkata', 'West Bengal'], ['Bengaluru', 'Karnataka'], ['Chennai', 'Tamil Nadu'], ['Lucknow', 'Uttar Pradesh']] },
  festival: { name: 'Festival evening', icon: '🪔', lane: '#6b5040', grass: '#3f5a33', far: '#4c1d95', props: 'lamps', rain: false,
    places: [['Mysuru', 'Karnataka'], ['Jaipur', 'Rajasthan'], ['Varanasi', 'Uttar Pradesh'], ['Kolkata', 'West Bengal'], ['Amritsar', 'Punjab']] },
};
const ORDER: Place[] = ['village', 'school', 'paddy', 'temple', 'beach', 'ghat', 'desert', 'hills', 'tea', 'orchard', 'maidan', 'festival'];

export interface Theme { place: Place; info: PlaceInfo; sky: Sky; rain: boolean; district: string; state: string; label: string; shirt: string }

export function themeFor(level: number): Theme {
  const L = Math.max(1, Math.floor(level));
  const place = ORDER[Math.floor((L - 1) / 10) % ORDER.length];
  const info = PLACES[place];
  const h = hash(L, 5151);
  let sky: Sky = (['morning', 'noon', 'morning', 'sunset', 'noon'] as Sky[])[h % 5];
  if (L % 10 === 0) sky = 'sunset';
  if (L % 50 === 0 || place === 'festival') sky = 'night';
  const rain = info.rain && L > 6 && sky !== 'night' && (h >>> 8) % 5 === 0;
  const [district, state] = info.places[(h >>> 12) % info.places.length];
  const shirts = ['#ef4444', '#2563eb', '#16a34a', '#f59e0b', '#a855f7', '#0ea5e9', '#e11d48'];
  return { place, info, sky, rain, district, state, label: `📍 ${district}, ${state}`, shirt: shirts[(h >>> 16) % shirts.length] };
}

export const SKY: Record<Sky, { top: string; bottom: string; sun: string; sunI: number; amb: number; tint: string }> = {
  morning: { top: '#7cc4f2', bottom: '#d9f0ff', sun: '#fff1cf', sunI: 2.0, amb: 0.95, tint: 'rgba(255,240,200,0.04)' },
  noon: { top: '#5eb1ea', bottom: '#c3e6fb', sun: '#ffffff', sunI: 2.2, amb: 1.0, tint: 'rgba(0,0,0,0)' },
  sunset: { top: '#f97316', bottom: '#fcd9a6', sun: '#ffb37a', sunI: 1.7, amb: 0.8, tint: 'rgba(255,120,40,0.12)' },
  night: { top: '#0b1026', bottom: '#2a2f5a', sun: '#9fb3ff', sunI: 0.6, amb: 0.45, tint: 'rgba(10,20,60,0.35)' },
};
