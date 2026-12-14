/**
 * src/lib/contactResolution.ts
 *
 * "Add contact by username" — turns a typed username into the real
 * signaling `sub` callEngine.call() actually needs, via skrimchat-signaling's
 * GET /users/resolve?username=... (requireJwtAuth — same access-token
 * convention as deviceDirectory.ts's authHeaders(), confirmed by reading
 * that route's middleware directly: it reuses the exact same JwtVerifier as
 * the WS upgrade path, which only accepts an access token's `client_id`
 * claim, never an ID token).
 *
 * Resolved mappings (username -> real signalingUserId) are persisted to
 * localStorage, mirroring chatFolders.ts's/chatLock.ts's existing
 * storage-plus-window-event pattern rather than introducing a new store.
 * This is intentionally the ONLY thing persisted here — it does not create
 * or touch any chat/contact list entry itself; callers (e.g.
 * mockChatDirectory.ts's getChatById) merge this in by username at read
 * time.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

const RESOLVED_CONTACTS_KEY = "skrimchat_resolved_contacts";
export const RESOLVED_CONTACTS_CHANGED_EVENT = "skrimchat_resolved_contacts_changed";

export interface ResolvedContact {
  username: string;
  signalingUserId: string;
  resolvedAt: number;
}

function readResolvedContacts(): Record<string, ResolvedContact> {
  try {
    const raw = localStorage.getItem(RESOLVED_CONTACTS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeResolvedContacts(map: Record<string, ResolvedContact>): void {
  localStorage.setItem(RESOLVED_CONTACTS_KEY, JSON.stringify(map));
  window.dispatchEvent(new Event(RESOLVED_CONTACTS_CHANGED_EVENT));
}

/**
 * Trims and strips a leading "@" only — deliberately NOT lowercased.
 * Usernames the user is asked to type ("exact username") may be
 * case-sensitive depending on the Cognito user pool's configuration;
 * silently lowercasing here would send a different string than what the
 * user typed and could resolve nothing, or the wrong account, for a
 * mixed-case username. Used both as the value sent to GET /users/resolve
 * and as the local storage key, so a lookup by the same typed username
 * always finds its own resolved entry.
 */
function normalizeUsername(username: string): string {
  return username.trim().replace(/^@/, "");
}

/** Locally-known mapping for a username, if it's been resolved before — no network call. */
export function getResolvedContact(username: string): ResolvedContact | null {
  if (!username) return null;
  return readResolvedContacts()[normalizeUsername(username)] || null;
}

export function listResolvedContacts(): ResolvedContact[] {
  return Object.values(readResolvedContacts());
}

function saveResolvedContact(username: string, signalingUserId: string): ResolvedContact {
  const key = normalizeUsername(username);
  const entry: ResolvedContact = { username: key, signalingUserId, resolvedAt: Date.now() };
  const map = readResolvedContacts();
  map[key] = entry;
  writeResolvedContacts(map);
  return entry;
}

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

/**
 * Resolves a username to its real signaling `sub` via GET /users/resolve,
 * then persists the mapping. Throws a message-bearing Error on any failure
 * (not found, rate-limited, not authenticated, network) — callers should
 * surface `err.message` directly, it's already written to be shown to a
 * user (matches the endpoint's own deliberately generic
 * "no such user, or lookup unavailable" wording, so this never confirms/
 * denies whether a specific username exists beyond what the server itself
 * is willing to reveal).
 */
export async function resolveAndSaveContact(username: string): Promise<ResolvedContact> {
  const trimmed = normalizeUsername(username);
  if (!trimmed) {
    throw new Error("Enter a username.");
  }

  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new Error("Calling isn't configured on this device yet (no signaling server URL).");
  }

  const res = await fetch(`${baseUrl}/users/resolve?username=${encodeURIComponent(trimmed)}`, {
    headers: { ...authHeaders() },
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok || !data?.success || typeof data.sub !== "string") {
    throw new Error(data?.error || `Couldn't find @${trimmed}.`);
  }

  return saveResolvedContact(trimmed, data.sub);
}
