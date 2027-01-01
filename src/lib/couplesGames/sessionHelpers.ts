/**
 * Couples round 2: session types and pure helpers (no network), so they can be tested on their own.
 */
export type CouplesSessionStatus = "invited" | "playing" | "ended" | "declined";

export interface CouplesPerson { userId: string; username: string | null; displayName: string | null; avatarUrl: string | null }

export interface CouplesSession {
  sessionId: string;
  gameRef: string;
  kind: "creator" | "skrim";
  gameId: string | null;
  skrimId: string | null;
  title: string;
  conversationId: string;
  /** 0 = you sent the invite, 1 = you were invited. */
  seat: 0 | 1;
  status: CouplesSessionStatus;
  partner: CouplesPerson;
  moveCount: number;
  expiresAt: string;
  createdAt: string;
}

export interface CouplesMove { seq: number; fromMe: boolean; move: unknown }


/** Where a session's game opens: a creator game's player, or one of Skrim's Couples games. */
export function couplesSessionPath(s: Pick<CouplesSession, "sessionId" | "kind" | "gameId" | "skrimId">): string {
  const q = `?session=${encodeURIComponent(s.sessionId)}`;
  if (s.kind === "creator" && s.gameId) return `/games/c/${encodeURIComponent(s.gameId)}${q}`;
  return `/games/couples/${encodeURIComponent(s.skrimId ?? "")}${q}`;
}

/** Plain words for the partner: their name, else their @username. */
export const partnerName = (p: CouplesPerson) => p.displayName || (p.username ? `@${p.username}` : "your partner");


/** Moves from both phones share one numbering; a partner's move is handed over once every earlier move is known. */
export interface MoveOrderState { lastSeq: number; pending: Map<number, CouplesMove> }

/** Pure: adds moves, returns the partner moves that are now ready, in order. */
export function takeReadyMoves(state: MoveOrderState, incoming: CouplesMove[]): CouplesMove[] {
  for (const m of incoming) if (m.seq > state.lastSeq && !state.pending.has(m.seq)) state.pending.set(m.seq, m);
  const ready: CouplesMove[] = [];
  for (;;) {
    const next = state.pending.get(state.lastSeq + 1);
    if (!next) break;
    state.pending.delete(next.seq);
    state.lastSeq = next.seq;
    if (!next.fromMe) ready.push(next);
  }
  return ready;
}
