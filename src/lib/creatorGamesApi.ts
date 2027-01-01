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
  /** Creator round 9: "clean" went live automatically; "unsure" waits for a reviewer and checkNote says why. */
  checkResult?: "clean" | "unsure" | null;
  checkNote?: string | null;
  /** Creator round 10: this version's cover (cover.png / cover.jpg at the top of its zip). */
  coverUrl?: string | null;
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
  /** Couples round 1: how many people the game is for (older servers send nothing → one player). */
  twoPlayer?: TwoPlayerMode;
  reviewNote: string | null;
  plays: number;
  likes: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  playUrl: string | null;
  isOwner: boolean;
  versions?: CreatorGameVersion[];
  /** Creator round 8 — owner only: open reports (never who). */
  reports?: number;
  /** Round 7: whether you liked it, and who made it. */
  likedByMe?: boolean;
  creator?: { username: string | null; displayName: string | null; avatarUrl: string | null };
}

/** Couples round 1: none (one player) · same_phone (two take turns on one phone) · online (each on their own phone) · both. */
export type TwoPlayerMode = "none" | "same_phone" | "online" | "both";
export const TWO_PLAYER_OPTIONS: { id: TwoPlayerMode; label: string }[] = [
  { id: "none", label: "One player" },
  { id: "same_phone", label: "Two players on one phone" },
  { id: "online", label: "Two players, each on their own phone" },
  { id: "both", label: "Two players, either way" },
];
export const playsOnOnePhone = (m: TwoPlayerMode | undefined) => m === "same_phone" || m === "both";
export const playsOnline = (m: TwoPlayerMode | undefined) => m === "online" || m === "both";

/**
 * Couples round 1: the rules a Couples game must follow, shown to creators
 * when they pick Couples. SkrimChat is 18+, but the app stores still refuse
 * explicit content, so Couples games are romantic and fun, never explicit.
 */
export const COUPLES_CREATOR_RULES: string[] = [
  "Romantic, sweet or flirty is fine. Nothing explicit: no nudity, no sexual acts and no sexual words or pictures.",
  "No pressure or dares that could hurt someone, embarrass them in public or cost money.",
  "Nothing about drink, drugs, or ways to track or spy on a partner.",
  "Both players must be able to stop at any time.",
  "Every version is checked by a reviewer before it goes live, and players can report it.",
];

/** Couples round 1: what a reviewer checks before approving a Couples game (every box, every version). */
export const COUPLES_REVIEW_CHECKLIST: string[] = [
  "I played it, and nothing is explicit: no nudity, sexual acts, or sexual words or pictures (including hidden screens).",
  "No dares that could hurt someone, embarrass them in public, or cost money.",
  "Nothing about drink, drugs, or tracking or spying on a partner.",
  "Both players can stop or leave at any time.",
  "The name, description and cover follow the same rules.",
];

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
    const message = creatorGamesErrorMessage(res.status, data, `Request failed (HTTP ${res.status})`);
    throw new CreatorGamesApiError(message, res.status, typeof data?.code === "string" ? data.code : undefined);
  }
  return data as T;
}

/** Shown when the server has no creator games routes at all (an older server build). */
export const SERVER_MISSING_GAMES_MESSAGE =
  "The server doesn't have creator games yet. Update the server to the latest version and restart it, then try again.";

/**
 * Turns a server error into plain words. The creator games routes send their
 * errors as text; the server's general "no such address" answer is an object
 * with code NOT_FOUND, which means this server build has no creator games.
 */
export function creatorGamesErrorMessage(status: number, data: any, fallback: string): string {
  if (status === 404 && data?.error && typeof data.error === "object" && data.error.code === "NOT_FOUND") return SERVER_MISSING_GAMES_MESSAGE;
  if (typeof data?.error === "string") return data.error;
  if (typeof data?.error?.message === "string") return data.error.message;
  return fallback;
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

// ---- Creator round 6: reports and review --------------------------------------

export const REPORT_REASONS: { id: string; label: string }[] = [
  { id: "not_working", label: "It doesn't work" },
  { id: "scary_or_violent", label: "Too scary or violent" },
  { id: "sexual", label: "Sexual content" },
  { id: "hate_or_bullying", label: "Hate or bullying" },
  { id: "scam_or_ads", label: "Scam or too many ads" },
  { id: "copied", label: "Copied from someone else" },
  { id: "other", label: "Something else" },
];

/** Round 9: removed is true when this report was the one that removed the game. */
export const reportCreatorGame = async (gameId: string, reason: string, details?: string) =>
  (await call<{ success: true; removed?: boolean }>("POST", `/creator-games/${encodeURIComponent(gameId)}/report`, { reason, details: details?.trim() || null })).removed === true;

export const getGameReviewerStatus = async () =>
  (await call<{ isReviewer: boolean }>("GET", "/creator-games/review/me")).isReviewer;

export interface ReviewQueue {
  waiting: { game: CreatorGame; version: CreatorGameVersion }[];
  reported: { game: CreatorGame; reports: number }[];
}
export const getGameReviewQueue = async (): Promise<ReviewQueue> => {
  const d = await call<ReviewQueue>("GET", "/creator-games/review/queue");
  return { waiting: d.waiting ?? [], reported: d.reported ?? [] };
};

export const approveGameVersion = async (versionId: string, note?: string) =>
  (await call<{ game: CreatorGame }>("POST", `/creator-games/review/versions/${encodeURIComponent(versionId)}/approve`, { note: note?.trim() || null })).game;
export const rejectGameVersion = async (versionId: string, note: string) =>
  (await call<{ game: CreatorGame }>("POST", `/creator-games/review/versions/${encodeURIComponent(versionId)}/reject`, { note })).game;
export const hideCreatorGame = async (gameId: string, note: string) =>
  (await call<{ game: CreatorGame }>("POST", `/creator-games/review/games/${encodeURIComponent(gameId)}/hide`, { note })).game;
export const unhideCreatorGame = async (gameId: string) =>
  (await call<{ game: CreatorGame }>("POST", `/creator-games/review/games/${encodeURIComponent(gameId)}/unhide`)).game;
export interface GameReport { reason: string; details: string | null; createdAt: string }
export const getCreatorGameReports = async (gameId: string) =>
  (await call<{ reports: GameReport[] }>("GET", `/creator-games/review/games/${encodeURIComponent(gameId)}/reports`)).reports;

/** Creator round 9: a game removed after player reports (the game itself is gone). */
export interface RemovedCreatorGame {
  gameId: string;
  title: string;
  ownerUserId: string;
  ownerUsername: string | null;
  reason: string;
  reportCounts: Record<string, number>;
  countedReports: number;
  players: number;
  removedAt: string;
}
export const getRemovedCreatorGames = async () =>
  (await call<{ removed: RemovedCreatorGame[] }>("GET", "/creator-games/review/removed")).removed ?? [];

// ---- Creator round 7: Discover, likes, leaderboards ----------------------------

export const CREATOR_GAME_CATEGORIES: { id: string; label: string; emoji: string }[] = [
  { id: "casual", label: "Casual", emoji: "🎈" },
  { id: "puzzle", label: "Puzzle", emoji: "🧩" },
  { id: "action", label: "Action", emoji: "💥" },
  { id: "arcade", label: "Arcade", emoji: "👾" },
  { id: "racing", label: "Racing", emoji: "🏎️" },
  { id: "sports", label: "Sports", emoji: "🏏" },
  { id: "strategy", label: "Strategy", emoji: "♟️" },
  { id: "word", label: "Word", emoji: "🔤" },
  { id: "quiz", label: "Quiz", emoji: "❓" },
  { id: "adventure", label: "Adventure", emoji: "🗺️" },
  { id: "kids", label: "Kids", emoji: "🧸" },
  { id: "other", label: "Other", emoji: "🎮" },
  // Couples round 1: shows only in the Couples tab under Games (18+ accounts), always reviewed.
  { id: "couples", label: "Couples", emoji: "💞" },
];
export const COUPLES_CATEGORY = "couples";
export const categoryEmoji = (id: string) => CREATOR_GAME_CATEGORIES.find((c) => c.id === id)?.emoji ?? "🎮";

export const listCreatorGames = async (opts: { sort?: "popular" | "new"; category?: string; q?: string; limit?: number; offset?: number } = {}) => {
  const qs = new URLSearchParams();
  if (opts.sort) qs.set("sort", opts.sort);
  if (opts.category) qs.set("category", opts.category);
  if (opts.q) qs.set("q", opts.q);
  if (opts.limit) qs.set("limit", String(opts.limit));
  if (opts.offset) qs.set("offset", String(opts.offset));
  const q = qs.toString();
  return (await call<{ games: CreatorGame[] }>("GET", `/creator-games${q ? `?${q}` : ""}`)).games;
};

export const likeCreatorGame = (gameId: string, liked: boolean) =>
  call<{ likes: number; likedByMe: boolean }>(liked ? "POST" : "DELETE", `/creator-games/${encodeURIComponent(gameId)}/like`);

export interface CreatorGameLeaderboard {
  entries: { rank: number; username: string | null; displayName: string | null; avatarUrl: string | null; score: number; isMe: boolean }[];
  me: { rank: number; score: number } | null;
}
export const getCreatorGameLeaderboard = (gameId: string) =>
  call<CreatorGameLeaderboard>("GET", `/creator-games/${encodeURIComponent(gameId)}/leaderboard`);

/** A link that opens the game in SkrimChat. */
export const creatorGameLink = (gameId: string, origin: string = typeof window !== "undefined" ? window.location.origin : "") =>
  `${origin}/games/c/${encodeURIComponent(gameId)}`;

// ---- Creator round 8: your games (Creator Dashboard → Games) -----------------

export interface CreatorGameInput {
  title: string;
  description?: string;
  category?: string;
  orientation?: "any" | "portrait" | "landscape";
  coverUrl?: string | null;
  /** Couples round 1. */
  twoPlayer?: TwoPlayerMode;
}

/** Matches the server's CREATOR_GAMES_MAX_ZIP_BYTES default. */
export const MAX_GAME_ZIP_BYTES = 50 * 1024 * 1024;

export const listMyCreatorGames = async () => (await call<{ games: CreatorGame[] }>("GET", "/creator-games/mine")).games;
export const createCreatorGame = async (input: CreatorGameInput) => (await call<{ game: CreatorGame }>("POST", "/creator-games", input)).game;
export const updateCreatorGame = async (gameId: string, patch: Partial<CreatorGameInput>) =>
  (await call<{ game: CreatorGame }>("PATCH", `/creator-games/${encodeURIComponent(gameId)}`, patch)).game;
export const deleteCreatorGame = (gameId: string) => call<{ success: true }>("DELETE", `/creator-games/${encodeURIComponent(gameId)}`);

/** Sends the zip as the raw body; the server checks every file and sends it for review. */
export async function uploadCreatorGameVersion(gameId: string, zip: Blob): Promise<CreatorGameVersion> {
  if (zip.size > MAX_GAME_ZIP_BYTES) throw new CreatorGamesApiError("The zip can be up to 50 MB.", 400);
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}/creator-games/${encodeURIComponent(gameId)}/versions`, {
      method: "POST",
      headers: { ...authHeaders(), "Content-Type": "application/zip" },
      body: zip,
    });
  } catch {
    throw new CreatorGamesApiError("Couldn't reach the server. Check your connection.", 0);
  }
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    const message = res.status === 413 ? "The zip is too big. It can be up to 50 MB."
      : creatorGamesErrorMessage(res.status, data, `Upload failed (HTTP ${res.status})`);
    throw new CreatorGamesApiError(message, res.status, typeof data?.code === "string" ? data.code : undefined);
  }
  return data.version as CreatorGameVersion;
}

/** Plain words for a game's state, for its owner. */
export function gameStatusLabel(status: CreatorGameStatus): { text: string; tone: "gray" | "amber" | "green" | "red" } {
  switch (status) {
    case "draft": return { text: "Not uploaded yet", tone: "gray" };
    case "in_review": return { text: "Waiting for review", tone: "amber" };
    case "live": return { text: "Live in Discover", tone: "green" };
    case "rejected": return { text: "Needs a change", tone: "red" };
    case "hidden": return { text: "Hidden while it's checked", tone: "red" };
    default: return { text: String(status), tone: "gray" };
  }
}
