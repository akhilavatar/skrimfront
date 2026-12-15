/**
 * src/lib/multiplayerGamesApi.ts
 *
 * Real, server-authoritative multiplayer for Discover's "2 Player" games
 * (Tic Tac Toe, Snakes & Ladders, Quiz Battle) — skrimchat-signaling's
 * src/multiplayerGamesRegistry.ts / src/services/multiplayerGamesService.ts
 * (confirmed by reading both directly). Mirrors gameChallengesApi.ts's/
 * gamesApi.ts's exact conventions: getSignalingHttpUrl(), an access-token
 * Authorization: Bearer header, a typed error class, no localStorage
 * fallback.
 *
 * The server is authoritative for everything: board/dice/quiz state, turn
 * order, win detection, and reward payout. This client never computes its
 * own "did I win" logic — it only renders whatever state the server hands
 * back and submits moves for validation.
 *
 * A client never sends a move over the WS connection — moves are plain
 * REST (submitMove below). Real-time delivery ("multiplayer:matched" on a
 * successful match, "multiplayer:state_update" on every state change) is
 * pushed over the SAME app-lifetime callEngine connection
 * signalStore.ts's wireLiveNotifications / gameChallengesApi.ts's
 * onGameChallengeEvent / veilInvitesApi.ts's onVeilInviteEvent already
 * piggyback on — see onMultiplayerGameEvent below.
 *
 * Separate, deliberately, from gamesApi.ts (Snake/Emoji Guess — solo,
 * session-token-gated score persistence, no opponent) and
 * gameChallengesApi.ts (the social invite/accept layer, Phase 15) — a Game
 * Challenge is still how two known users agree to play; startFromChallenge
 * below is the one bridge between an accepted challenge and a real room.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";
import { callEngine } from "./e2e/calling/callEngine";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class MultiplayerGamesApiError extends Error {
  code: "not_found" | "forbidden" | "conflict" | "network" | "rate_limited" | "invalid" | "unknown";
  constructor(message: string, code: MultiplayerGamesApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new MultiplayerGamesApiError("Multiplayer games aren't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

/** The server's real, fixed multiplayer subset (multiplayerGamesSchemas.ts's MULTIPLAYER_GAME_TYPES) — a strict subset of gameChallengesApi.ts's SERVER_GAME_TYPES (which also includes the solo 'snake'/'emoji_guess', a completely separate subsystem). */
export const MULTIPLAYER_GAME_TYPES = ["tic_tac_toe", "snakes_ladders", "quiz_battle"] as const;
export type MultiplayerGameType = (typeof MULTIPLAYER_GAME_TYPES)[number];

export function isMultiplayerGameType(gameType: string | undefined | null): gameType is MultiplayerGameType {
  return !!gameType && (MULTIPLAYER_GAME_TYPES as readonly string[]).includes(gameType);
}

export type Seat = 0 | 1;

export type MultiplayerRoomStatus = "waiting" | "active" | "completed" | "abandoned";

export interface MultiplayerRoomPlayer {
  userId: string;
  seat: Seat;
  forfeit: boolean;
}

export interface MultiplayerRoom {
  roomId: string;
  gameType: MultiplayerGameType;
  status: MultiplayerRoomStatus;
  /** Already redacted per-viewer where applicable (Quiz Battle only — a correct answer is never present for the current/a future question). */
  state: Record<string, unknown>;
  moveVersion: number;
  turnUserId: string | null;
  winnerUserId: string | null;
  players: MultiplayerRoomPlayer[];
  createdAt: string;
  endedAt: string | null;
}

function codeForStatus(status: number): MultiplayerGamesApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  if (status === 400) return "invalid";
  return "unknown";
}

export type JoinQueueOutcome =
  | { outcome: "queued" }
  | { outcome: "matched"; room: MultiplayerRoom }
  | { outcome: "already_in_room"; room: MultiplayerRoom };

/** POST /multiplayer/:gameType/queue — matches immediately if another queued user is already waiting; otherwise the match arrives later via a "multiplayer:matched" push (see onMultiplayerGameEvent). */
export async function joinQueue(gameType: MultiplayerGameType): Promise<JoinQueueOutcome> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/multiplayer/${encodeURIComponent(gameType)}/queue`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new MultiplayerGamesApiError(data?.error || `POST /multiplayer/${gameType}/queue failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { outcome: data.outcome, room: data.room };
}

/** DELETE /multiplayer/:gameType/queue — leave matchmaking (e.g. the player cancelled while waiting). */
export async function leaveQueue(gameType: MultiplayerGameType): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/multiplayer/${encodeURIComponent(gameType)}/queue`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new MultiplayerGamesApiError(data?.error || `DELETE /multiplayer/${gameType}/queue failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/**
 * Fire-and-forget versions for when the page is closing or the screen is
 * left: `keepalive` lets the request finish after the page is gone, so the
 * player isn't left waiting in the queue (or seated in a match) as a ghost.
 */
export function leaveQueueOnExit(gameType: MultiplayerGameType): void {
  try {
    const baseUrl = requireBaseUrl();
    void fetch(`${baseUrl}/multiplayer/${encodeURIComponent(gameType)}/queue`, { method: "DELETE", headers: { ...authHeaders() }, keepalive: true }).catch(() => {});
  } catch {
    // no server configured — nothing to leave
  }
}

export function forfeitOnExit(roomId: string): void {
  try {
    const baseUrl = requireBaseUrl();
    void fetch(`${baseUrl}/multiplayer/rooms/${encodeURIComponent(roomId)}/forfeit`, { method: "POST", headers: { ...authHeaders() }, keepalive: true }).catch(() => {});
  } catch {
    // no server configured
  }
}

export interface MultiplayerQueueStatus {
  queuedGameTypes: MultiplayerGameType[];
  activeRooms: { roomId: string; gameType: MultiplayerGameType; opponentUserId: string; moveVersion: number }[];
}

/** GET /multiplayer/queue-status — a best-effort reconciliation check (e.g. on remount), NOT the primary match-delivery mechanism (that's the live push). */
export async function getQueueStatus(): Promise<MultiplayerQueueStatus> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/multiplayer/queue-status`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new MultiplayerGamesApiError(data?.error || `GET /multiplayer/queue-status failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { queuedGameTypes: data.queuedGameTypes || [], activeRooms: data.activeRooms || [] };
}

export type StartFromChallengeResult =
  | { ok: true; outcome: "created" | "already_converted"; room: MultiplayerRoom }
  | { ok: false; reason: "not_found" | "forbidden" | "invalid"; message: string };

/**
 * POST /multiplayer/from-challenge/:challengeId — converts an ACCEPTED
 * Phase 15 game_challenges row into a real room, invite-based (bypasses
 * the anonymous queue). Idempotent by design: whichever side (challenger
 * or recipient) calls this first gets "created"; the other side's call
 * gets "already_converted" with the SAME room — both are meant to be
 * called, safely, by both parties independently.
 */
export async function startFromChallenge(challengeId: string): Promise<StartFromChallengeResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/multiplayer/from-challenge/${encodeURIComponent(challengeId)}`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (res.status === 404) return { ok: false, reason: "not_found", message: data?.error || "Challenge not found." };
  if (res.status === 403) return { ok: false, reason: "forbidden", message: data?.error || "You are not a party to this game challenge." };
  if (res.status === 400) return { ok: false, reason: "invalid", message: data?.error || "This challenge can't be started as a multiplayer room." };
  if (!res.ok || !data?.success) {
    throw new MultiplayerGamesApiError(data?.error || `POST /multiplayer/from-challenge/${challengeId} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true, outcome: data.outcome, room: data.room };
}

export type GetRoomResult = { ok: true; room: MultiplayerRoom } | { ok: false; reason: "not_found" | "forbidden"; message: string };

/** GET /multiplayer/rooms/:roomId — the room's current authoritative state, from the caller's own point of view (Quiz Battle redacts unresolved correct answers per-viewer). */
export async function getRoomState(roomId: string): Promise<GetRoomResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/multiplayer/rooms/${encodeURIComponent(roomId)}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (res.status === 404) return { ok: false, reason: "not_found", message: data?.error || "Room not found." };
  if (res.status === 403) return { ok: false, reason: "forbidden", message: data?.error || "You are not a player in this room." };
  if (!res.ok || !data?.success) {
    throw new MultiplayerGamesApiError(data?.error || `GET /multiplayer/rooms/${roomId} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true, room: data.room };
}

export type SubmitMoveResult =
  | { ok: true; room: MultiplayerRoom }
  | { ok: false; reason: "not_found" | "forbidden" | "room_not_active" | "not_your_turn" | "state_out_of_date" | "invalid"; message: string; currentMoveVersion?: number };

/**
 * POST /multiplayer/rooms/:roomId/move — {moveVersion, move}. Every
 * rejection here is an EXPECTED, real possibility (stale state after a
 * missed push, a race with the opponent's own move, a disconnect) rather
 * than a bug — callers should refetch the room via getRoomState on
 * "state_out_of_date" and retry, exactly as the server's own error copy
 * says. A genuine network/server failure still throws
 * MultiplayerGamesApiError.
 */
export async function submitMove(roomId: string, moveVersion: number, move: Record<string, unknown>): Promise<SubmitMoveResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/multiplayer/rooms/${encodeURIComponent(roomId)}/move`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ moveVersion, move }),
  });
  const data = await parseJson(res);
  if (res.status === 404) return { ok: false, reason: "not_found", message: data?.error || "Room not found." };
  if (res.status === 403) return { ok: false, reason: "forbidden", message: data?.error || "You are not a player in this room." };
  if (res.status === 400) return { ok: false, reason: "invalid", message: data?.error || "That move isn't legal." };
  if (res.status === 409) {
    if (data?.code === "NOT_YOUR_TURN") return { ok: false, reason: "not_your_turn", message: data?.error || "It is not your turn." };
    if (data?.code === "STATE_OUT_OF_DATE") {
      return { ok: false, reason: "state_out_of_date", message: data?.error || "Refetch the room and retry.", currentMoveVersion: data?.currentMoveVersion };
    }
    return { ok: false, reason: "room_not_active", message: data?.error || "This room is no longer active." };
  }
  if (!res.ok || !data?.success) {
    throw new MultiplayerGamesApiError(data?.error || `POST /multiplayer/rooms/${roomId}/move failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true, room: data.room };
}

export type ForfeitResult =
  | { ok: true; room: MultiplayerRoom }
  | { ok: false; reason: "not_found" | "forbidden" | "room_not_active"; message: string };

/** POST /multiplayer/rooms/:roomId/forfeit — ends the room, awards the win to the other player. Call this when the local player deliberately leaves an active match. */
export async function forfeit(roomId: string): Promise<ForfeitResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/multiplayer/rooms/${encodeURIComponent(roomId)}/forfeit`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (res.status === 404) return { ok: false, reason: "not_found", message: data?.error || "Room not found." };
  if (res.status === 403) return { ok: false, reason: "forbidden", message: data?.error || "You are not a player in this room." };
  if (res.status === 409) return { ok: false, reason: "room_not_active", message: data?.error || "This room is no longer active." };
  if (!res.ok || !data?.success) {
    throw new MultiplayerGamesApiError(data?.error || `POST /multiplayer/rooms/${roomId}/forfeit failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true, room: data.room };
}

export interface MultiplayerMatchedEvent {
  type: "multiplayer:matched";
  roomId: string;
  gameType: MultiplayerGameType;
  opponentUserId: string;
  seat: Seat;
  moveVersion: number;
  turnUserId: string | null;
}

export interface MultiplayerStateUpdateEvent {
  type: "multiplayer:state_update";
  roomId: string;
  gameType: MultiplayerGameType;
  /** Already redacted per-viewer where applicable — see MultiplayerRoom.state's doc comment. */
  state: Record<string, unknown>;
  moveVersion: number;
  turnUserId: string | null;
  status: MultiplayerRoomStatus;
  winnerUserId: string | null;
}

export type MultiplayerGameEvent = MultiplayerMatchedEvent | MultiplayerStateUpdateEvent;

/**
 * Live "multiplayer:matched"/"multiplayer:state_update" push wiring — same
 * app-lifetime callEngine connection + "unhandledMessage" piggyback as
 * gameChallengesApi.ts's onGameChallengeEvent / signalStore.ts's
 * wireLiveNotifications / veilInvitesApi.ts's onVeilInviteEvent (see any
 * of their doc comments for why callEngine, not a screen-scoped socket, is
 * the right connection — pushToUser reaches this connection independent
 * of room/chat-thread state). Component-scoped (returns an unsubscribe).
 *
 * NOTE: "multiplayer:matched" does NOT carry the room's initial state (the
 * server never included it in the push payload — see
 * multiplayerGamesService.ts's notifyMatchedFireAndForget) — callers must
 * follow up with getRoomState(roomId) to get the actual board/dice/quiz
 * state. "multiplayer:state_update" also omits `players`/`createdAt` — a
 * caller that needs authoritative forfeit flags (e.g. to tell "opponent
 * left" apart from "opponent lost normally") should refetch via
 * getRoomState once status leaves 'active'.
 */
export function onMultiplayerGameEvent(handler: (event: MultiplayerGameEvent) => void): () => void {
  return callEngine.on("unhandledMessage", (data: any) => {
    if (data?.type === "multiplayer:matched" || data?.type === "multiplayer:state_update") {
      handler(data as MultiplayerGameEvent);
    }
  });
}
