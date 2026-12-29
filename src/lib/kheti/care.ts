/**
 * Kheti Duniya — round 7: jobs away from the beds. Pick neem leaves and make
 * neem spray, ferment jeevamrut in the drum, fill the compost pit, treat seed
 * with beejamrut, look after the cow, goats, hens and bees, put up bird
 * perches, and sell at the mandi for play money (₹, never real money).
 * Pure rules; the beds' own jobs are in farm.ts.
 */
import { CROPS, cropOf } from './crops';
import { BREW_DAYS, MAX_PERCHES, PERCH_PRICE, type Care, type Farm, type Result } from './farm';

const care = (f: Farm): Care => f.care!;
const mark = (f: Farm, id: string): string | undefined => { if (f.firsts.includes(id)) return undefined; f.firsts.push(id); return id; };

/** Neem leaves from the village tree: 3 doses of spray, once a world day. */
export function makeNeem(f: Farm): Result {
  const c = care(f);
  if (c.neemDay === f.day) return { ok: false, key: 'c_neemTomorrow' };
  c.neemDay = f.day; c.neem = Math.min(99, c.neem + 3);
  return { ok: true, key: 'c_neemMade', first: mark(f, 'makeNeem') };
}

/** Jeevamrut: dung in the drum with jaggery, pulse flour and a handful of soil; ready in 3 world days, 4 doses. */
export function brewJeevamrut(f: Farm): Result {
  const c = care(f);
  if (c.brew.days > 0) return { ok: false, key: 'c_brewing', vars: { n: BREW_DAYS - c.brew.days + 1 } };
  if (c.dung < 2) return { ok: false, key: 'c_needDung', vars: { n: 2 } };
  c.dung -= 2; c.brew.days = 1;
  return { ok: true, key: 'c_brewStarted', first: mark(f, 'brew') };
}

/** Everything in the store of stalks and dung goes into the compost pit (keeping 2 stalks of fodder if you have a cow). */
export function fillPit(f: Farm): Result {
  const c = care(f);
  if (c.pit.fill > 0) return { ok: false, key: 'c_pitBusy' };
  const keep = c.animals.cow ? 2 : 0;
  const stalks = Math.max(0, Math.floor(c.stalks - keep)), dung = Math.floor(c.dung);
  if (stalks + dung < 2) return { ok: false, key: 'c_pitNeed' };
  c.stalks -= stalks; c.dung -= dung;
  c.pit = { fill: Math.min(99, Math.ceil((stalks + dung) / 2)), days: 0 };
  return { ok: true, key: 'c_pitFilled', vars: { n: c.pit.fill } };
}

/** Beejamrut seed treatment: 1 dung treats the next 4 seed packets you sow. */
export function treatSeeds(f: Farm): Result {
  const c = care(f);
  if (c.dung < 1) return { ok: false, key: 'c_needDung', vars: { n: 1 } };
  c.dung -= 1; c.treated = Math.min(99, c.treated + 4);
  return { ok: true, key: 'c_treated', first: mark(f, 'beejamrut') };
}

export type AnimalId = 'cow' | 'goats' | 'hens' | 'bees';
/** An animal joins the farm (Dr Iqbal and Bhola help). */
export function adopt(f: Farm, a: AnimalId): Result {
  const c = care(f);
  if (c.animals[a]) return { ok: false, key: 'c_haveAnimal' };
  c.animals[a] = true;
  return { ok: true, key: `c_adopt_${a}`, first: mark(f, a) };
}

export function putPerch(f: Farm): Result {
  const c = care(f);
  if (c.perches >= MAX_PERCHES) return { ok: false, key: 'c_perchesFull' };
  if (c.rupees < PERCH_PRICE) return { ok: false, key: 'r_noMoney', vars: { n: PERCH_PRICE } };
  c.rupees -= PERCH_PRICE; c.perches += 1;
  return { ok: true, key: 'c_perch', first: mark(f, 'perch') };
}

function hash(n: number): number {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** Today's mandi price for a crop, ₹ per kg (play money): its usual price give or take 15%, the same for everyone that world day. */
export function priceOf(crop: string, slot: number): number {
  let h = 0; for (const ch of crop) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.max(1, Math.round(cropOf(crop).price * (0.85 + 0.3 * hash(slot * 977 + h))));
}

/** Sell some of the store at today's price. */
export function sell(f: Farm, crop: string, kg: number, slot: number): Result {
  const have = f.store[crop] ?? 0;
  const k = Math.round(Math.min(have, kg) * 10) / 10;
  if (!CROPS[crop] || k <= 0) return { ok: false, key: 'c_nothingToSell' };
  const got = Math.round(k * priceOf(crop, slot));
  f.store[crop] = Math.round((have - k) * 10) / 10;
  if (f.store[crop] <= 0) delete f.store[crop];
  care(f).rupees += got;
  return { ok: true, key: 'c_sold', vars: { kg: k, crop: cropOf(crop).name, n: got }, first: mark(f, 'sell') };
}
