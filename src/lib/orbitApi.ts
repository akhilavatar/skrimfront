/**
 * src/lib/orbitApi.ts
 *
 * Orbit v1, Phase 1 — real skrimchat-signaling REST calls (fuzzed presence,
 * server-enforced safety mode, real report/block). Follows the same
 * convention as src/lib/e2e/deviceDirectory.ts / src/lib/signalingPayments.ts:
 * getSignalingHttpUrl() (NOT apiClient/config.apiBaseUrl — that's a separate,
 * unconfirmed third backend using the ID token, not the access token
 * skrimchat-signaling's requireJwtAuth actually requires) + a Cognito ACCESS
 * token Authorization header, and throws on any non-success response rather
 * than silently falling back to mock data.
 *
 * `lat`/`lon` are ONLY ever passed into `updateOrbitPresence` below — see
 * that function's own doc comment for the full "never logged/stored/
 * returned raw" guarantee, matching the server's own documented data flow
 * (orbitService.ts's updatePresence).
 *
 * IDENTIFIER BOUNDARY (opaque publicId contract, this pass) — confirmed by
 * reading skrimchat-signaling's src/orbitRegistry.ts / orbitSchemas.ts /
 * services/orbitService.ts directly, not assumed: every route below that
 * names ANOTHER Orbit user (nearby candidates, icebreaker requests, block,
 * report) now speaks that user's opaque `orbit_profiles.public_id`, never
 * their real Cognito `sub` — closing a prior identity-exposure gap where
 * GET /presence/orbit/users / POST /orbit/requests / GET /orbit/requests
 * disclosed a real user_id at MATCH time, before any icebreaker was even
 * sent. The ONE deliberate exception is `revealOrbitRequest` at the bottom
 * of this file — the sole, mutual-consent-gated endpoint
 * (POST /orbit/requests/:id/reveal) that ever discloses a real user_id, and
 * only for a request that is already 'accepted' with the caller being one
 * of its two real parties. Callers in this app must never persist, log, or
 * navigate using a real user_id obtained from anywhere in this file OTHER
 * than a successful `revealOrbitRequest` response — see useOrbit.ts's
 * `revealMatch` and src/lib/orbitReveal.ts for how that disclosed id is
 * then handed off to the existing 1:1 chat/call system.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

export type OrbitGender = "male" | "female" | "other";
export type OrbitMood = "want_to_chat" | "busy" | "looking_for_friends" | "study_partner" | "invisible";
export type OrbitPresenceDuration = "15m" | "1h" | "3h" | "always";
export type OrbitSafetyMode = "off" | "women_only" | "verified_only" | "nobody_first";

export interface OrbitProfileRow {
  userId: string;
  nickname: string;
  avatar: string | null;
  interests: string[];
  age: number;
  gender: OrbitGender;
  bio: string | null;
  verified: boolean;
  updatedAt: string;
}

export interface OrbitPresenceSummary {
  userId: string;
  mood: OrbitMood;
  expiresAt: string | null;
  lastSeenAt: string;
}

export interface OrbitCandidate {
  /** Opaque per-profile identifier — never this candidate's real user_id. See the "Identifier boundary" note above. */
  publicId: string;
  nickname: string;
  avatar: string | null;
  interests: string[];
  mood: OrbitMood;
  age: number;
  gender: OrbitGender;
  bio: string | null;
  verified: boolean;
  compatibilityScore: number;
  sharedInterests: string[];
  /** Coarse cell-adjacency signal only — never a raw distance/coordinate. */
  proximity: "same_area" | "nearby";
  lastSeenAt: string;
}

export interface OrbitReportRow {
  id: string;
  /** The caller's own real user_id — safe, a user always already knows their own identity. */
  reporterUserId: string;
  /** The reported target's opaque publicId — the server deliberately does NOT echo back the real resolved user_id here (would leak the publicId->user_id mapping). */
  reportedPublicId: string;
  reason: string;
  details: string | null;
  status: "open" | "reviewed";
  createdAt: string;
}

/** Thrown by updateOrbitPresence when the caller has no Orbit profile yet (server 404). */
export class OrbitNoProfileError extends Error {}
/** Thrown by getOrbitCandidates / updateOrbitPreferences when the caller has no active presence yet (server 404). */
export class OrbitNoPresenceError extends Error {}
/** Medium round 6 (ORB-B23): the server needs a date of birth on file before Orbit can be used. */
export class OrbitDobRequiredError extends Error {}
/** Medium round 6 (ORB-B07): the date of birth on file is under 18. */
export class OrbitUnderageError extends Error {}

/** Turns the server's age answers into the two errors above. */
function throwAgeError(res: Response, data: any): void {
  if (res.status === 403 && data?.code === "DOB_REQUIRED") throw new OrbitDobRequiredError(data?.error || "Add your date of birth to use Orbit.");
  if (res.status === 403 && data?.code === "UNDERAGE") throw new OrbitUnderageError(data?.error || "Orbit is only for people 18 and older.");
}

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

async function parseJsonSafe(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export interface UpsertOrbitProfileInput {
  nickname: string;
  avatar?: string;
  interests?: string[];
  age: number;
  gender: OrbitGender;
  bio?: string;
}

export async function upsertOrbitProfile(input: UpsertOrbitProfileInput): Promise<OrbitProfileRow> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/profile`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to save Orbit profile (HTTP ${res.status}).`);
  }
  return data.profile;
}

/** Returns null (not an error) when the caller has no Orbit profile yet — a normal, expected first-run state. */
export async function getOwnOrbitProfile(): Promise<OrbitProfileRow | null> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/profile`, {
    headers: { ...authHeaders() },
  });
  if (res.status === 404) return null;
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to load Orbit profile (HTTP ${res.status}).`);
  }
  return data.profile;
}

/**
 * Feature: real Discovery Radius + Age Filter (`radiusKm`/`ageMin`/`ageMax`,
 * all optional — matches skrimchat-signaling's `updatePresenceSchema`
 * exactly). `ageMin`/`ageMax` are `null` to explicitly CLEAR a previously-set
 * filter, distinct from omitting them entirely (which leaves the server's
 * existing filter untouched) — see orbitService.ts's `updatePresence` doc
 * comment for why that distinction matters server-side.
 */
export interface OrbitPreferencesPatch {
  radiusKm?: number;
  ageMin?: number | null;
  ageMax?: number | null;
}

/**
 * The ONLY function in this app that ever touches a raw device coordinate
 * beyond the one-shot `requestCurrentPosition` call site itself. `lat`/`lon`
 * are sent as plain request-body fields to the server (over HTTPS) and
 * nothing else — not logged, not written to localStorage, not attached to
 * any other request. The server snaps them to a geohash cell and never
 * echoes the raw values back (see OrbitPresenceSummary — no lat/lon field).
 *
 * `preferences` (radiusKm/ageMin/ageMax) is optional and additive — omitting
 * it entirely leaves the server's existing stored preferences untouched
 * (COALESCE server-side), matching this call's pre-existing behavior for any
 * caller that doesn't pass it.
 */
export async function updateOrbitPresence(
  lat: number,
  lon: number,
  mood: OrbitMood,
  duration: OrbitPresenceDuration,
  preferences?: OrbitPreferencesPatch
): Promise<OrbitPresenceSummary> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/update`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ lat, lon, mood, duration, ...preferences }),
  });
  const data = await parseJsonSafe(res);
  if (res.status === 404) {
    throw new OrbitNoProfileError(data?.error || "No Orbit profile yet.");
  }
  throwAgeError(res, data);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to update Orbit presence (HTTP ${res.status}).`);
  }
  return data.presence;
}

export interface OrbitPreferences {
  radiusKm: number;
  ageMin: number | null;
  ageMax: number | null;
  /** Medium round 6 (ORB-B19): only on GET; null when there's no presence yet. */
  mood?: OrbitMood | null;
  expiresAt?: string | null;
}

/**
 * Feature: real Discovery Radius + Age Filter — GET /presence/orbit/preferences.
 * Reads the caller's own stored {radiusKm, ageMin, ageMax}, independent of a
 * fresh location fix.
 */
export async function getOrbitPreferences(): Promise<OrbitPreferences> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/preferences`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to load Orbit preferences (HTTP ${res.status}).`);
  }
  return data.preferences;
}

/**
 * Feature: real Discovery Radius + Age Filter — POST /presence/orbit/preferences.
 * A dedicated, lightweight update independent of a fresh location fix — lets
 * the settings sheet change radius/age filter without re-triggering a GPS
 * read. Requires an EXISTING presence row (throws OrbitNoPresenceError
 * otherwise — the caller must have called updateOrbitPresence at least once
 * first, e.g. by granting location).
 */
export async function updateOrbitPreferences(patch: OrbitPreferencesPatch): Promise<OrbitPreferences> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/preferences`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(patch),
  });
  const data = await parseJsonSafe(res);
  if (res.status === 404) {
    throw new OrbitNoPresenceError(data?.error || "No active Orbit presence yet. Grant location access first.");
  }
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to update Orbit preferences (HTTP ${res.status}).`);
  }
  return data.preferences;
}

/**
 * Real nearby matching. Server-side proximity (geohash-cell adjacency),
 * safety-mode filtering, and block exclusion are ALL enforced inside the
 * query itself — this is a plain fetch-and-return, no client-side filter
 * is layered on top here.
 */
export async function getOrbitCandidates(): Promise<OrbitCandidate[]> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/users`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJsonSafe(res);
  if (res.status === 404) {
    throw new OrbitNoPresenceError(data?.error || "No active Orbit presence. Call update first.");
  }
  if (!res.ok) {
    throw new Error(data?.error || `Failed to load nearby Orbit users (HTTP ${res.status}).`);
  }
  return Array.isArray(data) ? data : [];
}

/** Improvements round 8 (SET-I08): ends your Orbit presence now. True when something was live. */
export async function stopOrbitPresence(): Promise<boolean> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/stop`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to stop sharing location (HTTP ${res.status}).`);
  }
  return !!data.stopped;
}

export async function getOrbitSafetyMode(): Promise<OrbitSafetyMode> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/safety-mode`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to load Orbit safety mode (HTTP ${res.status}).`);
  }
  return data.safetyMode;
}

export async function setOrbitSafetyMode(safetyMode: OrbitSafetyMode): Promise<OrbitSafetyMode> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/safety-mode`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ safetyMode }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to update Orbit safety mode (HTTP ${res.status}).`);
  }
  return data.safetyMode;
}

/**
 * Orbit-scoped block — a dedicated `orbit_blocks` table, deliberately
 * separate from mockSocialGraph.ts's general, username-keyed social block
 * list. Do not conflate the two.
 *
 * `blockedPublicId` (not a real user_id) — resolved server-side
 * (orbitService.ts's resolvePublicId); a publicId that doesn't resolve to
 * any real profile is rejected outright (400), never silently accepted.
 */
export async function blockOrbitUser(blockedPublicId: string): Promise<void> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/block`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ blockedPublicId }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to block user (HTTP ${res.status}).`);
  }
}

/** Medium round 6 (ORB-B06): the people you've blocked in Orbit, from the server. */
export async function listOrbitBlocks(): Promise<Array<{ publicId: string; nickname: string; avatar: string | null }>> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/blocks`, { headers: { ...authHeaders() } });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to load blocked people (HTTP ${res.status}).`);
  }
  return Array.isArray(data.blocks) ? data.blocks : [];
}

export async function unblockOrbitUser(blockedPublicId: string): Promise<void> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/block/${encodeURIComponent(blockedPublicId)}`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to unblock user (HTTP ${res.status}).`);
  }
}

/**
 * Real, server-persisted report (orbit_reports) — not a localStorage mock.
 * `reportedPublicId` (not a real user_id) — same resolve-server-side-or-
 * reject treatment as `blockOrbitUser` above.
 */
export async function reportOrbitUser(
  reportedPublicId: string,
  reason: string,
  details?: string
): Promise<OrbitReportRow> {
  const res = await fetch(`${getSignalingHttpUrl()}/presence/orbit/report`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ reportedPublicId, reason, details }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to submit report (HTTP ${res.status}).`);
  }
  return data.report;
}

/**
 * Orbit v1, Phase 2 — real icebreaker requests (src/orbitRegistry.ts /
 * orbitService.ts's createRequest/listRequests/respondToRequest). Replaces
 * useOrbit.ts's old localStorage + setTimeout + Math.random() coin-flip
 * mock — real, server-persisted, per-pair request records that a real
 * second device/account actually sees and acts on.
 *
 * `type` is exactly mockOrbit.ts's IcebreakerType preset set
 * ('coffee'/'gaming'/'movie'/'sayhi') — confirmed against the server's own
 * createRequestSchema before writing this. There is no free-text field
 * anywhere in this schema — do not add one here without a matching
 * signaling-side schema change.
 */
export const ORBIT_ICEBREAKER_TYPES = ["coffee", "gaming", "movie", "sayhi"] as const;
export type OrbitIcebreakerType = (typeof ORBIT_ICEBREAKER_TYPES)[number];
export type OrbitRequestStatus = "sent" | "accepted" | "declined";

/**
 * The public-safe view of a request — matches skrimchat-signaling's
 * `PublicOrbitRequestView` exactly (orbitService.ts). Never carries a real
 * user_id: the counterpart is named by `counterpartPublicId` +
 * `direction` (relative to the caller) instead of a fromUserId/toUserId
 * pair, so the caller's own identity never has to be resolved/echoed back
 * either.
 */
export interface OrbitRequestRow {
  id: string;
  counterpartPublicId: string;
  /** The other person's Orbit nickname/photo (never their real identity). */
  counterpartNickname?: string;
  counterpartAvatar?: string | null;
  direction: "incoming" | "outgoing";
  type: OrbitIcebreakerType;
  status: OrbitRequestStatus;
  createdAt: string;
}

export interface OrbitRequestsList {
  /** Daily icebreaker allowance, counted on the server (null = no limit, e.g. verified accounts). */
  dailyLimit?: number | null;
  remainingToday?: number | null;
  incoming: OrbitRequestRow[];
  outgoing: OrbitRequestRow[];
}

/** Thrown when the target/sender pair has a block in either direction — server deliberately doesn't say which side blocked whom. */
export class OrbitRequestBlockedError extends Error {}
/** Thrown when the recipient has `nobody_first` enabled and hasn't already messaged the sender first — see createRequestSchema's NOBODY_FIRST code. */
export class OrbitNobodyFirstError extends Error {}
/** Thrown on a 429 from any of the request routes below — distinct from the rejection classes above. */
export class OrbitRequestRateLimitedError extends Error {}
/** Thrown on a 409 from accept/decline — the request was already responded to (race-safe on the server; the loser of a concurrent double-response gets this). */
export class OrbitRequestConflictError extends Error {}
/** Thrown on a 403 from revealOrbitRequest — the request isn't 'accepted', or the caller isn't one of its two real parties. Should not normally happen client-side (see useOrbit.ts's revealMatch, which only calls reveal against a request it already knows is accepted), but handled explicitly rather than assumed unreachable. */
export class OrbitRevealForbiddenError extends Error {}

/**
 * Real request creation — POST /orbit/requests. `toPublicId` (not a real
 * user_id) — a client can only ever name a target it already holds a
 * publicId for (e.g. from a GET /presence/orbit/users candidate); resolved
 * server-side, rejected outright if it doesn't resolve to any real profile.
 * Throws a typed error for each distinct server rejection reason so callers
 * can surface a clear, specific message instead of a generic failure.
 */
export async function createOrbitRequest(toPublicId: string, type: OrbitIcebreakerType): Promise<OrbitRequestRow> {
  const res = await fetch(`${getSignalingHttpUrl()}/orbit/requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ toPublicId, type }),
  });
  const data = await parseJsonSafe(res);
  if (res.status === 429) {
    throw new OrbitRequestRateLimitedError(data?.error || "Too many icebreakers sent to this person recently. Try again later.");
  }
  if (res.status === 403 && data?.code === "NOBODY_FIRST") {
    throw new OrbitNobodyFirstError(data?.error || "This user only accepts icebreakers from people they've messaged first.");
  }
  throwAgeError(res, data);
  if (res.status === 403) {
    throw new OrbitRequestBlockedError(data?.error || "Unable to send an icebreaker to this user.");
  }
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to send icebreaker (HTTP ${res.status}).`);
  }
  return data.request;
}

/** Real request listing — GET /orbit/requests. Server splits by direction relative to the caller; never derived client-side. */
export async function listOrbitRequests(): Promise<OrbitRequestsList> {
  const res = await fetch(`${getSignalingHttpUrl()}/orbit/requests`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJsonSafe(res);
  if (res.status === 429) {
    throw new OrbitRequestRateLimitedError(data?.error || "Too many requests. Try again later.");
  }
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to load Orbit requests (HTTP ${res.status}).`);
  }
  return {
    incoming: data.incoming ?? [],
    outgoing: data.outgoing ?? [],
    dailyLimit: data.dailyLimit === undefined ? undefined : data.dailyLimit,
    remainingToday: data.remainingToday === undefined ? undefined : data.remainingToday,
  };
}

async function respondToOrbitRequest(requestId: string, action: "accept" | "decline"): Promise<OrbitRequestRow> {
  const res = await fetch(`${getSignalingHttpUrl()}/orbit/requests/${encodeURIComponent(requestId)}/${action}`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJsonSafe(res);
  if (res.status === 429) {
    throw new OrbitRequestRateLimitedError(data?.error || "Too many requests. Try again later.");
  }
  if (res.status === 404) {
    throw new Error(data?.error || "No such request.");
  }
  if (res.status === 403) {
    throw new Error(data?.error || "Only the recipient can respond to this request.");
  }
  if (res.status === 409) {
    throw new OrbitRequestConflictError(data?.error || "Request already responded to.");
  }
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to respond to request (HTTP ${res.status}).`);
  }
  return data.request;
}

/** Real accept — POST /orbit/requests/:id/accept. Recipient-only, race-safe (server-enforced, not re-checked client-side). */
export async function acceptOrbitRequest(requestId: string): Promise<OrbitRequestRow> {
  return respondToOrbitRequest(requestId, "accept");
}

/** Real decline — POST /orbit/requests/:id/decline. Recipient-only, race-safe. */
export async function declineOrbitRequest(requestId: string): Promise<OrbitRequestRow> {
  return respondToOrbitRequest(requestId, "decline");
}

export interface OrbitRevealResult {
  /** The real signalingUserId (Cognito sub) behind this accepted request's counterpart — the one and only place any Orbit function in this app ever returns one. */
  revealedUserId: string;
  /** Their username, when they have one (Medium round 12, JRN-B25). */
  revealedUsername?: string | null;
  request: OrbitRequestRow;
}

/**
 * Real identity reveal — POST /orbit/requests/:id/reveal. The ONLY call in
 * this entire file that ever returns a real user_id belonging to someone
 * other than the caller. Gated server-side on: the request must be
 * 'accepted', AND the caller must be one of its two real parties — enforced
 * again here client-side too (see useOrbit.ts's revealMatch, which only
 * ever calls this against a request it has already confirmed is
 * 'accepted' via acceptedRequestFor), not solely trusted to the server.
 *
 * Must only be called at the moment a user actively initiates real contact
 * (e.g. taps "Message" on an accepted match) — never automatically on
 * accept, so the identity disclosure is a deliberate, visible action.
 */
export async function revealOrbitRequest(requestId: string): Promise<OrbitRevealResult> {
  const res = await fetch(`${getSignalingHttpUrl()}/orbit/requests/${encodeURIComponent(requestId)}/reveal`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJsonSafe(res);
  if (res.status === 429) {
    throw new OrbitRequestRateLimitedError(data?.error || "Too many requests. Try again later.");
  }
  if (res.status === 404) {
    throw new Error(data?.error || "No such request.");
  }
  if (res.status === 403) {
    throw new OrbitRevealForbiddenError(
      data?.error || "This request must be accepted, and you must be one of its two parties, to reveal identity."
    );
  }
  if (!res.ok || !data?.success || typeof data.revealedUserId !== "string") {
    throw new Error(data?.error || `Failed to reveal identity (HTTP ${res.status}).`);
  }
  return { revealedUserId: data.revealedUserId, revealedUsername: typeof data.revealedUsername === "string" ? data.revealedUsername : null, request: data.request };
}
