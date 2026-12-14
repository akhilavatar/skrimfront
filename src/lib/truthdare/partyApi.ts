/**
 * Truth or Dare party rooms (2–8 friends online) — talks to the server's
 * /party/truthdare routes. The server runs the game and the clock; phones
 * send choose / done / chicken / vote and poll for changes.
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';
import type { Ev, State, Player } from './engine';

export type PublicPlayer = Omit<Player, 'skill'>;
export interface PartyRoom {
  roomId: string; code: string; hostId: string; status: 'lobby' | 'playing' | 'ended'; version: number; updatedAt: string;
  players: { userId: string; name: string; seat: number; left: boolean }[];
  me: number;
  game: (Omit<State, 'seed' | 'events' | 'cfg' | 'players' | 'order' | 'ch' | 'used'> & { players: PublicPlayer[]; theme: string; rounds: number; games: number; wins: number[] }) | null;
  events: Ev[]; evTotal: number;
}
export class PartyHttpError extends Error { constructor(public status: number, message: string) { super(message); } }

async function call(method: string, path: string, body?: unknown): Promise<PartyRoom | null> {
  const base = getSignalingHttpUrl();
  const token = useAuthStore.getState().accessToken;
  if (!base || !token) throw new Error('Please sign in to play online.');
  const res = await fetch(`${base}/party/truthdare${path}`, {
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
  choose: (roomId: string, turn: number, kind: 'T' | 'D') => call('POST', `/${roomId}/move`, { action: 'choose', turn, kind }) as Promise<PartyRoom>,
  done: (roomId: string, turn: number) => call('POST', `/${roomId}/move`, { action: 'done', turn }) as Promise<PartyRoom>,
  chicken: (roomId: string, turn: number) => call('POST', `/${roomId}/move`, { action: 'chicken', turn }) as Promise<PartyRoom>,
  vote: (roomId: string, turn: number, yes: boolean) => call('POST', `/${roomId}/move`, { action: 'vote', turn, yes }) as Promise<PartyRoom>,
  leave: (roomId: string) => call('POST', `/${roomId}/leave`).then(() => undefined),
};
export { myPartyName } from '../quiz/partyApi';

/** Is my account 18+ (a date of birth on file showing 18 or over)? Only then is the Couples pack offered. Asked once per visit. */
let adultP: Promise<boolean> | null = null;
export function amAdult(): Promise<boolean> {
  if (adultP) return adultP;
  const base = getSignalingHttpUrl(), token = useAuthStore.getState().accessToken;
  if (!base || !token) return Promise.resolve(false);
  adultP = fetch(`${base}/party/truthdare/age`, { headers: { Authorization: `Bearer ${token}` } })
    .then((r) => r.json()).then((d) => !!d?.adult)
    .catch(() => { adultP = null; return false; });
  return adultP;
}
/** Forget the answer (e.g. after adding a date of birth). */
export function resetAdult() { adultP = null; }
