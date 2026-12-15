/**
 * src/lib/gameChallengesApi.ts
 *
 * Real Game Challenge delivery (skrimchat-signaling's
 * src/gameChallengesRegistry.ts / src/services/gameChallengesService.ts —
 * confirmed by reading both directly). Mirrors userProfileApi.ts's/
 * conversationsApi.ts's exact conventions: `getSignalingHttpUrl()`, an
 * access-token `Authorization: Bearer` header, a typed error class, no
 * localStorage fallback.
 *
 * HONEST SCOPING NOTE, carried over from the server's own doc comment:
 * this makes the CHALLENGE SOCIAL LAYER real — sending, accepting,
 * declining, and expiring a challenge are all genuinely delivered and
 * stateful. It does NOT validate real game scores — this repo's Discover
 * games are local-only single-player with no real multiplayer/score-
 * verification backend. `scoreToBeat` is trusted as given from the
 * challenger, same as it already displayed before this pass — see
 * ChatThreadScreen.tsx's challenge card for the UI note this drives.
 *
 * 1:1-conversation-only, same boundary as the real conversations-streak
 * feature — `conversationId` must be a real row in the `conversations`
 * table (a `dm-<a>:<b>` id from the real conversations backend), not a
 * chatId in the mock/legacy sense. See conversationDirectory.ts's
 * `isRealConversationId`.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";
import { callEngine } from "./e2e/calling/callEngine";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class GameChallengesApiError extends Error {
  code: "not_found" | "forbidden" | "conflict" | "network" | "rate_limited" | "invalid" | "blocked" | "unknown";
  constructor(message: string, code: GameChallengesApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new GameChallengesApiError("Game challenges aren't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): GameChallengesApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  if (status === 400) return "invalid";
  return "unknown";
}

/** The server's real, fixed GAME_TYPES enum (gameChallengeSchemas.ts) — everything else main-app's GameChallengePicker offers has no server-side equivalent. */
export const SERVER_GAME_TYPES = ["snake", "emoji_guess", "tic_tac_toe", "quiz_battle", "snakes_ladders"] as const;
export type ServerGameType = (typeof SERVER_GAME_TYPES)[number];

/**
 * main-app's AVAILABLE_GAMES ids don't all map onto the server's real
 * enum (only 5 of 13 do, and "quiz" needs renaming to "quiz_battle") —
 * returns undefined for a game with no real delivery mechanism, so the
 * caller can tell the user honestly rather than silently pretending a
 * challenge for e.g. "chess" was delivered.
 */
export function mapClientGameIdToServerGameType(clientGameId: string): ServerGameType | undefined {
  if (clientGameId === "quiz") return "quiz_battle";
  return (SERVER_GAME_TYPES as readonly string[]).includes(clientGameId) ? (clientGameId as ServerGameType) : undefined;
}

export interface GameChallenge {
  id: string;
  conversationId: string;
  challengerUserId: string;
  gameType: ServerGameType;
  challengeMessage: string | null;
  scoreToBeat: number | null;
  status: "pending" | "accepted" | "declined" | "expired";
  expiresAt: string;
  createdAt: string;
  respondedAt: string | null;
  /** Who won (null with completedAt set: a draw). */
  winnerUserId?: string | null;
  /** Set once the server has recorded the result and sent it to both players. */
  completedAt?: string | null;
  challengerScore?: number | null;
  opponentScore?: number | null;
  forfeitedBy?: string | null;
}

export type CreateGameChallengeResult =
  | { ok: true; challenge: GameChallenge }
  | { ok: false; reason: "not_found" | "invalid" | "forbidden" | "blocked"; message: string };

/** POST /game-challenges — real-time delivery to the conversation's other member via pushToUser ("game-challenge-received"), see onGameChallengeEvent below. */
export async function createGameChallenge(
  conversationId: string,
  gameType: ServerGameType,
  opts?: { challengeMessage?: string; scoreToBeat?: number; expiresInSeconds?: number },
): Promise<CreateGameChallengeResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/game-challenges`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ conversationId, gameType, ...opts }),
  });
  const data = await parseJson(res);
  if (res.status === 404) return { ok: false, reason: "not_found", message: data?.error || "Conversation not found." };
  if (res.status === 400) return { ok: false, reason: "invalid", message: data?.error || "Invalid challenge." };
  if (res.status === 403 && data?.code === "USER_BLOCKED") return { ok: false, reason: "blocked", message: data?.error || "You cannot challenge this user." };
  if (res.status === 403) return { ok: false, reason: "forbidden", message: data?.error || "You are not a member of this conversation." };
  if (!res.ok || !data?.success) {
    throw new GameChallengesApiError(data?.error || `POST /game-challenges failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true, challenge: data.challenge };
}

/** GET /game-challenges/:conversationId — every challenge (any status) for this conversation, membership-gated. */
export async function listGameChallenges(conversationId: string): Promise<GameChallenge[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/game-challenges/${encodeURIComponent(conversationId)}`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new GameChallengesApiError(data?.error || `GET /game-challenges/${conversationId} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.challenges || [];
}

export type RespondToChallengeResult =
  | { ok: true; challenge: GameChallenge }
  | { ok: false; reason: "not_found" | "forbidden" | "conflict"; message: string; status?: string };

/** POST /game-challenges/:challengeId/accept|decline — recipient-only, real and stateful. */
export async function respondToGameChallenge(challengeId: string, accept: boolean): Promise<RespondToChallengeResult> {
  const baseUrl = requireBaseUrl();
  const action = accept ? "accept" : "decline";
  const res = await fetch(`${baseUrl}/game-challenges/${encodeURIComponent(challengeId)}/${action}`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (res.status === 404) return { ok: false, reason: "not_found", message: data?.error || "Challenge not found." };
  if (res.status === 403) return { ok: false, reason: "forbidden", message: data?.error || "You are not the recipient of this challenge." };
  if (res.status === 409) return { ok: false, reason: "conflict", message: data?.error || "Already responded to.", status: data?.status };
  if (!res.ok || !data?.success) {
    throw new GameChallengesApiError(data?.error || `POST /game-challenges/${challengeId}/${action} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true, challenge: data.challenge };
}

export type RecordResultOutcome =
  | { ok: true; challenge: GameChallenge }
  | { ok: false; reason: "not_found" | "forbidden" | "conflict" | "network"; message: string };

/**
 * POST /game-challenges/:challengeId/result — asks the server to record how
 * the challenge ended. The server works the result out from its own records
 * (the finished match, or the real scores), never from numbers we send, and
 * pushes "game-challenge-completed" to both players. Safe to call twice.
 */
export async function recordGameChallengeResult(challengeId: string, opts?: { forfeit?: boolean }): Promise<RecordResultOutcome> {
  let res: Response;
  try {
    res = await fetch(`${requireBaseUrl()}/game-challenges/${encodeURIComponent(challengeId)}/result`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(opts?.forfeit ? { forfeit: true } : {}),
    });
  } catch (err) {
    return { ok: false, reason: "network", message: err instanceof Error ? err.message : "Network error" };
  }
  const data = await parseJson(res);
  if (res.ok && data?.success) return { ok: true, challenge: data.challenge };
  const reason = res.status === 404 ? "not_found" : res.status === 403 ? "forbidden" : res.status === 409 ? "conflict" : "network";
  return { ok: false, reason, message: data?.error || `HTTP ${res.status}` };
}

export interface GameChallengeEvent {
  type: "game-challenge-received" | "game-challenge-accepted" | "game-challenge-declined" | "game-challenge-completed" | "game-challenge-won";
  challenge: GameChallenge;
}

/**
 * Live "game-challenge-*" WS push wiring — same app-lifetime callEngine
 * connection + "unhandledMessage" piggyback as signalStore.ts's
 * wireLiveNotifications / veilInvitesApi.ts's onVeilInviteEvent (see
 * either's doc comment for why callEngine, not a chat-thread-scoped
 * socket, is the right connection). Component-scoped (returns an
 * unsubscribe) — only a mounted chat thread for the relevant conversation
 * cares about these.
 */
export function onGameChallengeEvent(handler: (event: GameChallengeEvent) => void): () => void {
  return callEngine.on("unhandledMessage", (data: any) => {
    if (
      (data?.type === "game-challenge-received" ||
        data?.type === "game-challenge-accepted" ||
        data?.type === "game-challenge-declined" ||
        data?.type === "game-challenge-completed" ||
        data?.type === "game-challenge-won") &&
      data.challenge
    ) {
      handler({ type: data.type, challenge: data.challenge });
    }
  });
}
