/**
 * The daily plate (Shaadi Plate Stack) and the daily rush (Local Train
 * Rush): the app makes the level from the date, records every tap while you
 * play, and sends the recording here; the server replays it with the same
 * rules, keeps your best won run of the day, writes the board score itself
 * and pays coins for the first win of the day.
 */
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';

export type ReplayGame = 'plate' | 'train';
export interface DailyToday { day: string; mine: null | { score: number; stars: number; tries: number }; players: number; rank: number | null }
export interface DailyResult extends DailyToday { won: boolean; score: number; improved: boolean; coinsAwarded: number; limitReached: boolean; balance: number }
export class DailyApiError extends Error { constructor(message: string, public kind: 'offline' | 'signin' | 'late' | 'other') { super(message); } }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const url = getSignalingHttpUrl(), token = useAuthStore.getState().accessToken;
  if (!url) throw new DailyApiError('offline', 'offline');
  if (!token) throw new DailyApiError('signin', 'signin');
  let res: Response;
  try { res = await fetch(`${url}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) } }); }
  catch { throw new DailyApiError('offline', 'offline'); }
  const j = await res.json().catch(() => null) as { success?: boolean; error?: string; today?: T; result?: T } | null;
  if (res.status === 401) throw new DailyApiError(j?.error ?? 'signin', 'signin');
  if (res.status === 409) throw new DailyApiError(j?.error ?? 'late', 'late');
  if (!res.ok || !j?.success) throw new DailyApiError(j?.error ?? `HTTP ${res.status}`, 'other');
  return (j.today ?? j.result) as T;
}
export const fetchDailyToday = (game: ReplayGame) => call<DailyToday>(`/games/${game}/daily/today`);
export const sendDaily = (game: ReplayGame, day: string, inputs: string) => call<DailyResult>(`/games/${game}/daily`, { method: 'POST', body: JSON.stringify({ day, inputs }) });
