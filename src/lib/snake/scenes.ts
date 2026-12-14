/**
 * Snake scenes: every level is set somewhere in India — a village, a city
 * street, the Thar desert, the Rann of Kutch, Ladakh … with its own time of
 * day, weather and a real district/state shown as "📍 Place, State".
 *
 * Only the LOOK changes. The rules and layouts stay in engine.ts, so every
 * level is exactly what the test player proved fair:
 * - mud walls are drawn as the scene's obstacles (autos, hay bales, cactus …);
 * - the mongoose is drawn as the scene's moving danger (cow, taxi, camel …),
 *   always on a red-tinted lane;
 * - food is the scene's food (mango, samosa, coconut …).
 *
 * The scene changes every 3 levels (time of day changes every level), and
 * the place changes every level. Pure TS — used by the 2D and 3D views.
 */
import { hash } from './engine';

export type SceneId = 'village' | 'city' | 'desert' | 'forest' | 'beach' | 'snow' | 'temple' | 'tea' | 'backwaters' | 'mangrove' | 'rann' | 'festival';
export type ObstacleId =
  | 'hay' | 'well' | 'auto' | 'barricade' | 'cactus' | 'sandrock' | 'log' | 'bush' | 'boat' | 'rock' | 'ice' | 'pine'
  | 'pillar' | 'bell' | 'teabush' | 'palm' | 'root' | 'salt' | 'gift' | 'lantern';
export type DangerId = 'cow' | 'taxi' | 'camel' | 'mongoose' | 'crab' | 'yak' | 'monkey' | 'goat' | 'duck' | 'tiger' | 'wildass' | 'chakri';
export type FoodId = 'mango' | 'samosa' | 'watermelon' | 'jamun' | 'coconut' | 'apple' | 'prasad' | 'orange' | 'banana' | 'honey' | 'ber' | 'sweets';
export type TimeOfDay = 'morning' | 'noon' | 'sunset' | 'night';
export type Weather = 'clear' | 'rain' | 'fog' | 'snow';

export interface Scene {
  id: SceneId;
  name: string;
  emoji: string;
  /** board checker colours (light, dark), border/wall colour, ground outside the board */
  ground: [string, string];
  border: string;
  outside: string;
  obstacles: ObstacleId[];
  danger: { id: DangerId; name: string; emoji: string };
  food: { id: FoodId; name: string; emoji: string };
  /** 2D view: obstacle tile colour + icon per obstacle kind */
  tile: string;
  /** [district/place, state] */
  places: [string, string][];
  weathers: Weather[];
}

const OB_EMOJI: Record<ObstacleId, string> = {
  hay: '🌾', well: '🪣', auto: '🛺', barricade: '🚧', cactus: '🌵', sandrock: '🪨', log: '🪵', bush: '🌿', boat: '🛶', rock: '🪨', ice: '🧊', pine: '🌲',
  pillar: '🏛️', bell: '🔔', teabush: '🌱', palm: '🌴', root: '🌳', salt: '🧂', gift: '🎁', lantern: '🏮',
};
export const obstacleEmoji = (o: ObstacleId) => OB_EMOJI[o];

export const SCENES: Scene[] = [
  {
    id: 'village', name: 'Village fields', emoji: '🌾', ground: ['#78b84a', '#6aa83f'], border: '#8b5a2b', outside: '#5d9b3a',
    obstacles: ['hay', 'hay', 'well'], danger: { id: 'cow', name: 'cow', emoji: '🐄' }, food: { id: 'mango', name: 'mango', emoji: '🥭' }, tile: '#c89b3c',
    places: [['Guntur', 'Andhra Pradesh'], ['Nellore', 'Andhra Pradesh'], ['Ludhiana', 'Punjab'], ['Warangal', 'Telangana'], ['Karnal', 'Haryana'], ['Thanjavur', 'Tamil Nadu'], ['Mandya', 'Karnataka'], ['Bardhaman', 'West Bengal']],
    weathers: ['clear', 'clear', 'clear', 'rain', 'fog'],
  },
  {
    id: 'city', name: 'City streets', emoji: '🏙️', ground: ['#555b64', '#4b5058'], border: '#9ca3af', outside: '#3f444b',
    obstacles: ['auto', 'auto', 'barricade'], danger: { id: 'taxi', name: 'taxi', emoji: '🚕' }, food: { id: 'samosa', name: 'samosa', emoji: '🥟' }, tile: '#eab308',
    places: [['Hyderabad', 'Telangana'], ['Mumbai', 'Maharashtra'], ['Bengaluru', 'Karnataka'], ['Chennai', 'Tamil Nadu'], ['Kolkata', 'West Bengal'], ['New Delhi', 'Delhi'], ['Pune', 'Maharashtra'], ['Ahmedabad', 'Gujarat'], ['Lucknow', 'Uttar Pradesh'], ['Visakhapatnam', 'Andhra Pradesh']],
    weathers: ['clear', 'clear', 'rain', 'fog'],
  },
  {
    id: 'desert', name: 'Thar desert', emoji: '🐪', ground: ['#e2b673', '#d6a65f'], border: '#a0522d', outside: '#d9a85e',
    obstacles: ['cactus', 'cactus', 'sandrock'], danger: { id: 'camel', name: 'camel', emoji: '🐪' }, food: { id: 'watermelon', name: 'watermelon', emoji: '🍉' }, tile: '#4d7c0f',
    places: [['Jaisalmer', 'Rajasthan'], ['Bikaner', 'Rajasthan'], ['Barmer', 'Rajasthan'], ['Jodhpur', 'Rajasthan'], ['Churu', 'Rajasthan']],
    weathers: ['clear'],
  },
  {
    id: 'forest', name: 'Western Ghats forest', emoji: '🌳', ground: ['#3b5a2a', '#2f4a22'], border: '#4b3621', outside: '#2c4520',
    obstacles: ['log', 'bush', 'rock'], danger: { id: 'mongoose', name: 'mongoose', emoji: '🦦' }, food: { id: 'jamun', name: 'jamun', emoji: '🫐' }, tile: '#6b4423',
    places: [['Wayanad', 'Kerala'], ['Kodagu (Coorg)', 'Karnataka'], ['Shivamogga', 'Karnataka'], ['Idukki', 'Kerala'], ['Ratnagiri', 'Maharashtra'], ['Sindhudurg', 'Maharashtra']],
    weathers: ['clear', 'rain', 'fog'],
  },
  {
    id: 'beach', name: 'Beach', emoji: '🏖️', ground: ['#f3dfb0', '#e9d29c'], border: '#0e7490', outside: '#38bdf8',
    obstacles: ['boat', 'rock', 'palm'], danger: { id: 'crab', name: 'crab', emoji: '🦀' }, food: { id: 'coconut', name: 'coconut', emoji: '🥥' }, tile: '#0891b2',
    places: [['North Goa', 'Goa'], ['South Goa', 'Goa'], ['Thiruvananthapuram', 'Kerala'], ['Puri', 'Odisha'], ['Visakhapatnam', 'Andhra Pradesh'], ['Kanyakumari', 'Tamil Nadu'], ['Udupi', 'Karnataka']],
    weathers: ['clear', 'clear', 'rain'],
  },
  {
    id: 'snow', name: 'Himalayan snow', emoji: '🏔️', ground: ['#eef3f8', '#e2e9f1'], border: '#7b8794', outside: '#e9eef4',
    obstacles: ['ice', 'ice', 'pine'], danger: { id: 'yak', name: 'yak', emoji: '🐃' }, food: { id: 'apple', name: 'Kashmiri apple', emoji: '🍎' }, tile: '#7dd3fc',
    places: [['Leh', 'Ladakh'], ['Kullu (Manali)', 'Himachal Pradesh'], ['Shimla', 'Himachal Pradesh'], ['Baramulla (Gulmarg)', 'Jammu & Kashmir'], ['Tawang', 'Arunachal Pradesh'], ['Lahaul & Spiti', 'Himachal Pradesh']],
    weathers: ['snow', 'snow', 'clear', 'fog'],
  },
  {
    id: 'temple', name: 'Temple courtyard', emoji: '🛕', ground: ['#c9b08a', '#bba07a'], border: '#9a3412', outside: '#b8a07c',
    obstacles: ['pillar', 'pillar', 'bell'], danger: { id: 'monkey', name: 'monkey', emoji: '🐒' }, food: { id: 'prasad', name: 'prasad', emoji: '🍚' }, tile: '#b45309',
    places: [['Madurai', 'Tamil Nadu'], ['Vijayanagara (Hampi)', 'Karnataka'], ['Thanjavur', 'Tamil Nadu'], ['Tirupati', 'Andhra Pradesh'], ['Varanasi', 'Uttar Pradesh'], ['Puri', 'Odisha'], ['Khajuraho (Chhatarpur)', 'Madhya Pradesh']],
    weathers: ['clear', 'clear', 'fog'],
  },
  {
    id: 'tea', name: 'Tea garden', emoji: '🍃', ground: ['#5f9e4a', '#548f40'], border: '#57534e', outside: '#4f8a3c',
    obstacles: ['teabush', 'teabush', 'rock'], danger: { id: 'goat', name: 'goat', emoji: '🐐' }, food: { id: 'orange', name: 'orange', emoji: '🍊' }, tile: '#166534',
    places: [['Darjeeling', 'West Bengal'], ['Jorhat', 'Assam'], ['Dibrugarh', 'Assam'], ['Idukki (Munnar)', 'Kerala'], ['Nilgiris (Ooty)', 'Tamil Nadu'], ['Kangra', 'Himachal Pradesh']],
    weathers: ['clear', 'fog', 'fog', 'rain'],
  },
  {
    id: 'backwaters', name: 'Backwaters', emoji: '🛶', ground: ['#86c06a', '#79b25e'], border: '#0f766e', outside: '#14b8a6',
    obstacles: ['boat', 'palm', 'palm'], danger: { id: 'duck', name: 'duck', emoji: '🦆' }, food: { id: 'banana', name: 'banana', emoji: '🍌' }, tile: '#0f766e',
    places: [['Alappuzha', 'Kerala'], ['Kottayam (Kumarakom)', 'Kerala'], ['Kollam', 'Kerala'], ['Ernakulam', 'Kerala']],
    weathers: ['clear', 'rain', 'rain'],
  },
  {
    id: 'mangrove', name: 'Mangrove forest', emoji: '🐅', ground: ['#6b7d4a', '#5e7040'], border: '#3f3a2a', outside: '#4b6b5a',
    obstacles: ['root', 'root', 'log'], danger: { id: 'tiger', name: 'tiger', emoji: '🐅' }, food: { id: 'honey', name: 'honey', emoji: '🍯' }, tile: '#57401f',
    places: [['South 24 Parganas (Sundarbans)', 'West Bengal'], ['Kendrapara (Bhitarkanika)', 'Odisha'], ['North 24 Parganas', 'West Bengal']],
    weathers: ['clear', 'fog', 'rain'],
  },
  {
    id: 'rann', name: 'Rann of Kutch', emoji: '🧂', ground: ['#e6e0d2', '#ddd6c6'], border: '#c2a27a', outside: '#ece8dc',
    obstacles: ['salt', 'salt', 'sandrock'], danger: { id: 'wildass', name: 'wild ass', emoji: '🐴' }, food: { id: 'ber', name: 'ber fruit', emoji: '🍒' }, tile: '#8d7b68',
    places: [['Kutch', 'Gujarat'], ['Bhuj (Kutch)', 'Gujarat'], ['Banaskantha', 'Gujarat']],
    weathers: ['clear'],
  },
  {
    id: 'festival', name: 'Festival night', emoji: '🪔', ground: ['#2b3555', '#252e4b'], border: '#7c3aed', outside: '#1e1b4b',
    obstacles: ['gift', 'lantern', 'gift'], danger: { id: 'chakri', name: 'spinning chakri', emoji: '🧨' }, food: { id: 'sweets', name: 'sweets', emoji: '🍬' }, tile: '#a855f7',
    places: [['Jaipur', 'Rajasthan'], ['Varanasi', 'Uttar Pradesh'], ['Mathura', 'Uttar Pradesh'], ['Kolkata', 'West Bengal'], ['Mysuru', 'Karnataka'], ['Amritsar', 'Punjab']],
    weathers: ['clear'],
  },
];

/** Scene order: starts in the village, then visits every scene once per cycle. */
const ORDER: SceneId[] = ['village', 'city', 'forest', 'desert', 'beach', 'temple', 'tea', 'rann', 'backwaters', 'snow', 'mangrove', 'festival'];
const BY_ID = Object.fromEntries(SCENES.map((s) => [s.id, s])) as Record<SceneId, Scene>;

export interface LevelScene {
  scene: Scene;
  time: TimeOfDay;
  weather: Weather;
  place: string;
  state: string;
  /** e.g. "📍 Hyderabad, Telangana" */
  label: string;
}

/** The scene for a level (same for everyone; scene changes every 3 levels, place every level). */
export function sceneFor(level: number): LevelScene {
  const L = Math.max(1, Math.floor(level));
  const block = Math.floor((L - 1) / 3);
  const scene = BY_ID[ORDER[block % ORDER.length]];
  const h = hash(L, 909);
  const tough = L % 10 === 0, superTough = L % 50 === 0;
  let time: TimeOfDay;
  if (scene.id === 'festival' || superTough) time = 'night';
  else if (tough) time = 'sunset';
  else if (L <= 9) time = (['morning', 'noon', 'morning'] as TimeOfDay[])[(L - 1) % 3];
  else time = (['morning', 'noon', 'sunset', 'night'] as TimeOfDay[])[(h >>> 3) % 4];
  // first levels are always clear so new players see the game plainly
  const weather: Weather = L <= 6 ? (scene.id === 'snow' ? 'snow' : 'clear') : scene.weathers[(h >>> 9) % scene.weathers.length];
  const [place, state] = scene.places[(h >>> 13) % scene.places.length];
  return { scene, time, weather, place, state, label: `📍 ${place}, ${state}` };
}

/** Which obstacle shape a wall cell gets (stable per cell). */
export function obstacleAt(scene: Scene, level: number, cell: number): ObstacleId {
  return scene.obstacles[hash(level, cell, 5) % scene.obstacles.length];
}

/** Sky/light colours for the time of day (used by both views). */
export const TIME_LIGHT: Record<TimeOfDay, { sky: string; sun: string; sunI: number; amb: number; tint: string }> = {
  morning: { sky: '#bfe3ff', sun: '#fff1cf', sunI: 1.9, amb: 0.95, tint: 'rgba(255,240,200,0.05)' },
  noon: { sky: '#9fd4ff', sun: '#ffffff', sunI: 2.2, amb: 1.0, tint: 'rgba(0,0,0,0)' },
  sunset: { sky: '#f59e6b', sun: '#ffb37a', sunI: 1.6, amb: 0.75, tint: 'rgba(255,120,40,0.14)' },
  night: { sky: '#0b1026', sun: '#9fb3ff', sunI: 0.55, amb: 0.4, tint: 'rgba(10,20,60,0.38)' },
};
