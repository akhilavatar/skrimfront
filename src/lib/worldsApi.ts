/**
 * src/lib/worldsApi.ts
 *
 * Real Worlds v1 membership/roles backend (skrimchat-signaling's
 * `worlds`/`world_members`/`world_join_requests` tables — Phase 14,
 * src/worldsRegistry.ts / src/services/worldsService.ts, confirmed by
 * reading both directly). Mirrors groupChatMembership.ts's exact
 * conventions: `getSignalingHttpUrl()` for the base URL, an access-token
 * `Authorization: Bearer` header (requireJwtAuth on every route — same
 * checkpoint as group chats/device registry/group keys), a typed error
 * class so callers can branch on outcome, and no localStorage fallback —
 * a real failure here should surface as a real error to the UI.
 *
 * Route/response shapes below are taken verbatim from worldsRegistry.ts —
 * some endpoints return a bare array/object with no `{success}` envelope
 * (communities, status, pending), others wrap in `{success, ...}`. Each
 * function here handles exactly the shape its own route actually sends.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class WorldsApiError extends Error {
  code: "not_found" | "forbidden" | "conflict" | "network" | "rate_limited" | "unknown";
  /** The server's machine-readable code when it sends one (join's 409s; AGE_CHECK_NEEDED for paid Worlds — creator round 3). */
  serverCode?: string;
  constructor(message: string, code: WorldsApiError["code"], serverCode?: string) {
    super(message);
    this.code = code;
    this.serverCode = serverCode;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new WorldsApiError("Worlds aren't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): WorldsApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  return "unknown";
}

export interface CommunityListItem {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  atmosphere: string | null;
  initials: string;
  cover: string | null;
  isPrivate: boolean;
  paid: boolean;
  price: number | null;
  channelMode: "open" | "announcement";
  rules: string[];
  adminRules: string[];
  members: number;
  joined: boolean;
  /** Low round 5 (WLD-B09): waiting on a join request. */
  pending?: boolean;
  myRole?: string | null;
  /** Whether you created this World. The server never sends the owner's account id. */
  isOwner?: boolean;
  /** The creator's public profile, for the About card. */
  owner?: { username: string | null; displayName: string | null; avatar: string | null };
  createdAt?: string;
  /** Round 9 (WLD-I10): a voice room is live in this World now. */
  voiceLive?: boolean;
  /** 3D round W3: the 3D lobby's look ("plaza" when null). */
  lobbyTheme?: string | null;
  /** Sanatana Dharma round 1: 'dharma' for the official World's Yuga Yatra gate, else null. */
  experience?: string | null;
}

/** GET /skrimchat-world-members/communities — a bare array, no {success} envelope. */
// Several parts of a screen ask for the same list/status at once — share
// one request instead of firing one each (they were hitting the rate limit).
const inflight = new Map<string, Promise<any>>();
function shared<T>(key: string, run: () => Promise<T>): Promise<T> {
  const hit = inflight.get(key);
  if (hit) return hit as Promise<T>;
  const p = run().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export function listCommunities(): Promise<CommunityListItem[]> {
  return shared("communities", listCommunitiesNow);
}

async function listCommunitiesNow(): Promise<CommunityListItem[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-world-members/communities`, {
    headers: { ...authHeaders() },
  });
  if (!res.ok) {
    const data = await parseJson(res);
    throw new WorldsApiError(data?.error || `GET /skrimchat-world-members/communities failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  const data = await parseJson(res);
  return Array.isArray(data) ? data : [];
}

/** The server always makes the World's id. */
export interface CreateWorldInput {
  name: string;
  description?: string;
  category?: string;
  atmosphereId?: string;
  coverUrl?: string;
  isPrivate?: boolean;
  isPaid?: boolean;
  pricePaise?: number;
  memberRules?: string[];
  adminRules?: string[];
  channelMode?: "open" | "announcement";
}

export interface WorldRow {
  worldId: string;
  name: string;
  description: string | null;
  category: string | null;
  atmosphereId: string | null;
  coverUrl: string | null;
  isPrivate: boolean;
  isPaid: boolean;
  pricePaise: number | null;
  isOwner: boolean;
  memberRules: string[];
  adminRules: string[];
  channelMode: "open" | "announcement";
  createdAt: string;
}

/** POST /worlds — the creator becomes 'owner'. Server generates worldId if omitted. */
export async function createWorld(input: CreateWorldInput): Promise<WorldRow> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldsApiError(data?.error || `POST /worlds failed: HTTP ${res.status}`, codeForStatus(res.status), typeof data?.code === "string" ? data.code : undefined);
  }
  return data.world;
}

export type WorldMembershipLevel = "admin" | "moderator" | "member" | "explorer";

export interface MembershipStatus {
  joined: boolean;
  pending: boolean;
  level: WorldMembershipLevel;
  role: "owner" | "admin" | "moderator" | "member" | null;
  daysActive: number;
}

/** GET /skrimchat-world-members/:worldId/status — a bare object, no {success} envelope. */
export function getMembershipStatus(worldId: string): Promise<MembershipStatus> {
  return shared(`status:${worldId}`, () => getMembershipStatusNow(worldId));
}

async function getMembershipStatusNow(worldId: string): Promise<MembershipStatus> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-world-members/${encodeURIComponent(worldId)}/status`, {
    headers: { ...authHeaders() },
  });
  if (!res.ok) {
    const data = await parseJson(res);
    throw new WorldsApiError(data?.error || `GET .../status failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return parseJson(res);
}

export interface PendingRequestItem {
  id: string;
  name: string;
  requestedAt: number;
}

/** GET /skrimchat-world-members/:worldId/pending — owner/admin only. Bare array, no {success} envelope. */
export async function listPendingRequests(worldId: string): Promise<PendingRequestItem[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-world-members/${encodeURIComponent(worldId)}/pending`, {
    headers: { ...authHeaders() },
  });
  if (!res.ok) {
    const data = await parseJson(res);
    throw new WorldsApiError(data?.error || `GET .../pending failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  const data = await parseJson(res);
  return Array.isArray(data) ? data : [];
}

export interface JoinResult {
  isRejoin: boolean;
}

/**
 * POST /skrimchat-world-members/join — OPEN WORLDS ONLY. A private world
 * with no existing membership 409s with `code: "PRIVATE_WORLD_REQUIRES_REQUEST_JOIN"`
 * — callers should use requestJoinWorld for a private world instead of
 * relying on this rejection as their branch point (see WorldDetailScreen.tsx,
 * which already branches on `world.isPrivate` before calling either).
 */
export async function joinWorld(worldId: string): Promise<JoinResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-world-members/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ worldId }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldsApiError(data?.error || `POST .../join failed: HTTP ${res.status}`, codeForStatus(res.status), data?.code);
  }
  return { isRejoin: !!data.isRejoin };
}

export interface RequestJoinResult {
  /** true once already granted immediately (open world, or already a member) — false while a private-world request is genuinely pending admin approval. */
  joined: boolean;
  pending: boolean;
  isRejoin?: boolean;
}

/** POST /skrimchat-world-members/request-join — the real endpoint for private worlds. */
export async function requestJoinWorld(worldId: string): Promise<RequestJoinResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-world-members/request-join`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ worldId }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldsApiError(data?.error || `POST .../request-join failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { joined: !!data.joined, pending: !!data.pending, isRejoin: data.isRejoin };
}

/** POST /skrimchat-world-members/cancel-request — withdraws the caller's own pending request. */
export async function cancelJoinRequest(worldId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-world-members/cancel-request`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ worldId }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldsApiError(data?.error || `POST .../cancel-request failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/** POST /skrimchat-world-members/leave — self-removal only, sole-owner-protected (409 if this account is the last owner while other members remain). */
export async function leaveWorld(worldId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-world-members/leave`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ worldId }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldsApiError(data?.error || `POST .../leave failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/** POST /skrimchat-world-members/:worldId/approve — {requesterId}, owner/admin only. */
export async function approveJoinRequest(worldId: string, requesterId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-world-members/${encodeURIComponent(worldId)}/approve`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ requesterId }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldsApiError(data?.error || `POST .../approve failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/** POST /skrimchat-world-members/:worldId/deny — {requesterId}, owner/admin only. */
export async function denyJoinRequest(worldId: string, requesterId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-world-members/${encodeURIComponent(worldId)}/deny`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ requesterId }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldsApiError(data?.error || `POST .../deny failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/** POST /skrimchat-world-members/:worldId/branding — {atmosphere?, cover?}, at least one required, owner/admin only. */
export async function updateWorldAtmosphere(worldId: string, atmosphereId: string, lobbyTheme?: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-world-members/${encodeURIComponent(worldId)}/branding`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    // 3D round W3: the 3D lobby's look goes with the colours.
    body: JSON.stringify({ atmosphere: atmosphereId, ...(lobbyTheme ? { lobbyTheme } : {}) }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldsApiError(data?.error || `POST .../branding failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

export interface WorldMemberRow {
  worldId: string;
  userId: string;
  role: "owner" | "admin" | "moderator" | "member";
  joinedAt: string;
}

/**
 * POST /skrimchat-world-members/:worldId/role — {userId, role}. owner/admin
 * only; granting 'owner' itself is owner-only (a plain admin gets a real
 * 403 attempting that, confirmed by reading changeRole's doc comment in
 * worldsService.ts). The target must already be a member of this world —
 * a userId that isn't returns the same 404 as a bad worldId.
 *
 * The 409 case (demoting the sole remaining owner while other members are
 * still present) is surfaced as `WorldsApiError.serverCode === "last_owner"`
 * so the UI can show the specific "you're the only owner" message instead
 * of a generic failure toast. Note: unlike joinWorld's 409 above, this
 * route's own JSON body carries no machine-readable `code` field (confirmed
 * by reading worldsRegistry.ts directly — its 409 branch only sends
 * `{success:false, error: "..."}`) — `"last_owner"` here is synthesized
 * client-side from the HTTP status, safe only because this route has
 * exactly one possible 409 case server-side (confirmed the same way).
 */
export async function changeRole(worldId: string, userId: string, role: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-world-members/${encodeURIComponent(worldId)}/role`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ userId, role }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    if (res.status === 409) {
      throw new WorldsApiError(
        data?.error || "Cannot demote the sole remaining owner while other members are still in this world.",
        "conflict",
        "last_owner",
      );
    }
    throw new WorldsApiError(data?.error || `POST .../role failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/** DELETE /skrimchat-world-members/:worldId — owner only. */
export async function deleteWorldOnBackend(worldId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-world-members/${encodeURIComponent(worldId)}`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldsApiError(data?.error || `DELETE .../worldId failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

// -----------------------------------------------------------------------------
// Monetization Pass A (Phase 17b) — real `/worlds/:worldId/earnings` and
// `/worlds/:worldId/disable-paid-access`, confirmed against
// worldsRegistry.ts/worldsService.ts directly. Only a one-time-unlock
// model exists server-side (no subscription/expiry/payout concept) —
// callers must not imply trial/cancellation/payout fields exist.
// -----------------------------------------------------------------------------

export interface WorldEarningsPaidMember {
  userId: string;
  paidSince: string;
}

export interface WorldEarnings {
  worldId: string;
  totalPaidMembers: number;
  grossRevenuePaise: number;
  /** Entries paid with SkrimCoins — not part of grossRevenuePaise. */
  coinEntries?: number;
  members: WorldEarningsPaidMember[];
}

/**
 * GET /worlds/:worldId/earnings — owner/admin only (403 for anyone else).
 * No trial/cancelled/payout fields — none of those concepts exist in this
 * schema; see worldsService.ts's getWorldEarnings doc comment.
 */
export async function getWorldEarnings(worldId: string): Promise<WorldEarnings> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds/${encodeURIComponent(worldId)}/earnings`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldsApiError(data?.error || `GET .../earnings failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.earnings;
}

export interface DisablePaidAccessResult {
  world: WorldRow;
  /** Server-stated grandfathering note — surface this to the user verbatim/near-verbatim rather than paraphrasing away the "existing members keep access permanently" guarantee. */
  note: string;
}

/**
 * POST /worlds/:worldId/disable-paid-access — OWNER ONLY (stricter than
 * the owner/admin `isAdmin`/`level === "admin"` cutoff used elsewhere on
 * this screen — a plain admin gets a real 403 here). Flips `is_paid` to
 * false; existing paid members keep access permanently (no
 * subscription/expiry concept exists to revoke against) — see the
 * returned `note`.
 */
export async function disablePaidAccess(worldId: string): Promise<DisablePaidAccessResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds/${encodeURIComponent(worldId)}/disable-paid-access`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldsApiError(data?.error || `POST .../disable-paid-access failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { world: data.world, note: data.note };
}


// ---- Worlds fixes: single World, members, rules, report, pricing, ---------
// ---- my membership, notification settings ---------------------------------

async function worldCall(method: string, path: string, body?: unknown): Promise<any> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...authHeaders() },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await parseJson(res);
  if (!res.ok || data?.success === false) {
    throw new WorldsApiError(data?.error || `${method} ${path} failed: HTTP ${res.status}`, codeForStatus(res.status), typeof data?.code === "string" ? data.code : undefined);
  }
  return data;
}

const w = (worldId: string) => `/worlds/${encodeURIComponent(worldId)}`;

export type WorldRole = "owner" | "admin" | "moderator" | "member";

export interface WorldSummary extends CommunityListItem {
  myRole: WorldRole | null;
  pending: boolean;
}

/** GET /worlds/:id — works for non-members too (private Worlds show a join card). 404 = deleted / never existed. */
export async function getWorldSummary(worldId: string): Promise<WorldSummary> {
  return (await worldCall("GET", w(worldId))).world;
}

/** `userId` comes only to a World's owners and admins (to change roles). `isMe` marks your own row. */
export interface WorldMemberItem {
  userId?: string;
  isMe: boolean;
  role: WorldRole;
  joinedAt: string;
  username: string | null;
  displayName: string | null;
  avatar: string | null;
}

export async function listWorldMembers(worldId: string): Promise<WorldMemberItem[]> {
  return (await listWorldMembersPage(worldId)).members;
}

/** Low round 5 (WLD-B34): one page of members with the real total. */
export async function listWorldMembersPage(worldId: string, offset = 0): Promise<{ members: WorldMemberItem[]; total: number; nextOffset: number | null }> {
  const d = await worldCall("GET", `${w(worldId)}/members?offset=${Math.max(0, Math.floor(offset))}`);
  const members: WorldMemberItem[] = d.members ?? [];
  return { members, total: typeof d.total === "number" ? d.total : members.length, nextOffset: typeof d.nextOffset === "number" ? d.nextOffset : null };
}

export async function saveWorldRules(worldId: string, input: { rules?: string[]; adminRules?: string[] }): Promise<{ rules: string[]; adminRules: string[] }> {
  const d = await worldCall("PUT", `${w(worldId)}/rules`, input);
  return { rules: d.rules, adminRules: d.adminRules };
}

export async function reportWorld(worldId: string, reason: string, details?: string): Promise<void> {
  await worldCall("POST", `${w(worldId)}/report`, { reason, ...(details ? { details } : {}) });
}

export async function saveWorldPricing(worldId: string, isPaid: boolean, pricePaise?: number): Promise<{ paid: boolean; price: number | null }> {
  const d = await worldCall("PUT", `${w(worldId)}/pricing`, { isPaid, ...(pricePaise !== undefined ? { pricePaise } : {}) });
  return { paid: d.paid, price: d.price };
}

export interface MyWorldAccess {
  role: WorldRole;
  joinedAt: string;
  payment: { amountPaise: number; paidAt: string | null; method: "coins" | "razorpay" } | null;
}

export async function getMyWorldAccess(worldId: string): Promise<MyWorldAccess> {
  return (await worldCall("GET", `${w(worldId)}/my-access`)).access;
}

export interface WorldNotificationSettings {
  enabled: boolean;
  announcements: boolean;
  events: boolean;
  comments: boolean;
  joinRequests: boolean;
}

export async function getWorldNotificationSettings(worldId: string): Promise<WorldNotificationSettings> {
  return (await worldCall("GET", `${w(worldId)}/notification-settings`)).settings;
}

export async function saveWorldNotificationSettings(worldId: string, patch: Partial<WorldNotificationSettings>): Promise<WorldNotificationSettings> {
  return (await worldCall("PUT", `${w(worldId)}/notification-settings`, patch)).settings;
}
