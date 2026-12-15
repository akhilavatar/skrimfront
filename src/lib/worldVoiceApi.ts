/**
 * src/lib/worldVoiceApi.ts
 *
 * Real World Voice Rooms REST discovery/session-lifecycle client
 * (skrimchat-signaling's `src/worldVoiceRegistry.ts` /
 * `src/services/worldVoiceService.ts` — confirmed by reading both
 * directly). Mirrors worldsApi.ts's exact conventions
 * (`getSignalingHttpUrl()`, an access-token `Authorization: Bearer`
 * header, a typed error class, no localStorage fallback).
 *
 * IMPORTANT — this is a THIN layer over the already-real WS/LiveKit voice
 * room system that `src/store/voiceRoomStore.ts`/`src/lib/e2e/calling/
 * callEngine.ts` already implement (Phase 16, see CLAUDE.md). It does NOT
 * replace that system:
 *   - `startVoiceRoom`/`getActiveVoiceRoom` are used for real cross-device
 *     discovery (so a member who hasn't joined yet can see a room is
 *     live, closing Phase 16's own documented "isLive only reflects my
 *     own connection" gap) and to obtain a real, persisted session id.
 *   - The actual audio connection still goes through the EXISTING
 *     `connectWorldVoiceRoom` -> `callEngine.joinWorldVoiceRoom` WS+LiveKit
 *     path — this file's own `join`/`start` responses include a LiveKit
 *     token, but per `worldVoiceService.ts`'s own doc comment that token
 *     alone has no persistent WS registration (no live presence, no room
 *     broadcasts) unless a WS `join` for the same roomId also happens —
 *     which the existing call-engine path already does, minting its own
 *     equally-valid token via the identical underlying adapter. Reusing
 *     that existing, already-verified connection logic (rather than
 *     hand-rolling a second LiveKit client connection from this file's
 *     token) is what "reuse the existing call-UI, don't build a second
 *     one" means in practice here.
 *   - `endVoiceRoom` is a genuinely NEW capability with no WS equivalent
 *     — a real "force end for everyone" (broadcasts `voice-room-session-
 *     ended` to every connected participant), closing the other Phase 16
 *     gap where "End Room" could only ever really end the session if the
 *     ender happened to be the last participant.
 *   - `muteParticipant`/`promoteParticipant` are included here per this
 *     module's task scope, but produce the IDENTICAL server broadcast
 *     the pre-existing WS `host-mute-participant`/`voice-room-approve-
 *     speaker` messages already produce (confirmed in
 *     `worldVoiceService.ts`'s own doc comments) — voiceRoomStore.ts's
 *     UI-facing mute/promote actions intentionally keep using the
 *     existing, already live-verified WS path rather than switching to
 *     these for no functional gain; see that file's comments.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class WorldVoiceApiError extends Error {
  code: "not_found" | "forbidden" | "conflict" | "unavailable" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: WorldVoiceApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new WorldVoiceApiError("Voice rooms aren't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): WorldVoiceApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 409) return "conflict";
  if (status === 503) return "unavailable";
  if (status === 429) return "rate_limited";
  return "unknown";
}

/** The three cosmetic "vibes" the real backend recognizes — see worldVoiceSchemas.ts's ROOM_FORMATS. Main-app's RoomCreationSheet offers 6 (campfire/roundtable/stage/lounge/debate/studio); the extra 3 are mapped onto the closest of these via mapRoomTypeToServerFormat in voiceRoomStore.ts, since the server has no slots for them and this field is purely cosmetic metadata (no behavioral effect — confirmed in worldVoiceService.ts's own FORMAT INTERPRETATION doc comment). */
export const WORLD_VOICE_ROOM_FORMATS = ["campfire", "roundtable", "stage"] as const;
export type WorldVoiceRoomFormat = (typeof WORLD_VOICE_ROOM_FORMATS)[number];

export type VoiceParticipantRole = "host" | "speaker" | "listener";

export interface VoiceSessionRow {
  id: string;
  worldId: string;
  roomId: string;
  roomFormat: WorldVoiceRoomFormat;
  title: string | null;
  startedByUserId: string;
  status: "active" | "ended";
  createdAt: string;
  endedAt: string | null;
}

function mapSession(raw: any): VoiceSessionRow {
  return {
    id: raw.id,
    worldId: raw.worldId,
    roomId: raw.roomId,
    roomFormat: raw.roomFormat,
    title: raw.title ?? null,
    startedByUserId: raw.startedByUserId,
    status: raw.status,
    createdAt: raw.createdAt,
    endedAt: raw.endedAt ?? null,
  };
}

export interface StartVoiceRoomResult {
  alreadyActive: boolean;
  session: VoiceSessionRow;
  /** Only present when `alreadyActive` is false (a brand new session) — see this file's own module doc comment for why main-app doesn't consume this directly for the connection itself. */
  token?: string;
  mediaServerEndpoint?: string;
}

/** POST /worlds/:worldId/voice-rooms — "+ Start a Room". Idempotent: if a session is already active for this world, returns it (alreadyActive: true) rather than erroring. World-member-only. */
export async function startVoiceRoom(
  worldId: string,
  roomFormat: WorldVoiceRoomFormat,
  title?: string,
): Promise<StartVoiceRoomResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds/${encodeURIComponent(worldId)}/voice-rooms`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ roomFormat, ...(title ? { title } : {}) }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldVoiceApiError(data?.error || `POST .../voice-rooms failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return {
    alreadyActive: !!data.alreadyActive,
    session: mapSession(data.session),
    token: data.token,
    mediaServerEndpoint: data.mediaServerEndpoint,
  };
}

/** Someone live in the room right now, with their public names (Medium round 7, WLD-B25). */
export interface VoiceRoomParticipantInfo {
  userId: string;
  role: VoiceParticipantRole;
  username: string | null;
  displayName: string | null;
  avatar: string | null;
}

export interface ActiveVoiceRoomResult {
  session: VoiceSessionRow | null;
  participantCount: number;
  myRole: VoiceParticipantRole | null;
  participants: VoiceRoomParticipantInfo[];
}

/**
 * GET /worlds/:worldId/voice-rooms/active — real cross-device discovery:
 * lets a world member see a voice room is live (with a real, live
 * participant count) WITHOUT joining it first. World-member-only.
 */
export async function getActiveVoiceRoom(worldId: string): Promise<ActiveVoiceRoomResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds/${encodeURIComponent(worldId)}/voice-rooms/active`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldVoiceApiError(data?.error || `GET .../voice-rooms/active failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return {
    session: data.session ? mapSession(data.session) : null,
    participantCount: data.participantCount ?? 0,
    myRole: data.myRole ?? null,
    participants: Array.isArray(data.participants) ? data.participants : [],
  };
}

export interface JoinVoiceRoomResult {
  roomId: string;
  token: string;
  mediaServerEndpoint: string;
  role: VoiceParticipantRole;
}

/** POST /voice-rooms/:sessionId/join — mints a real LiveKit credential for an already-active session and registers real Postgres room-membership. See this file's module doc comment for why main-app's actual connection still goes through the existing callEngine WS+LiveKit path rather than this token directly. */
export async function joinVoiceRoom(sessionId: string): Promise<JoinVoiceRoomResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/voice-rooms/${encodeURIComponent(sessionId)}/join`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldVoiceApiError(data?.error || `POST .../join failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { roomId: data.roomId, token: data.token, mediaServerEndpoint: data.mediaServerEndpoint, role: data.role };
}

/** POST /voice-rooms/:sessionId/leave — real per-participant leave bookkeeping (distinct from, and complementary to, the existing WS `leave` message main-app's callEngine already sends). `sessionEnded` is true only if this emptied the session. */
export async function leaveVoiceRoom(sessionId: string): Promise<{ sessionEnded: boolean }> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/voice-rooms/${encodeURIComponent(sessionId)}/leave`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldVoiceApiError(data?.error || `POST .../leave failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { sessionEnded: !!data.sessionEnded };
}

/** POST /voice-rooms/:sessionId/end — host (or world owner/admin) only. Real "force end for everyone": broadcasts `voice-room-session-ended` to every connected participant. This is the one genuinely NEW capability with no pre-existing WS equivalent — see this file's module doc comment. */
export async function endVoiceRoom(sessionId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/voice-rooms/${encodeURIComponent(sessionId)}/end`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldVoiceApiError(data?.error || `POST .../end failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/** POST /voice-rooms/:sessionId/participants/:userId/mute — host/moderator-only, mutes/unmutes SOMEONE ELSE. Produces the identical `participant-mute-changed` broadcast the pre-existing WS `host-mute-participant` message already does. */
export async function muteParticipant(sessionId: string, userId: string, muted: boolean = true): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/voice-rooms/${encodeURIComponent(sessionId)}/participants/${encodeURIComponent(userId)}/mute`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ muted }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldVoiceApiError(data?.error || `POST .../mute failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/** POST /voice-rooms/:sessionId/participants/:userId/promote — host-only, promotes a listener to speaker. Produces the identical `voice-room-speaker-approved` broadcast the pre-existing WS `voice-room-approve-speaker` message already does. */
export async function promoteParticipant(sessionId: string, userId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/voice-rooms/${encodeURIComponent(sessionId)}/participants/${encodeURIComponent(userId)}/promote`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldVoiceApiError(data?.error || `POST .../promote failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}
