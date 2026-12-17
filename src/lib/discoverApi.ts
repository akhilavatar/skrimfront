/**
 * src/lib/discoverApi.ts
 *
 * Real search + suggested-creators backend (skrimchat-signaling's
 * `src/discoverRegistry.ts` / `src/services/discoverService.ts`, confirmed
 * by reading both directly). Mirrors userProfileApi.ts's exact
 * conventions: `getSignalingHttpUrl()` for the base URL, an access-token
 * `Authorization: Bearer` header (requireJwtAuth on both routes), a typed
 * error class, no localStorage fallback — replaces DiscoverScreen.tsx's
 * mockUsers-array search/suggestions with real ILIKE search and a real
 * "popular accounts you don't follow yet" heuristic.
 *
 * `GET /discover/search` wraps in `{success, users, posts}`; `GET
 * /discover/suggested-creators` wraps in `{success, creators}` — both
 * shapes taken verbatim from discoverRegistry.ts's actual route handlers.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";
import type { UserProfile } from "./userProfileApi";
import type { ReactionContentType, VibeView, PulsePostView } from "./pulseContentApi";
import { warmAuthorDirectory } from "./pulseContentApi";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class DiscoverApiError extends Error {
  code: "not_found" | "forbidden" | "invalid" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: DiscoverApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new DiscoverApiError("Discover isn't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): DiscoverApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 400) return "invalid";
  if (status === 429) return "rate_limited";
  return "unknown";
}

/** Matches discoverService.ts's DiscoverContentResult exactly — a merged, newest-first search hit across pulse_posts/sparks/vibes. No reactionCounts/myReaction/commentCount (deliberately not hydrated server-side for search results — see discoverService.ts's own doc comment). */
export interface DiscoverContentResult {
  id: string;
  contentType: ReactionContentType;
  authorUserId: string;
  text: string | null;
  createdAt: string;
}

export interface DiscoverSearchResult {
  users: UserProfile[];
  posts: DiscoverContentResult[];
}

export interface DiscoverSearchOptions {
  limit?: number;
  offset?: number;
}

/** GET /discover/search?q=... — combined people + content search. `q` must be non-empty (server rejects an empty query rather than matching everything). */
export async function searchDiscover(query: string, options: DiscoverSearchOptions = {}): Promise<DiscoverSearchResult> {
  const q = query.trim();
  if (!q) {
    return { users: [], posts: [] };
  }
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams({ q });
  if (options.limit != null) params.set("limit", String(options.limit));
  if (options.offset != null) params.set("offset", String(options.offset));
  const res = await fetch(`${baseUrl}/discover/search?${params.toString()}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new DiscoverApiError(data?.error || `GET /discover/search failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { users: Array.isArray(data.users) ? data.users : [], posts: Array.isArray(data.posts) ? data.posts : [] };
}

/** Matches discoverService.ts's SuggestedCreator — a UserProfile plus a real followerCount. */
export interface SuggestedCreator extends UserProfile {
  followerCount: number;
  /** Improvements round 2 (IDN-I14): why we suggest this account. */
  reason?: 'followed_by' | 'same_city' | 'popular';
  /** For "followed_by": the name of one person you follow who follows them. */
  reasonName?: string | null;
  /** How many people you follow also follow them. */
  mutualCount?: number;
}

/** The short line under a suggestion: "Followed by Asha and 2 others", "Same city" or "Popular on SkrimChat". */
export function suggestionReasonText(c: Pick<SuggestedCreator, 'reason' | 'reasonName' | 'mutualCount'>): string {
  if (c.reason === 'followed_by') {
    const others = Math.max(0, (c.mutualCount ?? 1) - 1);
    const who = (c.reasonName || '').trim() || 'people you follow';
    if (!c.reasonName) return 'Followed by people you follow';
    return others > 0 ? `Followed by ${who} and ${others} ${others === 1 ? 'other' : 'others'}` : `Followed by ${who}`;
  }
  if (c.reason === 'same_city') return 'Same city';
  if (c.reason === 'popular') return 'Popular on SkrimChat';
  return '';
}

/** GET /discover/suggested-creators — "popular accounts you don't follow yet", capped at ~20. Excludes the caller and anyone already followed (server-side). Not a paginated feed — no offset param. */
export async function getSuggestedCreators(options: { limit?: number; filter?: "near" | "language" | "new"; lang?: string } = {}): Promise<SuggestedCreator[]> {
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams();
  if (options.limit != null) params.set("limit", String(options.limit));
  // Improvements round 7 (DIS-I08): Top Creators chips.
  if (options.filter) params.set("filter", options.filter);
  if (options.lang) params.set("lang", options.lang);
  const qs = params.toString();
  const res = await fetch(`${baseUrl}/discover/suggested-creators${qs ? `?${qs}` : ""}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new DiscoverApiError(data?.error || `GET /discover/suggested-creators failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.creators) ? data.creators : [];
}

// -----------------------------------------------------------------------------
// Improvements round 3 (DIS-I01): GET /discover/home — everything the Discover
// home page needs in one request. Kept for 60 seconds; for up to 10 minutes
// after that the old copy shows at once while a fresh one loads behind it.
// -----------------------------------------------------------------------------
export interface DiscoverHome {
  creators: SuggestedCreator[];
  trending: VibeView[];
  latest: VibeView[];
  posts: PulsePostView[];
}

const HOME_FRESH_MS = 60_000;
const HOME_STALE_MS = 10 * 60_000;
let homeCache: { at: number; data: DiscoverHome } | null = null;
let homeInFlight: Promise<DiscoverHome> | null = null;

async function fetchDiscoverHome(): Promise<DiscoverHome> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/discover/home`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new DiscoverApiError(data?.error || `GET /discover/home failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  const arr = <T>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
  const home: DiscoverHome = { creators: arr(data.creators), trending: arr(data.trending), latest: arr(data.latest), posts: arr(data.posts) };
  // One directory warm-up for every author on the page.
  await warmAuthorDirectory([...home.trending, ...home.latest, ...home.posts].map((v: any) => v.authorUserId)).catch(() => undefined);
  homeCache = { at: Date.now(), data: home };
  return home;
}

/** Decides what a call should do with the cached copy (pure, for tests). */
export function discoverHomeCachePlan(ageMs: number | null): "fresh" | "stale" | "load" {
  if (ageMs == null) return "load";
  if (ageMs < HOME_FRESH_MS) return "fresh";
  if (ageMs < HOME_STALE_MS) return "stale";
  return "load";
}

export function getDiscoverHome(): Promise<DiscoverHome> {
  const plan = discoverHomeCachePlan(homeCache ? Date.now() - homeCache.at : null);
  if (plan === "fresh" && homeCache) return Promise.resolve(homeCache.data);
  if (!homeInFlight) {
    homeInFlight = fetchDiscoverHome().finally(() => { homeInFlight = null; });
  }
  if (plan === "stale" && homeCache) {
    homeInFlight.catch(() => undefined);
    return Promise.resolve(homeCache.data);
  }
  return homeInFlight;
}

/** Forget the cached home page (Try again, pull to refresh). */
export function clearDiscoverHome(): void {
  homeCache = null;
}

// -----------------------------------------------------------------------------
// Improvements round 7 (DIS-I09): trending hashtags counted by the server
// from the last 24 hours (it refreshes them every 5 minutes, so the app keeps
// its copy for 5 minutes too).
// -----------------------------------------------------------------------------
export interface TrendingHashtag {
  tag: string;
  posts: number;
}

const HASHTAGS_FRESH_MS = 5 * 60_000;
let hashtagsCache: { at: number; data: TrendingHashtag[] } | null = null;
let hashtagsInFlight: Promise<TrendingHashtag[]> | null = null;

export function getTrendingHashtags(options: { limit?: number; force?: boolean } = {}): Promise<TrendingHashtag[]> {
  if (!options.force && hashtagsCache && Date.now() - hashtagsCache.at < HASHTAGS_FRESH_MS) {
    return Promise.resolve(hashtagsCache.data);
  }
  if (!hashtagsInFlight) {
    hashtagsInFlight = (async () => {
      const baseUrl = requireBaseUrl();
      const res = await fetch(`${baseUrl}/discover/hashtags?limit=${options.limit ?? 20}`, { headers: { ...authHeaders() } });
      const data = await parseJson(res);
      if (!res.ok || !data?.success) {
        throw new DiscoverApiError(data?.error || `GET /discover/hashtags failed: HTTP ${res.status}`, codeForStatus(res.status));
      }
      const list: TrendingHashtag[] = Array.isArray(data.hashtags)
        ? data.hashtags.filter((h: any) => h && typeof h.tag === "string").map((h: any) => ({ tag: String(h.tag), posts: Number(h.posts) || 0 }))
        : [];
      hashtagsCache = { at: Date.now(), data: list };
      return list;
    })().finally(() => { hashtagsInFlight = null; });
  }
  return hashtagsInFlight;
}
