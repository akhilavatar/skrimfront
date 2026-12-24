/**
 * Mitti — the season maker. Every season of a region comes from its number:
 * which farm (10 farms of 100 seasons), which year and crop season (kharif,
 * rabi, zaid), the weather, the pests, what the family has unlocked so far
 * (something new every 10 seasons), challenge seasons (every 10th), the farm
 * finale (every 100th) and the region finale (the 1,000th).
 *
 * The goal is picked from about 40 kinds (never the same twice in a row on a
 * farm) and its size is set by playing the season the plain way with the
 * checker: the goal is a part of what plain farming reaches, so every season
 * can be won, and careful farming gets 2 or 3 stars.
 */
import { canSow, CROPS } from './crops';
import { bestPlay, check } from './checker';
import { rainFor, heatFor, pestsFor, rng } from './seasons';
import { avgLife, harvestKg, soilHealth, type Animal, type CountKey, type Goal, type SeasonDef, type State } from './sim';
import type { SeasonKind } from './crops';
import { MORE_REGIONS } from './regionData';

export const FARM_SIZE = 100;
export const UNLOCK_EVERY = 10;

// ------------------------------------------------------------------ farms

/** A farm: its layout (F field, . path, H house, W well, T tree, G grass, P a pond or old tank that is already there), soil, well, rain and crops. */
export interface FarmDef { name: string; layout: string[]; start: { water: number; food: number; life: number }; well: number; wet: number; crops: string[] }

/** Region 1, the Deccan dryland: its 10 farms (100 seasons each). */
export const DECCAN_FARMS: FarmDef[] = [
  { name: 'Red soil by the tank', layout: ['TGG.W.H', 'GFFF.FF', 'GFFF.FF', 'G......', 'GFFF.FF', 'GGGG.GT'], start: { water: 40, food: 52, life: 50 }, well: 70, wet: 1, crops: ['jowar', 'bajra', 'ragi', 'tur', 'genda'] },
  { name: 'Black soil field', layout: ['T.FFFF.H', 'G.FFFF.W', '........', 'GFFF.FFF', 'GFFF.FFF', 'TT....GT'], start: { water: 48, food: 58, life: 46 }, well: 65, wet: 1, crops: ['jowar', 'tur', 'bajra', 'genda'] },
  { name: 'Hill farm by the forest', layout: ['TTG.H.TT', 'TFFF.FFT', 'GFFF.FFG', 'G...W..G', 'GFF.FFFG', 'TTGGGGTT'], start: { water: 44, food: 50, life: 58 }, well: 60, wet: 1.15, crops: ['ragi', 'jowar', 'tur', 'genda'] },
  { name: 'Farm by the highway town', layout: ['H.W....T', 'FFFF.FFF', 'FFFF.FFF', '........', 'GFFF.FFG', 'GGGG.GGT'], start: { water: 38, food: 46, life: 42 }, well: 70, wet: 0.95, crops: ['bajra', 'jowar', 'genda', 'tur'] },
  { name: 'Tank-bed farm', layout: ['TG.W.GH', 'GFFFFFG', 'GFFFFFG', '.......', 'GFFFFFG', 'TGGGGGT'], start: { water: 55, food: 56, life: 52 }, well: 85, wet: 1.05, crops: ['jowar', 'ragi', 'tur', 'genda'] },
  { name: 'Stony upland', layout: ['TGG.H.GT', 'GFF.FF.G', 'GFF.FF.W', '........', 'GFF.FFFG', 'TGG.GGGT'], start: { water: 34, food: 42, life: 44 }, well: 55, wet: 0.85, crops: ['bajra', 'ragi', 'jowar', 'genda'] },
  { name: 'River bend', layout: ['TT.H..W.', 'GFFFF.FF', 'GFFFF.FF', 'G.......', 'GFFFF.FF', 'GGGGGGTT'], start: { water: 50, food: 54, life: 54 }, well: 90, wet: 1.1, crops: ['jowar', 'tur', 'ragi', 'bajra', 'genda'] },
  { name: "Grandfather's old farm", layout: ['T.H.W.GT', 'GFFF.FFF', 'GFFF.FFF', '........', 'GFFF.FFF', 'TTGG.GTT'], start: { water: 40, food: 40, life: 40 }, well: 70, wet: 1, crops: ['jowar', 'bajra', 'tur', 'ragi', 'genda'] },
  { name: 'Mango grove farm', layout: ['TTT.H.TT', 'TFFF.FFT', 'GFFF.FFG', '....W...', 'GFFF.FFG', 'TTTG.GTT'], start: { water: 46, food: 52, life: 60 }, well: 75, wet: 1, crops: ['ragi', 'tur', 'jowar', 'genda'] },
  { name: 'The big family farm', layout: ['TG.H..W.T', 'GFFFF.FFF', 'GFFFF.FFF', '.........', 'GFFFF.FFF', 'GFFFF.FFF', 'TGGGG.GGT'], start: { water: 42, food: 50, life: 50 }, well: 80, wet: 1, crops: ['jowar', 'bajra', 'ragi', 'tur', 'genda'] },
];

/** What makes a region itself: its farms, its crops (the order native seed opens in), its finale festival, and how hot its summers are. */
export interface RegionDef { farms: FarmDef[]; crops: string[]; finale: string; heat?: number }
const REGION_DEFS: Record<number, RegionDef> = { 1: { farms: DECCAN_FARMS, crops: ['jowar', 'bajra', 'ragi', 'tur', 'genda'], finale: 'Sankranti' }, ...MORE_REGIONS };
/** Regions that have farms so far (more come in later rounds; they must follow on from each other). */
export const regionsMade = () => { let n = 0; while (REGION_DEFS[n + 1]) n++; return n; };
export function addRegion(region: number, def: RegionDef): void { REGION_DEFS[region] = def; }
export const regionDef = (region: number): RegionDef => REGION_DEFS[region] ?? REGION_DEFS[1];
export function farmsOf(region: number): FarmDef[] { return regionDef(region).farms; }

// ------------------------------------------------------------------ unlocks

export type Unlock =
  | { kind: 'helper'; who: string }
  | { kind: 'variety'; crop: string }
  | { kind: 'well' }
  | { kind: 'stock'; item: 'mulch' | 'compost' | 'dung' | 'drip' | 'neem' }
  | { kind: 'seeds' }
  | { kind: 'animal'; animal: Animal };

/** Animals join the farm at these unlocks (index → animal). */
const ANIMAL_AT: Record<number, Animal> = { 2: 'cow', 8: 'bullock', 15: 'hen', 25: 'goat', 35: 'bees', 50: 'cow', 70: 'hen', 85: 'goat' };

/** What opens every 10 seasons in a region, in order (100 per region). */
export const FAMILY = ['your son Ravi', 'your daughter Lakshmi', 'Grandfather', 'your nephew Suresh'];
const UNLOCK_CYCLE: ((k: number) => Unlock)[] = [
  () => ({ kind: 'stock', item: 'mulch' }),
  (k) => ({ kind: 'variety', crop: ['jowar', 'bajra', 'ragi', 'tur', 'genda'][k % 5] }),
  () => ({ kind: 'stock', item: 'compost' }),
  () => ({ kind: 'well' }),
  () => ({ kind: 'stock', item: 'dung' }),
  () => ({ kind: 'seeds' }),
  (k) => ({ kind: 'variety', crop: ['ragi', 'tur', 'jowar', 'bajra', 'genda'][k % 5] }),
  () => ({ kind: 'stock', item: 'drip' }),
  () => ({ kind: 'stock', item: 'neem' }),
  (k) => (k < FAMILY.length ? { kind: 'helper', who: FAMILY[k] } : { kind: 'stock', item: 'mulch' }),
];
export function unlockAt(index: number, region = 1): Unlock {
  if (ANIMAL_AT[index]) return { kind: 'animal', animal: ANIMAL_AT[index] };
  const u = UNLOCK_CYCLE[index % UNLOCK_CYCLE.length](Math.floor(index / UNLOCK_CYCLE.length));
  if (u.kind === 'variety' && region !== 1) {
    const crops = regionDef(region).crops;
    return { kind: 'variety', crop: crops[(Math.floor(index / UNLOCK_CYCLE.length) + (index % UNLOCK_CYCLE.length === 1 ? 0 : 2)) % crops.length] };
  }
  return u;
}

export function unlockName(u: Unlock): string {
  switch (u.kind) {
    case 'helper': return `${u.who[0].toUpperCase()}${u.who.slice(1)} helps on the farm (more work each day)`;
    case 'variety': return `Native ${CROPS[u.crop]?.name ?? u.crop} seed (more grain from each plot)`;
    case 'well': return 'The well is dug deeper';
    case 'stock': return { mulch: 'A store of straw for mulch', compost: 'A bigger compost pit', dung: 'More cow dung for jeevamrut', drip: 'More drip lines', neem: 'A neem tree by the house (neem spray to start)' }[u.item];
    case 'seeds': return 'More seeds in the family store';
    case 'animal': return { cow: 'A desi cow (milk, and dung for jeevamrut)', bullock: 'A pair of bullocks (they plough for you)', goat: 'Goats (milk, and manure for compost)', hen: 'Hens (eggs, and they pick pests off the crops)', bees: 'Bee boxes (honey, and more grain from every plot)' }[u.animal];
  }
}

interface Kit { work: number; bonus: Record<string, number>; well: number; stock: Record<string, number>; seeds: number; animals: Partial<Record<Animal, number>> }

/** Everything opened before this season (season `local` is 1 to 1,000 within the region). */
export function kitFor(local: number, region = 1): Kit {
  const kit: Kit = { work: 10, bonus: {}, well: 0, stock: { mulch: 0, compost: 0, dung: 0, drip: 0, neem: 0 }, seeds: 0, animals: {} };
  const opened = Math.floor((local - 1) / UNLOCK_EVERY);
  for (let k = 0; k < opened; k++) {
    const u = unlockAt(k, region);
    if (u.kind === 'helper') kit.work = Math.min(14, kit.work + 1);
    if (u.kind === 'variety') kit.bonus[u.crop] = Math.min(1.3, Math.round(((kit.bonus[u.crop] ?? 1) + 0.03) * 100) / 100);
    if (u.kind === 'well') kit.well = Math.min(30, kit.well + 5);
    if (u.kind === 'stock') kit.stock[u.item] = Math.min(u.item === 'mulch' ? 10 : 6, kit.stock[u.item] + 1);
    if (u.kind === 'seeds') kit.seeds = Math.min(8, kit.seeds + 1);
    if (u.kind === 'animal') kit.animals[u.animal] = (kit.animals[u.animal] ?? 0) + (u.animal === 'hen' ? 4 : 1);
  }
  return kit;
}

// ------------------------------------------------------------------ goals

type Mech = 'harvest' | 'crop' | 'earn' | 'variety' | 'soil' | 'life' | 'clean' | `count:${CountKey}`;
export interface GoalKind { id: string; name: string; mech: Mech; crop?: string }

/** The 40 kinds of season goal. */
export const GOAL_KINDS: GoalKind[] = [
  { id: 'feedFamily', name: 'Feed the family', mech: 'harvest' },
  { id: 'fillStore', name: 'Fill the grain store', mech: 'harvest' },
  { id: 'lendNeighbour', name: "Grain for a neighbour's family", mech: 'harvest' },
  { id: 'templeOffering', name: 'Grain for the temple feast', mech: 'harvest' },
  { id: 'weddingFeast', name: "Cousin's wedding feast", mech: 'harvest' },
  { id: 'schoolLunch', name: 'Millet for the school lunch', mech: 'harvest' },
  { id: 'jowarRoti', name: 'Jowar for rotis all year', mech: 'crop', crop: 'jowar' },
  { id: 'bajraKhichdi', name: 'Bajra for winter khichdi', mech: 'crop', crop: 'bajra' },
  { id: 'ragiMalt', name: 'Ragi for the children', mech: 'crop', crop: 'ragi' },
  { id: 'dalForYear', name: 'Dal for the whole year', mech: 'crop', crop: 'tur' },
  { id: 'marigoldGarlands', name: 'Marigold garlands for the festival', mech: 'crop', crop: 'genda' },
  { id: 'seedForBank', name: 'Seed for the village seed bank', mech: 'crop' },
  { id: 'mandiDay', name: 'Market day at the mandi', mech: 'earn' },
  { id: 'repayLoan', name: 'Pay back the moneylender', mech: 'earn' },
  { id: 'buyBullock', name: 'Save for a bullock', mech: 'earn' },
  { id: 'newRoof', name: 'A new roof before the rains', mech: 'earn' },
  { id: 'pilgrimage', name: "Grandmother's pilgrimage", mech: 'earn' },
  { id: 'daughterBooks', name: 'School books for the children', mech: 'earn' },
  { id: 'mixedPlate', name: 'A full plate: many crops', mech: 'variety' },
  { id: 'threeTogether', name: 'Grow crops together', mech: 'variety' },
  { id: 'villageFairShow', name: 'Show your crops at the fair', mech: 'variety' },
  { id: 'kitchenGarden', name: 'Something of everything', mech: 'variety' },
  { id: 'healSoil', name: 'Heal the soil', mech: 'soil' },
  { id: 'fatherAdvice', name: "Father's advice: feed the soil", mech: 'soil' },
  { id: 'soilTest', name: 'The soil test is coming', mech: 'soil' },
  { id: 'restTheLand', name: 'Kind to the land', mech: 'soil' },
  { id: 'earthworms', name: 'Bring back the earthworms', mech: 'life' },
  { id: 'livingSoil', name: 'Living soil', mech: 'life' },
  { id: 'microbes', name: 'Feed the tiny helpers', mech: 'life' },
  { id: 'holdRain', name: 'Hold the rain on the land', mech: 'count:bund' },
  { id: 'bundWalls', name: 'Mud walls round the plots', mech: 'count:bund' },
  { id: 'coverSoil', name: 'Cover the bare soil', mech: 'count:mulch' },
  { id: 'strawBlanket', name: 'A straw blanket for the soil', mech: 'count:mulch' },
  { id: 'dripSummer', name: 'Drip through the summer', mech: 'count:drip' },
  { id: 'birdFriends', name: 'Invite the birds', mech: 'count:perch' },
  { id: 'neemGuard', name: 'Neem guard', mech: 'count:neem' },
  { id: 'compostHeap', name: 'Feed the plots compost', mech: 'count:compost' },
  { id: 'jeevamrutDays', name: 'Jeevamrut days', mech: 'count:jeevamrut' },
  { id: 'pestFree', name: 'Send the pests away', mech: 'clean' },
  { id: 'cleanHarvest', name: 'A clean harvest', mech: 'clean' },
];

// ------------------------------------------------------------------ challenges

export type Challenge = 'drought' | 'flood' | 'pests' | 'heat' | 'order' | 'locusts';
const CHALLENGES: Challenge[] = ['drought', 'flood', 'pests', 'order', 'heat', 'locusts'];
export const CHALLENGE_NAMES: Record<Challenge, string> = {
  drought: 'Challenge: the rains fail', flood: 'Challenge: a flood year', pests: 'Challenge: a pest year',
  order: 'Challenge: a big festival order', heat: 'Challenge: a heat wave', locusts: 'Challenge: locusts on the wind',
};

const KINDS: SeasonKind[] = ['kharif', 'rabi', 'zaid'];

// ------------------------------------------------------------------ mandi, festivals, neighbours

/** The harvest festivals of each region, by crop season: on and around the day, one crop sells for more. */
export const FESTIVALS: Record<number, Record<SeasonKind, { name: string; crop: string; boost: number }[]>> = {
  1: {
    kharif: [{ name: 'Bathukamma', crop: 'genda', boost: 1.8 }, { name: 'Dussehra', crop: 'genda', boost: 1.6 }, { name: 'Bonalu', crop: 'jowar', boost: 1.3 }, { name: 'Diwali', crop: 'genda', boost: 1.7 }],
    rabi: [{ name: 'Sankranti', crop: 'jowar', boost: 1.4 }, { name: 'Sankranti', crop: 'ragi', boost: 1.3 }],
    zaid: [{ name: 'Ugadi', crop: 'bajra', boost: 1.3 }],
  },
};
for (const [r, d] of Object.entries(MORE_REGIONS)) FESTIVALS[Number(r)] = d.festivals;
export function addFestivals(region: number, f: Record<SeasonKind, { name: string; crop: string; boost: number }[]>): void { FESTIVALS[region] = f; }

const NEIGHBOURS = ['Ramesh', 'Lakshmamma', 'Venkat', 'Saroja', 'Mallesh', 'Padma', 'Yadaiah', 'Kavitha', 'Narsimha', 'Anjali'];

/** Mandi prices for a season: each crop starts a little up or down and drifts day by day. */
export function pricesFor(days: number, seed: number): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  Object.keys(CROPS).forEach((id, k) => {
    const r = rng(seed * 31 + k * 7 + 11);
    const base = 0.85 + r() * 0.3, swing = 0.06 + r() * 0.12, period = 8 + r() * 14, phase = r() * Math.PI * 2;
    out[id] = Array.from({ length: days }, (_, d) => Math.round((base * (1 + swing * Math.sin(phase + (2 * Math.PI * d) / period))) * 100) / 100);
  });
  return out;
}

// ------------------------------------------------------------------ the maker

interface Shape { local: number; farm: number; kind: SeasonKind; challenge?: Challenge; finale?: 'farm' | 'region'; pests: boolean; drip: boolean; dung: boolean; compost: boolean }

function shapeOf(region: number, local: number): Shape {
  const farm = Math.ceil(local / FARM_SIZE);
  const finale = local % 1000 === 0 ? 'region' : local % FARM_SIZE === 0 ? 'farm' : undefined;
  const kind = finale ? 'kharif' : KINDS[(local - 1) % 3];
  const challenge = !finale && local % 10 === 0 ? CHALLENGES[(local / 10 + region) % CHALLENGES.length] : undefined;
  const r = rng(region * 100_003 + local * 31 + 5);
  const pests = challenge === 'pests' || challenge === 'locusts' || (local > 20 && r() < (kind === 'kharif' ? 0.6 : 0.35));
  const kit = kitFor(local, region);
  return { local, farm, kind, challenge, finale, pests, drip: kind === 'zaid' || kit.stock.drip > 0, dung: r() < 0.6 || kit.stock.dung > 0, compost: r() < 0.7 || kit.stock.compost > 0 };
}

/** The farm's crops that grow this season; if fewer than two of the farm's own do, any of the region's crops that do. */
function sowableOn(crops: string[], kind: SeasonKind, region = 1): string[] {
  const own = crops.filter((c) => CROPS[c] && canSow(CROPS[c], kind));
  if (own.filter((c) => c !== 'genda').length >= 1 && own.length >= 2) return own;
  return [...own, ...regionDef(region).crops.filter((c) => !own.includes(c) && CROPS[c] && canSow(CROPS[c], kind))];
}

function eligible(g: GoalKind, sh: Shape, crops: string[], region = 1): boolean {
  const sowable = sowableOn(crops, sh.kind, region).filter((c) => c !== 'genda' || sh.pests || g.crop === 'genda');
  if (sh.challenge === 'order') return g.mech === 'earn' || (g.mech === 'crop' && (g.crop ? sowable.includes(g.crop) : sowable.length > 0));
  if (sh.finale) return g.mech === 'variety' || g.mech === 'soil';
  switch (g.mech) {
    case 'crop': return g.crop ? sowable.includes(g.crop) : sowable.length > 0;
    case 'variety': return sowable.length >= 2;
    case 'clean': case 'count:neem': case 'count:perch': return sh.pests;
    case 'count:bund': return sh.kind === 'kharif';
    case 'count:drip': return sh.drip;
    case 'count:jeevamrut': return sh.dung;
    case 'count:compost': return sh.compost;
    default: return true;
  }
}

/** The goal kind for each season of a farm, never the same twice in a row. */
function goalKindFor(region: number, local: number, crops: string[]): GoalKind {
  const first = (Math.ceil(local / FARM_SIZE) - 1) * FARM_SIZE + 1;
  let prev = '';
  let pick = GOAL_KINDS[0];
  for (let n = first; n <= local; n++) {
    const sh = shapeOf(region, n);
    const r = rng(region * 7_000_003 + n * 131 + 7);
    const list = GOAL_KINDS.filter((g) => g.id !== prev && eligible(g, sh, crops, region));
    pick = list.length ? list[Math.floor(r() * list.length)] : GOAL_KINDS[0];
    prev = pick.id;
  }
  return pick;
}

const round = (v: number, step: number) => Math.max(step, Math.floor(v / step) * step);

/** What part of plain farming the goal asks for: a little more as the region goes on. */
export const goalShare = (local: number, finale?: string) => Math.min(0.75, 0.62 + local / 8000) + (finale ? 0.02 : 0);

export function makeSeason(region: number, local: number, seedShift = 0): SeasonDef {
  const farmDef = farmsOf(region)[Math.ceil(local / FARM_SIZE) - 1] ?? farmsOf(region)[0];
  const sh = shapeOf(region, local);
  const kit = kitFor(local, region);
  const seed = region * 1_000_003 + local * 17 + seedShift * 999_983;
  const r = rng(seed);
  const year = Math.ceil(local / 3);
  let days = sh.finale === 'region' ? 44 : sh.finale === 'farm' ? 38 : sh.kind === 'zaid' ? 24 + Math.floor(r() * 5) : sh.kind === 'rabi' ? 28 + Math.floor(r() * 5) : 30 + Math.floor(r() * 7);
  // the season is long enough for at least one of the farm's crops that grow now
  const shortest = Math.min(...sowableOn(farmDef.crops, sh.kind, region).filter((c) => c !== 'genda').map((c) => CROPS[c].days));
  if (Number.isFinite(shortest) && days < shortest + 4) days = shortest + 4;
  const wetBase = farmDef.wet * (0.75 + r() * 0.5);
  const wet = sh.challenge === 'drought' ? 0.45 : sh.challenge === 'flood' ? 2.1 : wetBase;
  const rain = rainFor(sh.kind, days, seed, wet);
  const hot = sh.challenge === 'heat' ? 1.8 : sh.challenge === 'drought' ? 1.3 : sh.kind === 'zaid' && r() < (regionDef(region).heat ?? 0.5) ? 1 : 0;
  const heat = hot ? heatFor(sh.kind, rain, seed, hot) : undefined;
  const pests = sh.pests ? pestsFor(sh.kind, days, seed, sh.challenge === 'locusts' ? 3 : sh.challenge === 'pests' ? 2.4 : 0.8 + r() * 0.9) : undefined;
  const plots = farmDef.layout.join('').split('').filter((c) => c === 'F').length;
  const g = goalKindFor(region, local, farmDef.crops);
  // seeds: two or three crops that grow this season, enough for the plots and a few more
  const sowable = sowableOn(farmDef.crops, sh.kind, region).filter((c) => CROPS[c].days <= days - 4 && (c !== 'genda' || sh.pests || g.crop === 'genda'));
  const pickCrops = [...sowable].sort(() => r() - 0.5).slice(0, sh.finale ? sowable.length : 2 + (r() < 0.5 ? 1 : 0));
  const want = g.crop ?? (g.mech === 'crop' ? pickCrops[0] : undefined);
  if (want && !pickCrops.includes(want)) pickCrops[0] = want;
  if (sh.pests && sowable.includes('genda') && !pickCrops.includes('genda') && r() < 0.5) pickCrops.push('genda');
  const seeds: Record<string, number> = {};
  const total = Math.round(plots * (days >= 34 ? 1.7 : 1.4)) + kit.seeds;
  pickCrops.forEach((c, k) => { seeds[c] = Math.max(2, Math.round((total / pickCrops.length) * (c === 'genda' ? 0.4 : 1)) + (k === 0 ? 1 : 0)); });
  const stock = {
    mulch: 4 + kit.stock.mulch + Math.floor(r() * 4),
    compost: (sh.compost ? 2 : 0) + kit.stock.compost,
    dung: (sh.dung ? 1 : 0) + kit.stock.dung,
    drip: (sh.kind === 'zaid' ? 6 : 0) + kit.stock.drip,
    neem: kit.stock.neem,
    fodder: kit.animals.cow || kit.animals.bullock || kit.animals.goat ? 3 + Math.floor(r() * 3) : 0,
  };
  const startJitter = () => Math.round((r() - 0.5) * 8);
  const base: SeasonDef = {
    id: (region - 1) * 1000 + local, name: g.name, region, kind: sh.kind, days, layout: farmDef.layout, rain, heat, pests, seeds, stock,
    goal: placeholder(g, want), start: { water: farmDef.start.water + startJitter(), food: farmDef.start.food + startJitter(), life: farmDef.start.life + startJitter() },
    well: Math.min(100, farmDef.well + kit.well + (sh.kind === 'zaid' ? 25 : sh.kind === 'rabi' ? 20 : 0)), work: kit.work, bonus: kit.bonus, animals: { ...kit.animals },
    meta: { farm: sh.farm, farmName: farmDef.name, year, challenge: sh.challenge ? CHALLENGE_NAMES[sh.challenge] : undefined, finale: sh.finale, newThing: local > 1 && (local - 1) % UNLOCK_EVERY === 0 ? unlockName(unlockAt((local - 1) / UNLOCK_EVERY - 1, region)) : undefined,
      goalId: g.id, challengeKind: sh.challenge, unlock: local > 1 && (local - 1) % UNLOCK_EVERY === 0 ? (unlockAt((local - 1) / UNLOCK_EVERY - 1, region) as { kind: string }) : undefined, finaleFest: sh.finale === 'region' ? regionDef(region).finale : undefined },
  };
  if (sh.finale === 'farm') base.name = `Farm finale: judged at the village fair (${g.name.toLowerCase()})`;
  if (sh.finale === 'region') base.name = `Region finale: the great ${regionDef(region).finale} fair`;
  base.prices = pricesFor(days, seed);
  const fests = (FESTIVALS[region] ?? FESTIVALS[1])[sh.kind];
  if (fests.length && (sh.finale || r() < 0.5)) {
    const f = fests[Math.floor(r() * fests.length)];
    base.festival = { ...f, day: Math.max(6, Math.min(days - 2, Math.round(days * (0.6 + r() * 0.3)))) };
    if (!base.seeds[f.crop] && CROPS[f.crop] && canSow(CROPS[f.crop], sh.kind) && CROPS[f.crop].days <= days - 4) base.seeds[f.crop] = 3;
  }
  const wantsRequest = local > 40 && r() < 0.4;
  const played = bestPlay(base);
  if (wantsRequest) {
    const crops = Object.keys(played.harvested).filter((c) => c !== 'genda' && played.harvested[c] >= 30);
    if (crops.length) {
      const c = crops[Math.floor(r() * crops.length)];
      base.request = { who: NEIGHBOURS[Math.floor(r() * NEIGHBOURS.length)], crop: c, kg: round(played.harvested[c] * 0.2, 5), by: days - 2 };
    }
  }
  base.goal = sized(g, want, played, goalShare(local, sh.finale), sh.finale === 'region');
  // a finale that asks for "many crops" when only one grew: judge the soil instead
  if (base.goal.type === 'variety' && base.goal.crops < 2 && sh.finale) base.goal = { type: 'soil', soil: round(soilHealth(played) * 0.97, 5), kg: round(harvestKg(played) * goalShare(local, sh.finale), 10) };
  // a goal plain farming can't reach (a job it never did, a crop that didn't grow), or "many crops" when only one grew: ask for a harvest instead
  if ((base.goal.type === 'variety' && base.goal.crops < 2 && !sh.finale) || !check(base).ok) {
    base.goal = { type: 'harvest', kg: round(harvestKg(played) * goalShare(local, sh.finale), 10) };
    if (!sh.finale) { base.name = 'Feed the family'; base.meta!.goalId = 'feedFamily'; }
  }
  return base;
}

function placeholder(g: GoalKind, crop?: string): Goal {
  switch (g.mech) {
    case 'harvest': return { type: 'harvest', kg: 1 };
    case 'crop': return { type: 'harvest', kg: 1, crop };
    case 'earn': return { type: 'earn', rupees: 1 };
    case 'variety': return { type: 'variety', crops: 1, kg: 1 };
    case 'soil': return { type: 'soil', soil: 1, kg: 1 };
    case 'life': return { type: 'life', life: 1, kg: 1 };
    case 'clean': return { type: 'clean', most: 99, kg: 1 };
    default: return { type: 'count', what: g.mech.slice(6) as CountKey, n: 1, kg: 1 };
  }
}

/** Sizes the goal from what plain farming reached on this very season. */
function sized(g: GoalKind, crop: string | undefined, s: State, share: number, all: boolean): Goal {
  const kg = round(harvestKg(s) * share, 10);
  switch (g.mech) {
    case 'harvest': return { type: 'harvest', kg };
    case 'crop': return { type: 'harvest', kg: round(harvestKg(s, crop) * share, crop === 'genda' ? 2 : 10), crop };
    case 'earn': return { type: 'earn', rupees: round(s.earned * share, 500) };
    case 'variety': {
      const kinds = Object.values(s.harvested).filter((v) => v > 0).length;
      return { type: 'variety', crops: all ? kinds : Math.max(1, Math.min(kinds, 3)), kg };
    }
    case 'soil': return { type: 'soil', soil: round(soilHealth(s) * 0.97, 5), kg };
    case 'life': return { type: 'life', life: Math.max(1, Math.floor(avgLife(s) * 0.95)), kg };
    case 'clean': return { type: 'clean', most: s.tiles.filter((t) => t.pest > 0).length + 1, kg };
    default: {
      const what = g.mech.slice(6) as CountKey;
      return { type: 'count', what, n: Math.max(1, Math.floor(s.counts[what] * 0.75)), kg };
    }
  }
}

// ------------------------------------------------------------------ for the map (cheap, no farming played)

/** The crop season of a season in a region, and its badge, without making it. */
export function badgeOf(local: number): { kind: SeasonKind; mark: '' | 'gift' | 'challenge' | 'farm' | 'region' } {
  const sh = { finale: local % 1000 === 0 ? 'region' : local % FARM_SIZE === 0 ? 'farm' : undefined };
  const kind: SeasonKind = sh.finale ? 'kharif' : KINDS[(local - 1) % 3];
  const mark = sh.finale === 'region' ? 'region' : sh.finale === 'farm' ? 'farm' : local % 10 === 0 ? 'challenge' : local > 1 && (local - 1) % UNLOCK_EVERY === 0 ? 'gift' : '';
  return { kind, mark };
}

// ------------------------------------------------------------------ daily farm and weekly region challenge

const IST = (now: Date) => new Date(now.getTime() + 5.5 * 3600_000 - 6 * 3600_000);
/** Today's key (India date; the day changes at 6 AM IST). */
export function dailyKey(now = new Date()): string { return IST(now).toISOString().slice(0, 10); }
/** This week's key: the Monday (India date) it started on; weeks change at 6 AM IST on Monday. */
export function weekKey(now = new Date()): string {
  const ist = IST(now);
  const day = (ist.getUTCDay() + 6) % 7;
  return new Date(ist.getTime() - day * 86400_000).toISOString().slice(0, 10);
}
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

function firstWinnable(make: (shift: number) => SeasonDef): SeasonDef {
  for (let t = 0; t < 8; t++) { const s = make(t); if (check(s).ok) return s; }
  return HAND_FALLBACK();
}
let HAND_FALLBACK: () => SeasonDef = () => makeSeason(1, 31);
export function setFallback(f: () => SeasonDef): void { HAND_FALLBACK = f; }

/** Today's farm: the same season for everyone in India today. */
export function dailySeason(key = dailyKey()): SeasonDef {
  const h = hash(`mitti-day-${key}`);
  const s = firstWinnable((t) => { let local = 21 + ((h + t * 97) % 880); if (local % 10 === 0) local += 1; return makeSeason(1, local, 1 + (h % 50_000) + t); });
  return { ...s, id: 900_000 + (h % 1000), name: `Today's farm: ${s.name}` };
}

/** This week's region challenge: a hard season (drought, flood, pests, heat, a big order) for everyone. */
export function weeklySeason(key = weekKey(), region = 1): SeasonDef {
  const h = hash(`mitti-week-${key}-${region}`);
  const s = firstWinnable((t) => { let local = 10 * (3 + ((h + t * 7) % 95)); if (local % FARM_SIZE === 0) local += 10; return makeSeason(region, local, 1 + (h % 50_000) + t); });
  return { ...s, id: 910_000 + (h % 1000), name: `This week's challenge: ${s.meta?.challenge?.replace('Challenge: ', '') ?? s.name}` };
}

// ------------------------------------------------------------------ the free-play farm

/** A free farm: any farm of an open region, 60 days of monsoon, no goal to reach. Nothing is scored. */
export const FREE_DAYS = 60;
export function freeSeason(region: number, farm: number, seed = Date.now() % 100_000): SeasonDef {
  const s = makeSeason(region, Math.min(FARM_SIZE * farm - 1, FARM_SIZE * (farm - 1) + 3));
  const days = FREE_DAYS;
  const rain = rainFor('kharif', days, seed, farmsOf(region)[farm - 1]?.wet ?? 1);
  const seeds: Record<string, number> = {};
  for (const c of regionDef(region).crops) if (CROPS[c] && canSow(CROPS[c], 'kharif') && CROPS[c].days <= days - 4) seeds[c] = c === 'genda' ? 6 : 14;
  return {
    ...s, id: 920_000 + region * 10 + farm, name: 'Free farm', kind: 'kharif', days, rain, heat: undefined, pests: pestsFor('kharif', days, seed, 1),
    prices: pricesFor(days, seed), festival: undefined, request: undefined, seeds, goal: { type: 'harvest', kg: 1 },
    stock: { ...s.stock, mulch: 12, compost: 6, dung: 3, drip: 6, neem: 3 },
    meta: s.meta ? { ...s.meta, goalId: undefined, challenge: undefined, challengeKind: undefined, finale: undefined, newThing: undefined, unlock: undefined } : undefined,
  };
}
