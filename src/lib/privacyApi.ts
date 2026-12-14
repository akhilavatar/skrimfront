/**
 * src/lib/privacyApi.ts
 *
 * Real Private Account / Block / Mute / Restrict backend
 * (skrimchat-signaling's `users.is_private` + `blocked_users`/`muted_users`/
 * `restricted_users` tables — src/privacySettingsRegistry.ts /
 * src/services/privacyService.ts, confirmed by reading both directly).
 * Mirrors conversationsApi.ts's exact conventions: `getSignalingHttpUrl()`
 * for the base URL, an access-token `Authorization: Bearer` header
 * (requireJwtAuth on every route), a typed error class (with an optional
 * `serverCode` for a machine-readable rejection like a self-block 400), and
 * no localStorage fallback — a real failure surfaces as a real error.
 *
 * Exact semantics of each relationship (taken from that migration's own doc
 * comment, 1735000000000_privacy-blocks-mutes-restrictions.cjs):
 *  - BLOCK — bidirectional enforcement even though the row is directional:
 *    neither side can see the other's content, follow each other (an
 *    existing follow is removed both directions on block), start a new 1:1
 *    conversation/Veil invite, or send a NEW message into an already-open
 *    conversation.
 *  - MUTE — one-directional; hides the muted user's content only from the
 *    muter's own general/unfiltered feed (GET /posts,/sparks,/vibes with no
 *    author filter) — follow/message are unaffected, and visiting the muted
 *    user's profile directly still shows their content.
 *  - RESTRICT — one-directional; the restricted user's comments on the
 *    restrictor's own content are visible only to the restrictor and the
 *    comment's own author. Follow/message are unaffected. Mirrors
 *    Instagram's Restrict.
 *  - Private Account — hides posts/sparks/vibes from non-followers. This
 *    backend deliberately has no follow-request-approval step (no "pending
 *    follow request" concept exists anywhere in its schema) — the simpler
 *    "hides from non-followers" version, not a shortcut.
 *
 * All three relations are one-directional rows with NO foreign key to
 * `users` (same convention as `follows`) — you can block/mute/restrict a
 * real Cognito user who has never saved a profile.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class PrivacyApiError extends Error {
  code: "not_found" | "forbidden" | "conflict" | "network" | "rate_limited" | "invalid" | "unknown";
  /** Present only when the server distinguishes its rejection with a machine-readable code. */
  serverCode?: string;
  constructor(message: string, code: PrivacyApiError["code"], serverCode?: string) {
    super(message);
    this.code = code;
    this.serverCode = serverCode;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new PrivacyApiError("Privacy & Safety isn't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): PrivacyApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  if (status === 400) return "invalid";
  return "unknown";
}

/** PATCH /users/me/privacy — {isPrivate}. Returns the saved value back. */
export async function updatePrivacy(isPrivate: boolean): Promise<boolean> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/me/privacy`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ isPrivate }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PrivacyApiError(data?.error || `PATCH /users/me/privacy failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return !!data.isPrivate;
}

/** A row in a block/mute/restrict list — LEFT JOINed against `users` server-side, so a target with no saved profile is still listed (hasProfile: false, every display field null). */
export interface PrivacyRelationView {
  userId: string;
  hasProfile: boolean;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
  since: string;
}

type RelationKind = "blocked" | "muted" | "restricted" | "close-friends";

function relationPath(kind: RelationKind): string {
  // Close Friends is its own resource path (`/close-friends`, no `-users`
  // suffix — see `registerRelationRoutes("close-friends", ...)` in
  // privacySettingsRegistry.ts) — every other kind here is `${kind}-users`.
  return kind === "close-friends" ? "close-friends" : `${kind}-users`;
}

async function addRelation(kind: RelationKind, userId: string): Promise<{ isNew: boolean }> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/${relationPath(kind)}/${encodeURIComponent(userId)}`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PrivacyApiError(data?.error || `POST /${relationPath(kind)}/:userId failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { isNew: !!data.isNew };
}

async function removeRelation(kind: RelationKind, userId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/${relationPath(kind)}/${encodeURIComponent(userId)}`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PrivacyApiError(data?.error || `DELETE /${relationPath(kind)}/:userId failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

async function listRelation(kind: RelationKind): Promise<PrivacyRelationView[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/${relationPath(kind)}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PrivacyApiError(data?.error || `GET /${relationPath(kind)} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.users) ? data.users : [];
}

/** POST /blocked-users/:userId — idempotent, also removes any existing follow between the two users in both directions (server-side). */
export const blockUser = (userId: string) => addRelation("blocked", userId);
/** DELETE /blocked-users/:userId — idempotent. */
export const unblockUser = (userId: string) => removeRelation("blocked", userId);
/** GET /blocked-users — the caller's own block list. */
export const getBlockedUsers = () => listRelation("blocked");

/** POST /muted-users/:userId — idempotent. */
export const muteUser = (userId: string) => addRelation("muted", userId);
/** DELETE /muted-users/:userId — idempotent. */
export const unmuteUser = (userId: string) => removeRelation("muted", userId);
/** GET /muted-users — the caller's own mute list. */
export const getMutedUsers = () => listRelation("muted");

/** POST /restricted-users/:userId — idempotent. */
export const restrictUser = (userId: string) => addRelation("restricted", userId);
/** DELETE /restricted-users/:userId — idempotent. */
export const unrestrictUser = (userId: string) => removeRelation("restricted", userId);
/** GET /restricted-users — the caller's own restricted list. */
export const getRestrictedUsers = () => listRelation("restricted");

/**
 * Close Friends — a dedicated `close_friends` table
 * (`1735600000000_spark-visibility-close-friends.cjs`), one-directional,
 * no mutual confirmation, keyed by real userId (NOT username — unlike the
 * old `mockSocialGraph.ts` mock this replaces). Consumed server-side by
 * Sparks' `visibility: "close_friends"` enforcement (see
 * pulseContentApi.ts's `CreateSparkInput`/`SparkView.visibility`).
 */
/** POST /close-friends/:userId — idempotent, 400 on self. */
export const addCloseFriend = (userId: string) => addRelation("close-friends", userId);
/** DELETE /close-friends/:userId — idempotent. */
export const removeCloseFriend = (userId: string) => removeRelation("close-friends", userId);
/** GET /close-friends — the caller's own close-friends list. */
export const getCloseFriends = () => listRelation("close-friends");

/**
 * Best-effort username sets for the three relations — used by legacy,
 * username-keyed local feed filters that predate this real backend (e.g.
 * PulseScreen.tsx's synthetic/mock-content moderation filter). Falls back
 * to an empty set on any failure rather than throwing: this is a soft
 * client-side layer on top of already-real server-side enforcement for
 * real content (the general feed already excludes blocked/muted authors
 * server-side — see contentRegistry.ts), not itself the enforcement
 * mechanism, so a failed fetch here should just no-op rather than break
 * the feed.
 */
async function usernameSetFor(kind: RelationKind): Promise<Set<string>> {
  try {
    const rows = await listRelation(kind);
    return new Set(rows.map((r) => r.username).filter((u): u is string => !!u));
  } catch {
    return new Set();
  }
}
export const getBlockedUsernames = () => usernameSetFor("blocked");
export const getMutedUsernames = () => usernameSetFor("muted");

/**
 * Keyword Filters / Hidden Words — real backend
 * (skrimchat-signaling's `keyword_filters`/`hidden_words` tables,
 * `privacySettingsRegistry.ts`'s `registerWordListRoutes`, confirmed by
 * reading it directly). Distinct resource shape from block/mute/restrict
 * above (a per-user WORD list, not a userId-targeted relation) but same
 * auth/error conventions.
 *
 * Real, server-enforced distinction between the two (see
 * keywordFilterService.ts's own module doc comment):
 *  - Keyword Filters hide COMMENTS containing the word (enforced in
 *    commentsService.ts's listComments) — NOT DMs, which are E2EE opaque
 *    envelopes this server never decrypts.
 *  - Hidden Words hide the CALLER's OWN feed content (Pulse/Sparks/Vibes)
 *    containing the word (enforced in pulsePostsService.ts/sparksService.ts/
 *    vibesService.ts's list functions).
 * Both are case-insensitive substring matches, lowercased server-side
 * before storage.
 */
type WordListKind = "keyword-filters" | "hidden-words";

async function addWord(kind: WordListKind, field: "keyword" | "word", value: string): Promise<{ isNew: boolean }> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/${kind}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ [field]: value }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PrivacyApiError(data?.error || `POST /${kind} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { isNew: !!data.isNew };
}

async function removeWord(kind: WordListKind, value: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/${kind}/${encodeURIComponent(value)}`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PrivacyApiError(data?.error || `DELETE /${kind}/:word failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

async function listWords(kind: WordListKind): Promise<string[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/${kind}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PrivacyApiError(data?.error || `GET /${kind} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.words) ? data.words : [];
}

/** POST /keyword-filters — {keyword}. Idempotent. */
export const addKeywordFilter = (keyword: string) => addWord("keyword-filters", "keyword", keyword);
/** DELETE /keyword-filters/:keyword — idempotent. */
export const removeKeywordFilter = (keyword: string) => removeWord("keyword-filters", keyword);
/** GET /keyword-filters — the caller's own keyword filter list. */
export const getKeywordFilters = () => listWords("keyword-filters");

/** POST /hidden-words — {word}. Idempotent. */
export const addHiddenWord = (word: string) => addWord("hidden-words", "word", word);
/** DELETE /hidden-words/:word — idempotent. */
export const removeHiddenWord = (word: string) => removeWord("hidden-words", word);
/** GET /hidden-words — the caller's own hidden-word list. */
export const getHiddenWords = () => listWords("hidden-words");
