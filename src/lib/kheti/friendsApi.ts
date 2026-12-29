/**
 * Kheti Duniya round 11 — friends' farms on the server: your friends (people
 * you follow who follow you back), a friend's farm to look at, gifts of seed
 * or water, and collecting gifts left for you.
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';

export interface KhetiFriend { username: string; displayName: string | null; avatarUrl: string | null }
export interface FarmView {
  username: string; displayName: string | null; avatarUrl: string | null;
  home: number; learned: number; streak: number; visited: number;
  beds: { crop: string | null; growth: number; health: number; thirsty: boolean; mulch: boolean; tilled: boolean; water: number }[];
}
export interface Gift { kind: 'seeds' | 'water'; crop: string | null; from: string | null }

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const base = getSignalingHttpUrl();
  const token = useAuthStore.getState().accessToken;
  if (!base || !token) throw new Error('Sign in to see your friends.');
  const r = await fetch(`${base}${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})) as { success?: boolean; error?: string } & T;
  if (!r.ok || !j.success) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export const listFriends = () => call<{ friends: KhetiFriend[] }>('GET', '/games/kheti/friends').then((j) => j.friends);
export const getFarm = (username: string) => call<{ farm: FarmView }>('GET', `/games/kheti/farm/${encodeURIComponent(username)}`).then((j) => j.farm);
export const giveGift = (username: string, kind: 'seeds' | 'water', crop?: string) => call<object>('POST', `/games/kheti/farm/${encodeURIComponent(username)}/gift`, { kind, ...(crop ? { crop } : {}) });
export const claimGifts = () => call<{ gifts: Gift[] }>('POST', '/games/kheti/gifts/claim', {}).then((j) => j.gifts);
