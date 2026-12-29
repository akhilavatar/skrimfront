/**
 * Kheti Duniya — your plot: 24 small beds you prepare, sow, water, weed and
 * harvest by hand. Pure rules (no drawing), so the tests use exactly what the
 * world uses.
 *
 * Time: crops grow with real time. A world day is 4 real hours, so a crop of
 * 24 world days ripens in about 4 real days. When you come back after a long
 * time, the farm catches up for at most 3 real days (18 world days) and the
 * rest is skipped, so nothing is lost while you are away. A thirsty plant
 * stops growing and gets a little weaker, but never dies.
 */
import { CROPS, cropOf } from './crops';

export const WORLD_DAY_MS = 4 * 60 * 60 * 1000;
export const CATCH_UP_DAYS = 18;
export const BEDS = 24;

export interface Plant {
  crop: string;
  /** 0 just sown, 1 ripe */
  growth: number;
  /** 0.4 to 1 */
  health: number;
  thirsty: boolean;
  /** sown outside its season (round 3): grows slower and weaker */
  offSeason?: boolean;
  /** seed treated with beejamrut before sowing: stands a dry spell better (rounds 6 and 7) */
  treated?: boolean;
  /** a pulse grown in rows in the same bed (intercropping, round 6) */
  partner?: string;
}

export interface Bed {
  tilled: boolean;
  /** soil water 0 to 100 */
  water: number;
  /** plant food in the soil 0 to 100 */
  food: number;
  /** soil life (earthworms, tiny life) 0 to 100 (round 7) */
  life: number;
  /** weeds 0 to 1 */
  weeds: number;
  mulch: boolean;
  /** a mud bund around the bed holds rain in (round 7) */
  bund?: boolean;
  /** a drip line waters the bed a little every day, with no work and less water (round 7) */
  drip?: boolean;
  /** pests on the plant 0 to 1 (round 7) */
  pests?: number;
  plant: Plant | null;
  /** the crop harvested here last time (for rotation) */
  last?: string;
}

export interface Farm {
  /** world days lived so far */
  day: number;
  /** real time (ms) up to which the farm has grown */
  tick: number;
  beds: Bed[];
  /** seed packets by crop */
  seeds: Record<string, number>;
  /** harvest in the store room, kg by crop */
  store: Record<string, number>;
  /** things you have done at least once (for the diary and lessons) */
  firsts: string[];
  /** soil care, water, pests and animals (round 7); missing in the try-it beds */
  care?: Care;
}

/** Round 7: what you make and keep for the soil, the water you have, and the animals. */
export interface Care {
  /** play money from the mandi (₹, never real money) */
  rupees: number;
  /** crop waste from harvests (for mulch, compost and fodder) */
  stalks: number;
  /** cow and goat dung (for compost, jeevamrut and beejamrut) */
  dung: number;
  /** compost ready to spread */
  compost: number;
  /** the compost pit: what is in it and how many world days it has been rotting */
  pit: { fill: number; days: number };
  /** the jeevamrut drum: world days fermenting (0 = empty), and doses ready */
  brew: { days: number; doses: number };
  /** doses of neem spray */
  neem: number;
  /** seed packets treated with beejamrut, used first when you sow */
  treated: number;
  /** the farm pond, 0 to 100 */
  pond: number;
  /** buckets taken from the well on the current world day */
  well: { day: number; used: number };
  /** bird perches put up at the plot (0 to 3) */
  perches: number;
  animals: { cow: boolean; goats: boolean; hens: boolean; bees: boolean };
  /** the cow went without fodder on the last world day */
  hungry?: boolean;
  /** the world day neem leaves were last picked */
  neemDay: number;
}

export const WELL_BUCKETS = 30;
export const PIT_DAYS = 8;
export const BREW_DAYS = 3;
export const DRIP_PRICE = 150;
export const PERCH_PRICE = 40;
export const MAX_PERCHES = 3;

export const newCare = (): Care => ({ rupees: 100, stalks: 4, dung: 0, compost: 0, pit: { fill: 0, days: 0 }, brew: { days: 0, doses: 0 }, neem: 0, treated: 0, pond: 40, well: { day: 0, used: 0 }, perches: 0, animals: { cow: false, goats: false, hens: false, bees: false }, neemDay: -1 });

export function normalizeCare(raw: unknown): Care {
  const c = newCare();
  if (!raw || typeof raw !== 'object') return c;
  const r = raw as Partial<Care>;
  const n = (v: unknown, d: number, hi = 1e7) => clamp(num(v, d), 0, hi);
  const a = (r.animals ?? {}) as Partial<Care['animals']>;
  return {
    rupees: Math.round(n(r.rupees, 100)), stalks: n(r.stalks, 4, 999), dung: n(r.dung, 0, 999), compost: n(r.compost, 0, 999),
    pit: { fill: n(r.pit?.fill, 0, 99), days: n(r.pit?.days, 0, PIT_DAYS) }, brew: { days: n(r.brew?.days, 0, BREW_DAYS), doses: n(r.brew?.doses, 0, 99) },
    neem: n(r.neem, 0, 99), treated: n(r.treated, 0, 99), pond: n(r.pond, 40, 100), well: { day: num(r.well?.day, 0), used: n(r.well?.used, 0, WELL_BUCKETS) },
    perches: n(r.perches, 0, MAX_PERCHES), animals: { cow: !!a.cow, goats: !!a.goats, hens: !!a.hens, bees: !!a.bees }, hungry: !!r.hungry, neemDay: num(r.neemDay, -1),
  };
}

export const newBed = (): Bed => ({ tilled: false, water: 35, food: 60, life: 40, weeds: 0.1, mulch: false, plant: null });

/** Seeds Dadi gives you to start: a mix that suits every season. */
export const START_SEEDS: Record<string, number> = { jowar: 6, bajra: 6, ragi: 4, tur: 4, moong: 4, groundnut: 4, wheat: 4, chana: 4, genda: 4 };

export function newFarm(now = Date.now()): Farm {
  return { day: 0, tick: now, beds: Array.from({ length: BEDS }, newBed), seeds: { ...START_SEEDS }, store: {}, firsts: [], care: newCare() };
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Any saved bed (or nothing) -> a complete bed. */
export function normalizeBed(raw: unknown): Bed {
  const b = raw as Partial<Bed> | null;
    if (!b || typeof b !== 'object') return newBed();
    const p = b.plant && typeof b.plant === 'object' && CROPS[(b.plant as Plant).crop] ? b.plant as Plant : null;
    return {
      tilled: !!b.tilled, water: clamp(num(b.water, 35), 0, 100), food: clamp(num(b.food, 60), 0, 100), life: clamp(num(b.life, 40), 0, 100),
      weeds: clamp(num(b.weeds, 0), 0, 1), mulch: !!b.mulch, bund: !!b.bund, drip: !!b.drip, pests: clamp(num(b.pests, 0), 0, 1),
      plant: p ? { crop: p.crop, growth: clamp(num(p.growth, 0), 0, 1), health: clamp(num(p.health, 1), 0.4, 1), thirsty: !!p.thirsty, offSeason: !!p.offSeason, treated: !!p.treated, ...(typeof p.partner === 'string' && CROPS[p.partner] ? { partner: p.partner } : {}) } : null,
      last: typeof b.last === 'string' && CROPS[b.last] ? b.last : undefined,
    };
}

/** Any saved farm (or nothing) -> a complete farm. */
export function normalizeFarm(raw: unknown, now = Date.now()): Farm {
  const f = newFarm(now);
  if (!raw || typeof raw !== 'object') return f;
  const r = raw as Partial<Farm>;
  const counts = (o: unknown) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o as Record<string, unknown> : {}).filter(([k, v]) => CROPS[k] && typeof v === 'number' && v > 0).map(([k, v]) => [k, Math.round((v as number) * 10) / 10]));
  return {
    day: num(r.day, 0),
    tick: clamp(num(r.tick, now), 0, now),
    beds: Array.from({ length: BEDS }, (_, i) => normalizeBed(Array.isArray(r.beds) ? r.beds[i] : null)),
    seeds: counts(r.seeds),
    store: counts(r.store),
    firsts: Array.isArray(r.firsts) ? r.firsts.filter((x): x is string => typeof x === 'string').slice(0, 200) : [],
    care: normalizeCare(r.care),
  };
}

export interface Result { ok: boolean; key: string; vars?: Record<string, string | number>; first?: string }

const first = (f: Farm, id: string): string | undefined => { if (f.firsts.includes(id)) return undefined; f.firsts.push(id); return id; };

export type Tool = 'till' | 'sow' | 'water' | 'weed' | 'harvest' | 'mulch' | 'compost' | 'jeevamrut' | 'neem' | 'bund' | 'drip';

/** Prepare a bed: loosen the soil and pull the weeds. */
export function till(f: Farm, i: number): Result {
  const b = f.beds[i];
  if (b.plant) return { ok: false, key: 'r_hasPlant' };
  if (b.tilled && b.weeds < 0.1) return { ok: false, key: 'r_alreadyTilled' };
  b.tilled = true; b.weeds = 0;
  return { ok: true, key: 'r_tilled', first: first(f, 'till') };
}

/** Sow one seed packet in a prepared (or mulched) bed. `offSeason` comes from the calendar (round 3). */
export function sow(f: Farm, i: number, crop: string, offSeason = false, treated = false): Result {
  const b = f.beds[i];
  if (!CROPS[crop]) return { ok: false, key: 'r_noSeed' };
  if (b.plant) return { ok: false, key: 'r_hasPlant' };
  if (!b.tilled && !b.mulch) return { ok: false, key: 'r_tillFirst' };
  if ((f.seeds[crop] ?? 0) < 1) return { ok: false, key: 'r_noSeed' };
  f.seeds[crop] -= 1;
  if (f.seeds[crop] <= 0) delete f.seeds[crop];
  if (f.care && f.care.treated >= 1) { f.care.treated -= 1; treated = true; }
  b.plant = { crop, growth: 0, health: 1, thirsty: false, offSeason, treated };
  return { ok: true, key: 'r_sown', vars: { crop: cropOf(crop).name }, first: first(f, 'sow') };
}

/** Water a bed with a bucket from the well. */
export function water(f: Farm, i: number): Result {
  const b = f.beds[i];
  if (b.water >= 90) return { ok: false, key: 'r_wetEnough' };
  let fromPond: string | undefined, usedPond = false;
  if (f.care) {
    const c = f.care;
    if (c.pond >= 10) { c.pond -= 10; usedPond = true; fromPond = first(f, 'pond'); }
    else {
      if (c.well.day !== f.day) c.well = { day: f.day, used: 0 };
      if (c.well.used >= WELL_BUCKETS) return { ok: false, key: 'r_wellLow' };
      c.well.used += 1;
    }
  }
  b.water = clamp(b.water + 50, 0, 100);
  if (b.plant) b.plant.thirsty = false;
  const firstWater = first(f, 'water');
  return { ok: true, key: usedPond ? 'r_wateredPond' : 'r_watered', first: firstWater ?? fromPond };
}

/** Pull the weeds by hand. */
export function weed(f: Farm, i: number): Result {
  const b = f.beds[i];
  if (b.weeds < 0.1) return { ok: false, key: 'r_noWeeds' };
  b.weeds = 0;
  return { ok: true, key: 'r_weeded', first: first(f, 'weed') };
}

/** How much a ripe plant gives, in kg (a bed is small: a quarter of a field plot). */
export function harvestKg(f: Farm, i: number): number {
  const b = f.beds[i], p = b.plant;
  if (!p) return 0;
  const c = cropOf(p.crop);
  let k = (c.yieldKg / 4) * p.health;
  if (b.last && b.last === p.crop) k *= 0.85;          // the same crop again: a little less
  if (b.last && CROPS[b.last]?.pulse && !c.pulse) k *= 1.1; // grain after a pulse: a little more
  return Math.round(k * 10) / 10;
}

/** Bring in a ripe crop: grain to the store, and two seed packets saved for next time. */
export function harvest(f: Farm, i: number): Result {
  const b = f.beds[i], p = b.plant;
  if (!p) return { ok: false, key: 'r_nothing' };
  if (p.growth < 1) return { ok: false, key: 'r_notRipe', vars: { pct: Math.round(p.growth * 100) } };
  const kg = harvestKg(f, i);
  f.store[p.crop] = Math.round(((f.store[p.crop] ?? 0) + kg) * 10) / 10;
  f.seeds[p.crop] = (f.seeds[p.crop] ?? 0) + 2;
  b.last = p.crop; b.plant = null; b.tilled = false; b.pests = 0;
  if (f.care) f.care.stalks = Math.min(999, f.care.stalks + 2);
  return { ok: true, key: 'r_harvested', vars: { kg, crop: cropOf(p.crop).name }, first: first(f, 'harvest') };
}

export function applyTool(f: Farm, tool: Tool, i: number, crop?: string, offSeason = false): Result {
  switch (tool) {
    case 'till': return till(f, i);
    case 'sow': return crop ? sow(f, i, crop, offSeason) : { ok: false, key: 'r_pickSeed' };
    case 'water': return water(f, i);
    case 'weed': return weed(f, i);
    case 'harvest': return harvest(f, i);
    default: return careTool(f, tool, i);
  }
}

/** Round 7: the soil, water and pest jobs on a bed. */
function careTool(f: Farm, tool: Tool, i: number): Result {
  const b = f.beds[i], c = f.care;
  if (!c) return { ok: false, key: 'r_nothing' };
  switch (tool) {
    case 'mulch':
      if (b.mulch) return { ok: false, key: 'r_hasMulch' };
      if (c.stalks < 1) return { ok: false, key: 'r_noStalks' };
      c.stalks -= 1; b.mulch = true; b.weeds = Math.min(b.weeds, 0.1);
      return { ok: true, key: 'r_mulched', first: first(f, 'mulch') };
    case 'compost':
      if (c.compost < 1) return { ok: false, key: 'r_noCompost' };
      c.compost -= 1; b.food = clamp(b.food + 30, 0, 100); b.life = clamp(b.life + 10, 0, 100);
      return { ok: true, key: 'r_composted', first: first(f, 'compost') };
    case 'jeevamrut':
      if (c.brew.doses < 1) return { ok: false, key: 'r_noJeevamrut' };
      c.brew.doses -= 1; b.life = clamp(b.life + (b.water >= 30 ? 25 : 10), 0, 100);
      return { ok: true, key: b.water >= 30 ? 'r_jeevamrut' : 'r_jeevamrutDry', first: first(f, 'jeevamrut') };
    case 'neem':
      if (!b.plant) return { ok: false, key: 'r_nothing' };
      if (c.neem < 1) return { ok: false, key: 'r_noNeem' };
      c.neem -= 1; b.pests = clamp((b.pests ?? 0) - 0.6, 0, 1);
      return { ok: true, key: 'r_neem', first: first(f, 'neem') };
    case 'bund':
      if (b.bund) return { ok: false, key: 'r_hasBund' };
      b.bund = true;
      return { ok: true, key: 'r_bund', first: first(f, 'bund') };
    case 'drip':
      if (b.drip) return { ok: false, key: 'r_hasDrip' };
      if (c.rupees < DRIP_PRICE) return { ok: false, key: 'r_noMoney', vars: { n: DRIP_PRICE } };
      c.rupees -= DRIP_PRICE; b.drip = true;
      return { ok: true, key: 'r_drip', first: first(f, 'drip') };
    default: return { ok: false, key: 'r_nothing' };
  }
}

/** The weather of one world day (round 3 fills it from the calendar). */
export interface DayWeather { rain: number; heat: boolean }
export const NO_WEATHER: DayWeather = { rain: 0, heat: false };

/** One world day passes on the farm. */
export function advanceDay(f: Farm, wx: DayWeather = NO_WEATHER): void {
  f.day += 1;
  const care = f.care;
  if (care) careDay(care, wx);
  const trap = f.beds.some((b) => b.plant?.crop === 'genda' || b.plant?.partner === 'genda');
  for (const b of f.beds) {
    if (b.drip) b.water = clamp(b.water + 10, 0, 100);
    // soil life: fed by mulch, starved on bare dug soil; living soil holds water and feeds plants
    b.life = clamp(b.life + (b.mulch ? 0.6 : 0) - (b.tilled && !b.mulch && !b.plant ? 0.3 : 0.05), 0, 100);
    if (b.life > 60) b.food = clamp(b.food + 0.5, 0, 100);
    if (care && b.plant) {
      const ill = b.plant.health < 0.7 ? 0.03 : 0;
      const keep = care.perches * 0.01 + (care.animals.hens ? 0.02 : 0) + (trap && b.plant.crop !== 'genda' ? 0.015 : 0) + (b.life > 60 ? 0.01 : 0) + (b.plant.partner ? 0.01 : 0);
      b.pests = clamp((b.pests ?? 0) + 0.03 + ill - keep, 0, 1);
    } else if (!b.plant) b.pests = 0;
    // the sun takes water; mulch keeps half of it in; rain fills the bed (a bund keeps more)
    const dry = (wx.heat ? 7 : 4) * (b.mulch ? 0.5 : 1) * (b.life > 60 ? 0.85 : 1);
    b.water = clamp(b.water - dry + wx.rain * (b.bund ? 45 : 30), 0, 100);
    // weeds come back, more on bare soil
    b.weeds = clamp(b.weeds + (b.mulch ? 0.02 : 0.05), 0, 1);
    const p = b.plant;
    if (!p) continue;
    const c = cropOf(p.crop);
    const need = c.water * 2.2;
    if (b.water + 0.001 < need && !(c.wet && b.water > 0)) {
      p.thirsty = true;
      p.health = clamp(p.health - (p.treated ? 0.01 : 0.02), 0.4, 1);
      continue;
    }
    p.thirsty = false;
    b.water = clamp(b.water - need, 0, 100);
    b.food = clamp(b.food - c.feed * 2 + (p.partner && CROPS[p.partner]?.pulse ? 1 : 0), 0, 100);
    let speed = 1;
    if (b.weeds > 0.5) { speed *= 0.7; p.health = clamp(p.health - 0.015, 0.4, 1); }
    if (b.food < 20) speed *= 0.75;
    if (p.offSeason) { speed *= 0.6; p.health = clamp(p.health - 0.01, 0.4, 1); }
    if ((b.pests ?? 0) > 0.4) p.health = clamp(p.health - (p.partner ? 0.012 : 0.02), 0.4, 1);
    if (wx.heat && !b.mulch) p.health = clamp(p.health - 0.01, 0.4, 1);
    if (b.water > 95 && !c.wet && wx.rain > 0.8) p.health = clamp(p.health - 0.01, 0.4, 1); // waterlogged roots
    if (care?.animals.bees && (c.pulse || c.trap || ['mustard', 'til', 'cotton', 'sunflower'].includes(c.id))) speed *= 1.08; // bees help flowers set seed
    p.growth = clamp(p.growth + speed / c.days, 0, 1);
  }
}

/** Round 7: one world day of the pond, the compost pit, the jeevamrut drum and the animals. */
function careDay(c: Care, wx: DayWeather): void {
  c.pond = clamp(c.pond + wx.rain * 20 - (wx.heat ? 1.5 : 0.5), 0, 100);
  if (c.pit.fill > 0) { c.pit.days += 1; if (c.pit.days >= PIT_DAYS) { c.compost += c.pit.fill; c.pit = { fill: 0, days: 0 }; } }
  if (c.brew.days > 0) { c.brew.days += 1; if (c.brew.days > BREW_DAYS) { c.brew = { days: 0, doses: c.brew.doses + 4 }; } }
  if (c.animals.cow) { if (c.stalks >= 1) { c.stalks -= 1; c.dung += 2; c.hungry = false; } else c.hungry = true; }
  if (c.animals.goats) c.dung += 0.5;
  c.dung = Math.min(c.dung, 99);
}

/**
 * Grow the farm up to `now`: one advanceDay per full world day, at most
 * CATCH_UP_DAYS of them; time beyond that is skipped. Returns the days grown.
 */
export function catchUp(f: Farm, now: number, weatherOf: (day: number, at: number) => DayWeather = () => NO_WEATHER, each?: (wx: DayWeather) => void): number {
  const due = Math.floor((now - f.tick) / WORLD_DAY_MS);
  if (due <= 0) return 0;
  const grow = Math.min(due, CATCH_UP_DAYS);
  const skipStart = f.tick + (due - grow) * WORLD_DAY_MS;
  for (let k = 0; k < grow; k++) {
    const at = skipStart + (k + 1) * WORLD_DAY_MS;
    const wx = weatherOf(f.day + 1, at);
    advanceDay(f, wx);
    each?.(wx);
  }
  f.tick += due * WORLD_DAY_MS;
  return grow;
}

/** How long until the next world day, in ms. */
export const untilNextDay = (f: Farm, now: number) => Math.max(0, f.tick + WORLD_DAY_MS - now);
