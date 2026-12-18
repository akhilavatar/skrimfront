/**
 * src/lib/conversationsApi.ts
 *
 * Real conversation-list + message-request backend (skrimchat-signaling's
 * `conversations`/`conversation_members`/`message_requests` tables —
 * src/conversationsRegistry.ts / src/services/conversationsService.ts,
 * confirmed by reading both directly). Mirrors worldsApi.ts's exact
 * conventions: `getSignalingHttpUrl()` for the base URL, an access-token
 * `Authorization: Bearer` header (requireJwtAuth on every route), a typed
 * error class so callers can branch on outcome, and no localStorage
 * fallback — a real failure here should surface as a real error to the UI.
 *
 * Route/response shapes below are taken verbatim from conversationsRegistry.ts/
 * conversationsService.ts — every route wraps in `{success, ...}`.
 *
 * IMPORTANT, confirmed by reading the migration's own doc comment
 * (1734100000000_conversations-message-requests.cjs): `lastMessagePreview`
 * is ALWAYS null for a 1:1 conversation (this server never sees 1:1
 * plaintext — see e2e/session.ts) and, as of this backend's current scope,
 * `lastMessageAt` only ever reflects conversation-CREATION time — nothing
 * server-side updates it when a real chat message is actually sent (the WS
 * relay and this REST index are still unwired to each other). Callers must
 * not assume `lastMessageAt`/`lastMessagePreview` reflect real message
 * activity; they're accurate as ordering/read-state signals, not as a
 * message feed.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class ConversationsApiError extends Error {
  code: "not_found" | "forbidden" | "conflict" | "network" | "rate_limited" | "invalid" | "unknown";
  /** Present only where the server distinguishes its rejection with a machine-readable code (e.g. MESSAGE_REQUEST_REQUIRED, ALREADY_MUTUAL_FOLLOW). */
  serverCode?: string;
  constructor(message: string, code: ConversationsApiError["code"], serverCode?: string) {
    super(message);
    this.code = code;
    this.serverCode = serverCode;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new ConversationsApiError("Messaging isn't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): ConversationsApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  if (status === 400) return "invalid";
  return "unknown";
}

export interface ConversationParticipant {
  userId: string;
  hasProfile: boolean;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
}

export interface ConversationSummary {
  conversationId: string;
  isGroup: boolean;
  name: string | null;
  createdAt: string;
  lastMessageAt: string;
  lastMessagePreview: string | null;
  /** The CALLER's own last_read_at — null if they've never marked this conversation read. */
  lastReadAt: string | null;
  /** Every OTHER member of this conversation (the caller is excluded). */
  participants: ConversationParticipant[];
  /** Your own settings for this chat. */
  muted?: boolean;
  pinned?: boolean;
  /** The note the other person wrote with their chat request (shown at the top of a 1:1 chat). */
  requestIntro?: { fromUserId: string; text: string } | null;
  /** Someone @mentioned you in this group since you last opened it. */
  hasUnreadMention?: boolean;
}

/** GET /conversations — the caller's own conversation list, ordered by last_message_at desc (see this file's module doc comment for that field's current limitation). */
export async function listConversations(): Promise<ConversationSummary[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/conversations`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new ConversationsApiError(data?.error || `GET /conversations failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.conversations) ? data.conversations : [];
}

export type CreateConversationResult =
  | { ok: true; conversation: ConversationSummary }
  | { ok: false; reason: "requires_request"; message: string }
  | { ok: false; reason: "self"; message: string };

/**
 * POST /conversations ({participantUserId}) — a 1:1 between two users who
 * don't mutually follow each other is rejected 403 MESSAGE_REQUEST_REQUIRED;
 * returned here as a typed `{ok:false, reason:"requires_request"}` result
 * rather than thrown, so a caller can fall back to sendMessageRequest()
 * without a try/catch on an opaque error. Any OTHER failure (network,
 * rate-limited, unknown) still throws ConversationsApiError, same as every
 * other function in this file.
 */
export async function createConversation(participantUserId: string): Promise<CreateConversationResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/conversations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ participantUserId }),
  });
  const data = await parseJson(res);

  if (res.status === 403 && data?.code === "MESSAGE_REQUEST_REQUIRED") {
    return { ok: false, reason: "requires_request", message: data?.error || "You don't follow each other yet." };
  }
  if (res.status === 400 && !data?.success) {
    return { ok: false, reason: "self", message: data?.error || "You cannot start a conversation with yourself." };
  }
  if (!res.ok || !data?.success) {
    throw new ConversationsApiError(data?.error || `POST /conversations failed: HTTP ${res.status}`, codeForStatus(res.status), data?.code);
  }
  return { ok: true, conversation: data.conversation };
}

/** POST /conversations ({participantUserIds, name?}) — group create, no follow-gating. The caller is always added automatically server-side. */
export async function createGroupConversation(participantUserIds: string[], name?: string): Promise<ConversationSummary> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/conversations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ participantUserIds, ...(name ? { name } : {}) }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new ConversationsApiError(data?.error || `POST /conversations (group) failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.conversation;
}

/** PATCH /conversations/:conversationId/read — updates the caller's own last_read_at. */
export async function markConversationRead(conversationId: string): Promise<{ lastReadAt: string }> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/conversations/${encodeURIComponent(conversationId)}/read`, {
    method: "PATCH",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new ConversationsApiError(data?.error || `PATCH /conversations/${conversationId}/read failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { lastReadAt: data.lastReadAt };
}

// -----------------------------------------------------------------------------
// Connect real-features pass — GET /conversations/:id/streak. Replaces
// bondEngine.ts's localStorage-only streak simulation with the real,
// server-computed mutual-activity counter (see CLAUDE.md for the full
// writeup). 1:1-only — the server itself only tracks a streak for a
// non-group conversation; a group conversationId here just always reads
// back the honest all-zero default below.
// -----------------------------------------------------------------------------

export interface ConversationStreakSummary {
  currentStreakDays: number;
  bestStreakDays: number;
  /** Yesterday had mutual activity but today doesn't yet. */
  isAtRisk: boolean;
  /** Last day both people were active ('YYYY-MM-DD', India date), or null. Null too from an older server without this field. */
  lastActivityDate: string | null;
  /** Both people already active today — decided by the server (India date), not this device's clock. */
  doneToday: boolean;
}

export async function getConversationStreak(conversationId: string): Promise<ConversationStreakSummary> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/conversations/${encodeURIComponent(conversationId)}/streak`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new ConversationsApiError(data?.error || `GET /conversations/${conversationId}/streak failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  const lastActivityDate = typeof data.lastActivityDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.lastActivityDate) ? data.lastActivityDate : null;
  return { currentStreakDays: data.currentStreakDays ?? 0, bestStreakDays: data.bestStreakDays ?? 0, isAtRisk: !!data.isAtRisk, lastActivityDate, doneToday: !!data.doneToday };
}

export interface MessageRequestRow {
  id: string;
  requesterId: string;
  recipientId: string;
  status: "pending" | "accepted" | "declined";
  createdAt: string;
  respondedAt: string | null;
}

export type SendMessageRequestResult =
  | { ok: true; request: MessageRequestRow; alreadyAccepted: boolean }
  | { ok: false; reason: "self" | "already_mutual_follow"; message: string };

/**
 * POST /message-requests ({recipientId}) — first-contact gate. 400s
 * distinctly for self and for an already-mutual-follow pair (the caller
 * should have used createConversation() directly in that case) — both
 * returned as typed results rather than thrown, matching
 * createConversation()'s own convention.
 */
export async function sendMessageRequest(recipientId: string, introText?: string): Promise<SendMessageRequestResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/message-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ recipientId, ...(introText ? { introText } : {}) }),
  });
  const data = await parseJson(res);

  if (res.status === 400 && data?.code === "ALREADY_MUTUAL_FOLLOW") {
    return { ok: false, reason: "already_mutual_follow", message: data?.error || "You already follow each other." };
  }
  if (res.status === 400 && !data?.success) {
    return { ok: false, reason: "self", message: data?.error || "You cannot send a message request to yourself." };
  }
  if (!res.ok || !data?.success) {
    throw new ConversationsApiError(data?.error || `POST /message-requests failed: HTTP ${res.status}`, codeForStatus(res.status), data?.code);
  }
  return { ok: true, request: data.request, alreadyAccepted: data.request?.status === "accepted" };
}

export interface IncomingMessageRequestView {
  id: string;
  status: "pending" | "accepted" | "declined";
  createdAt: string;
  requester: ConversationParticipant;
  /** Short hello sent with the request, if any. */
  introText?: string | null;
}

/** GET /message-requests — pending requests where the caller is the RECIPIENT (the "Requests" tab). Outgoing requests the caller sent are not returned here. */
export async function listMessageRequests(): Promise<IncomingMessageRequestView[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/message-requests`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new ConversationsApiError(data?.error || `GET /message-requests failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.requests) ? data.requests : [];
}

/** POST /message-requests/:requestId/accept — recipient-only. Marks accepted and creates the real conversation, returned here. */
export async function acceptMessageRequest(requestId: string): Promise<ConversationSummary> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/message-requests/${encodeURIComponent(requestId)}/accept`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new ConversationsApiError(data?.error || `POST /message-requests/${requestId}/accept failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.conversation;
}

/** POST /message-requests/:requestId/decline — recipient-only. */
export async function declineMessageRequest(requestId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/message-requests/${encodeURIComponent(requestId)}/decline`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new ConversationsApiError(data?.error || `POST /message-requests/${requestId}/decline failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}


// ---- Connect fixes: online status, chat mute/pin/delete, group invite links, Vibe stories ----

async function call(method: string, path: string, body?: unknown): Promise<any> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...authHeaders() },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await parseJson(res);
  if (!res.ok || data?.success === false) {
    throw new ConversationsApiError(data?.error || `${method} ${path} failed: HTTP ${res.status}`, codeForStatus(res.status), data?.code);
  }
  return data;
}

/** true / false, or null when it isn't shown (privacy, no shared chat, blocked). */
export async function getOnlineStatus(userId: string): Promise<boolean | null> {
  const d = await call("GET", `/presence/users/${encodeURIComponent(userId)}`);
  return typeof d.online === "boolean" ? d.online : null;
}

export async function getMyOnlineStatusVisible(): Promise<boolean> {
  return !!(await call("GET", "/users/me/online-status")).visible;
}

export async function setMyOnlineStatusVisible(visible: boolean): Promise<void> {
  await call("PUT", "/users/me/online-status", { visible });
}

export interface ChatPrefs { muted: boolean; pinned: boolean; hidden: boolean; /** When a timed mute ends (null: always, or not muted). */ mutedUntil?: string | null }

/** muteForHours (8 hours, 1 week…) goes with muted: true; leave it out for "always". */
export async function setChatPrefs(conversationId: string, patch: { muted?: boolean; muteForHours?: number; pinned?: boolean; hidden?: boolean }): Promise<ChatPrefs> {
  const d = await call("PATCH", `/conversations/${encodeURIComponent(conversationId)}/me`, patch);
  return { muted: d.muted, pinned: d.pinned, hidden: d.hidden, mutedUntil: d.mutedUntil ?? null };
}

export async function getChatPrefs(conversationId: string): Promise<ChatPrefs> {
  const d = await call("GET", `/conversations/${encodeURIComponent(conversationId)}/me`);
  return { muted: d.muted, pinned: d.pinned, hidden: d.hidden, mutedUntil: d.mutedUntil ?? null };
}

export async function getGroupInviteToken(conversationId: string, reset = false): Promise<string> {
  return (await call("POST", `/groups/${encodeURIComponent(conversationId)}/invite-link`, { reset })).token;
}

export interface GroupInvitePreview { conversationId: string; name: string; avatarUrl: string | null; description?: string | null; memberCount: number; alreadyMember: boolean; requiresApproval?: boolean; requested?: boolean }

export async function previewGroupInvite(token: string): Promise<GroupInvitePreview> {
  return (await call("GET", `/group-invites/${encodeURIComponent(token)}`)).group;
}

export async function joinGroupInvite(token: string): Promise<{ conversationId: string; alreadyMember: boolean; requested: boolean }> {
  const d = await call("POST", `/group-invites/${encodeURIComponent(token)}/join`);
  return { conversationId: d.conversationId, alreadyMember: !!d.alreadyMember, requested: !!d.requested };
}

export interface VibeStory {
  id: string;
  userId: string;
  content: { text?: string; caption?: string; audioPreset?: string; mood?: string; emoji?: string; color?: string; imageUrl?: string };
  createdAt: string;
  expiresAt: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
}

export async function listVibeStories(): Promise<VibeStory[]> {
  return (await call("GET", "/vibe-stories")).stories ?? [];
}

export async function postVibeStory(content: VibeStory["content"]): Promise<VibeStory> {
  return (await call("POST", "/vibe-stories", content)).story;
}

export async function deleteMyVibeStory(): Promise<void> {
  await call("DELETE", "/vibe-stories/me");
}

// ---- Call bookmarks (saved on the server) ----
export async function listCallBookmarksApi<T = any>(): Promise<T[]> {
  return (await call("GET", "/call-bookmarks")).bookmarks ?? [];
}
export async function saveCallBookmarkApi(bookmark: Record<string, unknown>): Promise<void> {
  await call("POST", "/call-bookmarks", bookmark);
}
export async function deleteCallBookmarkApi(id: string): Promise<void> {
  await call("DELETE", `/call-bookmarks/${encodeURIComponent(id)}`);
}

/**
 * Low CON-B07: the caller's live 1:1 streaks in one call (same numbers the
 * chat header shows), keyed by conversation id.
 */
export async function listConversationStreaks(): Promise<Record<string, { currentStreakDays: number; isAtRisk: boolean; doneToday: boolean }>> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/conversations/streaks`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success || !data.streaks || typeof data.streaks !== 'object') {
    throw new ConversationsApiError(data?.error || `GET /conversations/streaks failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.streaks;
}

/**
 * Low round 3 (CON-B90): online status for up to 50 people in one call.
 * "hidden" means the person (or you) turned activity status off, or a block.
 */
export async function getPresenceMany(userIds: string[]): Promise<Record<string, { status: string; lastActiveAt: string | null }>> {
  const ids = Array.from(new Set(userIds.filter(Boolean))).slice(0, 50);
  if (!ids.length) return {};
  const d = await call("GET", `/presence?userIds=${ids.map(encodeURIComponent).join(",")}`);
  return d?.statuses && typeof d.statuses === "object" ? d.statuses : {};
}
