/**
 * India Unbound — talks to the server for the daily case and the weekly city
 * challenge (round 19). The app makes the case from the date; opening it
 * starts the server's clock, and closing it sends the recorded actions for
 * the server to replay.
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';

export type SpecialKind = 'daily' | 'weekly';
export interface SpecialToday { kind: SpecialKind; period: string; caseNo: number; opened: boolean; mine: null | { score: number; stars: number; seconds: number; tries: number }; players: number; rank: number | null }
export interface SpecialResult extends SpecialToday { closed: boolean; score: number; stars?: number; seconds?: number; improved: boolean; coinsAwarded: number; limitReached: boolean; balance: number }
export class SpecialApiError extends Error { constructor(message: string, public kind: 'offline' | 'signin' | 'late' | 'tooFast' | 'other') { super(message); } }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const url = getSignalingHttpUrl(), token = useAuthStore.getState().accessToken;
  if (!url) throw new SpecialApiError('offline', 'offline');
  if (!token) throw new SpecialApiError('signin', 'signin');
  let res: Response;
  try { res = await fetch(`${url}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) } }); }
  catch { throw new SpecialApiError('offline', 'offline'); }
  const j = await res.json().catch(() => null) as { success?: boolean; error?: string; today?: T; result?: T } | null;
  if (res.status === 401) throw new SpecialApiError(j?.error ?? 'signin', 'signin');
  if (res.status === 409) throw new SpecialApiError(j?.error ?? 'late', 'late');
  if (res.status === 422) throw new SpecialApiError(j?.error ?? 'tooFast', 'tooFast');
  if (!res.ok || !j?.success) throw new SpecialApiError(j?.error ?? `HTTP ${res.status}`, 'other');
  return (j.today ?? j.result) as T;
}
export const fetchSpecialToday = () => call<{ daily: SpecialToday; weekly: SpecialToday }>('/games/unbound/special/today');
export const openSpecial = (kind: SpecialKind) => call<SpecialToday>(`/games/unbound/special/${kind}/open`, { method: 'POST' });
export const closeSpecial = (kind: SpecialKind, period: string, acts: string) => call<SpecialResult>(`/games/unbound/special/${kind}/close`, { method: 'POST', body: JSON.stringify({ period, acts }) });
