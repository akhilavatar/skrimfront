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
import { canSow, cropOf, type SeasonKind } from './crops';

export type TileKind = 'field' | 'path' | 'house' | 'well' | 'tree' | 'grass';

export interface Plant {
  crop: string;
  /** 0 → 1 (ripe at 1) */
  growth: number;
  /** 0 → 1; 0 = withered */
  health: number;
  /** days it has stood ripe (it spoils if left too long) */
  ripeDays: number;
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
}

export type Goal =
  | { type: 'harvest'; kg: number; crop?: string }
  | { type: 'earn'; rupees: number }
  | { type: 'variety'; crops: number; kg: number };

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
  /** the well's water at the start (0 to 100) */
  well: number;
}

export type Action =
  | { type: 'plough'; i: number }
  | { type: 'sow'; i: number; crop: string }
  | { type: 'water'; i: number }
  | { type: 'harvest'; i: number };

export type GameEvent = 'plough' | 'sow' | 'water' | 'harvest' | 'rain' | 'wither' | 'ripe' | 'day' | 'tired' | 'nope';

export interface State {
  day: number;
  w: number;
  h: number;
  tiles: Tile[];
  well: number;
  /** work left today */
  work: number;
  seeds: Record<string, number>;
  /** kg harvested, per crop */
  store: Record<string, number>;
  /** ₹ from selling the harvest (set when the season ends) */
  earned: number;
  status: 'playing' | 'done';
  /** soil health when the season began (0 to 1,000) */
  soilStart: number;
  /** what happened since the screen last looked (sounds, effects) */
  events: GameEvent[];
}

// ------------------------------------------------------------------ rules
export const WORK_PER_DAY = 10;
/** cost in work */
export const COST: Record<Action['type'], number> = { plough: 1, sow: 1, water: 1, harvest: 1 };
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
    const kind: TileKind = ch === 'F' ? 'field' : ch === 'H' ? 'house' : ch === 'W' ? 'well' : ch === 'T' ? 'tree' : ch === 'G' ? 'grass' : 'path';
    tiles.push({ kind, tilled: false, water: season.start.water, food: season.start.food, life: season.start.life, plant: null, withered: false });
  }
  const s: State = { day: 1, w, h, tiles, well: season.well, work: WORK_PER_DAY, seeds: { ...season.seeds }, store: {}, earned: 0, status: 'playing', soilStart: 0, events: [] };
  s.soilStart = soilHealth(s);
  return s;
}

export const fieldTiles = (s: State) => s.tiles.map((t, i) => [t, i] as const).filter(([t]) => t.kind === 'field');

/** Whether the action can be done now, and why not. */
export function canDo(s: State, season: SeasonDef, a: Action): { ok: boolean; why?: string } {
  if (s.status !== 'playing') return { ok: false, why: 'seasonOver' };
  const t = s.tiles[a.i];
  if (!t || t.kind !== 'field') return { ok: false, why: 'notField' };
  if (s.work < COST[a.type]) return { ok: false, why: 'noWork' };
  switch (a.type) {
    case 'plough': return t.plant && !t.withered ? { ok: false, why: 'hasCrop' } : t.tilled && !t.withered ? { ok: false, why: 'ploughed' } : { ok: true };
    case 'sow': {
      if (!t.tilled || t.withered) return { ok: false, why: 'ploughFirst' };
      if (t.plant) return { ok: false, why: 'hasCrop' };
      if ((s.seeds[a.crop] ?? 0) <= 0) return { ok: false, why: 'noSeed' };
      if (!canSow(cropOf(a.crop), season.kind)) return { ok: false, why: 'wrongSeason' };
      return { ok: true };
    }
    case 'water': return s.well < WELL_USE ? { ok: false, why: 'wellDry' } : t.water >= 95 ? { ok: false, why: 'wet' } : { ok: true };
    case 'harvest': return t.plant && t.plant.growth >= 1 && t.plant.health > 0 ? { ok: true } : { ok: false, why: 'notRipe' };
  }
}

/** Does an action now. Returns false (and an event saying why) when it can't be done. */
export function act(s: State, season: SeasonDef, a: Action): boolean {
  const can = canDo(s, season, a);
  if (!can.ok) { s.events.push(can.why === 'noWork' ? 'tired' : 'nope'); return false; }
  const t = s.tiles[a.i];
  s.work -= COST[a.type];
  switch (a.type) {
    case 'plough':
      // ploughing turns the soil: it clears weeds and dead plants, but disturbs soil life a little
      t.tilled = true; t.withered = false; t.plant = null; t.life = clamp(t.life - 2);
      s.events.push('plough');
      break;
    case 'sow':
      s.seeds[a.crop] -= 1;
      t.plant = { crop: a.crop, growth: 0, health: 1, ripeDays: 0 };
      s.events.push('sow');
      break;
    case 'water':
      t.water = clamp(t.water + WATER_ADD); s.well = clamp(s.well - WELL_USE);
      s.events.push('water');
      break;
    case 'harvest': {
      const p = t.plant!;
      const c = cropOf(p.crop);
      const kg = Math.round(c.yieldKg * p.health * 10) / 10;
      s.store[p.crop] = Math.round(((s.store[p.crop] ?? 0) + kg) * 10) / 10;
      t.plant = null; t.tilled = false; // roots and stubble stay and feed the soil; plough again to sow
      t.food = clamp(t.food + 2);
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
  if (rain > 0) s.events.push('rain');
  s.well = clamp(s.well + rain * 0.35 + WELL_SEEP);
  for (const t of s.tiles) {
    if (t.kind !== 'field') continue;
    t.water = clamp(t.water - EVAPORATION[season.kind] + rain);
    if (t.plant && t.plant.health > 0) {
      const p = t.plant, c = cropOf(p.crop);
      t.water = clamp(t.water - c.water);
      t.food = clamp(t.food - c.feed);
      if (p.growth < 1) {
        let g = 1 / c.days;
        if (t.water < DRY) { g *= 0.4; p.health -= t.water < PARCHED ? 0.15 : 0.06; }
        else if (t.water > SOGGY) { p.health -= 0.03; }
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
    } else if (t.tilled) {
      t.life = clamp(t.life - 0.15); // bare soil bakes in the sun
    } else {
      // resting land slowly comes back
      t.life = clamp(t.life + 0.05); t.food = clamp(t.food + 0.1);
    }
  }
  s.events.push('day');
  if (s.day >= season.days) { endSeason(s); return; }
  s.day += 1;
  s.work = WORK_PER_DAY;
}

/** Season over: everything in the store is sold at the mandi. Crops still in the field are lost. */
export function endSeason(s: State): void {
  if (s.status === 'done') return;
  s.earned = Math.round(Object.entries(s.store).reduce((t, [id, kg]) => t + kg * cropOf(id).price, 0));
  s.status = 'done';
}

// ------------------------------------------------------------------ scoring
/** Soil health of the whole farm, 0 to 1,000: its food and its life (water comes and goes with the weather, so it isn't counted). */
export function soilHealth(s: State): number {
  const f = fieldTiles(s);
  if (!f.length) return 0;
  const per = f.map(([t]) => t.food * 0.5 + t.life * 0.5);
  return Math.round((per.reduce((a, b) => a + b, 0) / f.length) * 10);
}

export const harvestKg = (s: State, crop?: string) => Math.round(Object.entries(s.store).filter(([id]) => !crop || id === crop).reduce((t, [, kg]) => t + kg, 0) * 10) / 10;

/** How far the goal is done, 0 → 1 (and past 1 for doing better). */
export function goalProgress(s: State, goal: Goal): number {
  switch (goal.type) {
    case 'harvest': return harvestKg(s, goal.crop) / goal.kg;
    case 'earn': {
      const value = s.status === 'done' ? s.earned : Object.entries(s.store).reduce((t, [id, kg]) => t + kg * cropOf(id).price, 0);
      return value / goal.rupees;
    }
    case 'variety': {
      // enough kinds of crop first; then the kg count
      const kinds = Object.values(s.store).filter((kg) => kg > 0).length;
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
