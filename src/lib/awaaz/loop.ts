/**
 * Awaaz Uchhal — reasons to come back (round 8 of the improvements): a daily
 * streak, 3 small goals a day, time badges and hats. All of it is kept on this
 * phone only; nothing pays coins (coins stay with the server's level rewards).
 * The pure functions take and return plain values so they can be tested; the
 * load/save wrappers keep them in this phone's storage.
 */
import { rng } from './generator';

// ---------------------------------------------------------------- daily streak

export interface Streak { last: string; days: number; best: number }
export const NO_STREAK: Streak = { last: '', days: 0, best: 0 };

/** The day before `day` (YYYY-MM-DD). */
export function dayBefore(day: string): string {
  const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10);
}
/** A level was won on `today` (the game's day, which starts at 6 AM India time). */
export function nextStreak(s: Streak, today: string): Streak {
  if (s.last === today) return s;
  const days = s.last === dayBefore(today) ? s.days + 1 : 1;
  return { last: today, days, best: Math.max(s.best, days) };
}
/** The streak as it stands today (a missed day shows 0 until you win again). */
export function streakNow(s: Streak, today: string): number {
  return s.last === today || s.last === dayBefore(today) ? s.days : 0;
}

// ---------------------------------------------------------------- hats

export interface HatInfo { id: string; emoji: string; key: string; stars?: number; streak?: number }
/** Hats: a few open with a daily streak, the rest with stars. */
export const HATS: HatInfo[] = [
  { id: 'none', emoji: '🚫', key: 'hatNone' },
  { id: 'pagdi', emoji: '👳', key: 'hatPagdi', streak: 3 },
  { id: 'mukut', emoji: '👑', key: 'hatMukut', streak: 7 },
  // round 9: hats that open with stars
  { id: 'topi', emoji: '🧢', key: 'hatTopi', stars: 50 },
  { id: 'gajra', emoji: '🌼', key: 'hatGajra', stars: 120 },
  { id: 'helmet', emoji: '⛑️', key: 'hatHelmet', stars: 250 },
];
export function hatOpen(h: HatInfo, stars: number, bestStreak: number): boolean {
  return (h.stars === undefined || stars >= h.stars) && (h.streak === undefined || bestStreak >= h.streak);
}

// ---------------------------------------------------------------- daily goals

export type GoalKind = 'shells' | 'voiceLevels' | 'nearMisses' | 'threeStars' | 'dailyRun' | 'combo';
export interface Goal { kind: GoalKind; target: number; have: number }
export interface DayGoals { day: string; goals: Goal[]; celebrated: boolean }
/** What one finished run adds to the goals. */
export interface RunStats { won: boolean; voice: boolean; shells: number; nearMisses: number; stars: number; daily: boolean; bestCombo: number }

const CHOICES: { kind: GoalKind; targets: number[] }[] = [
  { kind: 'shells', targets: [60, 100, 150] },
  { kind: 'voiceLevels', targets: [1, 2] },
  { kind: 'nearMisses', targets: [3, 5] },
  { kind: 'threeStars', targets: [1, 2] },
  { kind: 'dailyRun', targets: [1] },
  { kind: 'combo', targets: [1] },
];
/** Today's 3 goals: the same for everyone on the same day. */
export function goalsFor(day: string): DayGoals {
  const r = rng(Number(day.replace(/\D/g, '')) || 1);
  const pool = CHOICES.slice();
  const goals: Goal[] = [];
  while (goals.length < 3) {
    const c = pool.splice(Math.floor(r() * pool.length), 1)[0];
    goals.push({ kind: c.kind, target: c.targets[Math.floor(r() * c.targets.length)], have: 0 });
  }
  return { day, goals, celebrated: false };
}
export function addRun(g: DayGoals, run: RunStats): DayGoals {
  const add = (x: Goal): number => {
    switch (x.kind) {
      case 'shells': return run.shells;
      case 'voiceLevels': return run.won && run.voice && !run.daily ? 1 : 0;
      case 'nearMisses': return run.nearMisses;
      case 'threeStars': return run.won && run.stars >= 3 ? 1 : 0;
      case 'dailyRun': return run.won && run.daily ? 1 : 0;
      case 'combo': return run.bestCombo >= 3 ? 1 : 0;
    }
  };
  return { ...g, goals: g.goals.map((x) => ({ ...x, have: Math.min(x.target, x.have + add(x)) })) };
}
export const allDone = (g: DayGoals) => g.goals.every((x) => x.have >= x.target);

// ---------------------------------------------------------------- this phone's storage

const get = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const put = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

export const loadStreak = () => get<Streak>('awaaz_streak_v1', NO_STREAK);
export const saveStreak = (s: Streak) => put('awaaz_streak_v1', s);
export function loadGoals(day: string): DayGoals { const g = get<DayGoals | null>('awaaz_goals_v1', null); return g && g.day === day ? g : goalsFor(day); }
export const saveGoals = (g: DayGoals) => put('awaaz_goals_v1', g);
/** Levels finished with the time badge (kept to the newest 2,000). */
export function loadBadges(): Set<number> { return new Set(get<number[]>('awaaz_badges_v1', [])); }
export function addBadge(level: number) { const b = get<number[]>('awaaz_badges_v1', []); if (!b.includes(level)) { b.push(level); put('awaaz_badges_v1', b.slice(-2000)); } }
export const loadHat = () => get<string>('awaaz_hat_v1', 'none');
export const saveHat = (id: string) => put('awaaz_hat_v1', id);
