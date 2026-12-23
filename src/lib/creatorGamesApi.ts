/**
 * src/lib/creatorGamesApi.ts
 *
 * Creator rounds 5–8: creator-made games (signaling's
 * src/creatorGamesRegistry.ts). Same conventions as gamesApi.ts:
 * getSignalingHttpUrl(), the access token as a Bearer header, a typed
 * error class, no localStorage fallback.
 */
import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

export type CreatorGameStatus = "draft" | "in_review" | "live" | "rejected" | "hidden";
export type CreatorGameVersionStatus = "in_review" | "approved" | "rejected" | "superseded";

export interface CreatorGameVersion {
  versionId: string;
  versionNumber: number;
  status: CreatorGameVersionStatus;
  fileCount: number;
  totalBytes: number;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  playUrl: string;
}

export interface CreatorGame {
  gameId: string;
  ownerUserId: string;
  title: string;
  description: string;
  category: string;
  orientation: "any" | "portrait" | "landscape" | string;
  coverUrl: string | null;
  status: CreatorGameStatus;
  reviewNote: string | null;
  plays: number;
  likes: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  playUrl: string | null;
  isOwner: boolean;
  versions?: CreatorGameVersion[];
  /** Round 7: whether you liked it, and who made it. */
  likedByMe?: boolean;
  creator?: { username: string | null; displayName: string | null; avatarUrl: string | null };
}

export class CreatorGamesApiError extends Error {
  status: number;
  serverCode?: string;
  constructor(message: string, status: number, serverCode?: string) {
    super(message);
    this.status = status;
    this.serverCode = serverCode;
  }
}

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

function baseUrl(): string {
  const base = getSignalingHttpUrl();
  if (!base) throw new CreatorGamesApiError("Not connected to the server.", 0);
  return base;
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}${path}`, {
      method,
      headers: { ...authHeaders(), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new CreatorGamesApiError("Couldn't reach the server. Check your connection.", 0);
  }
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    const message = typeof data?.error === "string" ? data.error : typeof data?.error?.message === "string" ? data.error.message : `Request failed (HTTP ${res.status})`;
    throw new CreatorGamesApiError(message, res.status, typeof data?.code === "string" ? data.code : undefined);
  }
  return data as T;
}

export const getCreatorGame = async (gameId: string) =>
  (await call<{ game: CreatorGame }>("GET", `/creator-games/${encodeURIComponent(gameId)}`)).game;

export interface PlayStart { playId: string; counted: boolean; testMode: boolean }
export const startCreatorGamePlay = (gameId: string) =>
  call<PlayStart>("POST", `/creator-games/${encodeURIComponent(gameId)}/plays`);

export interface PlayEnd { bestScore: number | null; newBest: boolean }
export const endCreatorGamePlay = (playId: string, score: number | null) =>
  call<PlayEnd>("POST", `/creator-games/plays/${encodeURIComponent(playId)}/end`, { score });

/** Exposed for later rounds' routes (review, likes, upload). */
export { call as creatorGamesCall, baseUrl as creatorGamesBaseUrl, authHeaders as creatorGamesAuthHeaders };
