/**
 * Tic Tac Toe party rooms (2 friends online) — talks to the server's
 * /party/tictactoe routes. The server runs the game and checks every move;
 * the phone only sends "play square i" and polls for changes.
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';
import type { Ev, State } from './engine';

export interface PartyRoom {
  roomId: string; code: string; hostId: string; status: 'lobby' | 'playing' | 'ended'; version: number; updatedAt: string;
  players: { userId: string; name: string; seat: number; left: boolean }[];
  me: number;
  game: (Omit<State, 'seed' | 'events' | 'cfg'> & { variant: string; games: number; wins: number[] }) | null;
  events: Ev[]; evTotal: number; canNudge: boolean;
}

async function call(method: string, path: string, body?: unknown): Promise<PartyRoom | null> {
  const base = getSignalingHttpUrl();
  const token = useAuthStore.getState().accessToken;
  if (!base || !token) throw new Error('Please sign in to play online.');
  const res = await fetch(`${base}/party/tictactoe${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) throw new Error(data?.error || `Something went wrong (${res.status}).`);
  return data.room ?? null;
}

export const party = {
  create: (name: string) => call('POST', '', { name }) as Promise<PartyRoom>,
  join: (code: string, name: string) => call('POST', '/join', { code, name }) as Promise<PartyRoom>,
  get: (roomId: string) => call('GET', `/${roomId}`) as Promise<PartyRoom>,
  start: (roomId: string, variant = 'v3') => call('POST', `/${roomId}/start`, { variant }) as Promise<PartyRoom>,
  play: (roomId: string, cell: number) => call('POST', `/${roomId}/move`, { action: 'play', cell }) as Promise<PartyRoom>,
  nudge: (roomId: string) => call('POST', `/${roomId}/move`, { action: 'nudge' }) as Promise<PartyRoom>,
  leave: (roomId: string) => call('POST', `/${roomId}/leave`).then(() => undefined),
};

/** Your display name for the room. */
export function myPartyName(): string {
  const u: any = useAuthStore.getState().user;
  return String(u?.displayName || u?.name || u?.username || 'Player').slice(0, 24);
}
