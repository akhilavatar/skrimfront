/**
 * src/lib/repostsApi.ts
 *
 * Phase 3, Part 2 — real client for skrimchat-signaling's Phase 3
 * reshare mechanism #1: REPOST (pure pointer, `src/repostsRegistry.ts`).
 * Mirrors pulseContentApi.ts's exact conventions: `getSignalingHttpUrl()`
 * for the base URL, an explicit `accessToken` `Authorization: Bearer`
 * header (requireJwtAuth on this router is access-token-only, same as
 * every other signaling router), a typed error class, no localStorage
 * fallback in here — a real failure is a real thrown error; the calling
 * screen decides what to do about it.
 *
 * IMPORTANT: `GET /reposts/me` returns BARE POINTER ROWS (id,
 * reposterUserId, originalContentType, originalContentId, quoteText,
 * createdAt) — NOT hydrated with the referenced content. This is a
 * deliberate signaling-side decision (see repostsService.ts's own doc
 * comment) to avoid duplicating each content type's expiry/not-found
 * logic a second time server-side. Callers must resolve each pointer's
 * real content themselves via pulseContentApi.ts's getPost/getSpark/
 * getVibe — see IdentityScreen.tsx's Reposts tab for the batch-resolution
 * convention (group by content type, resolve concurrently per group).
 */

import { sharedRequest } from "./sharedRequest";
import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";
import type { ReactionContentType } from "./pulseContentApi";

/** Round 7 (VIB-I07): cached Vibes lists must not keep a hidden Vibe. Loaded lazily to avoid a circular import. */
function clearCachedVibes(): void {
  void import("./pulseContentApi").then((m) => m.clearVibesCache()).catch(() => undefined);
}

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

/** Matches skrimchat-signaling's RESHARE_CONTENT_TYPES — identical values to ReactionContentType, kept as its own alias rather than reused directly (mirrors CommentContentType's own precedent in pulseContentApi.ts). */
export type ReshareContentType = ReactionContentType;

export class RepostsApiError extends Error {
  code: "already_reposted" | "not_found" | "forbidden" | "invalid" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: RepostsApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new RepostsApiError("Not configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

/** 409 here always means "you've already reposted this" (repostsRegistry.ts's only conflict case) — distinct from pulseContentApi.ts's generic 409-as-"invalid" mapping, since this UI needs to tell that specific case apart. */
function codeForStatus(status: number): RepostsApiError["code"] {
  if (status === 409) return "already_reposted";
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 400) return "invalid";
  if (status === 429) return "rate_limited";
  return "unknown";
}

export interface RepostView {
  id: string;
  reposterUserId: string;
  originalContentType: ReshareContentType;
  originalContentId: string;
  quoteText: string | null;
  createdAt: string;
}

/** POST /reposts — 404 if the original content doesn't exist; 409 (RepostsApiError.code === "already_reposted") if this caller already reposted it. */
export async function createRepost(originalContentType: ReshareContentType, originalContentId: string, quoteText?: string): Promise<RepostView> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/reposts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ originalContentType, originalContentId, quoteText }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new RepostsApiError(data?.error || `POST /reposts failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.repost;
}

/** GET /reposts/me — the CALLER's own reposts only, newest-first, paginated. Bare pointers — see this file's module doc comment. */
export function listReposts(options: { limit?: number; offset?: number } = {}): Promise<RepostView[]> {
  const params = new URLSearchParams();
  if (options.limit != null) params.set("limit", String(options.limit));
  if (options.offset != null) params.set("offset", String(options.offset));
  const qs = params.toString();
  // Medium round 10 (IDN-B02): a repeat within 3 s reuses the same answer.
  return sharedRequest(`reposts-me:${qs}`, 3000, () => fetchReposts(qs));
}

async function fetchReposts(qs: string): Promise<RepostView[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/reposts/me${qs ? `?${qs}` : ""}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new RepostsApiError(data?.error || `GET /reposts/me failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.reposts) ? data.reposts : [];
}

/** DELETE /reposts/:id — reposter-only (403 otherwise). */
export async function deleteRepost(repostId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/reposts/${encodeURIComponent(repostId)}`, { method: "DELETE", headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new RepostsApiError(data?.error || `DELETE /reposts/:id failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/** Low round 6 (VIB-B04): DELETE /reposts/of/:type/:id — undo my plain reshare of an item, however old. */
export async function deleteMyRepostOf(originalContentType: ReshareContentType, originalContentId: string): Promise<number> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/reposts/of/${encodeURIComponent(originalContentType)}/${encodeURIComponent(originalContentId)}`, { method: "DELETE", headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new RepostsApiError(data?.error || `DELETE /reposts/of failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Number(data.removed) || 0;
}

// ── Low round 6 (PUL-B31): "Hide this post", kept per account on the server ──
export type HideableType = "pulse_post" | "vibe";

export function listHiddenIds(type: HideableType): Promise<string[]> {
  return sharedRequest(`hidden-items:${type}`, 3000, async () => {
    const baseUrl = requireBaseUrl();
    const res = await fetch(`${baseUrl}/hidden-items?type=${type}`, { headers: { ...authHeaders() } });
    const data = await parseJson(res);
    if (!res.ok || !data?.success) throw new RepostsApiError(data?.error || `GET /hidden-items failed: HTTP ${res.status}`, codeForStatus(res.status));
    return Array.isArray(data.ids) ? data.ids.map(String) : [];
  });
}

export async function hideItem(type: HideableType, contentId: string): Promise<void> {
  if (type === "vibe") clearCachedVibes();
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/hidden-items`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ contentType: type, contentId }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw new RepostsApiError(data?.error || `POST /hidden-items failed: HTTP ${res.status}`, codeForStatus(res.status));
}

export async function unhideItem(type: HideableType, contentId: string): Promise<void> {
  if (type === "vibe") clearCachedVibes();
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/hidden-items/${type}/${encodeURIComponent(contentId)}`, { method: "DELETE", headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw new RepostsApiError(data?.error || `DELETE /hidden-items failed: HTTP ${res.status}`, codeForStatus(res.status));
}
