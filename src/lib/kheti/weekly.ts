/**
 * Kheti Duniya — something new every week: three lessons for the week, picked
 * for the season by today's date (the same for everyone), harvest festivals
 * as village events, and "Ask the village", a search across the lessons.
 */
import { indiaDate, seasonNow } from './calendar';
import { LESSONS, mayShow, type Lesson, type LessonGate } from './lessons';
import type { SeasonKind } from './crops';

const IST = 5.5 * 3600_000;

/** The India week (Monday to Sunday) as "YYYY-MM-DD" of its Monday. */
export function weekKey(now = Date.now()): string {
  const d = new Date(now + IST);
  const day = (d.getUTCDay() + 6) % 7; // Monday 0
  const mon = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return mon.toISOString().slice(0, 10);
}

/** Lessons that suit each season best. */
export const SEASON_LESSONS: Record<SeasonKind, string[]> = {
  kharif: ['monsoon', 'watering', 'bund', 'farmPond', 'contour', 'heavyRain', 'cyclone', 'paddyNursery', 'tanks', 'zabo', 'weeding', 'millets', 'mixedCrop', 'pulses', 'smallMillets', 'terraces', 'neem', 'trapCrop', 'friends'],
  rabi: ['seasons', 'wheatTiming', 'relayPulses', 'rotation', 'mulch', 'compost', 'drip', 'drying', 'storage', 'mandi', 'msp', 'stubble', 'soilHealth', 'seeds', 'beejamrut', 'jeevamrut', 'cow', 'bees'],
  zaid: ['dryspell', 'mulch', 'drip', 'tanka', 'khejri', 'waterTable', 'farmPond', 'zeroTill', 'handTools', 'storage', 'forestFarm', 'homeGarden', 'bambooDrip', 'goatHen', 'redSoil', 'baraNaja', 'rab', 'perch', 'bullock'],
};

function hash(s: string): number { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

/** This week's three lessons: from the season's list, those that may show, picked by the week. */
export function weekLessons(now = Date.now(), gate?: LessonGate): string[] {
  const list = SEASON_LESSONS[seasonNow(now)].filter((id) => mayShow(id, gate));
  if (list.length <= 3) return list;
  const h = hash(weekKey(now));
  const out: string[] = [];
  for (let k = 0; out.length < 3 && k < list.length * 3; k++) { const id = list[(h + k * 7) % list.length]; if (!out.includes(id)) out.push(id); }
  return out;
}

export const WEEK_SEEDS = 3;

// ------------------------------------------------------------------ harvest festivals

export interface Festival {
  id: string;
  emoji: string;
  /** shown from [month, day] to [month, day] (India date); lunar festivals get a wider window */
  from: [number, number];
  to: [number, number];
  /** the day moves each year with the lunar calendar */
  lunar?: boolean;
  /** seed given once a year for the festival */
  gift: string;
}

export const FESTIVALS: Festival[] = [
  { id: 'lohri', emoji: '🔥', from: [1, 12], to: [1, 14], gift: 'mustard' },
  { id: 'sankranti', emoji: '🪁', from: [1, 13], to: [1, 17], gift: 'til' },
  { id: 'baisakhi', emoji: '🌾', from: [4, 12], to: [4, 15], gift: 'wheat' },
  { id: 'bihu', emoji: '🥁', from: [4, 13], to: [4, 17], gift: 'rice' },
  { id: 'harela', emoji: '🌱', from: [7, 14], to: [7, 18], gift: 'jhangora' },
  { id: 'onam', emoji: '🌼', from: [8, 20], to: [9, 20], lunar: true, gift: 'banana' },
  { id: 'nuakhai', emoji: '🍚', from: [8, 20], to: [9, 25], lunar: true, gift: 'kodo' },
  { id: 'puttari', emoji: '🌾', from: [11, 20], to: [12, 15], lunar: true, gift: 'rice' },
];

const md = (m: number, d: number) => m * 100 + d;
/** Festivals in their window today (India date). */
export function festivalsNow(now = Date.now()): Festival[] {
  const x = indiaDate(now), today = md(x.m, x.d);
  return FESTIVALS.filter((f) => today >= md(...f.from) && today <= md(...f.to));
}
/** "<festival>-<year>", so each festival's gift is given once a year. */
export const festivalKey = (f: Festival, now = Date.now()) => `${f.id}-${indiaDate(now).y}`;

// ------------------------------------------------------------------ Ask the village

const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 2);

/** Lessons that match the question's words (title counts most), best first. */
export function askVillage(question: string, gate?: LessonGate, limit = 6): Lesson[] {
  const q = words(question);
  if (!q.length) return [];
  const scored = LESSONS.filter((l) => mayShow(l.id, gate)).map((l) => {
    const title = words(l.title), body = words(`${l.what} ${l.why} ${l.science ?? ''}`);
    let score = 0;
    for (const w of q) {
      if (title.some((t) => t.startsWith(w) || w.startsWith(t))) score += 3;
      score += body.filter((t) => t.startsWith(w)).length > 0 ? 1 : 0;
    }
    return { l, score };
  }).filter((x) => x.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.l);
}
