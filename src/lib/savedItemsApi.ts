/**
 * src/lib/savedItemsApi.ts
 *
 * Real Bookmarks/Saved backend (skrimchat-signaling's
 * `src/savedItemsRegistry.ts` / `src/services/savedItemsService.ts`,
 * confirmed by reading both directly). `savedStore.ts` previously called
 * these same three routes through `apiClient` (`config.apiBaseUrl` + the
 * Cognito ID token) — the same unverified third backend this app's other
 * real-backend clients (pulseContentApi.ts, userProfileApi.ts, etc.) all
 * had to move away from, and the wrong token type besides
 * (`requireJwtAuth` on this router checks the access token's `client_id`
 * claim, with zero fallback to the ID token's `aud` — same recurring bug
 * documented across callEngine.ts/deviceDirectory.ts/pulseContentApi.ts).
 * Those calls were never actually reaching skrimchat-signaling's real
 * `/skrimchat-saved-items` routes at all, so they always fell straight
 * through to savedStore.ts's localStorage fallback. This file is the fix:
 * `getSignalingHttpUrl()` for the base URL, an access-token `Authorization:
 * Bearer` header, a typed error class, no localStorage fallback in here —
 * savedStore.ts keeps its own fallback layered on top of this.
 *
 * GET wraps in `{success, savedPosts, savedFullPosts, repostedPosts}` —
 * `savedFullPosts` entries are the RAW `PulsePostView`/`SparkView`/
 * `VibeView` server shape (see pulseContentApi.ts) plus a `contentType`
 * tag, NOT the legacy mock shape the rest of this app renders — callers
 * must adapt via pulsePostViewToLegacyShape/sparkViewToLegacyShape/
 * vibeViewToLegacyShape keyed on that tag (savedStore.ts does this).
 * save/unsave wrap in `{success, saved, isNew?}`.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { sharedRequest, invalidateShared } from "./sharedRequest";
import { useAuthStore } from "../store/authStore";
import type { ReactionContentType } from "./pulseContentApi";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class SavedItemsApiError extends Error {
  code: "not_found" | "forbidden" | "invalid" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: SavedItemsApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new SavedItemsApiError("Saved items aren't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): SavedItemsApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 400) return "invalid";
  if (status === 429) return "rate_limited";
  return "unknown";
}

/** A raw savedFullPosts row — a real PulsePostView/SparkView/VibeView plus a `contentType` tag. */
export interface SavedItemRaw {
  contentType: ReactionContentType;
  id: string;
  [key: string]: unknown;
}

export interface ListSavedItemsResult {
  savedPosts: string[];
  savedFullPosts: SavedItemRaw[];
  repostedPosts: string[];
  /** Improvements round 6 (PUL-P-I08): post id → folder name. */
  collections: Record<string, string>;
}

/** GET /skrimchat-saved-items — the caller's full saved list in one call (no limit/offset — main-app never paginates this). */
export async function listSavedItemsReal(): Promise<ListSavedItemsResult> {
  const baseUrl = requireBaseUrl();
  // TRM-B17: one request when several screens load the saved list at once.
  const r = await sharedRequest("saved-items", 15000, async () => {
    const res = await fetch(`${baseUrl}/skrimchat-saved-items`, { headers: { ...authHeaders() } });
    const data = await parseJson(res);
    if (!res.ok || !data?.success) {
      throw new SavedItemsApiError(data?.error || `GET /skrimchat-saved-items failed: HTTP ${res.status}`, codeForStatus(res.status));
    }
    return {
      savedPosts: Array.isArray(data.savedPosts) ? data.savedPosts : [],
      savedFullPosts: Array.isArray(data.savedFullPosts) ? data.savedFullPosts : [],
      repostedPosts: Array.isArray(data.repostedPosts) ? data.repostedPosts : [],
      collections: data.collections && typeof data.collections === 'object' ? data.collections as Record<string, string> : {},
    };
  });
  return { savedPosts: r.savedPosts.slice(), savedFullPosts: r.savedFullPosts.slice(), repostedPosts: r.repostedPosts.slice(), collections: { ...r.collections } };
}

/** POST /skrimchat-saved-items/save — {postId}. Idempotent. `postId` must be a real uuid matching an existing pulse_post/spark/vibe row (contentType resolved server-side) — a mock/synthetic postId 404s here, same "gate on real content id" boundary every other real-content write in this app already has. */
export async function saveItemReal(postId: string, collection?: string): Promise<{ isNew: boolean }> {
  const baseUrl = requireBaseUrl();
  invalidateShared("saved-items");
  const res = await fetch(`${baseUrl}/skrimchat-saved-items/save`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(collection === undefined ? { postId } : { postId, collection }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new SavedItemsApiError(data?.error || `POST /skrimchat-saved-items/save failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { isNew: !!data.isNew };
}

/** POST /skrimchat-saved-items/unsave — {postId}. Idempotent. */
export async function unsaveItemReal(postId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  invalidateShared("saved-items");
  const res = await fetch(`${baseUrl}/skrimchat-saved-items/unsave`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ postId }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new SavedItemsApiError(data?.error || `POST /skrimchat-saved-items/unsave failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}
