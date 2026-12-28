/**
 * Vanara Veer — reasons to come back, all kept on this phone (play money
 * only, no real money anywhere):
 * - a daily streak: clear any level on a new day to keep it going; each new
 *   day pays a fruit basket (more fruit the longer the streak, up to a week);
 * - fruit you keep: every fruit picked in a cleared level, plus baskets, goes
 *   into Veer's fruit store, and buys outfits;
 * - Van Kosh: an album of every kind of creature you have calmed;
 * - outfits for Veer: headbands (and a scarf) in new colours.
 */
import { kingdomDef } from './kingdoms';

const KEY = 'vanara_keep_v1';
export interface Keep {
  streak: { last: string; count: number; best: number };
  fruit: number;
  /** creature kind → times calmed */
  album: Record<string, number>;
  outfits: { owned: string[]; on: string };
}
const EMPTY: Keep = { streak: { last: '', count: 0, best: 0 }, fruit: 0, album: {}, outfits: { owned: ['saffron'], on: 'saffron' } };

export function loadKeep(): Keep {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v === 'object') return { ...EMPTY, ...v, streak: { ...EMPTY.streak, ...v.streak }, outfits: { ...EMPTY.outfits, ...v.outfits } }; } catch { /* ignore */ }
  return JSON.parse(JSON.stringify(EMPTY));
}
export function saveKeep(k: Keep) { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* ignore */ } }

/** The fruit basket for a new day of a streak: 10 fruit a day of streak, up to 70. */
export function basketFor(count: number): number { return 10 * Math.min(7, Math.max(1, count)); }
/** The day before a "YYYY-MM-DD" date. */
export function dayBefore(key: string): string {
  const d = new Date(key + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10);
}

/**
 * A cleared level today (India date, changing at 6 AM like the daily level).
 * Returns the streak and, on the first clear of a new day, its fruit basket.
 */
export function recordWin(k: Keep, today: string): { count: number; basket: number; newDay: boolean } {
  if (k.streak.last === today) return { count: k.streak.count, basket: 0, newDay: false };
  const count = k.streak.last === dayBefore(today) ? k.streak.count + 1 : 1;
  k.streak = { last: today, count, best: Math.max(k.streak.best, count) };
  const basket = basketFor(count);
  k.fruit += basket;
  return { count, basket, newDay: true };
}
/** The streak as it stands today (0 if a day was missed). */
export function streakNow(k: Keep, today: string): number {
  return k.streak.last === today || k.streak.last === dayBefore(today) ? k.streak.count : 0;
}
/** Fruit picked in a cleared level goes into the store. */
export function addFruit(k: Keep, n: number) { k.fruit += Math.max(0, Math.floor(n)); }
/** Creatures calmed in a run go into the album. */
export function addCalmed(k: Keep, kinds: string[]) { for (const x of kinds) k.album[x] = (k.album[x] ?? 0) + 1; }

// ---- outfits
export interface Outfit { id: string; name: string; price: number; band: string; glow: string; scarf?: string }
export const OUTFITS: Outfit[] = [
  { id: 'saffron', name: 'Kesari', price: 0, band: '#fb923c', glow: '#ea580c' },
  { id: 'neem', name: 'Neem', price: 60, band: '#4ade80', glow: '#15803d' },
  { id: 'neel', name: 'Neel', price: 120, band: '#38bdf8', glow: '#0369a1' },
  { id: 'gulal', name: 'Gulal', price: 200, band: '#f472b6', glow: '#be185d' },
  { id: 'raja', name: 'Raja', price: 320, band: '#dc2626', glow: '#991b1b', scarf: '#facc15' },
  { id: 'chandi', name: 'Chandi', price: 480, band: '#e2e8f0', glow: '#94a3b8', scarf: '#64748b' },
  { id: 'mor', name: 'Mor Pankh', price: 650, band: '#0ea5e9', glow: '#0d9488', scarf: '#1d4ed8' },
  { id: 'sona', name: 'Sona', price: 900, band: '#facc15', glow: '#ca8a04', scarf: '#f59e0b' },
];
export function outfitOf(id: string): Outfit { return OUTFITS.find((o) => o.id === id) ?? OUTFITS[0]; }
/** Buys an outfit with fruit; false if it costs more than the store holds (or is already owned). */
export function buyOutfit(k: Keep, id: string): boolean {
  const o = OUTFITS.find((x) => x.id === id);
  if (!o || k.outfits.owned.includes(id) || k.fruit < o.price) return false;
  k.fruit -= o.price; k.outfits.owned.push(id); k.outfits.on = id;
  return true;
}
export function wearOutfit(k: Keep, id: string): boolean {
  if (!k.outfits.owned.includes(id)) return false;
  k.outfits.on = id; return true;
}

// ---- the album
/** Every creature kind, with a name and a picture, by kingdom (Van Kosh). Names stay in English for now. */
export const ALBUM_NAMES: Record<string, [string, string]> = {
  boar: ['Thorn boar', '🐗'], snake: ['Vine snake', '🐍'], hornet: ['Hornet swarm', '🐝'], beetle: ['Stone beetle', '🪲'],
  bull: ['Angry bull', '🐂'], rat: ['Field rat', '🐀'], crow: ['Crow', '🐦‍⬛'], tortoise: ['Tortoise', '🐢'],
  warhorse: ['War horse', '🐎'], monitor: ['Monitor lizard', '🦎'], bat: ['Bat', '🦇'], pangolin: ['Pangolin', '🦔'],
  camel: ['Camel', '🐪'], scorpion: ['Scorpion', '🦂'], vulture: ['Vulture', '🦅'], scarab: ['Scarab beetle', '🪲'],
  yak: ['Yak', '🐃'], marmot: ['Marmot', '🐿️'], eagle: ['Golden eagle', '🦅'], iceBeetle: ['Ice beetle', '🪲'],
  crab: ['Big crab', '🦀'], eel: ['Eel', '🐍'], gull: ['Seagull', '🕊️'], seaTurtle: ['Sea turtle', '🐢'],
  wildGoat: ['Mountain goat', '🐐'], gecko: ['Gecko', '🦎'], mynah: ['Mynah', '🐦'], stoneTurtle: ['Stone turtle', '🐢'],
  patrolBot: ['Patrol bot', '🤖'], rover: ['Little rover', '🚙'], drone: ['Drone', '🛸'], shieldBot: ['Shield bot', '🛡️'],
  cloudRam: ['Cloud ram', '🐏'], mistEel: ['Mist eel', '🌫️'], stormBird: ['Storm bird', '⚡'], skyTurtle: ['Sky turtle', '🐢'],
  shadowBoar: ['Shadow boar', '🐗'], shadowSnake: ['Shadow snake', '🐍'], shadowHornet: ['Shadow hornet', '🐝'], shadowBeetle: ['Shadow beetle', '🪲'],
};
/** The album's pages: four creatures for each kingdom. */
export function albumPages(): { kingdom: number; kinds: string[] }[] {
  return Array.from({ length: 10 }, (_, i) => { const d = kingdomDef(i + 1); return { kingdom: i + 1, kinds: [d.walker, d.low, d.flyer, d.armored] }; });
}
