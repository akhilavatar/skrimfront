/**
 * Kheti Duniya — the real Indian calendar. The world follows today's date in
 * India: Kharif (the monsoon crop, June to October), Rabi (the winter crop,
 * November to March) and Zaid (the short summer crop, April and May).
 *
 * Weather comes from each region's usual pattern of rain by month and a seed
 * made from the world day, so everyone in the same region sees the same rain
 * at the same time. The patterns are rough shapes of the real seasons, made
 * for the world, not a forecast.
 */
import { CROPS, type SeasonKind } from './crops';
import { WORLD_DAY_MS, type DayWeather } from './farm';

const IST = 5.5 * 3600_000;

/** The date in India as { y, m (1-12), d }. */
export function indiaDate(now = Date.now()) {
  const d = new Date(now + IST);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}
export const indiaDateKey = (now = Date.now()) => { const x = indiaDate(now); return `${x.y}-${String(x.m).padStart(2, '0')}-${String(x.d).padStart(2, '0')}`; };

export function seasonOfMonth(m: number): SeasonKind {
  if (m >= 6 && m <= 10) return 'kharif';
  if (m >= 4 && m <= 5) return 'zaid';
  return 'rabi';
}
export const seasonNow = (now = Date.now()) => seasonOfMonth(indiaDate(now).m);

export const SEASON_EMOJI: Record<SeasonKind, string> = { kharif: '🌧️', rabi: '❄️', zaid: '☀️' };

/** Chance of rain on a world day, by month (Jan..Dec), for each region 1..10. */
export const RAIN: Record<number, number[]> = {
  1: [0.02, 0.02, 0.04, 0.08, 0.12, 0.35, 0.45, 0.45, 0.4, 0.25, 0.1, 0.03],  // Deccan dryland
  2: [0.03, 0.03, 0.05, 0.08, 0.12, 0.35, 0.45, 0.45, 0.45, 0.4, 0.3, 0.08],  // Godavari delta (rains into the cyclone months)
  3: [0.08, 0.07, 0.05, 0.04, 0.08, 0.3, 0.55, 0.55, 0.4, 0.08, 0.02, 0.05],  // Gangetic plain
  4: [0.05, 0.06, 0.12, 0.25, 0.35, 0.7, 0.65, 0.55, 0.45, 0.45, 0.35, 0.12], // Kerala coast
  5: [0.02, 0.02, 0.02, 0.02, 0.05, 0.12, 0.28, 0.25, 0.12, 0.02, 0.01, 0.01], // Thar desert
  6: [0.2, 0.22, 0.2, 0.12, 0.15, 0.35, 0.65, 0.65, 0.4, 0.08, 0.05, 0.12],   // Himalayan hills (winter snow and rain too)
  7: [0.05, 0.1, 0.2, 0.4, 0.55, 0.7, 0.65, 0.6, 0.5, 0.3, 0.08, 0.04],      // Northeast hills
  8: [0.01, 0.01, 0.02, 0.05, 0.15, 0.75, 0.8, 0.7, 0.5, 0.25, 0.08, 0.02],  // Western Ghats and Konkan
  9: [0.04, 0.04, 0.04, 0.04, 0.08, 0.4, 0.6, 0.6, 0.4, 0.1, 0.03, 0.03],   // Central India forest farms
  10: [0.1, 0.1, 0.08, 0.04, 0.06, 0.2, 0.45, 0.45, 0.25, 0.04, 0.02, 0.06], // Punjab plains
};
/** Chance of a heat-wave world day, by month, for each region. */
export const HEAT: Record<number, number[]> = Object.fromEntries(Array.from({ length: 10 }, (_, i) => {
  const r = i + 1;
  const peak = r === 4 || r === 7 || r === 8 ? 0.05 : r === 6 ? 0.02 : r === 5 || r === 10 || r === 3 ? 0.45 : 0.3;
  return [r, [0, 0, 0.05, 0.6, 1, 0.5, 0.05, 0, 0.05, 0.05, 0, 0].map((k) => Math.round(k * peak * 100) / 100)];
}));

/** The crops of each region (the ones its farmers grow most in the world). */
export const REGION_CROPS: Record<number, string[]> = {
  1: ['jowar', 'bajra', 'ragi', 'tur', 'groundnut', 'chana', 'genda'],
  2: ['rice', 'urad', 'groundnut', 'moong', 'genda'],
  3: ['wheat', 'mustard', 'masoor', 'rice', 'maize', 'moong', 'potato', 'genda'],
  4: ['rice', 'tapioca', 'banana', 'pepper', 'cowpea', 'ginger', 'turmeric'],
  5: ['bajra', 'moth', 'guar', 'til', 'jeera', 'moong'],
  6: ['rajma', 'jhangora', 'potato', 'barley', 'peas', 'wheat'],
  7: ['rice', 'ginger', 'turmeric', 'maize', 'mustard'],
  8: ['rice', 'ragi', 'vaal', 'chana', 'cowpea'],
  9: ['kodo', 'kutki', 'cotton', 'soybean', 'chana', 'wheat'],
  10: ['wheat', 'rice', 'maize', 'sugarcane', 'mustard', 'moong'],
};

function hash(n: number): number {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** The weather of the world day that holds the real time `at`, in a region. */
export function weatherAt(at: number, region = 1): DayWeather {
  const slot = Math.floor(at / WORLD_DAY_MS);
  const m = indiaDate(at).m;
  const r = RAIN[region] ?? RAIN[1], h = HEAT[region] ?? HEAT[1];
  const a = hash(slot * 31 + region * 7919), b = hash(slot * 17 + region * 104729 + 3), c = hash(slot * 13 + region * 1299709 + 5);
  const rain = a < r[m - 1] ? Math.round((0.25 + 0.75 * b) * 100) / 100 : 0;
  return { rain, heat: rain === 0 && c < h[m - 1] };
}

/** Today's weather and the next three world days. */
export function forecast(now: number, region = 1): DayWeather[] {
  return [0, 1, 2, 3].map((k) => weatherAt(now + k * WORLD_DAY_MS, region));
}

export function weatherEmoji(w: DayWeather): string {
  if (w.rain >= 0.7) return '⛈️';
  if (w.rain > 0) return '🌦️';
  if (w.heat) return '🥵';
  return '☀️';
}

/** Crops of a region that can be sown now (in season), and the rest it grows. */
export function sowNow(region: number, now = Date.now()): { now: string[]; later: string[] } {
  const s = seasonNow(now);
  const list = REGION_CROPS[region] ?? REGION_CROPS[1];
  return { now: list.filter((c) => CROPS[c]?.seasons.includes(s)), later: list.filter((c) => !CROPS[c]?.seasons.includes(s)) };
}

/** true when a crop is sown in its own season now */
export const inSeason = (crop: string, now = Date.now()) => !!CROPS[crop]?.seasons.includes(seasonNow(now));
