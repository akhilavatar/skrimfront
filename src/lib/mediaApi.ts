/**
 * src/lib/mediaApi.ts
 *
 * Real GIF search + Trending Songs catalog (skrimchat-signaling's
 * src/mediaRegistry.ts — `GET /media/gif-search`, `GET
 * /media/trending-songs` — confirmed by reading that file directly).
 * Mirrors userProfileApi.ts's/conversationsApi.ts's exact conventions:
 * `getSignalingHttpUrl()`, an access-token `Authorization: Bearer` header,
 * a typed error class, no localStorage fallback.
 *
 * Replaces components/EmojiPicker.tsx's fully-hardcoded MOCK_GIFS (fake
 * emoji tiles, no real image at all) with a real, server-proxied Giphy
 * search — the Giphy API key never reaches this client, only this
 * signaling server talks to Giphy directly.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class MediaApiError extends Error {
  code: "network" | "not_configured" | "rate_limited" | "invalid" | "unknown";
  constructor(message: string, code: MediaApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new MediaApiError("Media search isn't configured on this device yet (no signaling server URL).", "not_configured");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): MediaApiError["code"] {
  if (status === 503) return "not_configured";
  if (status === 429) return "rate_limited";
  if (status === 400) return "invalid";
  return "unknown";
}

export interface GifSearchResult {
  id: string;
  url: string;
  previewUrl: string;
}

/** GET /media/gif-search?q=&limit= — real Giphy search proxy. 503s (thrown as `not_configured`) if Giphy isn't configured in this environment, never a fabricated fallback list. */
export async function searchGifs(query: string, limit?: number): Promise<GifSearchResult[]> {
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams({ q: query });
  if (limit) params.set("limit", String(limit));
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/media/gif-search?${params.toString()}`, {
      headers: { ...authHeaders() },
    });
  } catch (err) {
    throw new MediaApiError("Could not reach the GIF search server. Check your connection and try again.", "network");
  }
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new MediaApiError(data?.error || `GET /media/gif-search failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.results || [];
}

export interface TrendingSong {
  id: string;
  title: string;
  artist: string;
  previewUrl: string | null;
}

/** GET /media/trending-songs — the small curated Trending Songs catalog. `previewUrl` may be `null` (no fake preview is ever fabricated for a song with none configured). */
export async function getTrendingSongs(): Promise<TrendingSong[]> {
  const baseUrl = requireBaseUrl();
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/media/trending-songs`, {
      headers: { ...authHeaders() },
    });
  } catch (err) {
    throw new MediaApiError("Could not reach the trending songs server. Check your connection and try again.", "network");
  }
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new MediaApiError(data?.error || `GET /media/trending-songs failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.songs || [];
}
