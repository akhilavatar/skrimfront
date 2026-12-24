/**
 * Mitti — the farm rules. Pure and step by step: the screen, the season
 * checker and the tests all use this same code, so what the checker proves
 * is what the player gets.
 *
 * The farm is a grid of tiles. Field tiles have soil with three parts that
 * run 0 to 100: water (moisture), food (nutrients) and life (earthworms and
 * the small living things that keep soil healthy). A season is a number of
 * game days. Each day the farmer has some work to spend: plough, sow, water,
 * harvest. At the end of the day the soil dries, rain falls, crops grow (or
 * suffer), and the next day begins. At the end of the season the harvest is
 * sold at the mandi (play money in ₹) and the season goal is checked.
 */
import { canSow, cropOf, CROPS, type SeasonKind } from './crops';

export type TileKind = 'field' | 'path' | 'house' | 'well' | 'tree' | 'grass' | 'pond';

export interface Plant {
  crop: string;
  /** 0 → 1 (ripe at 1) */
  growth: number;
  /** 0 → 1; 0 = withered */
  health: number;
  /** days it has stood ripe (it spoils if left too long) */
  ripeDays: number;
  /** grown from beejamrut-treated seed: stands dry spells better */
  treated?: boolean;
  /** crop rotation: yield ×this (less after the same crop, more after a pulse) */
  rotation?: number;
}

export interface Tile {
  kind: TileKind;
  tilled: boolean;
  water: number;
  food: number;
  life: number;
  plant: Plant | null;
  /** a dead plant left on the plot (clear it by ploughing) */
  withered: boolean;
  /** mulch on the soil, 0 to 100 (crop waste spread on top; it rots slowly into food) */
  mulch: number;
  /** the crop that grew here last (for crop rotation) */
  last: string | null;
  /** a mud bund (low wall) around the plot: holds rain in */
  bund: boolean;
  /** a drip line: gives a little water every day with no work */
  drip: boolean;
  /** pests on the crop, 0 to 100 (they leave when chased off, nothing is killed) */
  pest: number;
  /** a bird perch (a T-shaped stick): birds sit here and pick pests off nearby plants */
  perch: boolean;
}

/** Things kept at the house: crop waste for mulch, compost, cow dung, jeevamrut, treated seeds. */
/** The farm animals: desi cow, a pair of bullocks, goats, hens, bee boxes. */
export type Animal = 'cow' | 'bullock' | 'goat' | 'hen' | 'bees';
export const ANIMALS: Animal[] = ['cow', 'bullock', 'goat', 'hen', 'bees'];

export interface Stock {
  /** bundles of fodder (crop stalks) for the cow, bullocks and goats */
  fodder: number;
  /** bundles of crop waste (straw, stalks, leaves); one covers one plot */
  mulch: number;
  /** baskets of compost */
  compost: number;
  /** loads of cow dung (for jeevamrut) */
  dung: number;
  /** doses of jeevamrut ready to use */
  jeevamrut: number;
  /** jeevamrut fermenting: days until each batch is ready */
  brewing: number[];
  /** seeds treated with beejamrut, per crop (they come up stronger) */
  treated: Record<string, number>;
  /** drip-line kits (one per plot) */
  drip: number;
  /** doses of neem spray (made at the house from neem leaves) */
  neem: number;
}

export type Goal =
  | { type: 'harvest'; kg: number; crop?: string }
  | { type: 'earn'; rupees: number }
  | { type: 'variety'; crops: number; kg: number }
  /** bring the soil up to a health (0 to 1,000) and harvest too */
  | { type: 'soil'; soil: number; kg: number }
  /** bring soil life (earthworms) up to an average, and harvest too */
  | { type: 'life'; life: number; kg: number }
  /** do something on this many plots (bunds, mulch, drip lines, perches) and harvest too */
  | { type: 'count'; what: CountKey; n: number; kg: number }
  /** end the season with pests on no more than this many plots, and harvest */
  | { type: 'clean'; most: number; kg: number };

export type CountKey = 'bund' | 'mulch' | 'drip' | 'perch' | 'neem' | 'zeroTill' | 'compost' | 'jeevamrut';

export interface SeasonDef {
  /** overall season number (1 to 10,000) */
  id: number;
  name: string;
  region: number;
  kind: SeasonKind;
  days: number;
  /** rows of the farm: F field, . path, H house, W well, T tree, G grass */
  layout: string[];
  /** rain on each day (adds to soil water; 0 = dry) */
  rain: number[];
  /** seeds in the family store, per crop (one seed = one plot) */
  seeds: Record<string, number>;
  goal: Goal;
  /** soil at the start */
  start: { water: number; food: number; life: number };
  /** what's at the house at the start (missing = none) */
  stock?: Partial<Pick<Stock, 'mulch' | 'compost' | 'dung' | 'drip' | 'neem' | 'fodder'>>;
  /** mandi price of each crop on each day, as a share of its usual price (missing = the usual price) */
  prices?: Record<string, number[]>;
  /** a harvest festival in the season: on and around its day one crop sells for more */
  festival?: { name: string; day: number; crop: string; boost: number };
  /** a neighbour asks for some grain by a day (giving it builds village trust) */
  request?: { who: string; crop: string; kg: number; by: number };
  /** the farm's animals (how many of each) */
  animals?: Partial<Record<Animal, number>>;
  /** heat-wave days (1 = a hot day: the sun dries soil much faster) */
  heat?: number[];
  /** pests arriving: on these days, this many plots get pests */
  pests?: { day: number; count: number }[];
  /** the tools opened so far (missing = all of them) */
  tools?: Action['type'][];
  /** work a day (missing = WORK_PER_DAY); family helpers add to it */
  work?: number;
  /** native seed varieties: yield ×this per crop */
  bonus?: Record<string, number>;
  /** season maker notes for the screen: farm, year, what's new, challenge */
  meta?: { farm: number; farmName: string; year: number; challenge?: string; finale?: 'farm' | 'region'; newThing?: string; finaleFest?: string;
    /** for the screen's own language: the goal kind, the challenge kind, what opened (see maker.ts) */
    goalId?: string; challengeKind?: string; unlock?: { kind: string; [k: string]: string | undefined } };
  /** the well's water at the start (0 to 100) */
  well: number;
}

export type Action =
  | { type: 'plough'; i: number }
  | { type: 'sow'; i: number; crop: string }
  | { type: 'water'; i: number }
  | { type: 'harvest'; i: number }
  | { type: 'mulch'; i: number }
  | { type: 'compost'; i: number }
  | { type: 'jeevamrut'; i: number }
  /** at the house: mix a batch of jeevamrut (ready in a few days) */
  | { type: 'brew'; i?: number }
  /** at the house: feed the cow, bullocks and goats (one bundle of fodder) */
  | { type: 'feed'; i?: number }
  /** at the house: keep 5 kg of the best grain of a crop as seed for next year */
  | { type: 'saveSeed'; i?: number; crop: string }
  /** at the house: sell all of a crop at the mandi at today's price */
  | { type: 'sell'; i?: number; crop: string }
  /** at the house: give the neighbour the grain they asked for */
  | { type: 'give'; i?: number }
  /** at the house: treat seeds with beejamrut before sowing */
  | { type: 'treat'; i?: number; crop: string }
  /** build a mud bund around a field plot */
  | { type: 'bund'; i: number }
  /** dig a farm pond on a grass plot */
  | { type: 'dig'; i: number }
  /** lay a drip line on a field plot */
  | { type: 'drip'; i: number }
  /** spray neem on a plot: pests leave */
  | { type: 'neem'; i: number }
  /** put up a bird perch (on a field, grass or path plot) */
  | { type: 'perch'; i: number }
  /** at the house: make neem spray from the leaves of a tree on the farm */
  | { type: 'makeNeem'; i?: number };

/** Actions done at the house, not on a plot. */
export const HOUSE_ACTIONS: Action['type'][] = ['brew', 'treat', 'makeNeem', 'feed', 'saveSeed', 'sell', 'give'];

export type GameEvent = 'plough' | 'sow' | 'water' | 'harvest' | 'rain' | 'wither' | 'ripe' | 'day' | 'tired' | 'nope' | 'mulch' | 'compost' | 'jeevamrut' | 'brew' | 'brewed' | 'treat' | 'bund' | 'dig' | 'drip' | 'heat' | 'flood' | 'pests' | 'neem' | 'perch' | 'makeNeem' | 'pestsLeft' | 'feed' | 'saveSeed' | 'hungry' | 'milk' | 'bullockPlough' | 'sell' | 'give' | 'festival';

export interface State {
  day: number;
  w: number;
  h: number;
  tiles: Tile[];
  well: number;
  /** water in the farm ponds (0 to 100 per pond) */
  pond: number;
  /** work left today */
  work: number;
  seeds: Record<string, number>;
  stock: Stock;
  /** kg in the family store now, per crop (harvest goes in; selling, keeping seed and giving take out) */
  store: Record<string, number>;
  /** kg harvested this season, per crop (for goals; never goes down) */
  harvested: Record<string, number>;
  /** ₹ from crops sold at the mandi during the season */
  sold: number;
  /** village trust earned this season */
  trust: number;
  /** better prices from traders who trust you (0 to 0.1), set from the village's trust before the season */
  trustBonus: number;
  requestDone: boolean;
  /** today's mandi price per crop (kept up to date for goal progress) */
  lastPrice: Record<string, number>;
  /** ₹ from selling the harvest (set when the season ends) */
  earned: number;
  status: 'playing' | 'done';
  /** soil health when the season began (0 to 1,000) */
  soilStart: number;
  /** how many times each job was done this season (for goals) */
  counts: Record<CountKey, number>;
  animals: Record<Animal, number>;
  /** days since the animals were last fed (0 = fed today) */
  hungry: number;
  fedToday: boolean;
  /** plots the bullocks can still plough today (no work for you) */
  bullockLeft: number;
  /** ₹ from milk, eggs, goat milk and honey this season */
  extra: number;
  /** seed kept this season, per crop (goes to the family seed bank) */
  saved: Record<string, number>;
  /** what happened since the screen last looked (sounds, effects) */
  events: GameEvent[];
}

// ------------------------------------------------------------------ rules
export const WORK_PER_DAY = 10;
/** cost in work */
export const COST: Record<Action['type'], number> = { plough: 1, sow: 1, water: 1, harvest: 1, mulch: 1, compost: 1, jeevamrut: 1, brew: 2, treat: 1, bund: 2, dig: 5, drip: 1, neem: 1, perch: 1, makeNeem: 1, feed: 1, saveSeed: 1, sell: 1, give: 1 };
/** pests: how many plots they first land on, how fast they grow, and the harm they do */
export const PEST_START = 30, PEST_GROW = 5, PEST_HARM_FROM = 30, PEST_SPREAD_FROM = 50, PEST_SPREAD = 4;
/** neem spray: pests that leave; one batch of spray is this many doses */
export const NEEM_CLEAR = 45, NEEM_DOSES = 3;
/** a perch: birds take this many pests a day from plants next to it (and its own plot); most perches on a farm */
export const PERCH_EAT = 6, MAX_PERCHES = 4;
/** friendly insects (ladybirds, spiders) living in mulch and flowers eat this many pests a day */
export const FRIENDS_EAT = 3;
/** a bund keeps this much more of the rain in the plot, and a little less dries away */
export const BUND_RAIN = 1.35, BUND_DRY = 0.9;
/** a pond catches this share of each day's rain from the whole farm (up to 100 per pond) */
export const POND_CATCH = 0.9;
/** drip: water it gives a plot each day (if the plot isn't already moist), and what it draws */
export const DRIP_ADD = 6, DRIP_DRAW = 0.3, DRIP_UNTIL = 70;
/** a heat-wave day dries soil this many times faster */
export const HEAT = 1.7;
/** rain heavier than this in one day floods plots without good soil (soggy roots) */
export const FLOOD_RAIN = 22;
/** sowing straight into mulch without ploughing (zero tillage) takes this much extra work */
export const ZERO_TILL_EXTRA = 1;
/** one mulch bundle covers a plot this thick; it rots this much a day */
export const MULCH_ADD = 100, MULCH_ROT = 4;
/** mulch keeps this share of the day's drying away */
export const MULCH_SHADE = 0.5;
/** compost: soil food and life it adds */
export const COMPOST_FOOD = 18, COMPOST_LIFE = 6;
/** jeevamrut: soil life and food it adds (only works in moist soil) */
export const JEEVAMRUT_LIFE = 12, JEEVAMRUT_FOOD = 3, JEEVAMRUT_MOIST = 20;
/** one brew makes this many doses, ready after these days */
export const BREW_DOSES = 4, BREW_DAYS = 3;
/** one treat covers this many seeds */
export const TREAT_SEEDS = 4;
/** crop rotation: the same crop again yields less; a cereal after a pulse yields more */
export const SAME_CROP = 0.85, AFTER_PULSE = 1.12;
/** one bucket round from the well */
export const WATER_ADD = 30;
export const WELL_USE = 3;
/** groundwater seeping back into the well each day */
export const WELL_SEEP = 0.8;
/** soil water a crop is happy in */
export const DRY = 25;
export const PARCHED = 8;
export const SOGGY = 92;
/** ripe crops left standing this many days start to spoil */
export const SPOIL_AFTER = 6;
/** water the sun takes each day, by season */
export const EVAPORATION: Record<SeasonKind, number> = { kharif: 2.5, rabi: 2, zaid: 3.5 };
/** stars: the soil counts as kept if it ends at least this share of where it started */
export const SOIL_KEPT = 0.92;

const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));

export function newState(season: SeasonDef): State {
  const h = season.layout.length, w = season.layout[0].length;
  const tiles: Tile[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = season.layout[y][x];
    const kind: TileKind = ch === 'F' ? 'field' : ch === 'H' ? 'house' : ch === 'W' ? 'well' : ch === 'T' ? 'tree' : ch === 'G' ? 'grass' : ch === 'P' ? 'pond' : 'path';
    tiles.push({ kind, tilled: false, water: season.start.water, food: season.start.food, life: season.start.life, plant: null, withered: false, mulch: 0, last: null, bund: false, drip: false, pest: 0, perch: false });
  }
  const st = season.stock ?? {};
  const stock: Stock = { fodder: st.fodder ?? 0, mulch: st.mulch ?? 0, compost: st.compost ?? 0, dung: st.dung ?? 0, jeevamrut: 0, brewing: [], treated: {}, drip: st.drip ?? 0, neem: st.neem ?? 0 };
  const s: State = { day: 1, w, h, tiles, well: season.well, pond: 0, counts: { bund: 0, mulch: 0, drip: 0, perch: 0, neem: 0, zeroTill: 0, compost: 0, jeevamrut: 0 }, work: season.work ?? WORK_PER_DAY, seeds: { ...season.seeds }, stock, store: {}, earned: 0, status: 'playing', soilStart: 0, events: [], harvested: {}, sold: 0, trust: 0, trustBonus: 0, requestDone: false, lastPrice: {},
    animals: { cow: 0, bullock: 0, goat: 0, hen: 0, bees: 0, ...season.animals }, hungry: 0, fedToday: false, bullockLeft: 0, extra: 0, saved: {} };
  s.bullockLeft = s.animals.bullock * BULLOCK_PLOUGHS;
  s.pond = tiles.filter((t) => t.kind === 'pond').length * START_POND;
  updatePrices(s, season);
  s.soilStart = soilHealth(s);
  return s;
}

export const fieldTiles = (s: State) => s.tiles.map((t, i) => [t, i] as const).filter(([t]) => t.kind === 'field');

/** Whether the action can be done now, and why not. */
export function canDo(s: State, season: SeasonDef, a: Action): { ok: boolean; why?: string } {
  if (s.status !== 'playing') return { ok: false, why: 'seasonOver' };
  if (season.tools && !season.tools.includes(a.type)) return { ok: false, why: 'notYet' };
  if (a.type === 'brew') {
    if (s.work < COST.brew) return { ok: false, why: 'noWork' };
    return s.stock.dung < 1 ? { ok: false, why: 'noDung' } : { ok: true };
  }
  if (a.type === 'feed') {
    if (!s.animals.cow && !s.animals.bullock && !s.animals.goat) return { ok: false, why: 'noAnimals' };
    if (s.fedToday) return { ok: false, why: 'fedToday' };
    if (s.stock.fodder < 1) return { ok: false, why: 'noFodder' };
    return s.work < COST.feed ? { ok: false, why: 'noWork' } : { ok: true };
  }
  if (a.type === 'saveSeed') {
    if (!CROPS[a.crop] || (s.store[a.crop] ?? 0) < SEED_KG) return { ok: false, why: 'noGrainForSeed' };
    return s.work < COST.saveSeed ? { ok: false, why: 'noWork' } : { ok: true };
  }
  if (a.type === 'sell') {
    if ((s.store[a.crop] ?? 0) <= 0) return { ok: false, why: 'nothingToSell' };
    return s.work < COST.sell ? { ok: false, why: 'noWork' } : { ok: true };
  }
  if (a.type === 'give') {
    const q = season.request;
    if (!q || s.requestDone) return { ok: false, why: 'noRequest' };
    if (s.day > q.by) return { ok: false, why: 'tooLate' };
    if ((s.store[q.crop] ?? 0) < q.kg) return { ok: false, why: 'notEnoughToGive' };
    return s.work < COST.give ? { ok: false, why: 'noWork' } : { ok: true };
  }
  if (a.type === 'makeNeem') {
    if (s.work < COST.makeNeem) return { ok: false, why: 'noWork' };
    return s.tiles.some((t) => t.kind === 'tree') ? { ok: true } : { ok: false, why: 'noTree' };
  }
  if (a.type === 'treat') {
    if (s.work < COST.treat) return { ok: false, why: 'noWork' };
    const untreated = (s.seeds[a.crop] ?? 0) - (s.stock.treated[a.crop] ?? 0);
    return untreated <= 0 ? { ok: false, why: 'allTreated' } : { ok: true };
  }
  const t = s.tiles[a.i];
  if (a.type === 'dig') {
    if (!t || t.kind !== 'grass') return { ok: false, why: 'digGrass' };
    return s.work < COST.dig ? { ok: false, why: 'noWork' } : { ok: true };
  }
  if (a.type === 'perch') {
    if (!t || !['field', 'grass', 'path'].includes(t.kind)) return { ok: false, why: 'perchWhere' };
    if (t.perch) return { ok: false, why: 'perched' };
    if (s.tiles.filter((x) => x.perch).length >= MAX_PERCHES) return { ok: false, why: 'perchMax' };
    return s.work < COST.perch ? { ok: false, why: 'noWork' } : { ok: true };
  }
  if (!t || t.kind !== 'field') return { ok: false, why: 'notField' };
  const cost = a.type === 'plough' && bullocksCan(s) ? 0 : COST[a.type] + (a.type === 'sow' && !t.tilled ? ZERO_TILL_EXTRA : 0);
  if (s.work < cost) return { ok: false, why: 'noWork' };
  switch (a.type) {
    case 'plough': return t.plant && !t.withered ? { ok: false, why: 'hasCrop' } : t.tilled && !t.withered ? { ok: false, why: 'ploughed' } : { ok: true };
    case 'sow': {
      // sow into ploughed soil, or straight into mulch without ploughing (zero tillage)
      if (t.withered || (!t.tilled && t.mulch <= 0)) return { ok: false, why: 'ploughFirst' };
      if (t.plant) return { ok: false, why: 'hasCrop' };
      if ((s.seeds[a.crop] ?? 0) <= 0) return { ok: false, why: 'noSeed' };
      if (!canSow(cropOf(a.crop), season.kind)) return { ok: false, why: 'wrongSeason' };
      return { ok: true };
    }
    case 'water': return s.well < WELL_USE && s.pond < WELL_USE ? { ok: false, why: 'wellDry' } : t.water >= 95 ? { ok: false, why: 'wet' } : { ok: true };
    case 'bund': return t.bund ? { ok: false, why: 'bunded' } : { ok: true };
    case 'drip': return t.drip ? { ok: false, why: 'dripped' } : s.stock.drip <= 0 ? { ok: false, why: 'noDrip' } : { ok: true };
    case 'neem': return s.stock.neem <= 0 ? { ok: false, why: 'noNeem' } : t.pest <= 0 ? { ok: false, why: 'noPests' } : { ok: true };
    case 'harvest': return t.plant && t.plant.growth >= 1 && t.plant.health > 0 ? { ok: true } : { ok: false, why: 'notRipe' };
    case 'mulch': return s.stock.mulch <= 0 ? { ok: false, why: 'noMulch' } : t.mulch >= 60 ? { ok: false, why: 'mulched' } : { ok: true };
    case 'compost': return s.stock.compost <= 0 ? { ok: false, why: 'noCompost' } : t.food >= 95 ? { ok: false, why: 'fed' } : { ok: true };
    case 'jeevamrut': return s.stock.jeevamrut <= 0 ? { ok: false, why: s.stock.brewing.length ? 'brewing' : 'noJeevamrut' } : t.water < JEEVAMRUT_MOIST ? { ok: false, why: 'tooDryForJeevamrut' } : { ok: true };
  }
}

/** Does an action now. Returns false (and an event saying why) when it can't be done. */
export function act(s: State, season: SeasonDef, a: Action): boolean {
  const can = canDo(s, season, a);
  if (!can.ok) { s.events.push(can.why === 'noWork' ? 'tired' : 'nope'); return false; }
  if (a.type === 'brew') {
    s.work -= COST.brew; s.stock.dung -= 1; s.stock.brewing.push(BREW_DAYS);
    s.events.push('brew');
    return true;
  }
  if (a.type === 'feed') {
    s.work -= COST.feed; s.stock.fodder -= 1;
    if (s.hungry >= HUNGRY_AFTER) s.bullockLeft = s.animals.bullock * BULLOCK_PLOUGHS;
    s.hungry = 0; s.fedToday = true;
    s.events.push('feed');
    return true;
  }
  if (a.type === 'saveSeed') {
    s.work -= COST.saveSeed;
    s.store[a.crop] = Math.round((s.store[a.crop] - SEED_KG) * 10) / 10;
    if (s.store[a.crop] <= 0) delete s.store[a.crop];
    s.saved[a.crop] = (s.saved[a.crop] ?? 0) + SEED_PER_SAVE;
    s.events.push('saveSeed');
    return true;
  }
  if (a.type === 'sell') {
    s.work -= COST.sell;
    s.sold += Math.round(s.store[a.crop] * priceOf(s, season, a.crop));
    delete s.store[a.crop];
    s.events.push('sell');
    return true;
  }
  if (a.type === 'give') {
    const q = season.request!;
    s.work -= COST.give;
    s.store[q.crop] = Math.round((s.store[q.crop] - q.kg) * 10) / 10;
    if (s.store[q.crop] <= 0) delete s.store[q.crop];
    s.requestDone = true; s.trust += TRUST_FOR_HELP;
    s.events.push('give');
    return true;
  }
  if (a.type === 'makeNeem') {
    s.work -= COST.makeNeem; s.stock.neem += NEEM_DOSES;
    s.events.push('makeNeem');
    return true;
  }
  if (a.type === 'treat') {
    s.work -= COST.treat;
    const untreated = (s.seeds[a.crop] ?? 0) - (s.stock.treated[a.crop] ?? 0);
    s.stock.treated[a.crop] = (s.stock.treated[a.crop] ?? 0) + Math.min(TREAT_SEEDS, untreated);
    s.events.push('treat');
    return true;
  }
  const t = s.tiles[a.i!];
  if (a.type === 'plough' && bullocksCan(s)) { s.bullockLeft -= 1; s.events.push('bullockPlough'); }
  else s.work -= COST[a.type] + (a.type === 'sow' && !t.tilled ? ZERO_TILL_EXTRA : 0);
  if (a.type === 'sow' && !t.tilled) s.counts.zeroTill += 1;
  if (a.type in s.counts) s.counts[a.type as CountKey] += 1;
  switch (a.type) {
    case 'dig':
      t.kind = 'pond';
      s.events.push('dig');
      break;
    case 'bund':
      t.bund = true;
      s.events.push('bund');
      break;
    case 'drip':
      t.drip = true; s.stock.drip -= 1;
      s.events.push('drip');
      break;
    case 'neem':
      s.stock.neem -= 1; t.pest = Math.max(0, t.pest - NEEM_CLEAR);
      s.events.push('neem');
      break;
    case 'perch':
      t.perch = true;
      s.events.push('perch');
      break;
    case 'plough':
      // ploughing turns the soil: it clears weeds and dead plants, but disturbs soil life a little
      // and buries any mulch (which feeds the soil once)
      t.tilled = true; t.withered = false; t.plant = null; t.life = clamp(t.life - 2);
      if (t.mulch > 0) { t.food = clamp(t.food + t.mulch / 25); t.mulch = 0; }
      s.events.push('plough');
      break;
    case 'sow': {
      s.seeds[a.crop] -= 1;
      const treated = (s.stock.treated[a.crop] ?? 0) > 0;
      if (treated) s.stock.treated[a.crop] -= 1;
      // crop rotation: what grew here last changes how well this crop does
      const last = t.last ? cropOf(t.last) : null, now = cropOf(a.crop);
      const rotation = !last ? 1 : last.id === now.id ? SAME_CROP : last.pulse && !now.pulse ? AFTER_PULSE : 1;
      t.plant = { crop: a.crop, growth: 0, health: 1, ripeDays: 0, treated, rotation };
      s.events.push('sow');
      break;
    }
    case 'mulch':
      s.stock.mulch -= 1; t.mulch = Math.min(100, t.mulch + MULCH_ADD);
      s.events.push('mulch');
      break;
    case 'compost':
      s.stock.compost -= 1; t.food = clamp(t.food + COMPOST_FOOD); t.life = clamp(t.life + COMPOST_LIFE);
      s.events.push('compost');
      break;
    case 'jeevamrut':
      s.stock.jeevamrut -= 1; t.life = clamp(t.life + JEEVAMRUT_LIFE); t.food = clamp(t.food + JEEVAMRUT_FOOD);
      s.events.push('jeevamrut');
      break;
    case 'water':
      // pond water first (it's rain caught on the farm), then the well
      t.water = clamp(t.water + WATER_ADD);
      if (s.pond >= WELL_USE) s.pond -= WELL_USE; else s.well = clamp(s.well - WELL_USE);
      s.events.push('water');
      break;
    case 'harvest': {
      const p = t.plant!;
      const c = cropOf(p.crop);
      const kg = Math.round(c.yieldKg * p.health * (p.rotation ?? 1) * (season.bonus?.[p.crop] ?? 1) * (s.animals.bees > 0 ? BEES_YIELD : 1) * 10) / 10;
      s.store[p.crop] = Math.round(((s.store[p.crop] ?? 0) + kg) * 10) / 10;
      s.harvested[p.crop] = Math.round(((s.harvested[p.crop] ?? 0) + kg) * 10) / 10;
      t.plant = null; t.tilled = false; t.last = p.crop; t.pest = 0; // roots and stubble stay and feed the soil; plough again to sow
      t.food = clamp(t.food + 2);
      s.stock.mulch += 1; // the stalks and leaves become mulch
      if (c.id !== 'genda') s.stock.fodder += 1; // and fodder for the animals
      s.events.push('harvest');
      break;
    }
  }
  return true;
}

/** The day ends: sun, rain, growth. The last day ends the season. */
export function endDay(s: State, season: SeasonDef): void {
  if (s.status !== 'playing') return;
  const rain = season.rain[s.day - 1] ?? 0;
  const hot = (season.heat?.[s.day - 1] ?? 0) > 0;
  if (rain > 0) s.events.push('rain');
  if (hot) s.events.push('heat');
  if (rain > FLOOD_RAIN) s.events.push('flood');
  s.well = clamp(s.well + rain * 0.35 + WELL_SEEP);
  const ponds = s.tiles.filter((t) => t.kind === 'pond').length;
  if (ponds) s.pond = Math.min(ponds * 100, s.pond + rain * POND_CATCH * ponds);
  // drip lines water their plots a little from the pond or the well, with no work
  for (const t of s.tiles) {
    if (t.kind !== 'field' || !t.drip || t.water >= DRIP_UNTIL) continue;
    if (s.pond >= DRIP_DRAW) s.pond -= DRIP_DRAW; else if (s.well >= DRIP_DRAW) s.well -= DRIP_DRAW; else continue;
    t.water = clamp(t.water + DRIP_ADD);
  }
  // jeevamrut ferments
  const ready = s.stock.brewing.filter((d) => d <= 1).length;
  s.stock.brewing = s.stock.brewing.map((d) => d - 1).filter((d) => d > 0);
  if (ready) { s.stock.jeevamrut += ready * BREW_DOSES; s.events.push('brewed'); }
  pestDay(s, season);
  animalDay(s);
  for (const t of s.tiles) {
    if (t.kind !== 'field') continue;
    // mulch shades the soil: less water dries away; it rots slowly into food and feeds soil life
    const shade = t.mulch > 0 ? MULCH_SHADE : 0;
    const dry = EVAPORATION[season.kind] * (1 - shade) * (hot ? HEAT : 1) * (t.bund ? BUND_DRY : 1);
    t.water = clamp(t.water - dry + rain * (t.bund ? BUND_RAIN : 1));
    if (t.mulch > 0) { t.mulch = Math.max(0, t.mulch - MULCH_ROT); t.food = clamp(t.food + 0.08); t.life = clamp(t.life + 0.15); }
    if (t.plant && t.plant.health > 0) {
      const p = t.plant, c = cropOf(p.crop);
      t.water = clamp(t.water - c.water);
      t.food = clamp(t.food - c.feed);
      if (p.growth < 1) {
        let g = 1 / c.days;
        if (t.water < DRY) { g *= 0.4; p.health -= (t.water < PARCHED ? 0.15 : 0.06) * (p.treated ? 0.6 : 1); }
        // waterlogged roots; living soil drains a flood away faster
        else if (t.water > SOGGY && !c.wet) { p.health -= (rain > FLOOD_RAIN ? 0.1 : 0.03) * (t.life > 60 ? 0.5 : 1); }
        else p.health = Math.min(1, p.health + 0.02);
        if (t.food < 20) { g *= 0.6; p.health -= 0.01; }
        p.growth = Math.min(1, p.growth + g);
        if (p.growth >= 1) s.events.push('ripe');
      } else {
        p.ripeDays += 1;
        if (p.ripeDays > SPOIL_AFTER) p.health -= 0.12;
      }
      if (p.health <= 0) { p.health = 0; t.withered = true; s.events.push('wither'); }
      t.life = clamp(t.life + 0.1); // roots feed soil life
    } else if (t.tilled && t.mulch <= 0) {
      t.life = clamp(t.life - 0.15); // bare soil bakes in the sun
    } else {
      // resting land slowly comes back
      t.life = clamp(t.life + 0.05); t.food = clamp(t.food + 0.1);
    }
  }
  s.events.push('day');
  if (s.day >= season.days) { endSeason(s, season); return; }
  s.day += 1;
  s.work = season.work ?? WORK_PER_DAY;
  updatePrices(s, season);
  if (season.festival && s.day === season.festival.day - FESTIVAL_DAYS) s.events.push('festival');
}

// ------------------------------------------------------------------ pests
const near = (s: State, i: number) => {
  const x = i % s.w, y = Math.floor(i / s.w), out: number[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h) out.push(ny * s.w + nx);
  }
  return out;
};
const side = (s: State, i: number) => near(s, i).filter((j) => (j % s.w === i % s.w) || (Math.floor(j / s.w) === Math.floor(i / s.w)));
const plantAt = (s: State, i: number) => { const t = s.tiles[i]; return t.kind === 'field' && t.plant && t.plant.health > 0 ? t.plant : null; };
const isTrap = (s: State, i: number) => { const p = plantAt(s, i); return !!p && !!cropOf(p.crop).trap; };

/**
 * Pests arrive on the season's pest days and land on growing plots (on a
 * trap crop first if there is one, then on weak plants). They grow each day,
 * faster on stressed plants and where many plots grow the same crop, and
 * spread to the same crop next door. Birds on perches, friendly insects in
 * mulch and flowers, and neem spray make them leave. Nothing is killed.
 */
// ------------------------------------------------------------------ animals and seeds
/** plots a pair of bullocks ploughs a day (no work for you) */
export const BULLOCK_PLOUGHS = 4;
/** water in an old pond or tank (P on the farm) when the season starts */
export const START_POND = 50;
/** what a fed animal gives each day */
export const COW_DUNG = 0.5, COW_MILK = 60, GOAT_COMPOST = 1 / 3, GOAT_MILK = 25, HEN_EGGS = 8, HEN_PESTS = 3, BEE_HONEY = 30, BEES_YIELD = 1.1;
/** fed within this many days, animals still give (after that they're hungry) */
export const HUNGRY_AFTER = 2;
/** kg of grain kept for one handful of seed, and plots that seed sows */
export const SEED_KG = 5, SEED_PER_SAVE = 1;

const bullocksCan = (s: State) => s.animals.bullock > 0 && s.bullockLeft > 0 && s.hungry < HUNGRY_AFTER;

/** One day for the animals: fed ones give dung, milk and compost; hens pick pests; bees give honey while crops grow. */
function animalDay(s: State) {
  const a = s.animals;
  const big = a.cow || a.bullock || a.goat;
  const fed = s.hungry < HUNGRY_AFTER;
  if (fed) {
    s.stock.dung = Math.round((s.stock.dung + a.cow * COW_DUNG) * 100) / 100;
    s.stock.compost = Math.round((s.stock.compost + a.goat * GOAT_COMPOST) * 100) / 100;
    s.extra += a.cow * COW_MILK + a.goat * GOAT_MILK;
    if (a.cow) s.events.push('milk');
  } else if (big) s.events.push('hungry');
  if (big) s.hungry += 1;
  s.fedToday = false;
  // hens wander the fields and pick off pests; they lay eggs either way
  if (a.hen) {
    s.extra += a.hen * HEN_EGGS;
    for (const t of s.tiles) if (t.kind === 'field' && t.pest > 0) t.pest = Math.max(0, t.pest - a.hen * HEN_PESTS);
  }
  if (a.bees && s.tiles.some((t) => t.plant && !t.withered && t.plant.growth < 1)) s.extra += a.bees * BEE_HONEY;
  s.bullockLeft = s.hungry < HUNGRY_AFTER ? a.bullock * BULLOCK_PLOUGHS : 0;
}

/** Seeds from the family seed bank go into this season's store (up to 4 of each crop that grows now). Returns what was taken. */
export function addBankSeeds(s: State, season: SeasonDef, bank: Record<string, number>): Record<string, number> {
  const took: Record<string, number> = {};
  for (const [id, n] of Object.entries(bank)) {
    if (!CROPS[id] || n <= 0 || !canSow(cropOf(id), season.kind)) continue;
    const k = Math.min(4, n);
    s.seeds[id] = (s.seeds[id] ?? 0) + k; took[id] = k;
  }
  return took;
}

function pestDay(s: State, season: SeasonDef) {
  for (const arrival of season.pests ?? []) {
    if (arrival.day !== s.day) continue;
    const growing = s.tiles.map((t, i) => i).filter((i) => plantAt(s, i));
    if (!growing.length) continue;
    // trap crops first, then the weakest plants, then by a fixed order so every phone agrees
    growing.sort((a, b) => Number(isTrap(s, b)) - Number(isTrap(s, a)) || plantAt(s, a)!.health - plantAt(s, b)!.health || ((a * 7919 + season.id) % 97) - ((b * 7919 + season.id) % 97));
    for (const i of growing.slice(0, arrival.count)) s.tiles[i].pest = Math.max(s.tiles[i].pest, PEST_START);
    s.events.push('pests');
  }
  const before = s.tiles.reduce((n, t) => n + (t.pest > 0 ? 1 : 0), 0);
  const add = new Array(s.tiles.length).fill(0);
  s.tiles.forEach((t, i) => {
    if (t.kind !== 'field' || t.pest <= 0) return;
    const p = plantAt(s, i);
    if (!p) { t.pest = Math.max(0, t.pest - 20); return; } // no plant: they move on
    const sameNext = side(s, i).filter((j) => plantAt(s, j)?.crop === p.crop).length;
    const trapNear = near(s, i).some((j) => isTrap(s, j));
    let grow = PEST_GROW * (1 + (1 - p.health)) * (sameNext >= 3 ? 1.3 : sameNext === 0 ? 0.7 : 1) * (trapNear && !cropOf(p.crop).trap ? 0.5 : 1);
    if (t.mulch > 0 || trapNear || cropOf(p.crop).trap) grow -= FRIENDS_EAT;
    if (t.perch || near(s, i).some((j) => s.tiles[j].perch)) grow -= PERCH_EAT;
    t.pest = clamp(t.pest + grow);
    if (t.pest > PEST_HARM_FROM) p.health -= Math.min(0.05, t.pest / 2000);
    if (t.pest > PEST_SPREAD_FROM) for (const j of side(s, i)) if (plantAt(s, j)?.crop === p.crop) add[j] += PEST_SPREAD;
  });
  add.forEach((v, j) => { if (v > 0) s.tiles[j].pest = clamp(s.tiles[j].pest + v); });
  const after = s.tiles.reduce((n, t) => n + (t.pest > 0 ? 1 : 0), 0);
  if (before > 0 && after === 0) s.events.push('pestsLeft');
}

/** Season over: everything in the store is sold at the mandi. Crops still in the field are lost. */
export function endSeason(s: State, season: SeasonDef): void {
  if (s.status === 'done') return;
  s.earned = Math.round(storeValue(s, season) + s.sold + s.extra);
  s.status = 'done';
}

// ------------------------------------------------------------------ scoring
/** Soil health of the whole farm, 0 to 1,000: its food and its life (water comes and goes with the weather, so it isn't counted). */
/** Today's mandi price of a crop, in ₹ a kg. */
export function priceOf(s: State, season: SeasonDef, crop: string, day = s.day): number {
  const f = season.festival;
  const fest = f && f.crop === crop && Math.abs(day - f.day) <= FESTIVAL_DAYS ? f.boost : 1;
  return Math.round(cropOf(crop).price * (season.prices?.[crop]?.[day - 1] ?? 1) * fest * (1 + s.trustBonus) * 10) / 10;
}
/** Keeps today's prices on the state (for goal progress and the screen). */
export function updatePrices(s: State, season: SeasonDef): void {
  for (const id of Object.keys(CROPS)) s.lastPrice[id] = priceOf(s, season, id);
}
/** Sets the village's trust before the season starts (better prices). */
export function setTrust(s: State, season: SeasonDef, trust: number): void { s.trustBonus = trustBonusOf(trust); updatePrices(s, season); }
/** What the store would fetch at the mandi today. */
export function storeValue(s: State, season: SeasonDef): number {
  return Object.entries(s.store).reduce((t, [id, kg]) => t + kg * priceOf(s, season, id), 0);
}
/** The village trust a farm has (0 to 100) turns into better prices: up to 10% more. */
export const trustBonusOf = (trust: number) => Math.min(0.1, Math.max(0, trust) / 1000);
export const TRUST_FOR_HELP = 10, FESTIVAL_DAYS = 2;

export function soilHealth(s: State): number {
  const f = fieldTiles(s);
  if (!f.length) return 0;
  const per = f.map(([t]) => t.food * 0.5 + t.life * 0.5);
  return Math.round((per.reduce((a, b) => a + b, 0) / f.length) * 10);
}

/** Average soil life over the fields (0 to 100). */
export function avgLife(s: State): number {
  const f = fieldTiles(s);
  return f.length ? Math.round(f.reduce((t, [x]) => t + x.life, 0) / f.length * 10) / 10 : 0;
}

export const harvestKg = (s: State, crop?: string) => Math.round(Object.entries(s.harvested).filter(([id]) => !crop || id === crop).reduce((t, [, kg]) => t + kg, 0) * 10) / 10;

/** ₹ so far: crops sold, what's in the store at today's base price (without the season's prices, which the goal can't see), milk and eggs. */
function earnedSoFar(s: State): number {
  return s.sold + s.extra + Object.entries(s.store).reduce((t, [id, kg]) => t + kg * (s.lastPrice[id] ?? cropOf(id).price), 0);
}

/** How far the goal is done, 0 → 1 (and past 1 for doing better). */
export function goalProgress(s: State, goal: Goal): number {
  switch (goal.type) {
    case 'harvest': return harvestKg(s, goal.crop) / goal.kg;
    case 'earn': {
      const value = s.status === 'done' ? s.earned : earnedSoFar(s);
      return value / goal.rupees;
    }
    case 'soil': return Math.min(soilHealth(s) / goal.soil, harvestKg(s) / goal.kg);
    case 'life': return Math.min(avgLife(s) / goal.life, harvestKg(s) / goal.kg);
    case 'count': return Math.min(s.counts[goal.what] / goal.n, harvestKg(s) / goal.kg);
    case 'clean': {
      const kg = harvestKg(s) / goal.kg;
      const pests = s.tiles.filter((t) => t.pest > 0).length;
      return pests <= goal.most ? kg : Math.min(0.99, kg);
    }
    case 'variety': {
      // enough kinds of crop first; then the kg count
      const kinds = Object.values(s.harvested).filter((kg) => kg > 0).length;
      const kg = harvestKg(s) / goal.kg;
      return kinds >= goal.crops ? kg : Math.min(0.99, kinds / goal.crops, kg);
    }
  }
}

export const goalMet = (s: State, goal: Goal) => goalProgress(s, goal) >= 1;

/**
 * Stars: 1 for the goal; 2 for the goal while keeping the soil about as
 * healthy as you found it; 3 for beating the goal by a third with the soil
 * kept too. Good farming, not only big harvests, earns stars.
 */
export function starsFor(s: State, season: SeasonDef): 0 | 1 | 2 | 3 {
  if (!goalMet(s, season.goal)) return 0;
  const soilKept = soilHealth(s) >= s.soilStart * SOIL_KEPT;
  if (!soilKept) return 1;
  return goalProgress(s, season.goal) >= 4 / 3 ? 3 : 2;
}

/** The season's score: the money earned plus soil health (counted twice, so soil matters). */
export function scoreFor(s: State): number {
  return Math.min(100_000, Math.round(s.earned + soilHealth(s) * 2));
}
