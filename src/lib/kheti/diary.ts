/**
 * Kheti Duniya — the Kheti Diary: what you learned, tried and harvested, day
 * by day; your own notes; the 10 learning paths and your learning streak.
 * Pure code: the screen adds entries when things happen.
 */
import { indiaDateKey } from './calendar';
import { LESSONS } from './lessons';

export type PathId = 'soil' | 'water' | 'seeds' | 'pests' | 'animals' | 'crops' | 'tools' | 'weather' | 'harvest' | 'mandi';

export const PATHS: { id: PathId; emoji: string; lessons: string[] }[] = [
  { id: 'soil', emoji: '🪱', lessons: ['soilHealth', 'mulch', 'compost', 'jeevamrut', 'zeroTill', 'redSoil', 'terraces', 'stubble'] },
  { id: 'water', emoji: '💧', lessons: ['watering', 'bund', 'farmPond', 'drip', 'tanks', 'tanka', 'zabo', 'bambooDrip', 'contour', 'waterTable'] },
  { id: 'seeds', emoji: '🫘', lessons: ['seeds', 'beejamrut'] },
  { id: 'pests', emoji: '🐞', lessons: ['neem', 'perch', 'trapCrop', 'friends'] },
  { id: 'animals', emoji: '🐄', lessons: ['cow', 'bullock', 'goatHen', 'bees'] },
  { id: 'crops', emoji: '🌾', lessons: ['millets', 'pulses', 'rotation', 'mixedCrop', 'paddyNursery', 'wheatTiming', 'relayPulses', 'homeGarden', 'khejri', 'baraNaja', 'rab', 'forestFarm', 'smallMillets'] },
  { id: 'tools', emoji: '⛏️', lessons: ['handTools', 'weeding'] },
  { id: 'weather', emoji: '🌦️', lessons: ['seasons', 'monsoon', 'dryspell', 'cyclone', 'heavyRain'] },
  { id: 'harvest', emoji: '🏺', lessons: ['drying', 'storage'] },
  { id: 'mandi', emoji: '⚖️', lessons: ['mandi', 'msp'] },
];

export const pathOf = (lessonId: string): PathId | null => PATHS.find((p) => p.lessons.includes(lessonId))?.id ?? null;

export interface PathProgress { met: number; passed: number; total: number }
export function pathProgress(path: PathId, met: string[], passed: string[], may: (id: string) => boolean = () => true): PathProgress {
  const ids = PATHS.find((p) => p.id === path)!.lessons.filter(may);
  return { met: ids.filter((i) => met.includes(i)).length, passed: ids.filter((i) => passed.includes(i)).length, total: ids.length };
}

export type EntryKind = 'met' | 'passed' | 'tried' | 'harvest' | 'note' | 'visit' | 'trial' | 'festival' | 'gift';
export interface Entry { at: number; kind: EntryKind; /** a lesson id, a crop id, a job, a region…; or the note's own words */ ref: string; n?: number }

export const DIARY_MAX = 150;
export const NOTE_MAX = 280;
export const NOTES_MAX = 30;

export interface Streak { last: string; count: number; best: number }
export const NO_STREAK: Streak = { last: '', count: 0, best: 0 };

/** Adds an entry, newest last, keeping the diary to DIARY_MAX entries. */
export function addEntry(d: Entry[], e: Entry): void {
  if (e.kind === 'note') e.ref = e.ref.trim().slice(0, NOTE_MAX);
  if (!e.ref) return;
  if (e.kind === 'note' && d.filter((x) => x.kind === 'note').length >= NOTES_MAX) d.splice(d.findIndex((x) => x.kind === 'note'), 1);
  d.push(e);
  if (d.length > DIARY_MAX) {
    // drop the oldest entries that aren't your own notes first
    const i = d.findIndex((x) => x.kind !== 'note');
    d.splice(i >= 0 ? i : 0, 1);
  }
}

/** Learning on a day keeps the streak: the same day counts once, a missed India day starts again. */
export function learnedToday(s: Streak, now = Date.now()): Streak {
  const today = indiaDateKey(now);
  if (s.last === today) return s;
  const yesterday = indiaDateKey(now - 24 * 3600_000);
  const count = s.last === yesterday ? s.count + 1 : 1;
  return { last: today, count, best: Math.max(s.best, count) };
}

/** The streak as it stands today (0 when the last learning day was before yesterday). */
export function streakNow(s: Streak, now = Date.now()): number {
  return s.last === indiaDateKey(now) || s.last === indiaDateKey(now - 24 * 3600_000) ? s.count : 0;
}

export function normalizeDiary(raw: unknown): Entry[] {
  if (!Array.isArray(raw)) return [];
  const kinds: EntryKind[] = ['met', 'passed', 'tried', 'harvest', 'note', 'visit', 'trial', 'festival', 'gift'];
  return raw.filter((e): e is Entry => !!e && typeof e === 'object' && typeof e.at === 'number' && kinds.includes(e.kind) && typeof e.ref === 'string')
    .map((e) => ({ at: e.at, kind: e.kind, ref: e.ref.slice(0, NOTE_MAX), ...(typeof e.n === 'number' ? { n: e.n } : {}) }))
    .slice(-DIARY_MAX);
}
export function normalizeStreak(raw: unknown): Streak {
  const r = raw as Partial<Streak> | null;
  return r && typeof r === 'object' && typeof r.last === 'string' && typeof r.count === 'number'
    ? { last: r.last.slice(0, 10), count: Math.max(0, Math.floor(r.count)), best: Math.max(0, Math.floor(typeof r.best === 'number' ? r.best : r.count)) }
    : NO_STREAK;
}

/** Every lesson is in exactly one path (checked by the tests). */
export const ALL_PATH_LESSONS = () => PATHS.flatMap((p) => p.lessons);
export const LESSON_COUNT = () => LESSONS.length;
