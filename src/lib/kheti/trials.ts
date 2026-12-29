/**
 * Kheti Duniya — the try-it plots: small side-by-side tests you set up and
 * watch over 12 world days (2 real days). Each test grows the same crop in two
 * beds, A and B, with one thing different, so you can see what that one thing
 * does. The 6 try-it beds hold 3 tests at once (bed A on top, bed B below).
 *
 * The beds follow the same rules as your plot (farm.ts) and the same weather.
 * What you see is how the world works, not a field result; each test's note
 * says what research says, and stays hidden on the live site until an
 * agriculture expert checks it (note id "trial_<test>").
 */
import { advanceDay, newBed, normalizeBed, type Bed, type DayWeather, type Farm } from './farm';
import { CROPS, cropOf } from './crops';

export type TrialId = 'mulch' | 'drip' | 'mixed' | 'treated';
export const TRIAL_DAYS = 12;
export const TRIAL_SLOTS = 3;

export const TRIALS: { id: TrialId; emoji: string; lesson: string; crop: string; partner?: string }[] = [
  { id: 'mulch', emoji: '🍂', lesson: 'mulch', crop: 'jowar' },
  { id: 'drip', emoji: '🚿', lesson: 'drip', crop: 'groundnut' },
  { id: 'mixed', emoji: '🌾', lesson: 'mixedCrop', crop: 'bajra', partner: 'tur' },
  { id: 'treated', emoji: '🧪', lesson: 'beejamrut', crop: 'ragi' },
];
export const trialDef = (id: TrialId) => TRIALS.find((x) => x.id === id)!;

export interface Trial {
  id: TrialId;
  /** world days run so far */
  days: number;
  a: Bed;
  b: Bed;
  /** buckets of water each bed was given */
  waterA: number;
  waterB: number;
  /** written in the diary once */
  logged?: boolean;
}

const sown = (crop: string, extra: Partial<Bed> = {}): Bed => ({ ...newBed(), tilled: true, water: 50, weeds: 0, plant: { crop, growth: 0, health: 1, thirsty: false }, ...extra });

export function startTrial(id: TrialId): Trial {
  const d = trialDef(id);
  const a = sown(d.crop), b = sown(d.crop);
  if (id === 'mulch') a.mulch = true;
  if (id === 'mixed' && d.partner) a.plant!.partner = d.partner;
  if (id === 'treated') a.plant!.treated = true;
  return { id, days: 0, a, b, waterA: 0, waterB: 0 };
}

const mini = (beds: Bed[]): Farm => ({ day: 0, tick: 0, beds, seeds: {}, store: {}, firsts: [] });
const give = (b: Bed, amount: number) => { b.water = Math.min(100, b.water + amount); };

/** One world day of a test: the village waters both beds the same way (except in the drip test). */
export function stepTrial(t: Trial, wx: DayWeather): void {
  if (t.days >= TRIAL_DAYS) return;
  t.days += 1;
  if (t.id === 'drip') {
    // A: a little water every day at the roots; B: a big flood every 4th day, half of it runs off
    give(t.a, 10); t.waterA += 0.2;
    if (t.days % 4 === 1) { give(t.b, 40); t.waterB += 1.6; }
  } else if (t.days % 3 === 1) {
    // both beds get the same bucket every 3rd day
    give(t.a, 30); give(t.b, 30); t.waterA += 0.6; t.waterB += 0.6;
  }
  if (t.id === 'treated' && t.days >= 4 && t.days <= 8) {
    // a dry spell in the middle of the test: no watering, hot days
    t.a.water = Math.min(t.a.water, 10); t.b.water = Math.min(t.b.water, 10);
    wx = { rain: 0, heat: true };
  }
  t.a.weeds = Math.min(t.a.weeds, 0.3); t.b.weeds = Math.min(t.b.weeds, 0.3);
  if (t.id === 'mixed') { t.a.pests = Math.min(1, (t.a.pests ?? 0) + 0.06); t.b.pests = Math.min(1, (t.b.pests ?? 0) + 0.06); }
  advanceDay(mini([t.a, t.b]), wx);
}

export const trialDone = (t: Trial) => t.days >= TRIAL_DAYS;

export interface Side { growth: number; health: number; water: number; kg: number; food: number; buckets: number }
const side = (b: Bed, buckets: number): Side => {
  const p = b.plant;
  const c = p ? cropOf(p.crop) : null;
  return { growth: p?.growth ?? 0, health: p?.health ?? 0, water: b.water, food: b.food, buckets: Math.round(buckets * 10) / 10, kg: p && c ? Math.round((c.yieldKg / 4) * p.health * Math.min(1, p.growth / 0.5) * 10) / 10 : 0 };
};
export function trialResult(t: Trial): { a: Side; b: Side } {
  return { a: side(t.a, t.waterA), b: side(t.b, t.waterB) };
}

export function normalizeTrials(raw: unknown): (Trial | null)[] {
  const ids = TRIALS.map((x) => x.id);
  return Array.from({ length: TRIAL_SLOTS }, (_, i) => {
    const r = (Array.isArray(raw) ? raw[i] : null) as Partial<Trial> | null;
    if (!r || typeof r !== 'object' || !ids.includes(r.id as TrialId)) return null;
    return {
      id: r.id as TrialId, days: Math.max(0, Math.min(TRIAL_DAYS, Math.floor(Number(r.days) || 0))),
      a: normalizeBed(r.a), b: normalizeBed(r.b), waterA: Number(r.waterA) || 0, waterB: Number(r.waterB) || 0, logged: !!r.logged,
    };
  });
}

/** The crop names a test uses (for its card). */
export const trialCrops = (id: TrialId) => { const d = trialDef(id); return [CROPS[d.crop].name, d.partner ? CROPS[d.partner].name : null].filter(Boolean).join(' + '); };

/** What research says about each test (drafts: shown only once an agriculture expert has checked "trial_<test>"). */
export const TRIAL_NOTES: Record<TrialId, string> = {
  mulch: 'Studies in dry areas often find that mulch keeps more water in the soil and keeps it cooler. How much it raises the harvest depends on the crop, the rain and how much mulch is used.',
  drip: 'Drip irrigation usually uses much less water than flooding a field, and can raise the harvest of many crops. It costs money to set up; in many states government schemes pay part of the cost.',
  mixed: 'Research on growing a cereal with a pulse often finds the land is used better and the risk of losing everything is lower. How much it helps depends on the crops, the rows and the season.',
  treated: 'Beejamrut is a traditional seed treatment used in natural farming. Research on how much it helps is still limited and mixed.',
};
