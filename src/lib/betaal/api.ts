/**
 * Vikram aur Betaal — talks to the server for the daily riddle. The server
 * keeps which answer is right; the app only learns it after you answer.
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';
import type { Lang } from '../awaaz/i18n';

export interface BetaalToday {
  day: string;
  riddle: { no: number; lang: Lang; text: string; choices: string[] };
  answered: null | { choice: number; correct: boolean; answer: number; why: string; saved: boolean };
  streak: number;
  best: number;
  secondChance: boolean;
  /** Round 8, after you answer: how many answered tonight and the share who got it right (null until 20 have). Missing on an older server. */
  stats?: null | { total: number; rightPct: number | null };
}
export interface BetaalAnswer extends BetaalToday { coinsAwarded: number; limitReached: boolean; balance: number }

export class BetaalApiError extends Error {
  constructor(message: string, public kind: 'offline' | 'signin' | 'late' | 'done' | 'other') { super(message); }
}

function base(): { url: string; token: string } {
  const url = getSignalingHttpUrl();
  const token = useAuthStore.getState().accessToken;
  if (!url) throw new BetaalApiError('offline', 'offline');
  if (!token) throw new BetaalApiError('signin', 'signin');
  return { url, token };
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const { url, token } = base();
  let res: Response;
  try {
    res = await fetch(`${url}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  } catch {
    throw new BetaalApiError('offline', 'offline');
  }
  const j = await res.json().catch(() => null) as { success?: boolean; error?: string; today?: T; result?: T } | null;
  if (res.status === 401) throw new BetaalApiError(j?.error ?? 'signin', 'signin');
  if (res.status === 409) throw new BetaalApiError(j?.error ?? 'done', /new riddle/i.test(j?.error ?? '') ? 'late' : 'done');
  if (!res.ok || !j?.success) throw new BetaalApiError(j?.error ?? `HTTP ${res.status}`, 'other');
  return (j.today ?? j.result) as T;
}

export function fetchToday(lang: Lang): Promise<BetaalToday> {
  return call<BetaalToday>(`/games/betaal/today?lang=${encodeURIComponent(lang)}`);
}

export function sendAnswer(day: string, choice: number, lang: Lang): Promise<BetaalAnswer> {
  return call<BetaalAnswer>('/games/betaal/answer', { method: 'POST', body: JSON.stringify({ day, choice, lang }) });
}

export interface BetaalWeek {
  week: string;
  riddle: { no: number; text: string; choices: string[] };
  answered: null | { choice: number; correct: boolean; answer: number; why: string; score: number };
  scoreNow: number;
  endsInMs: number;
}
export interface BetaalWeekAnswer extends BetaalWeek { coinsAwarded: number; limitReached: boolean; balance: number }

export async function fetchWeek(): Promise<BetaalWeek> {
  const { url, token } = base();
  let res: Response;
  try { res = await fetch(`${url}/games/betaal/week`, { headers: { Authorization: `Bearer ${token}` } }); } catch { throw new BetaalApiError('offline', 'offline'); }
  const j = await res.json().catch(() => null) as { success?: boolean; error?: string; week?: BetaalWeek } | null;
  if (!res.ok || !j?.success || !j.week) throw new BetaalApiError(j?.error ?? `HTTP ${res.status}`, res.status === 401 ? 'signin' : 'other');
  return j.week;
}

export function sendWeekAnswer(week: string, choice: number): Promise<BetaalWeekAnswer> {
  return call<BetaalWeekAnswer>('/games/betaal/week/answer', { method: 'POST', body: JSON.stringify({ week, choice }) });
}

/** Round 6: how players answered a tale's question. counts[i] is how many picked choice i (first answers only). */
export interface TaleVotes { taleId: number; counts: number[]; total: number }
/** Sends your answer to a tale's question (only your first answer counts) and returns everyone's answers. */
export function sendTaleVote(taleId: number, choice: number): Promise<TaleVotes> {
  return call<TaleVotes>(`/games/betaal/tales/${taleId}/vote`, { method: 'POST', body: JSON.stringify({ choice }) });
}
/** Shares as whole percents, or null when too few players have answered to say. */
export function voteShares(v: TaleVotes, minTotal = 10): number[] | null {
  if (v.total < minTotal) return null;
  return v.counts.map((c) => Math.round((c / v.total) * 100));
}

/** Round 8: your daily streak and the streaks of the people you follow. */
export interface FriendStreak { rank: number; isMe: boolean; displayName: string | null; username: string | null; avatarUrl: string | null; streak: number }
export function fetchFriendStreaks(): Promise<FriendStreak[]> {
  return call<FriendStreak[]>('/games/betaal/friends');
}

/** Round 10: the nightly "Betaal is waiting" reminder (off unless turned on; hour in India time). */
export interface BetaalReminder { enabled: boolean; hour: number }
export function fetchReminder(): Promise<BetaalReminder> { return call<BetaalReminder>('/games/betaal/reminder'); }
export function saveReminder(r: BetaalReminder): Promise<BetaalReminder> {
  return call<BetaalReminder>('/games/betaal/reminder', { method: 'PUT', body: JSON.stringify(r) });
}
