/**
 * Gully Cricket round 6: what brings you back. Kept on the phone only.
 *
 * - A daily streak: play an over (not the nets) on a day (India days, turning
 *   over at 6 AM like the daily super over) and the streak grows; miss a day
 *   and it starts again. Days 3, 7 and 30 give a small gift for your kit.
 * - Three daily tasks, the same three for everyone on a day.
 * - A rank from how far you have got: Gully, Mohalla, City, Champion.
 * - The weekend Gully League: one over for everyone, open on Saturday and
 *   Sunday (India days).
 */
import { hash } from './rng';
import { dailyKey } from './maker';
import { GIFT_ITEMS, loadGiftIds, saveGiftIds, type Item } from './gear';

// ------------------------------------------------------------------ streak

export interface Streak { last: string; days: number; best: number }
const STREAK_KEY = 'gully_streak_v1';
export function loadStreak(): Streak {
  try { const s = JSON.parse(localStorage.getItem(STREAK_KEY) || 'null'); if (s && typeof s.days === 'number') return s; } catch { /* ignore */ }
  return { last: '', days: 0, best: 0 };
}
function saveStreak(s: Streak) { try { localStorage.setItem(STREAK_KEY, JSON.stringify(s)); } catch { /* ignore */ } }
/** The day before an India day key (YYYY-MM-DD). */
export function dayBefore(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  return new Date(d.getTime() - 86400_000).toISOString().slice(0, 10);
}
/** The streak as it stands today: a streak whose last day was before yesterday is over. */
export function streakNow(s: Streak, today = dailyKey()): number {
  return s.last === today || s.last === dayBefore(today) ? s.days : 0;
}
/** The streak after playing on `today` (pure, for tests). */
export function nextStreak(s: Streak, today: string): Streak {
  if (s.last === today) return s;
  const days = s.last === dayBefore(today) ? s.days + 1 : 1;
  return { last: today, days, best: Math.max(s.best, days) };
}
/** Days that give a gift, and what. */
export const GIFT_DAYS = [3, 7, 30];
/**
 * You played an over today. Returns the gift it opened, if the streak just
 * reached a gift day and you didn't have that gift yet.
 */
export function playedToday(today = dailyKey()): { streak: Streak; gift: Item | null } {
  const before = loadStreak();
  const s = nextStreak(before, today);
  if (s !== before) saveStreak(s);
  const owned = loadGiftIds();
  const due = GIFT_ITEMS.find((g) => g.day <= s.days && !owned.includes(g.item.item.id));
  if (!due) return { streak: s, gift: null };
  saveGiftIds([...owned, due.item.item.id]);
  return { streak: s, gift: due.item };
}

// ------------------------------------------------------------------ daily tasks

export interface TaskDef { id: string; need: number }
export const TASKS: TaskDef[] = [
  { id: 'sixes', need: 2 }, { id: 'fours', need: 3 }, { id: 'wins', need: 2 }, { id: 'clean', need: 1 },
  { id: 'perfect', need: 5 }, { id: 'aimed', need: 1 }, { id: 'daily', need: 1 }, { id: 'nets', need: 20 },
  { id: 'spare', need: 1 }, { id: 'stepped', need: 1 },
];
/** Today's three tasks: the same for everyone on a day. */
export function tasksFor(day = dailyKey()): TaskDef[] {
  const left = [...TASKS], out: TaskDef[] = [];
  let h = hash(`gully-tasks-${day}`);
  while (out.length < 3) { out.push(left.splice(h % left.length, 1)[0]); h = Math.floor(h / 7) + 13; }
  return out;
}
export interface TaskProgress { day: string; got: Record<string, number> }
const TASK_KEY = 'gully_tasks_v1';
export function loadTasks(day = dailyKey()): TaskProgress {
  try { const p = JSON.parse(localStorage.getItem(TASK_KEY) || 'null'); if (p && p.day === day && p.got) return p; } catch { /* ignore */ }
  return { day, got: {} };
}
function saveTasks(p: TaskProgress) { try { localStorage.setItem(TASK_KEY, JSON.stringify(p)); } catch { /* ignore */ } }
/** What happened on one ball, for the tasks. */
export interface BallNote { runs: number; six: boolean; four: boolean; perfect: boolean; aimed: boolean; stepped: boolean; nets: boolean }
/** What happened in one over, for the tasks. */
export interface OverNote { won: boolean; wickets: number; spare: number; daily: boolean }
/** Adds one ball or one over to today's tasks (pure, for tests). Returns the new progress. */
export function addToTasks(p: TaskProgress, note: { ball?: BallNote; over?: OverNote }): TaskProgress {
  const got = { ...p.got };
  const add = (id: string, n = 1) => { got[id] = (got[id] ?? 0) + n; };
  const b = note.ball, o = note.over;
  if (b) {
    if (b.nets) add('nets');
    if (b.six) add('sixes');
    if (b.four) add('fours');
    if (b.perfect) add('perfect');
    if (b.aimed && (b.four || b.six)) add('aimed');
    if (b.stepped && b.runs > 0) add('stepped');
  }
  if (o && o.won) {
    add('wins');
    if (o.wickets === 0) add('clean');
    if (o.spare > 0) add('spare');
    if (o.daily) add('daily');
  }
  return { ...p, got };
}
/** Records a ball or an over. Returns the tasks that were finished by it. */
export function noteTasks(note: { ball?: BallNote; over?: OverNote }, day = dailyKey()): TaskDef[] {
  const before = loadTasks(day), after = addToTasks(before, note);
  saveTasks(after);
  return tasksFor(day).filter((t) => (before.got[t.id] ?? 0) < t.need && (after.got[t.id] ?? 0) >= t.need);
}

// ------------------------------------------------------------------ rank

export const RANKS = [
  { id: 'gully', from: 0 }, { id: 'mohalla', from: 100 }, { id: 'city', from: 1000 }, { id: 'champion', from: 5000 },
];
/** Your rank from the highest over you have won, and the next one with how many overs to go. */
export function rankOf(highest: number): { id: string; next: { id: string; left: number } | null } {
  let i = 0;
  while (i + 1 < RANKS.length && highest >= RANKS[i + 1].from) i++;
  const n = RANKS[i + 1];
  return { id: RANKS[i].id, next: n ? { id: n.id, left: n.from - highest } : null };
}

// ------------------------------------------------------------------ the weekend league

const IST = (d: Date) => new Date(d.getTime() + 5.5 * 3600_000 - 6 * 3600_000);
/** The league is open on Saturday and Sunday (India days, from 6 AM). */
export function leagueOpen(now = new Date()): boolean {
  const day = IST(now).getUTCDay();
  return day === 6 || day === 0;
}
/** When the league next opens (Saturday 6 AM India time), for the countdown. */
export function leagueOpensAt(now = new Date()): Date {
  const ist = IST(now);
  const toSat = (6 - ist.getUTCDay() + 7) % 7;
  const satMidnight = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + toSat);
  // back from the shifted clock to real time: India 6 AM on Saturday
  return new Date(satMidnight - 5.5 * 3600_000 + 6 * 3600_000);
}
