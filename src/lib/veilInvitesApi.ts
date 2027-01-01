/**
 * src/lib/veilInvitesApi.ts
 *
 * Real Veil invite protocol (skrimchat-signaling's `veil_invites` table —
 * src/veilInvitesRegistry.ts / src/services/veilInvitesService.ts,
 * confirmed by reading both directly). Mirrors conversationsApi.ts's exact
 * conventions: getSignalingHttpUrl() for the base URL, an access-token
 * `Authorization: Bearer` header (requireJwtAuth on every route), a typed
 * error class, no localStorage fallback.
 *
 * IMPORTANT, per veilInvitesRegistry.ts's own "PRIVACY BOUNDARY" doc
 * comment: a Veil invite is deliberately never delivered through the
 * general notifications system (GET /notifications / the Signal feed) —
 * who is attempting to Veil-chat with whom is more sensitive than an
 * ordinary follow/reaction/message-request. Its live push rides its OWN
 * WS message types instead — "veil-invite-received" pushed to the
 * recipient on send, "veil-invite-accepted"/"veil-invite-declined" pushed
 * back to the ORIGINAL SENDER once the recipient responds — all via
 * pushToUser directly, landing on whatever WS connection a device
 * currently has open. See onVeilInviteEvent below for how main-app taps
 * into that.
 *
 * Sender/recipient rows carry only a bare userId — no display name/avatar
 * is denormalized server-side (confirmed by veilInvitesService.ts's own
 * doc comment: "resolve identity against your own user-profile store
 * separately", same precedent as group chat membership / GET
 * /users/resolve). resolveVeilCounterpartDisplay mirrors
 * groupChatMembership.ts's resolveGroupSenderDisplay placeholder
 * convention exactly for the honest "never resolved this account by
 * username" case.
 *
 * Room id: veilInvitesService.ts's server-side `veilRoomId(a, b)` produces
 * a deterministic, sorted `veil-<first>:<second>` id, provisioned as a
 * real, mutually-joinable ad hoc room the moment an invite is accepted
 * (respondToVeilInvite -> ensureMutualAdHocRoom). veilChatConnection.ts's
 * own `deriveVeilPairRoomId` must produce the IDENTICAL string for the
 * same pair or the two sides would each join a different room and never
 * see each other's messages — see the fix applied to that file alongside
 * this one.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";
import { listResolvedContacts } from "./contactResolution";
import { callEngine } from "./e2e/calling/callEngine";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class VeilInvitesApiError extends Error {
  code: "not_found" | "forbidden" | "conflict" | "network" | "rate_limited" | "invalid" | "unknown";
  constructor(message: string, code: VeilInvitesApiError["code"]) {
    super(message);
    this.code = code;
  }
}

// Low round 9 (VEL-B11): when the phone can't reach the server, fetch throws
// the browser's own "Failed to fetch". Say it in plain words instead.
async function veilFetch(input: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch {
    throw new VeilInvitesApiError("Can't reach Veil right now. Check your internet and try again.", "network");
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new VeilInvitesApiError("Veil isn't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): VeilInvitesApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  if (status === 400) return "invalid";
  return "unknown";
}

export type VeilInviteStatus = "pending" | "accepted" | "declined";

export interface VeilInviteRow {
  id: string;
  senderUserId: string;
  recipientUserId: string;
  status: VeilInviteStatus;
  createdAt: string;
  respondedAt: string | null;
  /** The other person's name/photo (pending/sent lists). */
  counterpart?: VeilCounterpartProfile | null;
}

export interface VeilCounterpartProfile {
  userId: string; username: string | null; displayName: string | null; avatarUrl: string | null;
  /** Connect & Veil round 4: displayName is this person's Veil name. */
  veilName?: boolean;
  /** Connect & Veil round 4: built-in Veil avatar id (see lib/veil/veilAvatars.ts). */
  veilAvatar?: string | null;
}

export interface VeilConnection { inviteId: string; roomId: string; connectedAt: string; counterpart: VeilCounterpartProfile }

/** GET /veil-invites/connections — your real Veil chats. */
export async function getVeilConnections(): Promise<VeilConnection[]> {
  const baseUrl = requireBaseUrl();
  const res = await veilFetch(`${baseUrl}/veil-invites/connections`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new VeilInvitesApiError(data?.error || `GET /veil-invites/connections failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.connections) ? data.connections : [];
}

/** DELETE /veil-invites/connections/:userId — leave a Veil chat (for both people). */
export async function removeVeilConnection(otherUserId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await veilFetch(`${baseUrl}/veil-invites/connections/${encodeURIComponent(otherUserId)}`, { method: "DELETE", headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new VeilInvitesApiError(data?.error || `Couldn't leave this Veil chat (HTTP ${res.status})`, codeForStatus(res.status));
  }
}

/** Display name for a Veil contact, from the server's profile when we have it. */
export function veilDisplayName(p: VeilCounterpartProfile | null | undefined, fallbackUserId: string): string {
  if (p?.displayName) return p.displayName;
  if (p?.username) return `@${p.username}`;
  return resolveVeilCounterpartDisplay(fallbackUserId).name;
}

export type SendVeilInviteResult =
  | { ok: true; outcome: "pending"; invite: VeilInviteRow; isNew: boolean }
  | { ok: true; outcome: "already_connected"; roomId: string }
  | { ok: false; reason: "self"; message: string };

/**
 * POST /veil-invites ({recipientUserId}). Idempotent server-side (see
 * veilInvitesService.ts's createVeilInvite doc comment) — an existing
 * pending invite in EITHER direction, or an existing accepted connection,
 * is returned as-is rather than duplicated. `isNew` distinguishes a fresh
 * 201 from a 200 "you already have a pending invite with this person".
 */
export async function sendVeilInvite(recipientUserId: string): Promise<SendVeilInviteResult> {
  const baseUrl = requireBaseUrl();
  const res = await veilFetch(`${baseUrl}/veil-invites`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ recipientUserId }),
  });
  const data = await parseJson(res);

  if (res.status === 400 && !data?.success) {
    return { ok: false, reason: "self", message: data?.error || "You cannot send a Veil invite to yourself." };
  }
  if (!res.ok || !data?.success) {
    throw new VeilInvitesApiError(data?.error || `POST /veil-invites failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  if (data.outcome === "already_connected") {
    return { ok: true, outcome: "already_connected", roomId: data.roomId };
  }
  return { ok: true, outcome: "pending", invite: data.invite, isNew: res.status === 201 };
}

/** GET /veil-invites/pending — the caller's own INCOMING pending invites ("Someone sent a Veil invitation"). */
export async function getPendingVeilInvites(): Promise<VeilInviteRow[]> {
  const baseUrl = requireBaseUrl();
  const res = await veilFetch(`${baseUrl}/veil-invites/pending`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new VeilInvitesApiError(data?.error || `GET /veil-invites/pending failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.invites) ? data.invites : [];
}

/** GET /veil-invites/sent — the caller's own OUTGOING pending invites. */
export async function getSentVeilInvites(): Promise<VeilInviteRow[]> {
  const baseUrl = requireBaseUrl();
  const res = await veilFetch(`${baseUrl}/veil-invites/sent`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new VeilInvitesApiError(data?.error || `GET /veil-invites/sent failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.invites) ? data.invites : [];
}

export type RespondVeilInviteResult =
  | { ok: true; roomId: string; invite: VeilInviteRow }
  | { ok: false; reason: "not_found" | "forbidden" | "conflict"; message: string };

/**
 * POST /veil-invites/:id/accept — recipient-only. Provisions the real
 * mutual ad hoc room server-side (veilInvitesService.ts's
 * respondToVeilInvite -> ensureMutualAdHocRoom) — the returned `roomId`
 * matches veilChatConnection.ts's deriveVeilPairRoomId exactly (both use
 * the identical sorted "veil-<a>:<b>" scheme), so both parties can `join`
 * that room immediately over the existing 1:1 encrypted chat relay.
 */
export async function acceptVeilInvite(id: string): Promise<RespondVeilInviteResult> {
  const baseUrl = requireBaseUrl();
  const res = await veilFetch(`${baseUrl}/veil-invites/${encodeURIComponent(id)}/accept`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (res.status === 404) return { ok: false, reason: "not_found", message: data?.error || "Invite not found." };
  if (res.status === 403) return { ok: false, reason: "forbidden", message: data?.error || "You are not the recipient of this invite." };
  if (res.status === 409) return { ok: false, reason: "conflict", message: data?.error || "This invite was already responded to." };
  if (!res.ok || !data?.success) {
    throw new VeilInvitesApiError(data?.error || `POST /veil-invites/${id}/accept failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true, roomId: data.roomId, invite: data.invite };
}

export type DeclineVeilInviteResult =
  | { ok: true }
  | { ok: false; reason: "not_found" | "forbidden" | "conflict"; message: string };

/** POST /veil-invites/:id/decline — recipient-only. No room/connection of any kind is created; the sender is pushed a "veil-invite-declined" live event (see onVeilInviteEvent) but is never told WHY. */
export async function declineVeilInvite(id: string): Promise<DeclineVeilInviteResult> {
  const baseUrl = requireBaseUrl();
  const res = await veilFetch(`${baseUrl}/veil-invites/${encodeURIComponent(id)}/decline`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (res.status === 404) return { ok: false, reason: "not_found", message: data?.error || "Invite not found." };
  if (res.status === 403) return { ok: false, reason: "forbidden", message: data?.error || "You are not the recipient of this invite." };
  if (res.status === 409) return { ok: false, reason: "conflict", message: data?.error || "This invite was already responded to." };
  if (!res.ok || !data?.success) {
    throw new VeilInvitesApiError(data?.error || `POST /veil-invites/${id}/decline failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ok: true };
}

export interface VeilCounterpartDisplay {
  name: string;
  avatar: string;
  resolved: boolean;
}

/**
 * Best-effort display for a bare userId on an invite row. Mirrors
 * groupChatMembership.ts's resolveGroupSenderDisplay placeholder
 * convention exactly: a userId this device has separately resolved via
 * "Add Contact by Username" (contactResolution.ts's forward map, inverted
 * locally) gets its real username; every other real userId renders a
 * deterministic, honest placeholder — never an invented name.
 */
export function resolveVeilCounterpartDisplay(userId: string): VeilCounterpartDisplay {
  const resolvedContact = listResolvedContacts().find(c => c.signalingUserId === userId);
  if (resolvedContact) {
    return {
      name: resolvedContact.username,
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(resolvedContact.username)}`,
      resolved: true,
    };
  }
  const shortId = userId.length > 6 ? userId.slice(-6) : userId;
  return {
    name: `Veil user #${shortId}`,
    avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(userId)}`,
    resolved: false,
  };
}

export interface VeilInviteEvent {
  type: "veil-invite-received" | "veil-invite-accepted" | "veil-invite-declined";
  invite: VeilInviteRow;
  /** Only present on "veil-invite-accepted" (see veilInvitesService.ts's respondToVeilInvite). */
  roomId?: string;
}

/**
 * Live "veil-invite-*" WS push wiring. Rides the SAME app-lifetime
 * callEngine connection signalStore.ts's wireLiveNotifications already
 * established for "notification:new" (see that file's own doc comment for
 * why callEngine, not a chat-thread-scoped listener, is the right
 * connection: it's the only one open for the whole app session,
 * independent of which screen is mounted — confirmed by grepping every
 * `new WebSocket(` call site in this app). callEngine.ts's handleSignal
 * has no case for any "veil-invite-*" type, so it falls through to the
 * existing `default: this.emit("unhandledMessage", data)` branch — the
 * same piggyback mechanism streamTransport.ts/signalStore.ts already use;
 * no callEngine.ts changes needed.
 *
 * Deliberately NOT a module-singleton like wireLiveNotifications (which
 * wires once for the app's whole lifetime): VeilUnlockedInbox only exists
 * while the Veil screen is unlocked and mounted, so this returns an
 * unsubscribe function for a component-scoped effect to call on unmount.
 *
 * Handles "veil-invite-accepted"/"veil-invite-declined" too, not just the
 * "veil-invite-received" this feature's own instructions named — both are
 * pushed back to the ORIGINAL SENDER by the exact same mechanism, and a
 * sent invite that was just accepted/declined elsewhere needs to disappear
 * from that device's own "sent" list live, the same way a new incoming one
 * needs to appear.
 */
export function onVeilInviteEvent(handler: (event: VeilInviteEvent) => void): () => void {
  return callEngine.on("unhandledMessage", (data: any) => {
    if (
      data?.type === "veil-invite-received" ||
      data?.type === "veil-invite-accepted" ||
      data?.type === "veil-invite-declined"
    ) {
      if (!data.invite) return;
      handler({ type: data.type, invite: data.invite, roomId: data.roomId });
    }
  });
}


/** Other live Veil pushes on the app connection: a message waiting in a Veil chat you don't have open, and a Veil chat that was ended. */
export type VeilServerEvent =
  | { type: 'veil-message-waiting'; roomId: string }
  | { type: 'veil-connection-removed'; roomId: string; byUserId: string };

/** Connect & Veil round 5: the server just wiped your Veil (safety wipe). */
export function onVeilWiped(handler: () => void): () => void {
  return callEngine.on("unhandledMessage", (data: any) => {
    if (data?.type === "veil-wiped") handler();
  });
}

export function onVeilServerEvent(handler: (event: VeilServerEvent) => void): () => void {
  return callEngine.on("unhandledMessage", (data: any) => {
    if ((data?.type === "veil-message-waiting" || data?.type === "veil-connection-removed") && typeof data.roomId === "string") {
      handler(data as VeilServerEvent);
    }
  });
}
