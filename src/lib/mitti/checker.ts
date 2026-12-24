/**
 * Mitti — the season checker. It plays a season the plain way (plough,
 * sow the best seed for each plot, water plots that are getting dry, harvest
 * what's ripe) with the same rules the player has, and says whether the
 * goal can be reached. The season maker uses it so every season can be won.
 */
import { CROPS, canSow, cropOf } from './crops';
import { act, canDo, DRY, endDay, fieldTiles, goalMet, harvestKg, newState, type SeasonDef, type State } from './sim';

export interface CheckResult { ok: boolean; state: State }

/** Which seed to put in the next empty plot: the one that earns most, keeping variety goals in mind. */
function pickSeed(s: State, season: SeasonDef): string | null {
  const have = Object.keys(s.seeds).filter((id) => s.seeds[id] > 0 && CROPS[id] && canSow(cropOf(id), season.kind));
  if (!have.length) return null;
  if (season.goal.type === 'variety') {
    const sown = new Set(s.tiles.filter((t) => t.plant).map((t) => t.plant!.crop));
    const fresh = have.find((id) => !sown.has(id) && !(s.harvested[id] > 0));
    if (fresh) return fresh;
  }
  const crop = season.goal.type === 'harvest' ? season.goal.crop : undefined;
  if (crop && have.includes(crop)) return crop;
  // earn: value per plot over the days left; harvest: kg per plot
  const daysLeft = season.days - s.day + 1;
  const score = (id: string) => {
    const c = cropOf(id);
    if (c.days > daysLeft - 1) return -1;
    return season.goal.type === 'earn' ? c.yieldKg * c.price : c.yieldKg;
  };
  const best = have.sort((a, b) => score(b) - score(a))[0];
  return score(best) < 0 ? null : best;
}

/** How many field plots touch a tile (a good place for a bird perch). */
function fieldsNear(s: State, i: number): number {
  const x = i % s.w, y = Math.floor(i / s.w);
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h && s.tiles[ny * s.w + nx].kind === 'field') n++; }
  return n;
}

/** One day of plain farming. */
export function plainDay(s: State, season: SeasonDef, careful = false): void {
  const fields = fieldTiles(s);
  // 0. on day one of a hot or thirsty season, dig a farm pond on spare grass
  if (s.day === 1 && (season.heat || season.well < 50) && !s.tiles.some((t) => t.kind === 'pond')) {
    const g = s.tiles.findIndex((t) => t.kind === 'grass');
    if (g >= 0) act(s, season, { type: 'dig', i: g });
  }
  // 0b. pests: make neem spray when they show up, put up bird perches
  if (s.tiles.some((t) => t.pest > 0) && s.stock.neem < 2) act(s, season, { type: 'makeNeem' });
  if (season.pests && s.tiles.filter((t) => t.perch).length < 2) {
    const spots = s.tiles.map((t, i) => i).filter((i) => s.tiles[i].kind === 'path' && !s.tiles[i].perch);
    const best = spots.sort((a, b) => fieldsNear(s, b) - fieldsNear(s, a))[0];
    if (best !== undefined) act(s, season, { type: 'perch', i: best });
  }
  for (const [t, i] of fields.filter(([t]) => t.pest > 30).sort((a, b) => b[0].pest - a[0].pest)) { if (s.work <= 0 || s.stock.neem <= 0) break; act(s, season, { type: 'neem', i }); }
  // 0c. feed the cow, bullocks and goats every other day (fed animals give dung, milk and pull the plough)
  if (s.hungry >= 1 && !s.fedToday) act(s, season, { type: 'feed' });
  // 1. harvest what's ripe
  for (const [, i] of fields) if (canDo(s, season, { type: 'harvest', i }).ok) act(s, season, { type: 'harvest', i });
  // 2. water the driest growing plots
  const thirsty = fields.filter(([t]) => t.plant && t.plant.health > 0 && t.plant.growth < 1 && t.water < DRY + 12).sort((a, b) => a[0].water - b[0].water);
  for (const [, i] of thirsty) { if (s.work <= 0) break; act(s, season, { type: 'water', i }); }
  // 3. plough and sow empty plots (not more than the well can water in a dry season)
  let growing = fields.filter(([t]) => t.plant && !t.withered && t.plant.growth < 1).length;
  const rainLeft = season.rain.slice(s.day - 1).reduce((a, b) => a + b, 0);
  for (const [t, i] of fields) {
    if (s.work <= 0) break;
    if (careful && rainLeft < 40 && s.well + s.pond + (season.days - s.day) * 0.8 < (growing + 1) * 16) break;
    if (t.plant && !t.withered) continue;
    const seed = pickSeed(s, season);
    if (!seed) break;
    if (!t.tilled || t.withered) { if (!act(s, season, { type: 'plough', i })) continue; }
    if (s.work > 0 && act(s, season, { type: 'sow', i, crop: seed })) growing++;
  }
  // 4. drip lines on growing plots, bunds in the monsoon
  for (const [t, i] of fields) { if (s.work <= 0 || s.stock.drip <= 0) break; if (t.plant && !t.drip) act(s, season, { type: 'drip', i }); }
  if (season.kind === 'kharif') for (const [t, i] of fields) { if (s.work < 3) break; if (t.plant && !t.bund) act(s, season, { type: 'bund', i }); }
  // 5. care for the soil with what's left: compost hungry plots, mulch growing ones, brew and use jeevamrut
  for (const [t, i] of fields.filter(([t]) => t.food < 45).sort((a, b) => a[0].food - b[0].food)) { if (s.work <= 0 || s.stock.compost <= 0) break; if (t.plant) act(s, season, { type: 'compost', i }); }
  for (const [t, i] of fields) { if (s.work <= 0 || s.stock.mulch <= 0) break; if (t.plant && t.mulch < 20) act(s, season, { type: 'mulch', i }); }
  if (s.stock.dung > 0 && s.work >= 2) act(s, season, { type: 'brew' });
  for (const [t, i] of fields.filter(([t]) => t.water >= 20).sort((a, b) => a[0].life - b[0].life)) { if (s.work <= 0 || s.stock.jeevamrut <= 0) break; act(s, season, { type: 'jeevamrut', i }); }
}

/** Plays the whole season one way: plain (sow every plot), or careful (in a dry season, sow only what the well can water). */
export function playOnce(season: SeasonDef, careful: boolean): State {
  const s = newState(season);
  while (s.status === 'playing') { plainDay(s, season, careful); s.events.length = 0; endDay(s, season); }
  return s;
}

/** Plays the season both ways; it can be won if either way wins. The state is the way that won (or harvested most). */
export function check(season: SeasonDef): CheckResult {
  const a = playOnce(season, false);
  if (goalMet(a, season.goal)) return { ok: true, state: a };
  const b = playOnce(season, true);
  if (goalMet(b, season.goal)) return { ok: true, state: b };
  return { ok: false, state: harvestKg(b) > harvestKg(a) ? b : a };
}

/** The better of the two ways, for sizing a new season's goal. */
export function bestPlay(season: SeasonDef): State {
  const a = playOnce(season, false), b = playOnce(season, true);
  return harvestKg(b) > harvestKg(a) * 1.05 ? b : a;
}
