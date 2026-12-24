/**
 * Mitti — the seasons (levels). Round 1 has the first hand-made seasons of
 * region 1, the Deccan dryland. The season maker (round 5) makes all 10,000
 * from a seed; these hand-made ones stay as the first seasons.
 */
import type { SeasonKind } from './crops';
import type { SeasonDef } from './sim';
import { makeSeason, regionsMade } from './maker';

/** Small seeded random numbers (same seed, same numbers on every phone). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Rain for each day of a season. Kharif (monsoon) has rain spells with dry
 * gaps; Rabi (winter) has a few showers; Zaid (summer) is mostly dry.
 * `wet` scales the whole season (0.5 = a weak monsoon, 1.5 = a heavy one).
 */
export function rainFor(kind: SeasonKind, days: number, seed: number, wet = 1): number[] {
  const r = rng(seed * 7919 + 13);
  const out: number[] = [];
  let spell = 0;
  for (let d = 0; d < days; d++) {
    if (kind === 'kharif') {
      if (spell > 0) { spell -= 1; out.push(Math.round((6 + r() * 14) * wet)); continue; }
      if (r() < 0.18) { spell = 1 + Math.floor(r() * 3); out.push(Math.round((8 + r() * 12) * wet)); continue; }
      out.push(r() < 0.15 ? Math.round(3 * wet) : 0);
    } else if (kind === 'rabi') {
      out.push(r() < 0.08 ? Math.round((4 + r() * 8) * wet) : 0);
    } else {
      out.push(r() < 0.03 ? Math.round((3 + r() * 5) * wet) : 0);
    }
  }
  return out;
}

/** Heat-wave days: in summer and in long monsoon breaks the sun can bake the fields for days. */
export function heatFor(kind: SeasonKind, rain: number[], seed: number, strength = 1): number[] {
  const r = rng(seed * 104729 + 7);
  const out = rain.map(() => 0);
  let dryRun = 0;
  for (let d = 0; d < rain.length; d++) {
    dryRun = rain[d] > 0 ? 0 : dryRun + 1;
    const chance = kind === 'zaid' ? 0.25 : kind === 'kharif' ? (dryRun >= 4 ? 0.3 : 0) : 0.02;
    if (r() < chance * strength) out[d] = 1;
  }
  return out;
}

/** When pests come: a few waves in a season, after the crops are up. Monsoon brings more. */
export function pestsFor(kind: SeasonKind, days: number, seed: number, strength = 1): { day: number; count: number }[] {
  const r = rng(seed * 15485863 + 3);
  const waves = Math.max(1, Math.round((kind === 'kharif' ? 3 : 2) * strength));
  const out: { day: number; count: number }[] = [];
  for (let k = 0; k < waves; k++) {
    const day = Math.round(6 + (k + r() * 0.8) * ((days - 10) / waves));
    out.push({ day: Math.min(days - 3, day), count: Math.max(1, Math.round((1 + r() * 2) * strength)) });
  }
  return out;
}

const FARM_A = [
  'TGG.W.H',
  'GFFF.FF',
  'GFFF.FF',
  '.......',
  'GFFF.FF',
  'TGG..GT',
];
const FARM_C = [
  'TGG.W.H',
  'GFFF.FF',
  'GFFF.FF',
  'G......',
  'GFFF.FF',
  'GGGG.GT',
];
const FARM_B = [
  'T.FFFF.H',
  'G.FFFF.W',
  '........',
  'GFFF.FFF',
  'GFFF.FFF',
  'TT....GT',
];

/** The hand-made first seasons of the Deccan dryland. */
export const HAND_MADE: SeasonDef[] = [
  { id: 1, name: 'First rains', region: 1, kind: 'kharif', days: 28, layout: FARM_A, rain: rainFor('kharif', 28, 1, 1.1), seeds: { jowar: 12 }, goal: { type: 'harvest', kg: 120 }, start: { water: 45, food: 55, life: 50 }, well: 70 },
  { id: 2, name: 'Millet for the family', region: 1, kind: 'kharif', days: 30, layout: FARM_A, rain: rainFor('kharif', 30, 2), seeds: { jowar: 8, bajra: 8 }, goal: { type: 'harvest', kg: 360 }, start: { water: 40, food: 55, life: 50 }, well: 60 },
  { id: 3, name: 'Two kinds of grain', region: 1, kind: 'kharif', days: 30, layout: FARM_A, rain: rainFor('kharif', 30, 3), seeds: { jowar: 8, ragi: 8 }, goal: { type: 'variety', crops: 2, kg: 340 }, start: { water: 40, food: 52, life: 50 }, well: 60 },
  { id: 4, name: 'Red gram', region: 1, kind: 'kharif', days: 36, layout: FARM_A, rain: rainFor('kharif', 36, 4), seeds: { tur: 6, jowar: 10 }, goal: { type: 'earn', rupees: 10_000 }, start: { water: 40, food: 45, life: 48 }, well: 60 },
  { id: 5, name: 'A dry spell', region: 1, kind: 'kharif', days: 30, layout: FARM_A, rain: rainFor('kharif', 30, 5, 0.55), seeds: { bajra: 10, jowar: 6 }, goal: { type: 'harvest', kg: 360 }, start: { water: 35, food: 50, life: 48 }, well: 80 },
  { id: 6, name: 'The bigger farm', region: 1, kind: 'kharif', days: 32, layout: FARM_B, rain: rainFor('kharif', 32, 6), seeds: { jowar: 12, bajra: 8, ragi: 6 }, goal: { type: 'harvest', kg: 480 }, start: { water: 40, food: 52, life: 50 }, well: 70 },
  { id: 7, name: 'Winter jowar', region: 1, kind: 'rabi', days: 30, layout: FARM_A, rain: rainFor('rabi', 30, 7), seeds: { jowar: 12, ragi: 6 }, goal: { type: 'harvest', kg: 400 }, start: { water: 50, food: 50, life: 50 }, well: 90 },
  { id: 8, name: 'Market day', region: 1, kind: 'kharif', days: 36, layout: FARM_B, rain: rainFor('kharif', 36, 8), seeds: { tur: 8, jowar: 10, ragi: 8 }, goal: { type: 'earn', rupees: 20_000 }, start: { water: 40, food: 48, life: 50 }, well: 70 },
  { id: 9, name: 'Summer bajra', region: 1, kind: 'zaid', days: 24, layout: FARM_A, rain: rainFor('zaid', 24, 9), seeds: { bajra: 12 }, goal: { type: 'harvest', kg: 250 }, start: { water: 40, food: 50, life: 50 }, well: 100 },
  { id: 10, name: 'Village fair', region: 1, kind: 'kharif', days: 36, layout: FARM_B, rain: rainFor('kharif', 36, 10), seeds: { jowar: 8, bajra: 6, ragi: 6, tur: 6 }, goal: { type: 'variety', crops: 4, kg: 480 }, start: { water: 40, food: 50, life: 50 }, well: 70 },
  // living soil: mulch, compost, jeevamrut, beejamrut, rotation
  { id: 11, name: 'Cover the soil', region: 1, kind: 'kharif', days: 30, layout: FARM_A, rain: rainFor('kharif', 30, 11, 0.8), seeds: { jowar: 12 }, stock: { mulch: 12, compost: 2, dung: 1 }, goal: { type: 'soil', soil: 420, kg: 300 }, start: { water: 38, food: 46, life: 40 }, well: 70 },
  { id: 12, name: 'Tired soil', region: 1, kind: 'kharif', days: 32, layout: FARM_A, rain: rainFor('kharif', 32, 12), seeds: { jowar: 8, tur: 6 }, stock: { mulch: 6, compost: 8, dung: 1 }, goal: { type: 'soil', soil: 390, kg: 260 }, start: { water: 40, food: 30, life: 38 }, well: 70 },
  { id: 13, name: 'Jeevamrut', region: 1, kind: 'kharif', days: 32, layout: FARM_A, rain: rainFor('kharif', 32, 13), seeds: { ragi: 8, jowar: 6 }, stock: { mulch: 6, compost: 2, dung: 4 }, goal: { type: 'soil', soil: 440, kg: 200 }, start: { water: 42, food: 45, life: 35 }, well: 70 },
  { id: 14, name: 'Strong seeds', region: 1, kind: 'kharif', days: 30, layout: FARM_A, rain: rainFor('kharif', 30, 14, 0.5), seeds: { bajra: 12, jowar: 4 }, stock: { mulch: 10, compost: 2, dung: 2 }, goal: { type: 'harvest', kg: 380 }, start: { water: 32, food: 50, life: 45 }, well: 60 },
  { id: 15, name: 'Pulse, then grain', region: 1, kind: 'kharif', days: 40, layout: FARM_B, rain: rainFor('kharif', 40, 15), seeds: { tur: 10, jowar: 14, ragi: 6 }, stock: { mulch: 10, compost: 4, dung: 3 }, goal: { type: 'soil', soil: 430, kg: 450 }, start: { water: 40, food: 40, life: 42 }, well: 70 },
  { id: 16, name: 'Weak monsoon', region: 1, kind: 'kharif', days: 32, layout: FARM_C, rain: rainFor('kharif', 32, 16, 0.5), heat: heatFor('kharif', rainFor('kharif', 32, 16, 0.5), 16), seeds: { bajra: 10, jowar: 6 }, stock: { mulch: 8, compost: 2, dung: 1 }, goal: { type: 'harvest', kg: 340 }, start: { water: 30, food: 50, life: 48 }, well: 55 },
  { id: 17, name: 'Catch the rain', region: 1, kind: 'kharif', days: 34, layout: FARM_C, rain: rainFor('kharif', 34, 17, 1.3), seeds: { jowar: 10, ragi: 6 }, stock: { mulch: 6, compost: 2, dung: 1 }, goal: { type: 'harvest', kg: 380 }, start: { water: 38, food: 50, life: 50 }, well: 40 },
  { id: 18, name: 'Drip by drip', region: 1, kind: 'zaid', days: 26, layout: FARM_C, rain: rainFor('zaid', 26, 18), heat: heatFor('zaid', rainFor('zaid', 26, 18), 18), seeds: { bajra: 12 }, stock: { mulch: 10, drip: 10 }, goal: { type: 'harvest', kg: 320 }, start: { water: 35, food: 50, life: 50 }, well: 100 },
  { id: 19, name: 'Big rains', region: 1, kind: 'kharif', days: 32, layout: FARM_C, rain: rainFor('kharif', 32, 19, 2.2), seeds: { jowar: 8, ragi: 8 }, stock: { mulch: 6, compost: 4, dung: 2 }, goal: { type: 'harvest', kg: 320 }, start: { water: 50, food: 52, life: 55 }, well: 80 },
  { id: 20, name: 'The dry year', region: 1, kind: 'zaid', days: 28, layout: FARM_C, rain: rainFor('zaid', 28, 20, 0.5), heat: heatFor('zaid', rainFor('zaid', 28, 20, 0.5), 20, 1.4), seeds: { bajra: 10 }, stock: { mulch: 10, drip: 6, dung: 2 }, goal: { type: 'harvest', kg: 240 }, start: { water: 30, food: 50, life: 50 }, well: 90 },
  { id: 21, name: 'Uninvited guests', region: 1, kind: 'kharif', days: 30, layout: FARM_C, rain: rainFor('kharif', 30, 21), pests: pestsFor('kharif', 30, 21), seeds: { jowar: 10, bajra: 4 }, stock: { mulch: 6, compost: 2 }, goal: { type: 'harvest', kg: 340 }, start: { water: 40, food: 52, life: 50 }, well: 70 },
  { id: 22, name: 'Neem', region: 1, kind: 'kharif', days: 32, layout: FARM_C, rain: rainFor('kharif', 32, 22), pests: pestsFor('kharif', 32, 22, 1.5), seeds: { jowar: 12 }, stock: { mulch: 6, compost: 2 }, goal: { type: 'harvest', kg: 400 }, start: { water: 40, food: 52, life: 50 }, well: 70 },
  { id: 23, name: 'Birds are friends', region: 1, kind: 'kharif', days: 32, layout: FARM_C, rain: rainFor('kharif', 32, 23), pests: pestsFor('kharif', 32, 23, 1.5), seeds: { ragi: 8, jowar: 8 }, stock: { mulch: 6, compost: 2, dung: 1 }, goal: { type: 'harvest', kg: 390 }, start: { water: 40, food: 52, life: 50 }, well: 70 },
  { id: 24, name: 'Marigold border', region: 1, kind: 'kharif', days: 32, layout: FARM_C, rain: rainFor('kharif', 32, 24), pests: pestsFor('kharif', 32, 24, 1.8), seeds: { jowar: 10, genda: 4 }, stock: { mulch: 8, compost: 2 }, goal: { type: 'harvest', kg: 240, crop: 'jowar' }, start: { water: 40, food: 52, life: 50 }, well: 70 },
  { id: 25, name: 'Pod borer on tur', region: 1, kind: 'kharif', days: 38, layout: FARM_B, rain: rainFor('kharif', 38, 25), pests: pestsFor('kharif', 38, 25, 2), seeds: { tur: 8, jowar: 10, genda: 4 }, stock: { mulch: 8, compost: 4, dung: 2 }, goal: { type: 'earn', rupees: 14_000 }, start: { water: 40, food: 48, life: 50 }, well: 70 },
];

export const REGION_SIZE = 1000;
/** Seasons that can be played so far (players never see a total). */
export function seasonsAvailable(): number { return regionsMade() * REGION_SIZE; }

/**
 * Seasons that the plain-farming checker could not win with their first
 * weather (region, season in region, seed shift). Filled from the checker
 * run over every season; the maker then uses the next weather.
 */
export const SEED_TABLE: Record<string, number> = {};

const cache = new Map<number, SeasonDef>();
export function getSeason(n: number): SeasonDef {
  if (n < 1 || n > seasonsAvailable()) throw new Error(`no season ${n}`);
  if (n <= HAND_MADE.length) return HAND_MADE[n - 1];
  let s = cache.get(n);
  if (!s) {
    const region = Math.ceil(n / REGION_SIZE), local = n - (region - 1) * REGION_SIZE;
    s = makeSeason(region, local, SEED_TABLE[`${region}:${local}`] ?? 0);
    if (cache.size > 64) cache.clear();
    cache.set(n, s);
  }
  return s;
}
