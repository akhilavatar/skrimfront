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
