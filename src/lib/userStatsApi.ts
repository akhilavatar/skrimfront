/**
 * src/lib/userStatsApi.ts
 *
 * Real Pulse Score / Blaze Run / badges / Daily Missions backend
 * (skrimchat-signaling's `user_stats`/`user_badges`/`daily_mission_progress`
 * tables — src/userStatsRegistry.ts / src/services/userStatsService.ts,
 * confirmed by reading both directly). Replaces
 * src/lib/mock/achievementEngine.ts's localStorage-driven fakery (a
 * `Math.random() > 0.6` progress simulator ticking every 10s, entirely
 * disconnected from real user activity) everywhere it fed a visible UI.
 *
 * Mirrors calendarApi.ts's / userProfileApi.ts's exact conventions:
 * `getSignalingHttpUrl()` for the base URL, an access-token
 * `Authorization: Bearer` header (requireJwtAuth on every route), a typed
 * error class, no localStorage fallback.
 *
 * `GET /user-stats/me` wraps in `{success, pulseScore, rank, blazeRunDays,
 * isAtRisk, badges}`; `GET /daily-missions` wraps in `{success, missions}`;
 * `POST /daily-missions/:missionKey/claim` wraps in `{success, missionKey,
 * coinsCredited, balance}` on success, or a 404/400/409 error otherwise —
 * every shape taken verbatim from userStatsRegistry.ts's actual route
 * handlers, not guessed.
 */

import { sharedRequest, invalidateShared } from "./sharedRequest";
import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class UserStatsApiError extends Error {
  code: "not_found" | "forbidden" | "invalid" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: UserStatsApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new UserStatsApiError("Stats aren't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): UserStatsApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 400) return "invalid";
  if (status === 429) return "rate_limited";
  return "unknown";
}

/**
 * Deliberately a small, fixed 5-value set (not main-app's old ~20-badge
 * mock roster) — matches userStatsService.ts's own BADGE_KEYS exactly.
 * Every one of these ids already exists in mockBadges.ts's
 * BADGE_DEFINITIONS (name/icon/color/desc) — that visual metadata is still
 * valid and is reused as-is, only the *set of which ids the caller has*
 * is now real instead of derived from calculateBadges().
 */
export type BadgeKey = "week_warrior" | "loved" | "10k_squad" | "flame_creator" | "blaze_creator";

export interface UserStatsSummary {
  pulseScore: number;
  rank: number | null;
  blazeRunDays: number;
  isAtRisk: boolean;
  badges: BadgeKey[];
  /** Real, auto-incrementing count from GET /users/:username (userProfileRegistry.ts) — never counts a self-view. */
  profileViews: number;
  /** Real average of every 1-5 creator-ratings row for this user, or null when totalRatings is 0 — never a fabricated default (replaces the old hardcoded 9.1). */
  averageRating: number | null;
  totalRatings: number;
}

// SYS-B11: two screens asking at once (or within a couple of seconds)
// share one request instead of each calling the server.
let myStatsInFlight: { at: number; promise: Promise<UserStatsSummary> } | null = null;
const MY_STATS_SHARE_MS = 3000;

/** GET /user-stats/me — the caller's own real Pulse Score/rank/Blaze Run/badges/profile views/creator rating. */
export function getMyStats(): Promise<UserStatsSummary> {
  if (myStatsInFlight && Date.now() - myStatsInFlight.at < MY_STATS_SHARE_MS) return myStatsInFlight.promise;
  const promise = fetchMyStats();
  myStatsInFlight = { at: Date.now(), promise };
  promise.catch(() => { if (myStatsInFlight?.promise === promise) myStatsInFlight = null; });
  return promise;
}

async function fetchMyStats(): Promise<UserStatsSummary> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/user-stats/me`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserStatsApiError(data?.error || `GET /user-stats/me failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return {
    pulseScore: typeof data.pulseScore === "number" ? data.pulseScore : 0,
    rank: typeof data.rank === "number" && data.rank > 0 ? data.rank : null,
    blazeRunDays: typeof data.blazeRunDays === "number" ? data.blazeRunDays : 0,
    isAtRisk: !!data.isAtRisk,
    badges: Array.isArray(data.badges) ? data.badges : [],
    profileViews: typeof data.profileViews === "number" ? data.profileViews : 0,
    averageRating: typeof data.averageRating === "number" ? data.averageRating : null,
    totalRatings: typeof data.totalRatings === "number" ? data.totalRatings : 0,
  };
}

/**
 * Real per-(rater, ratee) creator rating (skrimchat-signaling's
 * `creator_ratings` table — src/creatorRatingsRegistry.ts /
 * src/services/creatorRatingsService.ts). `averageRating` is null (never a
 * fabricated number) when `totalRatings` is 0; `myRating` is the caller's
 * own existing 1-5 rating of this user, or null if they haven't rated them.
 */
export interface CreatorRatingSummary {
  averageRating: number | null;
  totalRatings: number;
  myRating: number | null;
}

function parseCreatorRatingSummary(data: any): CreatorRatingSummary {
  return {
    averageRating: typeof data?.averageRating === "number" ? data.averageRating : null,
    totalRatings: typeof data?.totalRatings === "number" ? data.totalRatings : 0,
    myRating: typeof data?.myRating === "number" ? data.myRating : null,
  };
}

/** POST /creator-ratings/:userId — upsert the caller's own 1-5 rating of this creator. 400s on a self-rating attempt (surfaced via UserStatsApiError's "invalid" code). */
export async function rateCreator(userId: string, rating: number): Promise<CreatorRatingSummary> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/creator-ratings/${encodeURIComponent(userId)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ rating }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserStatsApiError(data?.error || `POST /creator-ratings/${userId} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return parseCreatorRatingSummary(data);
}

/** GET /creator-ratings/:userId — this creator's real average/total, plus the caller's own existing rating of them (if any). */
export async function getCreatorRating(userId: string): Promise<CreatorRatingSummary> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/creator-ratings/${encodeURIComponent(userId)}`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserStatsApiError(data?.error || `GET /creator-ratings/${userId} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return parseCreatorRatingSummary(data);
}

/** DELETE /creator-ratings/:userId — removes the caller's own rating of this user. Idempotent — no prior rating is still a 200. */
export async function removeCreatorRating(userId: string): Promise<CreatorRatingSummary> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/creator-ratings/${encodeURIComponent(userId)}`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserStatsApiError(data?.error || `DELETE /creator-ratings/${userId} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return parseCreatorRatingSummary(data);
}

export type MissionKey = "post_content" | "get_10_reactions" | "comment_5_times" | "share_a_vibe";

export interface MissionProgress {
  missionKey: MissionKey;
  progress: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  rewardCoins: number;
}

/**
 * Display labels matched to achievementEngine.ts's original mock mission
 * descriptions (main-app's own real numbers, reused by the signaling
 * repo's MISSION_DEFINITIONS rather than invented) — the server has no
 * `desc` field of its own, only the stable `missionKey`.
 */
export const MISSION_LABELS: Record<MissionKey, string> = {
  post_content: "Post content",
  get_10_reactions: "Get 10 Pulses",
  comment_5_times: "Comment 5 times",
  share_a_vibe: "Share a Vibe",
};

/** GET /daily-missions — today's 4 mission rows for the caller, auto-seeded server-side on first request each day. */
export function getDailyMissions(): Promise<MissionProgress[]> {
  // Medium round 10 (IDN-B02): parts of Identity asking at once share one call.
  return sharedRequest("daily-missions", 3000, fetchDailyMissions);
}

async function fetchDailyMissions(): Promise<MissionProgress[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/daily-missions`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new UserStatsApiError(data?.error || `GET /daily-missions failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.missions) ? data.missions : [];
}

export type ClaimMissionResult =
  | { ok: true; missionKey: string; coinsCredited: number; balance: { balance: number; totalEarned: number; totalSpent: number } }
  | { ok: false; reason: "not_found" | "not_completed" | "already_claimed" | "rate_limited" | "network" | "unknown"; message: string };

/**
 * POST /daily-missions/:missionKey/claim — only succeeds once, when the
 * mission is completed and not yet claimed for today. Returns a
 * discriminated result rather than throwing (matches
 * conversationsApi.ts's createConversation convention) so callers don't
 * need a try/catch for the ordinary "already claimed"/"not completed yet"
 * cases, only for a genuine network failure.
 */
export async function claimMission(missionKey: string): Promise<ClaimMissionResult> {
  let baseUrl: string;
  try {
    baseUrl = requireBaseUrl();
  } catch (err: any) {
    return { ok: false, reason: "network", message: err?.message || "Stats aren't configured on this device yet." };
  }

  try {
    const res = await fetch(`${baseUrl}/daily-missions/${encodeURIComponent(missionKey)}/claim`, {
      method: "POST",
      headers: { ...authHeaders() },
    });
    const data = await parseJson(res);
    invalidateShared("daily-missions");
    // Low round 9 (COI-B09): the refresh after a claim must not reuse a
    // stats answer from before the claim.
    myStatsInFlight = null;
    if (res.ok && data?.success) {
      return { ok: true, missionKey: data.missionKey, coinsCredited: data.coinsCredited, balance: data.balance };
    }
    if (res.status === 404) return { ok: false, reason: "not_found", message: data?.error || "No mission found for today." };
    if (res.status === 400) return { ok: false, reason: "not_completed", message: data?.error || "This mission is not completed yet." };
    if (res.status === 409) return { ok: false, reason: "already_claimed", message: data?.error || "This mission has already been claimed." };
    if (res.status === 429) return { ok: false, reason: "rate_limited", message: data?.error || "Too many requests. Try again later." };
    return { ok: false, reason: "unknown", message: data?.error || `Claim failed: HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, reason: "network", message: err?.message || "Couldn't reach the server. Try again." };
  }
}
