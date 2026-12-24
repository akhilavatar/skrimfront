/**
 * Dharmakshetra — talks to the server for the daily Chakravyuha. The app makes
 * the formation from the date; the server replays the moves to check them.
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';

export interface ChakraToday { day: string; mine: null | { moves: number; score: number; tries: number }; fewest: number | null; players: number }
export interface ChakraResult extends ChakraToday { moves: number; improved: boolean; coinsAwarded: number; limitReached: boolean; balance: number }
export class ChakraApiError extends Error { constructor(message: string, public kind: 'offline' | 'signin' | 'late' | 'wrong' | 'other') { super(message); } }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const url = getSignalingHttpUrl(), token = useAuthStore.getState().accessToken;
  if (!url) throw new ChakraApiError('offline', 'offline');
  if (!token) throw new ChakraApiError('signin', 'signin');
  let res: Response;
  try { res = await fetch(`${url}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) } }); }
  catch { throw new ChakraApiError('offline', 'offline'); }
  const j = await res.json().catch(() => null) as { success?: boolean; error?: string; today?: T; result?: T } | null;
  if (res.status === 401) throw new ChakraApiError(j?.error ?? 'signin', 'signin');
  if (res.status === 409) throw new ChakraApiError(j?.error ?? 'late', 'late');
  if (res.status === 422) throw new ChakraApiError(j?.error ?? 'wrong', 'wrong');
  if (!res.ok || !j?.success) throw new ChakraApiError(j?.error ?? `HTTP ${res.status}`, 'other');
  return (j.today ?? j.result) as T;
}
export const fetchChakraToday = () => call<ChakraToday>('/games/dharma/chakravyuha/today');
export const sendChakra = (day: string, path: string) => call<ChakraResult>('/games/dharma/chakravyuha', { method: 'POST', body: JSON.stringify({ day, path }) });
