/**
 * src/lib/userProfileApi.ts
 *
 * Real user profile + follow graph backend (skrimchat-signaling's
 * `users`/`follows` tables — src/userProfileRegistry.ts /
 * src/services/userProfileService.ts, confirmed by reading both directly).
 * Mirrors worldsApi.ts's exact conventions: `getSignalingHttpUrl()` for the
 * base URL, an access-token `Authorization: Bearer` header (requireJwtAuth
 * on every route), a typed error class so callers can branch on outcome,
 * and no localStorage fallback — a real failure here should surface as a
 * real error to the UI, replacing mockUsers/mockSocialGraph.ts's
 * always-succeeds-silently local mock.
 *
 * `/users/me` and `/users/:username` both wrap in `{success, profile}`;
 * follow/unfollow wrap in `{success, isFollowing, isNew?}`; follow-status
 * wraps in `{success, isFollowing, isFollowedBy}`; followers/following list
 * wrap in `{success, followers|following}` — every shape here is taken
 * verbatim from userProfileRegistry.ts's actual route handlers.
 *
 * Fix: Private Account approval-gating (2026-07-22) — following a private
 * account no longer follows instantly. `POST /follows/:userId` now returns
 * `{success, isFollowing: false, status: "pending", request}` instead of
 * `{isFollowing: true}` when the target is private and not already
 * followed (see `followUser`'s own doc comment for the exact branch);
 * `GET /follow-requests/pending` (the caller's own INCOMING requests) and
 * `POST /follow-requests/:requestId/approve|deny` (target-only — the
 * requester cannot cancel their own pending request via this pair, see
 * `denyFollowRequest`'s doc comment) are new. Confirmed by reading
 * userProfileRegistry.ts/userProfileService.ts directly, not assumed.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";
import { callEngine } from "./e2e/calling/callEngine";
import { sharedRequest, invalidateShared } from "./sharedRequest";
import { getPendingFollowRequest, markFollowRequestPending, clearPendingFollowRequest } from "./pendingFollowRequests";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class UserProfileApiError extends Error {
  code: "not_found" | "forbidden" | "conflict" | "network" | "rate_limited" | "unknown";
  /** Present only where the server distinguishes its rejection with a machine-readable code (e.g. USER_BLOCKED on POST /follows/:userId). */
  serverCode?: string;
  /** Improvements round 8 (SET-I02): an old username's new name (code USERNAME_CHANGED). */
  movedTo?: string;
  constructor(message: string, code: UserProfileApiError["code"], serverCode?: string, movedTo?: string) {
    super(message);
    this.code = code;
    this.serverCode = serverCode;
    this.movedTo = movedTo;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new UserProfileApiError("Profiles aren't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): UserProfileApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  return "unknown";
}

export interface ProfileLink {
  label: string;
  url: string;
}

export interface UserProfile {
  userId: string;
  /** False when this user has never called PATCH /users/me — every other field is a default (null/[]), not "no bio yet" vs "no profile at all" ambiguity. */
  hasProfile: boolean;
  displayName: string | null;
  username: string | null;
  bio: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  location: string | null;
  links: ProfileLink[];
  createdAt: string | null;
  updatedAt: string | null;
  /** Real Privacy & Safety backend — false for a caller with no saved profile yet. */
  isPrivate: boolean;
  /** Banner theme id behind the profile header (null = cover photo / default gradient). Saved on the server, so everyone sees it. */
  bannerTheme?: string | null;
  /** Improvements round 8 (IDN-I11): accent colour id and avatar frame id (null = default). */
  profileAccent?: string | null;
  avatarFrame?: string | null;
  /** Short "away" status shown on the profile (null = none). */
  statusMessage?: string | null;
  /** Improvements round 2 (IDN-I05): when the status clears itself (null = never). */
  statusExpiresAt?: string | null;
  /** Only on `getMyProfile`: whether a date of birth is saved (the date itself is never returned). */
  hasDateOfBirth?: boolean;
  /** Only on `getMyProfile`: true when the saved date of birth is under 18. */
  isMinor?: boolean;
  /**
   * Only set by `getProfileByUsername` (never `getMyProfile`/`updateMyProfile`,
   * which always describe the caller's own profile). True when the target is
   * private and the caller doesn't yet follow them — every field above except
   * userId/hasProfile/displayName/username/avatarUrl is withheld by the
   * server in that case (bio/cover/location/links/createdAt/updatedAt are
   * `null`/`[]` on the reduced shape, not real absence).
   */
  isPrivateAndLocked?: boolean;
  /** Improvements round 8 (SET-I03): you blocked this person; only their name is sent. */
  blockedByMe?: boolean;
  /** Only present when `isPrivateAndLocked` is true — the server's own real counts, since the client's usual getFollowers/getFollowing-based estimate can't be computed for a locked profile. */
  lockedFollowerCount?: number;
  lockedFollowingCount?: number;
}

/** GET /users/me — never 404s; a caller with no saved profile yet gets a default shape (hasProfile: false). */
// One shared /users/me request (Nov 2026 fix): ~30 screens/components ask
// for "my profile" at once, which used to send 11 identical requests per
// page load and trip the server's 30-per-minute profile limit (names and
// photos then failed to load). Fresh for 30 s; cleared when you edit it.
const MY_PROFILE_TTL_MS = 30_000;
let myProfileCache: { at: number; token: string | null; promise: Promise<UserProfile> } | null = null;

export function invalidateMyProfileCache(): void {
  myProfileCache = null;
}

export function getMyProfile(): Promise<UserProfile> {
  const token = useAuthStore.getState().accessToken || null;
  if (myProfileCache && myProfileCache.token === token && Date.now() - myProfileCache.at < MY_PROFILE_TTL_MS) {
    return myProfileCache.promise;
  }
  const promise = fetchMyProfile();
  myProfileCache = { at: Date.now(), token, promise };
  promise.catch(() => { if (myProfileCache?.promise === promise) myProfileCache = null; });
  return promise;
}

async function fetchMyProfile(): Promise<UserProfile> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/me`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `GET /users/me failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.profile;
}

export interface UpdateProfileInput {
  displayName?: string;
  username?: string;
  bio?: string;
  avatarUrl?: string;
  coverUrl?: string;
  location?: string;
  links?: ProfileLink[];
  /**
   * Feature: real Age Filter (Orbit) — write-only, `YYYY-MM-DD`. Persisted
   * server-side (`users.date_of_birth`) but NEVER returned by `getMyProfile`/
   * `getProfileByUsername`/this function's own response — see
   * skrimchat-signaling's `UpdateProfileInput` doc comment
   * (services/userProfileService.ts). Used only as ground truth for Orbit's
   * server-computed age-range filter and its safety-critical 18+ hard gate —
   * never for display.
   */
  dateOfBirth?: string;
  /** "" clears it. */
  bannerTheme?: string;
  /** "" clears it. */
  statusMessage?: string;
  /** With statusMessage: when it clears itself (null = never). */
  statusExpiresAt?: string | null;
  /** Round 8 (IDN-I11): "" clears it. */
  profileAccent?: string;
  /** Round 8 (IDN-I11): "" clears it. */
  avatarFrame?: string;
}

/** PATCH /users/me — upsert, at least one field required. 409 (conflict) if `username` is already taken by someone else. */
/** Real username check (is anyone else using it?). Doesn't count as a profile view. */
export async function checkUsernameAvailable(username: string): Promise<{ available: boolean; reason?: string }> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/me/username-available?username=${encodeURIComponent(username.replace(/^@/, ""))}`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `Username check failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { available: !!data.available, reason: data.reason };
}

export async function updateMyProfile(patch: UpdateProfileInput): Promise<UserProfile> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/me`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(patch),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `PATCH /users/me failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  invalidateMyProfileCache();
  profileByUsernameCache.clear();
  return data.profile;
}

/**
 * GET /users/:username — 404 (not_found) if no one has saved that username.
 * A private target the caller doesn't follow returns a reduced profile with
 * `isPrivateAndLocked: true` (see UserProfile's own doc comment) rather than
 * a 403 — the caller can still see the target exists, just not their
 * content/bio.
 */
// Same idea for other people: one request per username at a time, reused
// for 30 s (a feed used to ask for each author 4 times per load).
const profileByUsernameCache = new Map<string, { at: number; promise: Promise<UserProfile> }>();

export function getProfileByUsername(username: string, opts: { countView?: boolean } = {}): Promise<UserProfile> {
  const key = username.trim().replace(/^@/, "").toLowerCase();
  // IDN-B43: only the profile screen counts as a visit; it always asks fresh.
  if (opts.countView) {
    const promise = fetchProfileByUsername(username, true);
    profileByUsernameCache.set(key, { at: Date.now(), promise });
    promise.catch(() => { if (profileByUsernameCache.get(key)?.promise === promise) profileByUsernameCache.delete(key); });
    return promise;
  }
  const hit = profileByUsernameCache.get(key);
  if (hit && Date.now() - hit.at < 30_000) return hit.promise;
  const promise = fetchProfileByUsername(username);
  profileByUsernameCache.set(key, { at: Date.now(), promise });
  promise.catch(() => { if (profileByUsernameCache.get(key)?.promise === promise) profileByUsernameCache.delete(key); });
  return promise;
}

async function fetchProfileByUsername(username: string, countView = false): Promise<UserProfile> {
  const baseUrl = requireBaseUrl();
  const clean = username.trim().replace(/^@/, "");
  const res = await fetch(`${baseUrl}/users/${encodeURIComponent(clean)}${countView ? "?view=1" : ""}`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    const movedTo = data?.code === "USERNAME_CHANGED" && typeof data?.movedTo === "string" ? data.movedTo : undefined;
    throw new UserProfileApiError(data?.error || `GET /users/${clean} failed: HTTP ${res.status}`, codeForStatus(res.status), data?.code, movedTo);
  }
  return {
    ...data.profile,
    blockedByMe: !!data.blockedByMe,
    isPrivateAndLocked: !!data.isPrivateAndLocked,
    lockedFollowerCount: data.followerCount,
    lockedFollowingCount: data.followingCount,
  };
}

export interface FollowResult {
  isFollowing: boolean;
  /** Only present on POST /follows/:userId — true if this call created a new follow row (idempotent otherwise). */
  isNew?: boolean;
  /**
   * "following" for a normal/instant follow (or an idempotent re-follow of
   * someone already followed); "pending" when the target is a private
   * account not already followed — this call created a `follow_requests`
   * row instead of a `follows` row. See followOrRequestFollow's own doc
   * comment (userProfileService.ts) for the exact branch order.
   */
  status: "following" | "pending";
  /**
   * Only present when status === "pending" — the real follow_requests row
   * id. There is no GET-by-requester endpoint to look this up again later
   * (see pendingFollowRequests.ts's doc comment for why the caller needs to
   * cache this itself).
   */
  requestId?: string;
}

/** POST /follows/:userId — idempotent (already following is a 200). 404 (not_found) if the target has no saved profile yet. 400 on a self-follow attempt. Returns status:"pending" instead of instantly following if the target is a private account (see FollowResult's doc comment). */
export async function followUser(userId: string): Promise<FollowResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/follows/${encodeURIComponent(userId)}`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `POST /follows/${userId} failed: HTTP ${res.status}`, codeForStatus(res.status), data?.code);
  }
  if (data.status === "pending") {
    invalidateShared(`follow-status:${userId}`);
    return { isFollowing: false, status: "pending", requestId: data.request?.id };
  }
  invalidateShared(`follow-status:${userId}`);
  return { isFollowing: !!data.isFollowing, isNew: data.isNew, status: "following" };
}

/** DELETE /follows/:userId — idempotent (not currently following is still a 200). */
export async function unfollowUser(userId: string): Promise<FollowResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/follows/${encodeURIComponent(userId)}`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `DELETE /follows/${userId} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  invalidateShared(`follow-status:${userId}`);
  return { isFollowing: !!data.isFollowing, status: "following" };
}

export interface FollowStatus {
  isFollowing: boolean;
  isFollowedBy: boolean;
  /** Medium round 11 (SET-B09): you have a follow request waiting with them. */
  isRequested?: boolean;
}

/**
 * SET-B09: the server now says whether your follow request is still
 * waiting, so "Requested" shows on every phone and clears once the other
 * person declines it. Older servers send no isRequested; then the local
 * record is left as it is.
 */
function syncPendingFromServer(userId: string, s: FollowStatus): FollowStatus {
  if (typeof s.isRequested !== "boolean") return s;
  if (s.isRequested && !s.isFollowing) {
    if (!getPendingFollowRequest(userId)) markFollowRequestPending(userId, "server");
  } else if (getPendingFollowRequest(userId)) {
    clearPendingFollowRequest(userId);
  }
  return s;
}

/**
 * The relationship between the caller and :userId.
 *
 * Medium round 10 (IDN-B02): calls made within a moment of each other (a
 * list of suggested people, each with a Follow button) are sent together
 * as one POST /users/follow-status/batch, and a repeat within 2 s reuses
 * the answer. Falls back to one call each if the server is older.
 */
export function getFollowStatus(userId: string): Promise<FollowStatus> {
  return sharedRequest(`follow-status:${userId}`, 15000, () => queueFollowStatus(userId));
}

type FollowWaiter = { resolve: (s: FollowStatus) => void; reject: (e: unknown) => void };
const followQueue = new Map<string, FollowWaiter[]>();
let followFlushTimer: ReturnType<typeof setTimeout> | null = null;
let followBatchUnsupported = false;

function queueFollowStatus(userId: string): Promise<FollowStatus> {
  if (followBatchUnsupported) return getFollowStatusSingle(userId);
  return new Promise<FollowStatus>((resolve, reject) => {
    const list = followQueue.get(userId) ?? [];
    list.push({ resolve, reject });
    followQueue.set(userId, list);
    if (!followFlushTimer) followFlushTimer = setTimeout(flushFollowQueue, 20);
  });
}

async function flushFollowQueue(): Promise<void> {
  followFlushTimer = null;
  const batch = [...followQueue.entries()].slice(0, 100);
  for (const [id] of batch) followQueue.delete(id);
  if (followQueue.size > 0) followFlushTimer = setTimeout(flushFollowQueue, 0);
  const settle = (id: string, fn: (w: FollowWaiter) => void) => (batch.find(([b]) => b === id)?.[1] ?? []).forEach(fn);
  try {
    const baseUrl = requireBaseUrl();
    const res = await fetch(`${baseUrl}/users/follow-status/batch`, {
      method: "POST",
      headers: { ...authHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ userIds: batch.map(([id]) => id) }),
    });
    if (res.status === 404 || res.status === 405) {
      followBatchUnsupported = true;
      for (const [id] of batch) getFollowStatusSingle(id).then((s) => settle(id, (w) => w.resolve(s)), (e) => settle(id, (w) => w.reject(e)));
      return;
    }
    const data = await parseJson(res);
    if (!res.ok || !data?.success) {
      throw new UserProfileApiError(data?.error || `POST /users/follow-status/batch failed: HTTP ${res.status}`, codeForStatus(res.status));
    }
    for (const [id] of batch) {
      const s = data.statuses?.[id];
      const status: FollowStatus = { isFollowing: !!s?.isFollowing, isFollowedBy: !!s?.isFollowedBy, ...(typeof s?.isRequested === "boolean" ? { isRequested: s.isRequested } : {}) };
      settle(id, (w) => w.resolve(syncPendingFromServer(id, status)));
    }
  } catch (err) {
    for (const [id] of batch) settle(id, (w) => w.reject(err));
  }
}

/** GET /users/:userId/follow-status — one person at a time. */
async function getFollowStatusSingle(userId: string): Promise<FollowStatus> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/${encodeURIComponent(userId)}/follow-status`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `GET /users/${userId}/follow-status failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return syncPendingFromServer(userId, {
    isFollowing: !!data.isFollowing,
    isFollowedBy: !!data.isFollowedBy,
    ...(typeof data.isRequested === "boolean" ? { isRequested: data.isRequested } : {}),
  });
}

export interface FollowListOptions {
  limit?: number;
  offset?: number;
}

function buildPaginationQuery(opts?: FollowListOptions): string {
  if (!opts) return "";
  const params = new URLSearchParams();
  if (opts.limit !== undefined) params.set("limit", String(opts.limit));
  if (opts.offset !== undefined) params.set("offset", String(opts.offset));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/** GET /users/:userId/followers — paginated, the users who follow :userId. A follower with no saved profile has `hasProfile: false` but is still listed (LEFT JOIN server-side — see userProfileService.ts's mapFollowListRow doc comment). */
export async function getFollowers(userId: string, opts?: FollowListOptions): Promise<UserProfile[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/${encodeURIComponent(userId)}/followers${buildPaginationQuery(opts)}`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `GET /users/${userId}/followers failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.followers) ? data.followers : [];
}

export interface AlsoFollowPerson { userId: string; username: string; displayName: string | null; avatarUrl: string | null; mutualCount: number }

/** Low round 4 (IDN-B17): GET /users/:userId/also-follow — accounts this person's followers also follow. */
export async function getPeopleAlsoFollow(userId: string): Promise<AlsoFollowPerson[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/${encodeURIComponent(userId)}/also-follow`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || "Couldn't load suggestions.", codeForStatus(res.status));
  }
  return Array.isArray(data.people) ? data.people : [];
}

/** GET /users/:userId/following — same shape as getFollowers, other direction. */
export async function getFollowing(userId: string, opts?: FollowListOptions): Promise<UserProfile[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/${encodeURIComponent(userId)}/following${buildPaginationQuery(opts)}`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `GET /users/${userId}/following failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.following) ? data.following : [];
}

// -----------------------------------------------------------------------------
// Fix: Private Account approval-gating — follow requests inbox
// -----------------------------------------------------------------------------

export interface IncomingFollowRequestView {
  id: string;
  status: "pending" | "approved" | "denied";
  createdAt: string;
  requester: UserProfile;
}

/** GET /follow-requests/pending — the caller's own INCOMING pending follow requests (a "Follow Requests" inbox for a private account). There is no equivalent endpoint for the caller's own OUTGOING pending requests — see pendingFollowRequests.ts. */
export async function getPendingFollowRequests(): Promise<IncomingFollowRequestView[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/follow-requests/pending`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `GET /follow-requests/pending failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.requests) ? data.requests : [];
}

/** POST /follow-requests/:requestId/approve — target-only (403 for anyone else, including the requester). Creates the real `follows` row — this is the point the requester actually starts following. 409 (conflict) if already responded to; 404 if the request doesn't exist. */
export async function approveFollowRequest(requestId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/follow-requests/${encodeURIComponent(requestId)}/approve`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `POST /follow-requests/${requestId}/approve failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

// -----------------------------------------------------------------------------
// Feature: real Account Verification (replaces Orbit's old "Mock verify" flow)
// -----------------------------------------------------------------------------

export interface VerificationStatus {
  /** emailVerified || phoneVerified — a real, honest "at least one confirmed contact method" signal, NOT full identity/KYC verification. */
  isVerified: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
}

/**
 * GET /users/me/verification-status — derived live from the caller's own
 * real Cognito email/phone verification attributes. Calling this also
 * best-effort refreshes the caller's cached Orbit `verified` badge
 * server-side (see userProfileRegistry.ts's route doc comment) — no
 * separate call is needed to keep that badge in sync.
 */
export async function getMyVerificationStatus(): Promise<VerificationStatus> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/me/verification-status`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `GET /users/me/verification-status failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { isVerified: !!data.isVerified, emailVerified: !!data.emailVerified, phoneVerified: !!data.phoneVerified };
}

/**
 * POST /follow-requests/:requestId/deny — target-only, same posture as
 * approve. Confirmed by reading respondToFollowRequest directly: it 403s
 * ("forbidden") for anyone whose id isn't the request's target_id,
 * including the original requester — so this is NOT a way for a requester
 * to cancel their own outgoing request. No cancel/withdraw endpoint exists
 * for the requester side at all as of this writing; flagged as a small
 * backend follow-up rather than invented here.
 */
export async function denyFollowRequest(requestId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/follow-requests/${encodeURIComponent(requestId)}/deny`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `POST /follow-requests/${requestId}/deny failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

// -----------------------------------------------------------------------------
// Connect real-features pass — real mood status (PATCH/GET .../mood).
// Replaces ChatThreadScreen.tsx's localStorage-only `mood` state and its
// fake setTimeout-simulated "other person's mood" — see CLAUDE.md for the
// full writeup. `mood` is a short free-form string; main-app only ever
// sends one of CHAT_MOODS' fixed id strings ("happy"/"hype"/etc.), well
// under the server's 100-char cap.
// -----------------------------------------------------------------------------

export interface MoodInfo {
  mood: string | null;
  moodUpdatedAt: string | null;
}

/** PATCH /users/me/mood. Fires a real `user-mood-updated` WS push (pushToUser) to every OTHER user sharing a conversation with the caller — see onUserMoodUpdated below for how main-app listens for it. */
export async function updateMyMood(mood: string): Promise<MoodInfo> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/me/mood`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ mood }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `PATCH /users/me/mood failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { mood: data.mood ?? null, moodUpdatedAt: data.moodUpdatedAt ?? null };
}

/** GET /users/:userId/mood — a specific person's current real mood, used to hydrate a chat thread's header on open rather than waiting for the next live push. 403s USER_BLOCKED if either side has blocked the other. */
export async function getUserMood(userId: string): Promise<MoodInfo> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/${encodeURIComponent(userId)}/mood`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserProfileApiError(data?.error || `GET /users/${userId}/mood failed: HTTP ${res.status}`, codeForStatus(res.status), data?.code);
  }
  return { mood: data.mood ?? null, moodUpdatedAt: data.moodUpdatedAt ?? null };
}

/**
 * Live "user-mood-updated" WS push wiring — same app-lifetime callEngine
 * connection + "unhandledMessage" piggyback signalStore.ts's
 * wireLiveNotifications / veilInvitesApi.ts's onVeilInviteEvent already
 * established (see either's doc comment for why callEngine, not a
 * chat-thread-scoped socket, is the right connection: it's the only one
 * open for the whole app session). Component-scoped (returns an
 * unsubscribe), since only a mounted chat thread cares about a specific
 * peer's mood.
 */
export function onUserMoodUpdated(handler: (userId: string, mood: string | null) => void): () => void {
  return callEngine.on("unhandledMessage", (data: any) => {
    if (data?.type === "user-mood-updated" && typeof data.userId === "string") {
      handler(data.userId, data.mood ?? null);
    }
  });
}


// ─── Improvements round 8 ────────────────────────────────────────────────────

export interface ProfileViewDay { day: string; views: number }

/** IDN-I15: your own profile views for each of the last 7 days (UTC), oldest first. */
export async function getMyProfileViewsByDay(days = 7): Promise<ProfileViewDay[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/me/profile-views?days=${days}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw new UserProfileApiError(data?.error || `GET /users/me/profile-views failed: HTTP ${res.status}`, codeForStatus(res.status));
  return Array.isArray(data.days) ? data.days.map((d: any) => ({ day: String(d.day), views: Number(d.views) || 0 })) : [];
}

export interface ProfileIntro {
  joinedAt: string | null;
  city: string | null;
  languages: string[];
  worldsInCommon: number;
}

/** IDN-I13: the short line a visitor sees: joined, city, languages, Worlds in common. */
export async function getProfileIntro(userId: string): Promise<ProfileIntro> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/${encodeURIComponent(userId)}/intro`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw new UserProfileApiError(data?.error || `GET /users/${userId}/intro failed: HTTP ${res.status}`, codeForStatus(res.status));
  const i = data.intro || {};
  return {
    joinedAt: typeof i.joinedAt === "string" ? i.joinedAt : null,
    city: typeof i.city === "string" && i.city ? i.city : null,
    languages: Array.isArray(i.languages) ? i.languages.filter((l: unknown) => typeof l === "string") : [],
    worldsInCommon: Number(i.worldsInCommon) || 0,
  };
}
