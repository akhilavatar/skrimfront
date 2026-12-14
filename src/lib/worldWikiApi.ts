/**
 * src/lib/worldWikiApi.ts
 *
 * Real Worlds v1 wiki backend (skrimchat-signaling's Phase 17a
 * `world_wiki_pages` table, src/worldWikiRegistry.ts /
 * src/services/worldWikiService.ts, confirmed by reading both directly).
 * Mirrors worldsApi.ts's exact conventions: `getSignalingHttpUrl()` for
 * the base URL, an access-token `Authorization: Bearer` header
 * (requireJwtAuth on both routes), a typed error class so callers can
 * branch on outcome, and no localStorage fallback — a real failure here
 * should surface as a real error to the UI.
 *
 * GET is membership-gated (403 for a non-member); PUT is owner/admin-only
 * (403 otherwise) — both routes return `{success, wiki}` on success, no
 * bare-array/object routes here unlike some of worldsApi.ts's older ones.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class WorldWikiApiError extends Error {
  code: "not_found" | "forbidden" | "conflict" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: WorldWikiApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new WorldWikiApiError("Worlds aren't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): WorldWikiApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  return "unknown";
}

export interface WorldWikiPage {
  worldId: string;
  content: string;
  lastEditedBy: string | null;
  lastEditedAt: string | null;
}

/** GET /worlds/:worldId/wiki — membership-gated read. A world with no wiki content yet returns 200 with empty content, not a 404. */
export async function getWikiPage(worldId: string): Promise<WorldWikiPage> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds/${encodeURIComponent(worldId)}/wiki`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldWikiApiError(data?.error || `GET .../wiki failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.wiki;
}

/** PUT /worlds/:worldId/wiki — owner/admin only (excludes moderator). Last-write-wins upsert, no conflict handling. */
export async function updateWikiPage(worldId: string, content: string): Promise<WorldWikiPage> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds/${encodeURIComponent(worldId)}/wiki`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ content }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldWikiApiError(data?.error || `PUT .../wiki failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.wiki;
}
