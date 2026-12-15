import { COLORS } from '../constants/colors';
/**
 * src/lib/groupChatMembership.ts
 *
 * Real group-membership backend (skrimchat-signaling's `group_chats`/
 * `group_chat_members` tables — src/groupChatRegistry.ts,
 * src/services/groupChatService.ts — confirmed by reading both directly,
 * plus that repo's own live test/part11-group-chats.test.ts and
 * test/part10-group-chat-delivery.test.ts). Closes two previously-scoped
 * gaps at once:
 *   1. Group calling had no real roster to build `inviteeIds` from
 *      (Fix P1.1e's `call_invites` boundary — see CLAUDE.md) — every ad
 *      hoc group call join sent `inviteeIds: []`, so only whichever
 *      member's tap won the room's auto-provisioning race could ever
 *      join.
 *   2. Group chat text/attachment messages had no way to attribute a
 *      sender's role (admin/member) — only a bare `data.userId`.
 *
 * Routes used here (all requireJwtAuth, same access-token convention as
 * contactResolution.ts/deviceDirectory.ts):
 *   POST /group-chats                        — create a group; creator
 *     becomes 'admin'.
 *   GET  /group-chats/:chatId/members         — {userId, role, joinedAt}[]
 *     roster. Membership-gated (403 for a non-member), 404 for a chatId
 *     with no real backend group at all.
 *
 * Deliberately NOT a display-name resolver: this table only tracks
 * {userId, role, joinedAt}. There is no reverse "userId -> display name"
 * endpoint anywhere in skrimchat-signaling — confirmed by reading
 * userResolveRegistry.ts directly: GET /users/resolve is username->sub
 * ONLY, and its own doc comment states the response deliberately never
 * carries anything else back. Display name/avatar resolution in this app
 * therefore stays local-only, via contactResolution.ts's existing forward
 * (username -> sub) map, inverted here — see resolveGroupSenderDisplay's
 * own doc comment for the honest gap this leaves for any group member
 * this device has never resolved by username.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";
import { listResolvedContacts } from "./contactResolution";
import { getGroup, isRealGroupId } from './groupsApi';

type CachedName = { displayName: string | null; username: string | null; avatarUrl: string | null };

/**
 * Names of real group members (filled whenever a real group's roster loads).
 * CON-B87: kept on this device too, so people who left or were removed still
 * show their name on their old messages instead of "Member #abc123".
 */
const NAMES_KEY = 'skrimchat_group_member_names';
const MAX_SAVED_NAMES = 2000;
function loadSavedNames(): Map<string, CachedName> {
  try {
    const raw = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}');
    if (raw && typeof raw === 'object') return new Map(Object.entries(raw) as [string, CachedName][]);
  } catch { /* ignore */ }
  return new Map();
}
let saveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const entries = Array.from(groupNameCache.entries()).slice(-MAX_SAVED_NAMES);
      localStorage.setItem(NAMES_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch { /* storage full or blocked */ }
  }, 500);
}
class SavedNameMap extends Map<string, CachedName> {
  set(key: string, value: CachedName) {
    // Never forget a real name because a later row came back empty.
    const prev = super.get(key);
    const next: CachedName = {
      displayName: value.displayName ?? prev?.displayName ?? null,
      username: value.username ?? prev?.username ?? null,
      avatarUrl: value.avatarUrl ?? prev?.avatarUrl ?? null,
    };
    super.delete(key);
    super.set(key, next);
    if (typeof window !== 'undefined') scheduleSave();
    return this;
  }
}
export const groupNameCache: Map<string, CachedName> = (() => {
  const m = new SavedNameMap();
  if (typeof window !== 'undefined') for (const [k, v] of loadSavedNames()) Map.prototype.set.call(m, k, v);
  return m;
})();

/** Remembers a name seen in a membership notice ("Priya left"), for the same reason. */
export function rememberGroupMemberName(userId: string | null | undefined, name: string | null | undefined): void {
  if (!userId || !name) return;
  if (groupNameCache.get(userId)?.displayName) return;
  groupNameCache.set(userId, { displayName: name, username: null, avatarUrl: null });
}

/**
 * CON-B104: a local letter avatar (no third-party service). It used to load
 * api.dicebear.com with the person's real account id in the address.
 */
export function letterAvatar(name: string, colorSeed: string): string {
  const letter = (name.trim().replace(/^@/, '').charAt(0) || '?').toUpperCase();
  const color = colorForUserId(colorSeed);
  const safe = letter.replace(/[<>&"']/g, '?');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="${color}"/><text x="32" y="41" font-family="sans-serif" font-size="28" font-weight="700" fill="#fff" text-anchor="middle">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export type GroupChatRole = "admin" | "member";

export interface GroupChatMemberRow {
  userId: string;
  role: GroupChatRole;
  joinedAt: string;
}

/**
 * Carries a `code` so callers can distinguish "no real backend group
 * exists for this chatId" (an old, pre-this-feature mock-only group, or
 * a genuine typo) from a generic network/rate-limit failure — needed for
 * group calling's "fail clearly, not silently" requirement (see
 * ChatThreadScreen.tsx's onVoiceCall/onVideoCall).
 */
export class GroupChatApiError extends Error {
  code: "not_found" | "forbidden" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: GroupChatApiError["code"]) {
    super(message);
    this.code = code;
  }
}

/**
 * Creates the real backend group chat this `chatId` will use going
 * forward. The caller becomes 'admin'. Throws GroupChatApiError on any
 * failure — callers should surface `err.message` (already user-facing
 * wording) rather than silently falling back to a mock-only group, per
 * this feature's own "fail clearly, not silently" requirement.
 */
export async function createGroupChatOnBackend(chatId: string): Promise<{ chatId: string; createdBy: string; createdAt: string }> {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new GroupChatApiError("Calling isn't configured on this device yet (no signaling server URL).", "network");
  }
  const res = await fetch(`${baseUrl}/group-chats`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ chatId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    if (res.status === 429) throw new GroupChatApiError(data?.error || "Too many requests. Try again later.", "rate_limited");
    throw new GroupChatApiError(data?.error || `POST /group-chats failed: HTTP ${res.status}`, "unknown");
  }
  return { chatId: data.chatId, createdBy: data.createdBy, createdAt: data.createdAt };
}

interface CachedRoster {
  members: GroupChatMemberRow[];
  fetchedAt: number;
}

const rosterCache = new Map<string, CachedRoster>();
const inFlight = new Map<string, Promise<GroupChatMemberRow[]>>();

/** Fired (CustomEvent<{chatId: string}>) whenever fetchGroupMembers successfully refreshes a chat's cached roster — lets open chat screens re-resolve any placeholder sender info once real role data lands. */
export const GROUP_ROSTER_CHANGED_EVENT = "skrimchat_group_roster_changed";

/** Synchronous, no network — whatever's cached from the last successful fetchGroupMembers call for this chat, if any. */
export function getCachedGroupMembers(chatId: string): GroupChatMemberRow[] | undefined {
  return rosterCache.get(chatId)?.members;
}

/**
 * Fetches (or reuses an in-flight fetch of) the real member roster for
 * `chatId`. Throws GroupChatApiError('not_found') for a chatId with no
 * real backend group — an old, pre-this-feature mock-only group (see
 * mockChatDirectory.ts's `group_<timestamp>` local-only groups) or a
 * genuine typo — and 'forbidden' if this account isn't a member of the
 * group at all (matches the server's own membership-gated GET, same
 * posture as an ad hoc call room join — Fix P1.1e). Callers that must
 * degrade gracefully rather than fail (message attribution) should catch
 * and fall back to a placeholder; callers that must fail clearly (group
 * calling) should let 'not_found' propagate.
 */
export async function fetchGroupMembers(chatId: string): Promise<GroupChatMemberRow[]> {
  const existing = inFlight.get(chatId);
  if (existing) return existing;

  const promise = (async () => {
    // Real groups (gconv-…) live in the groups system — same rows for chat
    // AND group calls (the old /group-chats groups only ever had their creator).
    if (isRealGroupId(chatId)) {
      try {
        const g = await getGroup(chatId);
        const members: GroupChatMemberRow[] = (g.members || []).map(m => ({ userId: m.userId, role: m.role === 'member' ? 'member' : 'admin', joinedAt: m.joinedAt }));
        rosterCache.set(chatId, { members, fetchedAt: Date.now() });
        for (const m of g.members || []) groupNameCache.set(m.userId, { displayName: m.displayName, username: m.username, avatarUrl: m.avatarUrl });
        window.dispatchEvent(new CustomEvent(GROUP_ROSTER_CHANGED_EVENT, { detail: { chatId } }));
        return members;
      } catch (err: any) {
        const code = err?.status === 404 ? 'not_found' : err?.status === 403 ? 'forbidden' : err?.status === 429 ? 'rate_limited' : 'unknown';
        throw new GroupChatApiError(err?.message || "Couldn't load this group.", code as any);
      }
    }
    const baseUrl = getSignalingHttpUrl();
    if (!baseUrl) {
      throw new GroupChatApiError("Calling isn't configured on this device yet (no signaling server URL).", "network");
    }
    const res = await fetch(`${baseUrl}/group-chats/${encodeURIComponent(chatId)}/members`, {
      headers: { ...authHeaders() },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      if (res.status === 404) throw new GroupChatApiError(data?.error || `Group chat '${chatId}' not found.`, "not_found");
      if (res.status === 403) throw new GroupChatApiError(data?.error || `Not a member of group chat '${chatId}'.`, "forbidden");
      if (res.status === 429) throw new GroupChatApiError(data?.error || "Too many requests. Try again later.", "rate_limited");
      throw new GroupChatApiError(data?.error || `GET /group-chats/:chatId/members failed: HTTP ${res.status}`, "unknown");
    }
    const members: GroupChatMemberRow[] = Array.isArray(data.members) ? data.members : [];
    rosterCache.set(chatId, { members, fetchedAt: Date.now() });
    window.dispatchEvent(new CustomEvent(GROUP_ROSTER_CHANGED_EVENT, { detail: { chatId } }));
    return members;
  })();

  inFlight.set(chatId, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(chatId);
  }
}

export interface GroupSenderDisplay {
  senderName: string;
  senderAvatar: string;
  senderColor: string;
  senderIsAdmin: boolean;
  /** false = the name/avatar below is a deterministic placeholder, not a real resolved identity — see this function's doc comment. */
  resolved: boolean;
}

const SENDER_COLORS = [COLORS.primary.neonPurple, COLORS.primary.neonBlue, "#FF2E9F", "#FFB800", "#37E27C", "#FF5C5C"];

function colorForUserId(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  return SENDER_COLORS[Math.abs(hash) % SENDER_COLORS.length];
}

/**
 * Best-effort sender display info for a group message's real userId.
 * Synchronous and non-blocking by design (item 4: never block message
 * rendering on a slow roster/name lookup) — reads only what's already
 * cached locally.
 *
 * HONEST GAP: there is no server-side userId -> display-name endpoint
 * anywhere in skrimchat-signaling (see this module's doc comment), so
 * this can only recognize a userId that THIS device has already resolved
 * to a username via "Add Contact by Username" (contactResolution.ts).
 * Every other real member renders with a deterministic placeholder name
 * derived from their own userId (never invented) and `resolved: false`.
 * Callers should re-resolve (and update already-rendered messages)
 * whenever GROUP_ROSTER_CHANGED_EVENT or contactResolution.ts's
 * RESOLVED_CONTACTS_CHANGED_EVENT fires, in case a later lookup makes a
 * better name available — see ChatThreadScreen.tsx's subscription to both.
 *
 * `senderIsAdmin` IS always real once this chat's roster has loaded —
 * pulled from the cached GET /group-chats/:chatId/members result, never
 * guessed. Defaults to false if the roster hasn't loaded yet for this
 * chat (fetchGroupMembers is fire-and-forget from the chat-open effect,
 * never awaited here).
 */
export function resolveGroupSenderDisplay(chatId: string, userId: string): GroupSenderDisplay {
  const resolvedContact = listResolvedContacts().find(c => c.signalingUserId === userId);
  const role = getCachedGroupMembers(chatId)?.find(m => m.userId === userId)?.role;
  const senderColor = colorForUserId(userId);
  const senderIsAdmin = role === "admin";

  // Real group members' real names (instead of "Member #abc123").
  const known = groupNameCache.get(userId);
  if (known && (known.displayName || known.username)) {
    return {
      senderName: known.displayName || known.username!,
      senderAvatar: known.avatarUrl || letterAvatar(known.displayName || known.username!, userId),
      senderColor,
      senderIsAdmin,
      resolved: true,
    };
  }

  if (resolvedContact) {
    return {
      senderName: resolvedContact.username,
      senderAvatar: letterAvatar(resolvedContact.username, userId),
      senderColor,
      senderIsAdmin,
      resolved: true,
    };
  }

  const shortId = userId.length > 6 ? userId.slice(-6) : userId;
  return {
    senderName: `Member #${shortId}`,
    senderAvatar: letterAvatar('?', userId),
    senderColor,
    senderIsAdmin,
    resolved: false,
  };
}

/**
 * Group messages Part 2: the member ids to encrypt a message for. Reuses a
 * roster fetched in the last 15 s (a membership notice or "Group Info"
 * change refreshes it right away); otherwise fetches it fresh. A stale
 * roster can't leak to a removed member — the server has already dropped
 * them from the live room — it can only briefly miss a just-added one.
 */
const SEND_ROSTER_MAX_AGE_MS = 15_000;
export async function getGroupMemberIdsForSend(chatId: string): Promise<string[]> {
  const cached = rosterCache.get(chatId);
  if (cached && Date.now() - cached.fetchedAt < SEND_ROSTER_MAX_AGE_MS) return cached.members.map(m => m.userId);
  return (await fetchGroupMembers(chatId)).map(m => m.userId);
}

/** Forces the next send/roster read to fetch fresh (after a membership change). */
export function invalidateGroupRoster(chatId: string): void {
  rosterCache.delete(chatId);
}

/** CALL-B14 / CALL-B20: a person's name for call screens, from names this phone has seen; "Member" when unknown (never a raw id). */
export function callMemberName(userId: string): string {
  const hit = groupNameCache.get(userId);
  return hit?.displayName || hit?.username || "Member";
}
