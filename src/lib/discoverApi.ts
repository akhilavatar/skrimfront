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
import type { ReactionContentType } from "./pulseContentApi";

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
export async function getSuggestedCreators(options: { limit?: number } = {}): Promise<SuggestedCreator[]> {
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams();
  if (options.limit != null) params.set("limit", String(options.limit));
  const qs = params.toString();
  const res = await fetch(`${baseUrl}/discover/suggested-creators${qs ? `?${qs}` : ""}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new DiscoverApiError(data?.error || `GET /discover/suggested-creators failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.creators) ? data.creators : [];
}
