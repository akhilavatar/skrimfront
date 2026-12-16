import { sharedRequest } from './sharedRequest';
/**
 * src/lib/creatorAnalyticsApi.ts
 *
 * Real Creator Dashboard backend (skrimchat-signaling's
 * src/creatorAnalyticsRegistry.ts / src/services/creatorAnalyticsService.ts,
 * confirmed by reading both directly) — GET /creator/overview,
 * /creator/content, /creator/audience, /creator/live, /creator/earnings.
 * Mirrors calendarApi.ts's/userProfileApi.ts's exact conventions:
 * `getSignalingHttpUrl()` for the base URL, an access-token
 * `Authorization: Bearer` header (requireJwtAuth on every route), a typed
 * error class, no localStorage fallback.
 *
 * Every route operates ONLY on the caller's own content/audience — there is
 * no "view another creator's dashboard" capability server-side, so none is
 * exposed here either.
 *
 * IMPORTANT — two routes are honest, reduced-scope responses by design, not
 * bugs: GET /creator/audience never returns gender/age (this app's `users`
 * table has no such columns), and GET /creator/live always returns
 * `{available: false}` (no past-livestream-session table exists anywhere in
 * this app). See creatorAnalyticsService.ts's own doc comments for why —
 * do not "fix" these into fabricated data.
 *
 * Also exports recordContentView() — POST /content/:contentType/:contentId/
 * view (src/contentRegistry.ts), used by useContentViewTracking.ts to feed
 * GET /creator/content's real per-item view counts.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";
import type { ReactionContentType } from "./pulseContentApi";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class CreatorAnalyticsApiError extends Error {
  code: "invalid" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: CreatorAnalyticsApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new CreatorAnalyticsApiError("Creator Dashboard isn't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): CreatorAnalyticsApiError["code"] {
  if (status === 400) return "invalid";
  if (status === 429) return "rate_limited";
  return "unknown";
}

export type AnalyticsRange = "7d" | "30d";

// -----------------------------------------------------------------------------
// GET /creator/overview?range=7d|30d
// -----------------------------------------------------------------------------

export interface CreatorOverview {
  range: AnalyticsRange;
  totalViews: number;
  reach: number;
  followerCount: number;
  /** null when the range-start baseline was zero (a brand-new creator's very first followers) — render as "new", never as a fabricated percentage. */
  followerGrowthPct: number | null;
  /** Medium round 10 (CRT-B01): null when there were no views in the range. */
  engagementRate: number | null;
}

export async function getOverview(range: AnalyticsRange): Promise<CreatorOverview> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/creator/overview?range=${range}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CreatorAnalyticsApiError(data?.error || `GET /creator/overview failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data;
}

// -----------------------------------------------------------------------------
// GET /creator/content?type=reels|posts|stories&sort=...
// -----------------------------------------------------------------------------

export type CreatorContentSubTab = "reels" | "posts" | "stories";
export type CreatorContentSort = "views" | "recent" | "reactions" | "comments" | "reshares";

export interface CreatorContentItem {
  id: string;
  contentType: ReactionContentType;
  createdAt: string;
  views: number;
  /** Real total across all 8 reaction types — named "sparks" to match this app's existing terminology, not the Spark content type. */
  sparks: number;
  comments: number;
  /** Repost pointers + reshare-as-new-content, combined. */
  reshares: number;
  /** Low round 10 (CRT-B09): card details sent with the list (newer servers). */
  thumbnail?: string | null;
  caption?: string;
  reactionCounts?: Record<string, number>;
}

type ContentOptions = { type?: CreatorContentSubTab; sort?: CreatorContentSort; limit?: number; offset?: number };

/** Low round 10 (CRT-B09): the same list asked for twice at once is one request. */
export function getContent(options: ContentOptions): Promise<CreatorContentItem[]> {
  return sharedRequest(`creator-content:${JSON.stringify(options)}`, 2000, () => fetchContent(options));
}

async function fetchContent(options: ContentOptions): Promise<CreatorContentItem[]> {
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams();
  if (options.type) params.set("type", options.type);
  if (options.sort) params.set("sort", options.sort);
  if (options.limit != null) params.set("limit", String(options.limit));
  if (options.offset != null) params.set("offset", String(options.offset));
  const qs = params.toString();
  const res = await fetch(`${baseUrl}/creator/content${qs ? `?${qs}` : ""}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CreatorAnalyticsApiError(data?.error || `GET /creator/content failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.items) ? data.items : [];
}

// -----------------------------------------------------------------------------
// GET /creator/audience
// -----------------------------------------------------------------------------

export interface CreatorAudienceLocationBreakdown {
  location: string;
  count: number;
}

/** A top fan as the server sends it: public profile fields only, never the fan's account id. `username` is null for a fan with no profile yet. */
export interface CreatorAudienceTopFan {
  rank: number;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  interactionCount: number;
}

export interface CreatorAudience {
  totalFollowers: number;
  /** Empty when fewer than the server's minimum-followers threshold have a location set — see `locationDataAvailable`. */
  locations: CreatorAudienceLocationBreakdown[];
  /** false when `locations` is empty because too few followers have set a location (not because there are zero followers) — distinguishes "no data yet" from "zero followers." */
  locationDataAvailable: boolean;
  topFans: CreatorAudienceTopFan[];
}

export async function getAudience(): Promise<CreatorAudience> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/creator/audience`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CreatorAnalyticsApiError(data?.error || `GET /creator/audience failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data;
}

// -----------------------------------------------------------------------------
// GET /creator/live
// -----------------------------------------------------------------------------

/** Always `{available: false}` today — no past-livestream-session table exists anywhere in skrimchat-signaling. Typed as a discriminated union (rather than just `{available: false}`) so a future real implementation can add an `available: true` variant without breaking this type. */
export type CreatorLiveStats = { available: false; reason: "live_stats_not_yet_tracked" };

export function getLive(): Promise<CreatorLiveStats> {
  return sharedRequest("creator-live", 5000, fetchLive);
}

async function fetchLive(): Promise<CreatorLiveStats> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/creator/live`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CreatorAnalyticsApiError(data?.error || `GET /creator/live failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data;
}

// -----------------------------------------------------------------------------
// GET /creator/earnings?range=7d|30d
// -----------------------------------------------------------------------------

export interface CreatorEarnings {
  range: AnalyticsRange;
  /** Real, range-scoped Worlds subscription revenue across every world the caller owns. */
  worldsEarningsPaise: number;
  /** Legitimately, honestly zero — no creator-tipping mechanism exists in this app yet. See `notes.coinTips`. */
  coinTipsPaise: number;
  /** Legitimately, honestly zero — Promote/Ads has no payment backend yet. See `notes.adRevenue`. */
  adRevenuePaise: number;
  totalPaise: number;
  notes: {
    coinTips: string;
    adRevenue: string;
  };
}

export async function getEarnings(range: AnalyticsRange): Promise<CreatorEarnings> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/creator/earnings?range=${range}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CreatorAnalyticsApiError(data?.error || `GET /creator/earnings failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data;
}

// -----------------------------------------------------------------------------
// POST /content/:contentType/:contentId/view — real view tracking
// -----------------------------------------------------------------------------

/**
 * Records one real view of a real content item. `contentId` must be the
 * item's real server UUID (serverPostId/serverSparkId/serverVibeId) — a
 * mock/synthetic feed item has no such row and must never call this (same
 * "gate on real content id" convention every other real-content write in
 * this app already follows). Self-views (the author viewing their own
 * content) are silently not counted server-side — this call still succeeds,
 * it just won't move the creator's own view count. Best-effort: swallow
 * failures at the call site (see useContentViewTracking.ts) — a missed view
 * ping should never disrupt scrolling/playback.
 */
export async function recordContentView(contentType: ReactionContentType, contentId: string): Promise<{ counted: boolean }> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/content/${contentType}/${encodeURIComponent(contentId)}/view`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CreatorAnalyticsApiError(data?.error || `POST /content/${contentType}/:id/view failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { counted: !!data.counted };
}
