/**
 * Sanjeevani — talks to the server for the daily outbreak. The app makes the
 * day's mission from the date; the server replays the recorded presses to
 * check the result.
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';

export interface OutbreakToday { day: string; mine: null | { score: number; stars: number; rescued: number; tries: number }; players: number; rank: number | null }
export interface OutbreakResult extends OutbreakToday { won: boolean; score: number; improved: boolean; coinsAwarded: number; limitReached: boolean; balance: number }
export class OutbreakApiError extends Error { constructor(message: string, public kind: 'offline' | 'signin' | 'late' | 'wrong' | 'other') { super(message); } }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const url = getSignalingHttpUrl(), token = useAuthStore.getState().accessToken;
  if (!url) throw new OutbreakApiError('offline', 'offline');
  if (!token) throw new OutbreakApiError('signin', 'signin');
  let res: Response;
  try { res = await fetch(`${url}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) } }); }
  catch { throw new OutbreakApiError('offline', 'offline'); }
  const j = await res.json().catch(() => null) as { success?: boolean; error?: string; today?: T; result?: T } | null;
  if (res.status === 401) throw new OutbreakApiError(j?.error ?? 'signin', 'signin');
  if (res.status === 409) throw new OutbreakApiError(j?.error ?? 'late', 'late');
  if (res.status === 422) throw new OutbreakApiError(j?.error ?? 'wrong', 'wrong');
  if (!res.ok || !j?.success) throw new OutbreakApiError(j?.error ?? `HTTP ${res.status}`, 'other');
  return (j.today ?? j.result) as T;
}
export const fetchOutbreakToday = () => call<OutbreakToday>('/games/sanj/outbreak/today');
export const sendOutbreak = (day: string, inputs: string) => call<OutbreakResult>('/games/sanj/outbreak', { method: 'POST', body: JSON.stringify({ day, inputs }) });
