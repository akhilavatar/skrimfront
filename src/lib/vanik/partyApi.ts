/**
 * Vanik with friends — talks to the server's /party/vanik routes. The
 * server runs the game (and keeps the season seed secret); the phone only
 * sends its move and polls for changes.
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';
import type { Action, State } from './sim';

export type Mode = 'turns' | 'live';
export interface PartyRoom {
  roomId: string; code: string; hostId: string; status: 'lobby' | 'playing' | 'ended'; version: number; updatedAt: string;
  region: number; mapNo: number;
  players: { userId: string; name: string; seat: number; left: boolean }[];
  me: number;
  mode: Mode | null; turnMs: number | null; turnEndsAt: string | null;
  botSeats: number[];
  game: State | null;
}
export interface BoardRow { userId: string; name: string; rating: number; games: number; wins: number; me: boolean }

async function call<T>(method: string, path: string, body?: unknown, key = 'room'): Promise<T> {
  const base = getSignalingHttpUrl();
  const token = useAuthStore.getState().accessToken;
  if (!base || !token) throw new Error('Please sign in to play with friends.');
  const res = await fetch(`${base}/party/vanik${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) throw new Error(data?.error || `Something went wrong (${res.status}).`);
  return data[key] as T;
}

export const party = {
  create: (name: string, region: number, mapNo: number) => call<PartyRoom>('POST', '', { name, region, mapNo }),
  join: (code: string, name: string) => call<PartyRoom>('POST', '/join', { code, name }),
  get: (roomId: string) => call<PartyRoom>('GET', `/${roomId}`),
  start: (roomId: string, seats: number, mode: Mode, hours: 1 | 12 | 24) => call<PartyRoom>('POST', `/${roomId}/start`, { seats, mode, hours }),
  act: (roomId: string, action: Action) => call<PartyRoom>('POST', `/${roomId}/act`, { action }),
  leave: (roomId: string) => call<undefined>('POST', `/${roomId}/leave`),
  board: () => call<BoardRow[]>('GET', '/board', undefined, 'board'),
};

/** Your display name for the room. */
export function myPartyName(): string {
  const u: any = useAuthStore.getState().user;
  return String(u?.displayName || u?.name || u?.username || 'Player').slice(0, 24);
}

/** The rooms you're in, kept on this phone so you can get back to them. */
const KEY = 'vanik_rooms';
export function myRooms(): { roomId: string; code: string; at: number }[] {
  try { return (JSON.parse(localStorage.getItem(KEY) || '[]') as { roomId: string; code: string; at: number }[]).slice(0, 10); } catch { return []; }
}
export function rememberRoom(roomId: string, code: string) {
  try { localStorage.setItem(KEY, JSON.stringify([{ roomId, code, at: Date.now() }, ...myRooms().filter((r) => r.roomId !== roomId)].slice(0, 10))); } catch { /* ignore */ }
}
export function forgetRoom(roomId: string) {
  try { localStorage.setItem(KEY, JSON.stringify(myRooms().filter((r) => r.roomId !== roomId))); } catch { /* ignore */ }
}
