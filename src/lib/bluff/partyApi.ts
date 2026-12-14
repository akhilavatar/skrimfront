/**
 * Bluff Quiz party rooms (2–8 friends online) — talks to the server's
 * /party/bluff routes. The server runs the game and the clock; phones send
 * their bluff and their vote and poll for changes.
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';
import type { Ev, State, Player } from './engine';

export type PublicPlayer = Omit<Player, 'planVote' | 'planAt' | 'wroteAt' | 'skill'>;
export interface PartyRoom {
  roomId: string; code: string; hostId: string; status: 'lobby' | 'playing' | 'ended'; version: number; updatedAt: string;
  players: { userId: string; name: string; seat: number; left: boolean }[];
  me: number;
  game: (Omit<State, 'seed' | 'events' | 'cfg' | 'players' | 'gone' | 'ideas'> & { players: PublicPlayer[]; theme: string; rounds: number; games: number; wins: number[] }) | null;
  events: Ev[]; evTotal: number;
}
export class PartyHttpError extends Error { constructor(public status: number, message: string) { super(message); } }

async function call(method: string, path: string, body?: unknown): Promise<PartyRoom | null> {
  const base = getSignalingHttpUrl();
  const token = useAuthStore.getState().accessToken;
  if (!base || !token) throw new Error('Please sign in to play online.');
  const res = await fetch(`${base}/party/bluff${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) throw new PartyHttpError(res.status, data?.error || `Something went wrong (${res.status}).`);
  return data.room ?? null;
}

export const party = {
  create: (name: string) => call('POST', '', { name }) as Promise<PartyRoom>,
  join: (code: string, name: string) => call('POST', '/join', { code, name }) as Promise<PartyRoom>,
  get: (roomId: string) => call('GET', `/${roomId}`) as Promise<PartyRoom>,
  start: (roomId: string, theme: string, rounds: number) => call('POST', `/${roomId}/start`, { theme, rounds }) as Promise<PartyRoom>,
  bluff: (roomId: string, q: number, text: string) => call('POST', `/${roomId}/move`, { action: 'bluff', q, text }) as Promise<PartyRoom>,
  vote: (roomId: string, q: number, card: number) => call('POST', `/${roomId}/move`, { action: 'vote', q, card }) as Promise<PartyRoom>,
  leave: (roomId: string) => call('POST', `/${roomId}/leave`).then(() => undefined),
};
export { myPartyName } from '../quiz/partyApi';
