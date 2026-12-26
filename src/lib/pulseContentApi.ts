/**
 * src/lib/pulseContentApi.ts
 *
 * Phase 0b, Part 2 — real client for skrimchat-signaling's Part 1 content
 * backend: Pulse posts, Sparks, Vibes (`src/contentRegistry.ts` — one
 * shared router for all three, `POST/GET/DELETE /posts`, `/sparks`,
 * `/vibes`, plus `POST /sparks/:id/collab-respond`). Mirrors
 * worldPostsApi.ts's exact conventions: `getSignalingHttpUrl()` for the
 * base URL, an explicit `accessToken` `Authorization: Bearer` header (NOT
 * the generic apiClient, which defaults to the Cognito ID token —
 * requireJwtAuth on this router accepts an access token only, same
 * recurring bug already fixed in callEngine.ts/ChatThreadScreen.tsx/
 * deviceDirectory.ts/deviceRegistration.ts), a typed error class, no
 * localStorage fallback in here — a real failure is a real thrown error;
 * the calling screen decides whether to fall back to mock/local state.
 *
 * Response shapes match Part 1's services field-for-field
 * (pulsePostsService.ts/sparksService.ts/vibesService.ts) — including the
 * placeholder `reactionCounts: {}` / `commentCount: 0` fields, typed as
 * present-but-zero (not optional) so a future phase making them real
 * doesn't need every caller to add a `?? {}`/`?? 0` guard it should have
 * had from day one.
 */

import { splitFeedAd } from "./feedAds";
import { legacyFieldsFromDecorations, type SparkDecorations } from "./sparkDecorations";
import { DEFAULT_AVATAR } from './defaultAvatar';
import { getSignalingHttpUrl } from "./getSignalingUrl";
import { sharedRequest, invalidateShared } from "./sharedRequest";
import { useAuthStore } from "../store/authStore";
import { vibesCachePlan, vibesRequestKey } from "./vibes/round7";
import { listResolvedContacts } from "./contactResolution";
// Type-only import — erased at compile time, so this does NOT create a
// runtime circular dependency with mockData.ts (which itself imports
// listPosts/listSparks/listVibes from this file). Deriving ReactionType
// from SKRIM_REACTIONS's own `id` values (now `as const`) means the two
// can never drift apart.
import type { SKRIM_REACTIONS, ALL_REACTION_IDS } from "./mock/mockData";
import { getLongformExcerpt, estimateReadTimeMinutes } from './longformFormat';

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class PulseContentApiError extends Error {
  code: "not_found" | "forbidden" | "invalid" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: PulseContentApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new PulseContentApiError("Not configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): PulseContentApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 400 || status === 409) return "invalid";
  if (status === 429) return "rate_limited";
  return "unknown";
}

/**
 * The 8-value fixed reaction set — derived from `SKRIM_REACTIONS`'s own
 * `id` literals rather than retyped by hand (see the `import type` note
 * above). Matches skrimchat-signaling's `REACTION_TYPES`
 * (`src/types/reaction.types.ts`) field-for-field, confirmed by reading
 * that file directly.
 */
export type ReactionType = (typeof ALL_REACTION_IDS)[number];

/** Matches skrimchat-signaling's `REACTION_CONTENT_TYPES` — the 3 content tables a reaction can target. */
export type ReactionContentType = "pulse_post" | "spark" | "vibe";
/** Round 9 (WLD-I08): World posts can be reported too. */
export type ReportableContentType = ReactionContentType | "world_post";

// -----------------------------------------------------------------------------
// Pulse posts
// -----------------------------------------------------------------------------

export type PulseMediaKind = "image" | "video";

export interface PulseMusic {
  url: string;
  title: string;
  startMs?: number;
  durationS?: number;
}

export interface PulsePostView {
  id: string;
  /** Low round 6 (PUL-B36): real number of reposts, and whether I reposted it. */
  repostCount?: number;
  repostedByMe?: boolean;
  authorUserId: string;
  caption: string;
  mediaUrl: string | null;
  mediaKind: PulseMediaKind | null;
  audioContext: string | null;
  mood: string | null;
  /** Background colour of a coloured text post ("#RRGGBB"), null otherwise. */
  bgColor?: string | null;
  /** Song that plays with the post. */
  music?: PulseMusic | null;
  /** Video posts: the video's own sound is silenced (music replaces it). */
  muteOriginal?: boolean;
  /** "article" = Write Article post (title, markdown body in `caption`, optional cover). */
  kind?: "post" | "article";
  title?: string | null;
  cover?: { theme?: string; imageUrl?: string } | null;
  /** When this article is a chapter of a book. */
  book?: { id: string; title: string | null; chapterNumber: number } | null;
  createdAt: string;
  /** All 8 SKRIM_REACTIONS keys, always present (zeroed if unused) — real as of Phase 1 (Reactions), not the Phase 0b placeholder `{}`. */
  reactionCounts: Record<ReactionType, number>;
  /** The caller's own current reaction on this post, or null. */
  myReaction: ReactionType | null;
  commentCount: number;
  /** Time Capsule: when it opens (ISO), or null. */
  unlockAt?: string | null;
  /** True (for everyone but the author) until it opens: content fields are empty. */
  sealed?: boolean;
  /** Author only: a scheduled post that isn't live yet (createdAt = when it goes live). */
  scheduled?: boolean;
  /** A real poll (caption = question). */
  poll?: PulsePollView | null;
  /** People tagged "with" in the post (account ids). */
  taggedUserIds?: string[];
  /** Improvements round 6 (PUL-I06): when the author changed the text after posting. */
  editedAt?: string | null;
  /** PUL-P-I06: the author's description of the photo. */
  mediaAlt?: string | null;
  /** PUL-P-I05: link card kept on the post. */
  linkPreview?: PulseLinkPreview | null;
  /** 3D round S3: frame with depth around a photo post. */
  frame3d?: string | null;
}

export interface PulseLinkPreview { url: string; title: string; description?: string; siteName?: string; imageUrl?: string }

export interface PulsePollView {
  options: { id: string; text: string; votes: number }[];
  totalVotes: number;
  myVote: string | null;
}

export interface CreatePulsePostInput {
  caption?: string;
  mediaUrl?: string;
  mediaKind?: PulseMediaKind;
  audioContext?: string;
  mood?: string;
  /** "#RRGGBB" background of a coloured text post. */
  bgColor?: string;
  music?: PulseMusic;
  muteOriginal?: boolean;
  /** "article" = Write Article post. */
  kind?: "post" | "article";
  title?: string;
  cover?: { theme?: string; imageUrl?: string };
  /** Add the article as the next chapter of one of your books. */
  bookId?: string;
  /** Schedule: goes live at this time (ISO). The server holds it until then. */
  scheduledFor?: string;
  /** Time Capsule: everyone else sees it sealed until this time (ISO). */
  unlockAt?: string;
  /** Poll options (2–6); the caption is the question. */
  pollOptions?: string[];
  /** People tagged "with" in the post (account ids). */
  taggedUserIds?: string[];
  mediaAlt?: string;
  linkPreview?: PulseLinkPreview;
  /** 3D round S3: frame around a single-photo post. */
  frame3d?: string;
}

/** POST /posts */
export async function createPost(input: CreatePulsePostInput): Promise<PulsePostView> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `POST /posts failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  await warmAuthorDirectory([data.post?.authorUserId, ...(data.post?.taggedUserIds || [])]);
  return data.post;
}

/**
 * `authorIds`, when present, restricts the result to posts authored by one
 * of those real userIds — real "Following" tab filtering
 * (contentSchemas.ts's `authorIdsQuerySchema`). Serialized as a single
 * comma-separated `authorIds` query param, NOT repeated `?authorIds=a&
 * authorIds=b` params — confirmed by reading that schema directly (a plain
 * `z.string().transform(...).split(",")`, not `z.array()`/`repeat()`).
 */
function serializeAuthorIds(params: URLSearchParams, authorIds?: string[]): void {
  if (authorIds && authorIds.length > 0) {
    params.set("authorIds", authorIds.join(","));
  }
}

/** GET /posts — newest-first, paginated. */
export async function listPosts(options: { limit?: number; offset?: number; authorIds?: string[]; mood?: string; sort?: "latest" | "trending"; hashtag?: string; taggedUserId?: string; regionalBoost?: boolean; followingOnly?: boolean; lessMoods?: string[] } = {}): Promise<PulsePostView[]> {
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams();
  if (options.limit != null) params.set("limit", String(options.limit));
  if (options.offset != null) params.set("offset", String(options.offset));
  // Pulse feed mood tab; "all" (or nothing) means every mood.
  if (options.mood && options.mood !== "all") params.set("mood", options.mood);
  if (options.sort === "trending") params.set("sort", "trending");
  if (options.hashtag) params.set("hashtag", options.hashtag.replace(/^#/, ""));
  // Profile "Tagged" tab: posts this person was tagged in.
  if (options.taggedUserId) params.set("taggedUserId", options.taggedUserId);
  // Feed Preferences → Regional Content Boost.
  if (options.regionalBoost) params.set("regionalBoost", "1");
  // Improvements round 8 (SET-I18): Feed Preferences for For You.
  if (options.followingOnly) params.set("followingOnly", "1");
  if (options.lessMoods && options.lessMoods.length > 0) params.set("lessMoods", options.lessMoods.slice(0, 10).join(","));
  serializeAuthorIds(params, options.authorIds);
  const qs = params.toString();
  const res = await fetch(`${baseUrl}/posts${qs ? `?${qs}` : ""}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /posts failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  // PRO-B10: a paid ad may be mixed into the first page; take it out so it
  // never shows as a broken post, and keep it for the Sponsored card.
  const isGeneralFirstPage = !options.offset && !options.authorIds?.length && !options.taggedUserId && !options.hashtag;
  const posts = splitFeedAd<PulsePostView>(Array.isArray(data.posts) ? data.posts : [], "pulse_feed", isGeneralFirstPage);
  await warmAuthorDirectory([...posts.map((p) => p.authorUserId), ...posts.flatMap((p) => p.taggedUserIds || [])]);
  return posts;
}

/** POST /posts/:id/poll-vote — one vote per person; null removes yours. Returns the fresh poll. */
export async function votePoll(postId: string, optionId: string | null): Promise<PulsePollView> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/posts/${encodeURIComponent(postId)}/poll-vote`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ optionId }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `POST /posts/${postId}/poll-vote failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.poll as PulsePollView;
}

export interface FeedRepostItem {
  repost: { id: string; reposterUserId: string; originalContentId: string; quoteText: string | null; createdAt: string };
  post: PulsePostView;
}

/** GET /reposts/feed — reposts (plain + quote) by you and the people you follow, with the original post. */
export async function listFeedReposts(options: { limit?: number; offset?: number } = {}): Promise<FeedRepostItem[]> {
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams();
  if (options.limit != null) params.set("limit", String(options.limit));
  if (options.offset != null) params.set("offset", String(options.offset));
  const res = await fetch(`${baseUrl}/reposts/feed${params.toString() ? `?${params}` : ""}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /reposts/feed failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  const items: FeedRepostItem[] = Array.isArray(data.items) ? data.items : [];
  await warmAuthorDirectory([...items.map((i) => i.repost.reposterUserId), ...items.map((i) => i.post.authorUserId), ...items.flatMap((i) => i.post.taggedUserIds || [])]);
  return items;
}

export interface FeedVibeReshareItem {
  repost: { id: string; reposterUserId: string; originalContentId: string; quoteText: string | null; createdAt: string };
  vibe: VibeView;
}

/** GET /reposts/feed?type=vibe — Vibe reshares by you and the people you follow, with the original Vibe. */
export async function listFeedVibeReshares(options: { limit?: number } = {}): Promise<FeedVibeReshareItem[]> {
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams({ type: "vibe" });
  if (options.limit != null) params.set("limit", String(options.limit));
  const res = await fetch(`${baseUrl}/reposts/feed?${params}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /reposts/feed?type=vibe failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  const items: FeedVibeReshareItem[] = Array.isArray(data.items) ? data.items.filter((i: any) => i?.vibe) : [];
  await warmAuthorDirectory([...items.map((i) => i.repost.reposterUserId), ...items.map((i) => i.vibe.authorUserId)]);
  return items;
}

/** GET /posts/:id */
export async function getPost(id: string): Promise<PulsePostView> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/posts/${encodeURIComponent(id)}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /posts/:id failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  await warmAuthorDirectory([data.post?.authorUserId, ...(data.post?.taggedUserIds || [])]);
  return data.post;
}

/** DELETE /posts/:id — author-only. */
export async function deletePost(id: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/posts/${encodeURIComponent(id)}`, { method: "DELETE", headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `DELETE /posts/:id failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

export interface ReactorView {
  userId: string;
  reactionType: string;
  createdAt: string;
}

/** GET /reactions/:contentType/:contentId/users — who reacted (real people, newest first). */
export async function listReactors(contentType: ReactionContentType, contentId: string, reactionType?: string): Promise<ReactorView[]> {
  const baseUrl = requireBaseUrl();
  const qs = reactionType ? `?type=${encodeURIComponent(reactionType)}` : "";
  const res = await fetch(`${baseUrl}/reactions/${contentType}/${encodeURIComponent(contentId)}/users${qs}`, { headers: authHeaders() });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET reactors failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  const reactors: ReactorView[] = Array.isArray(data.reactors) ? data.reactors : [];
  await warmAuthorDirectory(reactors.map((r) => r.userId));
  return reactors;
}

export interface MoodWeather {
  last24h: Record<string, number>;
  total24h: number;
  latestAt: Record<string, string | null>;
}

/** GET /posts/moods — "Mood Weather": how the community feels right now. */
export async function getMoodWeather(): Promise<MoodWeather> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/posts/moods`, { headers: authHeaders() });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /posts/moods failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { last24h: data.last24h || {}, total24h: Number(data.total24h) || 0, latestAt: data.latestAt || {} };
}

/** PATCH /posts/:id — author-only text edit; returns the updated post. */
export async function updatePost(id: string, caption: string): Promise<PulsePostView> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/posts/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ caption }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `PATCH /posts/:id failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.post;
}

/** Medium round 4 (PUL-B09): GET /posts/scheduled/mine — your scheduled posts, soonest first. */
export async function listMyScheduledPosts(): Promise<PulsePostView[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/posts/scheduled/mine`, { headers: authHeaders() });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /posts/scheduled/mine failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.posts) ? data.posts : [];
}

/** Medium round 4 (PUL-B09): move a scheduled post, or pass null to post it now. */
export async function reschedulePost(id: string, scheduledFor: string | null): Promise<PulsePostView | null> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/posts/${encodeURIComponent(id)}/schedule`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ scheduledFor }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `PATCH /posts/:id/schedule failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.post ?? null;
}

// -----------------------------------------------------------------------------
// Sparks
// -----------------------------------------------------------------------------

export type SparkContentType = "text" | "image" | "video";
export type SparkCollabStatus = "pending" | "accepted" | "declined";

/** Matches skrimchat-signaling's `sparkVisibilitySchema` exactly (`contentSchemas.ts`) — lowercase, snake_case for the multi-word value. Enforced server-side via `appendVisibilityCondition` (author, or 'everyone', or a follower when 'followers', or a real close-friend when 'close_friends') on every read (`listSparks`/`getSpark`/`listHighlights`) — never leaked as a distinct "exists but hidden" response, same 404/absent-from-list treatment as an expired spark. */
export type SparkVisibility = "everyone" | "followers" | "close_friends";

export interface SparkView {
  id: string;
  authorUserId: string;
  type: SparkContentType;
  textContent: string | null;
  mediaUrl: string | null;
  backgroundTheme: string | null;
  mood: string | null;
  visibility: SparkVisibility;
  collabPartnerUserId: string | null;
  collabStatus: SparkCollabStatus | null;
  createdAt: string;
  expiresAt: string;
  /** All 8 SKRIM_REACTIONS keys, always present (zeroed if unused) — real as of Phase 1 (Reactions), not the Phase 0b placeholder `{}`. */
  reactionCounts: Record<ReactionType, number>;
  /** The caller's own current reaction on this spark, or null. */
  myReaction: ReactionType | null;
  commentCount: number;
  /** Phase 3 (Reshare), mechanism #2 — non-null when this Spark is a reshare of another Pulse post/Spark/Vibe (content duplication, not a pointer — see repostsApi.ts's module doc comment for how this differs from mechanism #1). */
  resharedFromContentType: ReactionContentType | null;
  resharedFromContentId: string | null;
  /** The real music track (https link + which part to play). */
  music?: { url: string; title: string; startMs?: number; durationS?: number } | null;
  /** A video Spark's real length in seconds. */
  mediaDurationS?: number | null;
  /** SPK-B01: text on the photo, filter, trim, tags and stickers, as saved. */
  decorations?: SparkDecorations | null;
}

export interface CreateSparkInput {
  type: SparkContentType;
  textContent?: string;
  mediaUrl?: string;
  backgroundTheme?: string;
  mood?: string;
  /** Defaults to 'everyone' server-side if omitted. */
  visibility?: SparkVisibility;
  collabPartnerUserId?: string;
  /** Phase 3 (Reshare), mechanism #2 — both must be present together or both absent (server-enforced, see repostsApi.ts's module doc comment). */
  resharedFromContentType?: ReactionContentType;
  resharedFromContentId?: string;
  music?: { url: string; title: string; startMs?: number; durationS?: number };
  mediaDurationS?: number;
  decorations?: SparkDecorations;
}

/** POST /sparks — always expires 24h from creation server-side. */
export async function createSpark(input: CreateSparkInput): Promise<SparkView> {
  const baseUrl = requireBaseUrl();
  invalidateShared("sparks:");
  invalidateShared("sparks-list:");
  const res = await fetch(`${baseUrl}/sparks`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `POST /sparks failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  await warmAuthorDirectory([data.spark?.authorUserId]);
  return data.spark;
}

/**
 * GET /sparks — non-expired-or-highlighted only, newest-first, paginated.
 * `mood`, when present, is an EXACT-MATCH filter over the spark's own saved
 * `mood` string (`listSparksQuerySchema`'s `mood: z.string().max(64)
 * .optional()`) — NOT fuzzy/comma-separated like `authorIds` elsewhere in
 * this file (confirmed by reading `sparksService.ts`'s `mood = $N`
 * condition directly).
 */
type ListSparksOptions = { limit?: number; offset?: number; mood?: string; authorIds?: string[] };
/** Low round 10 (BOK-B08): two parts of a screen asking for the same Sparks at once share one request. */
export function listSparks(options: ListSparksOptions = {}): Promise<SparkView[]> {
  return sharedRequest(`sparks-list:${JSON.stringify(options)}`, 1500, () => fetchSparksList(options));
}

async function fetchSparksList(options: ListSparksOptions): Promise<SparkView[]> {
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams();
  if (options.limit != null) params.set("limit", String(options.limit));
  if (options.offset != null) params.set("offset", String(options.offset));
  if (options.mood) params.set("mood", options.mood);
  // Medium round 10 (IDN-B45): the server already filters by author.
  if (options.authorIds?.length) params.set("authorIds", options.authorIds.join(","));
  const qs = params.toString();
  // TRM-B17: several parts of the app ask for the same Sparks right after
  // sign-in; they now share one request (each caller gets its own copy).
  const sparks = await sharedRequest(`sparks:${qs}`, 2000, async () => {
    const res = await fetch(`${baseUrl}/sparks${qs ? `?${qs}` : ""}`, { headers: { ...authHeaders() } });
    const data = await parseJson(res);
    if (!res.ok || !data?.success) {
      throw new PulseContentApiError(data?.error || `GET /sparks failed: HTTP ${res.status}`, codeForStatus(res.status));
    }
    const list = splitFeedAd<SparkView>(Array.isArray(data.sparks) ? data.sparks : [], "spark_stories", !options.offset);
    await warmAuthorDirectory(list.flatMap((x) => [x.authorUserId, x.collabPartnerUserId]));
    return list;
  });
  return sparks.slice();
}

/** GET /sparks/archived — your OWN Sparks whose 24 hours are up (the Archive), newest first. */
export async function listArchivedSparks(): Promise<SparkView[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/sparks/archived`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /sparks/archived failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.sparks) ? data.sparks : [];
}

/** GET /sparks/:id — a missing OR expired spark both 404. */
export async function getSpark(id: string): Promise<SparkView> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/sparks/${encodeURIComponent(id)}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /sparks/:id failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  await warmAuthorDirectory([data.spark?.authorUserId, data.spark?.collabPartnerUserId]);
  return data.spark;
}

/** DELETE /sparks/:id — author-only, allowed on an already-expired spark too. */
export async function deleteSpark(id: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  invalidateShared("sparks-list:");
  const res = await fetch(`${baseUrl}/sparks/${encodeURIComponent(id)}`, { method: "DELETE", headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `DELETE /sparks/:id failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/**
 * POST /sparks/:id/collab-respond — {accept}. Recipient-only (the invited
 * `collabPartnerUserId`, never the author) — the server rejects everyone
 * else with 403 ("forbidden" here), a spark with no pending collab with
 * 400 ("invalid"), and a second response to an already-answered invite
 * with 409 ("invalid" — this error-code set has no separate "conflict"
 * variant, matching PulseContentApiError's fixed discriminator shape).
 */
export async function respondToSparkCollab(id: string, accept: boolean): Promise<SparkView> {
  const baseUrl = requireBaseUrl();
  invalidateShared("sparks:");
  const res = await fetch(`${baseUrl}/sparks/${encodeURIComponent(id)}/collab-respond`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ accept }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `POST /sparks/:id/collab-respond failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  await warmAuthorDirectory([data.spark?.authorUserId]);
  return data.spark;
}

/** A single real recorded view of a spark — matches contentViewsService.ts's `ContentViewerEntry` verbatim. No display name/avatar — see `resolvePulseAuthorDisplay` for the same placeholder convention every other real-userId-only surface in this app already uses. */
export interface ContentViewerEntry {
  userId: string;
  viewedAt: string;
}

/**
 * GET /sparks/:id/viewers — author-only ("seen by" list). The server 403s
 * a non-author caller (`"Only the spark's author can see who's viewed
 * it."`) — callers in this app gate on `isOwnSpark` BEFORE calling this at
 * all (never even render the UI for a non-author), matching the backend's
 * own enforcement rather than relying on the 403 to hide it.
 */
export async function getSparkViewers(id: string, options: { limit?: number; offset?: number } = {}): Promise<{ viewers: ContentViewerEntry[]; totalCount: number }> {
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams();
  if (options.limit != null) params.set("limit", String(options.limit));
  if (options.offset != null) params.set("offset", String(options.offset));
  const qs = params.toString();
  const res = await fetch(`${baseUrl}/sparks/${encodeURIComponent(id)}/viewers${qs ? `?${qs}` : ""}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /sparks/:id/viewers failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  const viewers: ContentViewerEntry[] = Array.isArray(data.viewers) ? data.viewers : [];
  await warmAuthorDirectory(viewers.map((x) => x.userId));
  return { viewers, totalCount: typeof data.totalCount === "number" ? data.totalCount : 0 };
}

/**
 * POST /sparks/:id/highlight — author-only. Exempts the spark from the
 * normal 24h expiry filter server-side, permanently (until unhighlighted
 * AND already past `expiresAt`) — confirmed directly against
 * `sparksService.ts`'s `NOT_EXPIRED_OR_HIGHLIGHTED_CONDITION`, reused by
 * every read path (`listSparks`/`getSpark`/`listHighlights`).
 */
export interface HighlightCollectionInfo {
  collectionId?: string;
  title?: string;
  emoji?: string;
  cover?: string;
}

export async function highlightSpark(id: string, collection: HighlightCollectionInfo = {}): Promise<{ isNew: boolean }> {
  const baseUrl = requireBaseUrl();
  invalidateShared("sparks:");
  const res = await fetch(`${baseUrl}/sparks/${encodeURIComponent(id)}/highlight`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(collection),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    // Low round 6 (SPK-B25): the server's limit message is shown as is.
    if ((data?.error === "too_many" || data?.error === "too_many_collections") && typeof data?.message === "string") {
      throw new PulseContentApiError(data.message, codeForStatus(res.status));
    }
    throw new PulseContentApiError(data?.error || `POST /sparks/:id/highlight failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { isNew: !!data.isNew };
}

/** DELETE /sparks/:id/highlight — author-only, idempotent. Un-highlighting does NOT extend `expiresAt` — an already-expired spark disappears from reads immediately once unhighlighted, no grace period. */
export async function unhighlightSpark(id: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/sparks/${encodeURIComponent(id)}/highlight`, { method: "DELETE", headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `DELETE /sparks/:id/highlight failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/** Rename / change the emoji or cover of one of your Highlight collections. */
export async function updateHighlightCollection(collectionId: string, patch: { title?: string; emoji?: string; cover?: string }): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/highlight-collections/${encodeURIComponent(collectionId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(patch),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw new PulseContentApiError(data?.error || `PATCH /highlight-collections failed: HTTP ${res.status}`, codeForStatus(res.status));
}

/** Delete one of your Highlight collections (its Sparks go back to normal expiry). */
export async function deleteHighlightCollection(collectionId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/highlight-collections/${encodeURIComponent(collectionId)}`, { method: "DELETE", headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw new PulseContentApiError(data?.error || `DELETE /highlight-collections failed: HTTP ${res.status}`, codeForStatus(res.status));
}

export interface HighlightedSparkView extends SparkView {
  highlight?: { collectionId: string; title: string; emoji: string | null; cover: string | null; addedAt: string };
}

/** A user's Highlights grouped into their named collections (oldest collection first). */
export interface HighlightCollection {
  id: string;
  title: string;
  emoji: string;
  cover: string;
  sparks: any[];
}
export function groupHighlightCollections(views: HighlightedSparkView[], myUserId: string): HighlightCollection[] {
  const byId = new Map<string, HighlightCollection>();
  for (const v of views) {
    const h = v.highlight || { collectionId: "default", title: "Highlights", emoji: null, cover: null, addedAt: v.createdAt };
    let c = byId.get(h.collectionId);
    if (!c) {
      c = { id: h.collectionId, title: h.title, emoji: h.emoji || "✨", cover: h.cover || "purple", sparks: [] };
      byId.set(h.collectionId, c);
    }
    c.sparks.push({ ...sparkViewToLegacyShape(v, myUserId), isHighlight: true, highlightCollectionId: h.collectionId, expiresAt: null });
  }
  return [...byId.values()];
}

/** GET /users/:userId/highlights — any authenticated caller, subject to the same visibility/private-account gating as a normal spark read (a close-friends-only highlighted spark is still hidden from a non-close-friend, etc.). `isPrivateAndLocked: true` means the target is a private account the caller doesn't follow — an empty list either way, but distinguishable for UI copy. */
export async function getUserHighlights(userId: string): Promise<{ highlights: HighlightedSparkView[]; isPrivateAndLocked: boolean }> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/users/${encodeURIComponent(userId)}/highlights`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /users/:userId/highlights failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  const highlights: HighlightedSparkView[] = Array.isArray(data.highlights) ? data.highlights : [];
  await warmAuthorDirectory(highlights.map((x) => x.authorUserId));
  return { highlights, isPrivateAndLocked: !!data.isPrivateAndLocked };
}

// -----------------------------------------------------------------------------
// Content reports (generic — NOT Orbit's `POST /presence/orbit/report`,
// which takes an opaque publicId and is Orbit-scoped only — see
// orbitApi.ts's own doc comment). `POST /content-reports`
// (contentReportsRegistry.ts) targets real content by (contentType,
// contentId) — no existence check server-side (a report against
// already-deleted content still succeeds, by design), no dedup (the same
// reporter can report the same content twice).
// -----------------------------------------------------------------------------

export type ContentReportReason = "spam" | "harassment" | "inappropriate" | "other";
export type ContentReportStatus = "pending" | "reviewed" | "actioned" | "dismissed";

export interface ContentReportView {
  id: string;
  reporterUserId: string;
  contentType: ReportableContentType;
  contentId: string;
  reason: ContentReportReason;
  details: string | null;
  status: ContentReportStatus;
  createdAt: string;
  /** Round 11 (ADM-I02): true when this person had already reported the same item. */
  alreadyReported?: boolean;
}

/** POST /content-reports — body: {contentType, contentId, reason, details?}. */
export async function reportContent(contentType: ReportableContentType, contentId: string, reason: ContentReportReason, details?: string): Promise<ContentReportView> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/content-reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ contentType, contentId, reason, details: details || undefined }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `POST /content-reports failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { ...data.report, alreadyReported: data.alreadyReported === true };
}

/** IDN-B11: report a person (from their profile). */
export async function reportPerson(userId: string, reason: ContentReportReason, details?: string): Promise<ContentReportView> {
  return postReport({ contentType: "user", contentId: userId, reason, details: details || undefined });
}

/**
 * CON-B18: report one chat message. Chat messages are end-to-end encrypted,
 * so the server never sees them; the reporter chooses to include the text
 * in `details` (the sheet says so before they send).
 */
export async function reportChatMessage(input: { messageId: string; reportedUserId: string; conversationId?: string; reason: ContentReportReason; details?: string }): Promise<ContentReportView> {
  return postReport({
    contentType: "chat_message",
    contentId: input.messageId,
    reportedUserId: input.reportedUserId,
    ...(input.conversationId ? { conversationId: input.conversationId } : {}),
    reason: input.reason,
    details: input.details || undefined,
  });
}

async function postReport(body: Record<string, unknown>): Promise<ContentReportView> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/content-reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    const friendly = res.status === 429 ? "You've sent a lot of reports. Please try again in a minute." : res.status === 404 ? "This person or message can't be reported." : data?.error;
    throw new PulseContentApiError(friendly || `Couldn't send the report (HTTP ${res.status}).`, codeForStatus(res.status));
  }
  return { ...data.report, alreadyReported: data.alreadyReported === true };
}

// -----------------------------------------------------------------------------
// Vibes
// -----------------------------------------------------------------------------

export type VibeType = "video" | "image" | "text";

export interface VibeView {
  id: string;
  authorUserId: string;
  /** Low round 6 (VIB-B04): real number of reshares, and whether I reshared it. */
  repostCount?: number;
  repostedByMe?: boolean;
  /** 'video' (legacy/default), 'image' or 'text'. */
  vibeType?: VibeType;
  /** Set for video Vibes; null for image/text Vibes. */
  videoUrl: string | null;
  imageUrl?: string | null;
  bgColor?: string | null;
  thumbnailUrl: string | null;
  caption: string;
  audioContext: string | null;
  mood: string | null;
  creatorCountry: string | null;
  creatorState: string | null;
  creatorCity: string | null;
  creatorLanguage: string | null;
  createdAt: string;
  /** All 8 SKRIM_REACTIONS keys, always present (zeroed if unused) — real as of Phase 1 (Reactions), not the Phase 0b placeholder `{}`. */
  reactionCounts: Record<ReactionType, number>;
  /** The caller's own current reaction on this vibe, or null. */
  myReaction: ReactionType | null;
  commentCount: number;
  /** Phase 3 (Reshare), mechanism #2 — non-null when this Vibe is a reshare of another Pulse post/Spark/Vibe (content duplication, not a pointer — see repostsApi.ts's module doc comment for how this differs from mechanism #1). */
  resharedFromContentType: ReactionContentType | null;
  resharedFromContentId: string | null;
}

export interface CreateVibeInput {
  /** Defaults to 'video'. Video needs videoUrl, image needs imageUrl, text needs a caption. */
  vibeType?: VibeType;
  videoUrl?: string;
  imageUrl?: string;
  /** The real music track (https link + which part to play). */
  music?: { url: string; title: string; startMs?: number; durationS?: number };
  bgColor?: string;
  thumbnailUrl?: string;
  caption?: string;
  audioContext?: string;
  mood?: string;
  creatorCountry?: string;
  creatorState?: string;
  creatorCity?: string;
  creatorLanguage?: string;
  /** Phase 3 (Reshare), mechanism #2 — both must be present together or both absent (server-enforced, see repostsApi.ts's module doc comment). */
  resharedFromContentType?: ReactionContentType;
  resharedFromContentId?: string;
}

/** POST /vibes */
export async function createVibe(input: CreateVibeInput): Promise<VibeView> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/vibes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `POST /vibes failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  clearVibesCache();
  await warmAuthorDirectory([data.vibe?.authorUserId]);
  return data.vibe;
}

/** GET /vibes — newest-first, paginated. */
// Improvements round 7 (VIB-I07): opening Vibes used to send the same
// request several times at once. Now the same request shares one answer,
// an answer younger than 30 seconds is reused, and one up to a minute old
// can be shown at once (peekVibes) while a fresh one loads. Kept in this
// tab's sessionStorage too, so reopening the app is instant.
type VibesListOptions = { limit?: number; offset?: number; authorIds?: string[]; hashtag?: string; sort?: "latest" | "trending"; near?: "city" };
const vibesListCache = new Map<string, { at: number; vibes: VibeView[] }>();
const vibesListInFlight = new Map<string, Promise<VibeView[]>>();
const VIBES_SESSION_KEY = "skrim_vibes_lists_v1";
function vibesCacheUser(): string {
  const u = useAuthStore.getState().user as any;
  return String(u?.sub || u?.username || "");
}
function readVibesSession(): Record<string, { at: number; vibes: VibeView[] }> {
  try {
    const raw = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(VIBES_SESSION_KEY) : null;
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch { return {}; }
}
function writeVibesSession(key: string, entry: { at: number; vibes: VibeView[] } | null): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    const all = readVibesSession();
    if (entry) all[key] = entry; else delete all[key];
    // Keep only the newest 12 lists.
    const keys = Object.keys(all).sort((a, b) => (all[b]?.at || 0) - (all[a]?.at || 0));
    for (const k of keys.slice(12)) delete all[k];
    sessionStorage.setItem(VIBES_SESSION_KEY, JSON.stringify(all));
  } catch { /* storage full: just no instant reopen */ }
}
function cachedVibesEntry(key: string): { at: number; vibes: VibeView[] } | null {
  const mem = vibesListCache.get(key);
  if (mem) return mem;
  const stored = readVibesSession()[key];
  if (stored && Array.isArray(stored.vibes) && typeof stored.at === "number") {
    vibesListCache.set(key, stored);
    return stored;
  }
  return null;
}
/** A list from the last minute, to show at once while a fresh one loads; null if none. */
export function peekVibes(options: VibesListOptions = {}): VibeView[] | null {
  const key = vibesRequestKey(vibesCacheUser(), options as Record<string, unknown>);
  const hit = cachedVibesEntry(key);
  if (!hit) return null;
  return vibesCachePlan(Date.now() - hit.at) === "load" ? null : hit.vibes;
}
/** Forget every cached Vibes list (after posting, deleting, hiding or reporting). */
export function clearVibesCache(): void {
  vibesListCache.clear();
  try { if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(VIBES_SESSION_KEY); } catch { /* ignore */ }
}

export function listVibes(options: VibesListOptions = {}): Promise<VibeView[]> {
  const key = vibesRequestKey(vibesCacheUser(), options as Record<string, unknown>);
  const hit = cachedVibesEntry(key);
  if (hit && vibesCachePlan(Date.now() - hit.at) === "fresh") return Promise.resolve(hit.vibes);
  const running = vibesListInFlight.get(key);
  if (running) return running;
  const p = listVibesFromServer(options)
    .then((vibes) => {
      const entry = { at: Date.now(), vibes };
      vibesListCache.set(key, entry);
      writeVibesSession(key, entry);
      return vibes;
    })
    .finally(() => { vibesListInFlight.delete(key); });
  vibesListInFlight.set(key, p);
  return p;
}

async function listVibesFromServer(options: VibesListOptions = {}): Promise<VibeView[]> {
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams();
  if (options.limit != null) params.set("limit", String(options.limit));
  if (options.offset != null) params.set("offset", String(options.offset));
  if (options.hashtag) params.set("hashtag", options.hashtag.replace(/^#/, ""));
  if (options.sort === "trending") params.set("sort", "trending");
  if (options.near === "city") params.set("near", "city");
  serializeAuthorIds(params, options.authorIds);
  const qs = params.toString();
  const res = await fetch(`${baseUrl}/vibes${qs ? `?${qs}` : ""}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /vibes failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  const vibes: VibeView[] = Array.isArray(data.vibes) ? data.vibes : [];
  await warmAuthorDirectory(vibes.map((x) => x.authorUserId));
  return vibes;
}

/** GET /vibes/:id */
export async function getVibe(id: string): Promise<VibeView> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/vibes/${encodeURIComponent(id)}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /vibes/:id failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  await warmAuthorDirectory([data.vibe?.authorUserId]);
  return data.vibe;
}

/** DELETE /vibes/:id — author-only. */
export async function deleteVibe(id: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/vibes/${encodeURIComponent(id)}`, { method: "DELETE", headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `DELETE /vibes/:id failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  clearVibesCache();
}

// -----------------------------------------------------------------------------
// Reactions (Phase 1) — a cross-content-type resource keyed by
// (contentType, contentId), not a route on any one content type. Verified
// directly against skrimchat-signaling's src/reactionsRegistry.ts/
// validators/reactionSchemas.ts rather than assumed: PUT body is
// `{reactionType}`; both PUT and DELETE return `{success, reactionCounts,
// myReaction}`; `contentId` must be a real UUID server-side (its
// `reactionParamsSchema` 400s anything else) — i.e. only content that
// actually exists as a row in one of the three Phase 0b tables can ever
// be reacted to for real. A locally-generated mock feed item (no
// `serverPostId`/`serverSparkId`/`serverVibeId`) has no such row, so
// callers must gate on that id existing before calling these — see
// PulseScreen.tsx's handleReact for the established convention.
// -----------------------------------------------------------------------------

interface ReactionResult {
  reactionCounts: Record<ReactionType, number>;
  myReaction: ReactionType | null;
}

/** PUT /reactions/:contentType/:contentId — sets (or replaces) the caller's own reaction. */
export async function setReaction(contentType: ReactionContentType, contentId: string, reactionType: ReactionType): Promise<ReactionResult> {
  // Round 7 (VIB-I07): the cached lists hold counts, so they start fresh.
  if (contentType === "vibe") clearVibesCache();
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/reactions/${contentType}/${encodeURIComponent(contentId)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ reactionType }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `PUT /reactions/${contentType}/:id failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { reactionCounts: data.reactionCounts, myReaction: data.myReaction ?? null };
}

/** DELETE /reactions/:contentType/:contentId — removes the caller's own reaction (toggle-off). Idempotent. */
export async function removeReaction(contentType: ReactionContentType, contentId: string): Promise<ReactionResult> {
  // Round 7 (VIB-I07): the cached lists hold counts, so they start fresh.
  if (contentType === "vibe") clearVibesCache();
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/reactions/${contentType}/${encodeURIComponent(contentId)}`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `DELETE /reactions/${contentType}/:id failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return { reactionCounts: data.reactionCounts, myReaction: data.myReaction ?? null };
}

// -----------------------------------------------------------------------------
// Comments (Phase 2) — a cross-content-type resource keyed by (contentType,
// contentId), same routing granularity as Reactions above. Verified
// directly against skrimchat-signaling's src/commentsRegistry.ts/
// services/commentsService.ts rather than assumed: flat, one-level-deep
// reply threading (a reply's `replyToId` always points at the thread's
// ROOT comment — a reply-to-a-reply is rejected server-side as
// `invalid_reply_target`, reported as a plain 400 here), newest-first
// listing, hard delete (author-only, 403 otherwise). `contentId` must be a
// real UUID server-side, same "only server-backed content can be acted on"
// boundary Reactions already established above.
// -----------------------------------------------------------------------------

/** Matches skrimchat-signaling's COMMENT_CONTENT_TYPES — identical values to ReactionContentType, kept as its own alias rather than reused directly so a future divergence between the two resources doesn't have to be threaded back through here. */
export type CommentContentType = ReactionContentType;

export interface CommentView {
  id: string;
  contentType: CommentContentType;
  contentId: string;
  authorUserId: string;
  text: string;
  replyToId: string | null;
  createdAt: string;
}

/** POST /comments/:contentType/:contentId — body: {text, replyToId?}. A `replyToId` that isn't an existing ROOT comment on the same content item 400s as "invalid". */
export async function createComment(contentType: CommentContentType, contentId: string, text: string, replyToId?: string): Promise<CommentView> {
  // Round 7 (VIB-I07): the cached lists hold counts, so they start fresh.
  if (contentType === "vibe") clearVibesCache();
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/comments/${contentType}/${encodeURIComponent(contentId)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ text, replyToId }),
  }).finally(() => invalidateShared(`comments:${contentType}:${contentId}:`));
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `POST /comments/${contentType}/:id failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.comment;
}

/** GET /comments/:contentType/:contentId — paginated, newest-first, a flat list of both root comments and replies (client groups by replyToId). */
export function listComments(contentType: CommentContentType, contentId: string, options: { limit?: number; offset?: number } = {}): Promise<CommentView[]> {
  // Improvements round 6 (SPK-I10): two parts of a screen asking at once share one request.
  return sharedRequest(`comments:${contentType}:${contentId}:${JSON.stringify(options)}`, 1500, () => fetchComments(contentType, contentId, options));
}

async function fetchComments(contentType: CommentContentType, contentId: string, options: { limit?: number; offset?: number }): Promise<CommentView[]> {
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams();
  if (options.limit != null) params.set("limit", String(options.limit));
  if (options.offset != null) params.set("offset", String(options.offset));
  const qs = params.toString();
  const res = await fetch(`${baseUrl}/comments/${contentType}/${encodeURIComponent(contentId)}${qs ? `?${qs}` : ""}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /comments/${contentType}/:id failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  const comments: CommentView[] = Array.isArray(data.comments) ? data.comments : [];
  await warmAuthorDirectory(comments.map((x) => x.authorUserId));
  return comments;
}

/** GET /comments/:contentType/:contentId/count — lightweight count-only check. */
export async function getCommentCount(contentType: CommentContentType, contentId: string): Promise<number> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/comments/${contentType}/${encodeURIComponent(contentId)}/count`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `GET /comments/${contentType}/:id/count failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return typeof data.count === "number" ? data.count : 0;
}

/** DELETE /comments/:contentType/:contentId/:commentId — author-only. */
export async function deleteComment(contentType: CommentContentType, contentId: string, commentId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/comments/${contentType}/${encodeURIComponent(contentId)}/${encodeURIComponent(commentId)}`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  }).finally(() => invalidateShared(`comments:${contentType}:${contentId}:`));
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new PulseContentApiError(data?.error || `DELETE /comments/${contentType}/:id/:commentId failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

// -----------------------------------------------------------------------------
// Author display
// -----------------------------------------------------------------------------

export interface PulseAuthorDisplay {
  displayName: string;
  initials: string;
  /** "@username" when known, otherwise a slug of displayName. */
  handle: string;
  /** Real profile photo, or the neutral default silhouette. */
  avatar: string;
  /** false = displayName/initials below are a deterministic placeholder, not a resolved real identity. */
  resolved: boolean;
}

// -----------------------------------------------------------------------------
// Author directory — real names for author ids (POST /users/lookup)
// -----------------------------------------------------------------------------

export interface AuthorSummary {
  userId: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
}

const AUTHOR_TTL_MS = 5 * 60_000;
const authorCache = new Map<string, { summary: AuthorSummary | null; at: number }>();

/**
 * Looks up the real name, @username and photo for any author ids not
 * already cached, so feeds show "rajani" instead of "Member #3353f1".
 * Every list/get call in this file awaits this before returning, which
 * keeps the synchronous *ToLegacyShape mappers simple. Never throws: if the
 * lookup fails, cards fall back to the placeholder name.
 */
// Ids already being looked up: later callers wait for that request instead
// of sending the same ids again (several lists load at once on Pulse).
const authorInFlight = new Map<string, Promise<void>>();

export async function warmAuthorDirectory(ids: Array<string | null | undefined>): Promise<void> {
  const now = Date.now();
  const stale = Array.from(new Set(ids.filter((x): x is string => !!x))).filter((id) => {
    const hit = authorCache.get(id);
    return !hit || now - hit.at > AUTHOR_TTL_MS;
  });
  const waiting = stale.filter((id) => authorInFlight.has(id)).map((id) => authorInFlight.get(id)!);
  const missing = stale.filter((id) => !authorInFlight.has(id));
  if (missing.length === 0) {
    await Promise.all(waiting);
    return;
  }
  let release: () => void = () => {};
  const mine = new Promise<void>((r) => { release = r; });
  for (const id of missing) authorInFlight.set(id, mine);
  try {
    await lookupAuthors(missing, now);
  } finally {
    for (const id of missing) if (authorInFlight.get(id) === mine) authorInFlight.delete(id);
    release();
  }
  await Promise.all(waiting);
}

async function lookupAuthors(missing: string[], now: number): Promise<void> {
  let baseUrl: string;
  try {
    baseUrl = requireBaseUrl();
  } catch {
    return;
  }
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch(`${baseUrl}/users/lookup`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ userIds: chunk }),
        signal: ctrl.signal,
      });
      const data = await parseJson(res);
      if (!res.ok || !data?.success || !Array.isArray(data.users)) return;
      const found = new Map<string, AuthorSummary>(data.users.map((u: AuthorSummary) => [u.userId, u]));
      for (const id of chunk) authorCache.set(id, { summary: found.get(id) ?? null, at: now });
    } catch {
      return;
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Cached lookup result for one author id (null if unknown or not looked up yet). */
export function getCachedAuthor(userId: string): AuthorSummary | null {
  return authorCache.get(userId)?.summary ?? null;
}

function slugHandleFor(displayName: string): string {
  const slug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return `@${slug || "user"}`;
}

/**
 * Best-effort author display for a post/spark/vibe/comment's real
 * `authorUserId`: the real profile (via warmAuthorDirectory) first, then a
 * resolved chat contact, then a "Member #xxxxxx" placeholder.
 */
export function resolvePulseAuthorDisplay(authorUserId: string, myUserId: string): PulseAuthorDisplay {
  const cached = getCachedAuthor(authorUserId);
  if (cached && (cached.displayName || cached.username)) {
    const displayName = (cached.displayName || cached.username) as string;
    return {
      displayName,
      initials: displayName.slice(0, 2).toUpperCase(),
      handle: cached.username ? `@${cached.username}` : slugHandleFor(displayName),
      avatar: cached.avatarUrl || DEFAULT_AVATAR,
      resolved: true,
    };
  }
  if (authorUserId === myUserId) {
    const me = useAuthStore.getState().user as any;
    const username = me?.username && me.username !== authorUserId ? String(me.username) : "";
    const displayName = String(me?.name || username || "You");
    return { displayName, initials: displayName.slice(0, 2).toUpperCase(), handle: username ? `@${username}` : "@you", avatar: DEFAULT_AVATAR, resolved: true };
  }
  const resolvedContact = listResolvedContacts().find((c) => c.signalingUserId === authorUserId);
  if (resolvedContact) {
    const initials = resolvedContact.username.slice(0, 2).toUpperCase();
    return { displayName: resolvedContact.username, initials, handle: `@${resolvedContact.username}`, avatar: DEFAULT_AVATAR, resolved: true };
  }
  const shortId = authorUserId.length > 6 ? authorUserId.slice(-6) : authorUserId;
  const displayName = `Member #${shortId}`;
  return { displayName, initials: shortId.slice(0, 2).toUpperCase(), handle: slugHandleFor(displayName), avatar: DEFAULT_AVATAR, resolved: false };
}

/**
 * Adapts a real `SparkView` (server field names: authorUserId, textContent,
 * mediaUrl, collabPartnerUserId, collabStatus...) into the legacy
 * mock-shaped object PulseScreen.tsx/SparkViewer.tsx/SparkDetailScreen.tsx
 * actually render (user, text, image/video, isCollab, status, reactions...
 * — see mockData.ts's mockSparks). Without this, a real spark returned by
 * the server would silently fail to group/render at all (PulseScreen's
 * `groupedSparks` builder skips any spark with no `user` object). Carries
 * `serverSparkId` (always === view.id, named distinctly so a caller never
 * confuses it with a locally-generated `spark_<timestamp>` id from the
 * composer) so a real delete/collab-respond call has an id to target.
 */
export function sparkViewToLegacyShape(view: SparkView, myUserId: string): any {
  const display = resolvePulseAuthorDisplay(view.authorUserId, myUserId);
  const avatar = display.avatar;
  const user = { id: view.authorUserId, username: display.handle.replace(/^@/, ""), displayName: display.displayName, avatar };
  return {
    id: view.id,
    serverSparkId: view.id,
    user,
    creator: user,
    type: view.type,
    text: view.textContent || "",
    caption: view.textContent || "",
    image: view.type === "image" ? view.mediaUrl || undefined : undefined,
    video: view.type === "video" ? view.mediaUrl || undefined : undefined,
    backgroundTheme: view.backgroundTheme || undefined,
    mood: view.mood || undefined,
    visibility: view.visibility || "everyone",
    createdAt: new Date(view.createdAt).getTime(),
    expiresAt: new Date(view.expiresAt).getTime(),
    isCollab: !!view.collabPartnerUserId,
    collabPartnerUserId: view.collabPartnerUserId || undefined,
    collabPartner: view.collabPartnerUserId
      ? (() => {
          const p = resolvePulseAuthorDisplay(view.collabPartnerUserId!, myUserId);
          return { id: view.collabPartnerUserId, username: p.handle.replace(/^@/, ""), displayName: p.displayName, avatar: p.avatar };
        })()
      : undefined,
    status: view.collabStatus || "accepted",
    reactions: view.reactionCounts || {},
    myReactionId: (view as any).myReaction ?? null,
    replies: view.commentCount || 0,
    shares: 0,
    saves: 0,
    views: 0,
    energy: "COLD",
    timeAgo: "now",
    isOwn: view.authorUserId === myUserId,
    hasViewed: false,
    // A video Spark's real length (seconds) — drives the progress bar.
    ...(view.type === "video" && view.mediaDurationS ? { duration: view.mediaDurationS } : {}),
    // The Spark's music, in the same fields the viewer and creator use.
    ...(view.music?.url
      ? {
          music_url: view.music.url,
          audioUrl: view.music.url,
          music_title: view.music.title,
          music_start_ms: view.music.startMs ?? 0,
          ...(view.music.durationS ? { music_duration_s: view.music.durationS } : {}),
        }
      : {}),
    resharedFromContentType: view.resharedFromContentType || undefined,
    resharedFromContentId: view.resharedFromContentId || undefined,
    ...legacyFieldsFromDecorations(view.decorations),
  };
}

/**
 * Relative-time display for a real `createdAt` (server timestamptz, always
 * a genuine ISO instant). Small, self-contained, deliberately duplicated
 * rather than imported from a shared util — matches this codebase's
 * existing convention for this exact helper (see the identically-named/
 * -bodied function in CommunityFeed.tsx and DeviceSessionsSettingsSheet.tsx).
 */
function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

/**
 * A plain `@handle`-shaped string derived from `resolvePulseAuthorDisplay`'s
 * displayName. Unlike Sparks (which renders a `user` object with
 * `.username`/`.displayName`, see `sparkViewToLegacyShape` above), the
 * Pulse/Vibes card components read `post.handle`/`vibe.handle` as a plain
 * string (`safeHandleString` in PulseScreen.tsx, `displayHandle` in
 * VibesScreen.tsx) — a real `authorUserId` has no real handle anywhere in
 * this app (it's a Cognito sub, not a username), so this is a purely
 * cosmetic, deterministic string, not a resolved real identity.
 */
function legacyHandleFor(displayName: string): string {
  const slug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return `@${slug || "user"}`;
}

/**
 * Adapts a real `PulsePostView` into the legacy mock-shaped object
 * PulseScreen.tsx's card components actually render (`generateSinglePost`'s
 * output shape in skrimAlgorithm.ts) — same mismatch `sparkViewToLegacyShape`
 * already solves for Sparks (real field names: authorUserId, reactionCounts,
 * myReaction, commentCount vs. the legacy shape's user/handle/avatar,
 * reactions, myReactionId, comments). Carries `serverPostId` (always ===
 * view.id) so PulseScreen.tsx's `handleReact` can gate its real
 * setReaction/removeReaction call on it, exactly like every other
 * server-backed post already does.
 *
 * Deliberately does NOT set `skrimScore`/`temperature` — both are read via
 * optional chaining everywhere in PulseScreen.tsx (confirmed: `post.temperature
 * && (...)`, `post.temperature?.id || 'COLD'`) and are purely a synthetic-
 * content ranking/decoration concept with no real-content equivalent; a real
 * post rendering without a temperature badge is the honest behavior, not a
 * bug to paper over with a fabricated score.
 */
export function pulsePostViewToLegacyShape(view: PulsePostView, myUserId: string): any {
  const display = resolvePulseAuthorDisplay(view.authorUserId, myUserId);
  const avatar = display.avatar;
  const handle = display.handle;
  const base = {
    id: view.id,
    serverPostId: view.id,
    authorUserId: view.authorUserId,
    user: display.displayName,
    handle,
    avatar,
    time: formatRelativeTime(view.createdAt),
    createdAt: new Date(view.createdAt).getTime(),
    // The ⚡ bolt is the "pulse" reaction — same real count as the ⚡ chip.
    isLiked: view.myReaction === "pulse",
    isSaved: false,
    likes: (view.reactionCounts as any)?.pulse || 0,
    comments: view.commentCount || 0,
    shares: 0,
    // Low round 6 (PUL-B36): the server's repost count, same on every device.
    reposts: view.repostCount ?? 0,
    isReposted: !!view.repostedByMe,
    reactions: view.reactionCounts || {},
    myReactionId: view.myReaction || null,
    mood: view.mood || undefined,
    audioContext: view.audioContext || undefined,
    // Same {url, title, start_ms, duration_s} shape the composer and the
    // feed cards' audio players already use.
    music: view.music?.url
      ? { url: view.music.url, title: view.music.title, start_ms: view.music.startMs ?? 0, duration_s: view.music.durationS }
      : undefined,
    muteOriginal: !!view.muteOriginal,
    isOwn: view.authorUserId === myUserId,
    // Time Capsule (server-sealed for everyone but the author until it opens).
    ...(view.unlockAt ? { isTimeCapsule: true, unlockAt: new Date(view.unlockAt).getTime(), sealed: !!view.sealed } : {}),
    // Author's own post that the server will publish at createdAt.
    ...(view.scheduled ? { scheduled: true, scheduledFor: new Date(view.createdAt).getTime() } : {}),
    taggedUsers: (view.taggedUserIds || []).map((uid) => {
      const d = resolvePulseAuthorDisplay(uid, myUserId);
      return { userId: uid, user: d.displayName, handle: d.handle, avatar: d.avatar };
    }),
    // Improvements round 6: edited mark, photo description, link card.
    editedAt: view.editedAt ? new Date(view.editedAt).getTime() : undefined,
    imageAlt: view.mediaAlt || undefined,
    linkPreview: view.linkPreview || undefined,
    frame3d: view.frame3d || undefined,
  };

  if (view.kind === "article") {
    // Articles come back as articles: title, full formatted body, cover.
    const body = view.caption || "";
    return {
      ...base,
      type: "longform",
      title: view.title || "Untitled",
      body,
      text: getLongformExcerpt(body),
      readTimeMin: estimateReadTimeMinutes(body),
      cover: view.cover || undefined,
      book: view.book || null,
    };
  }

  if (view.poll && view.poll.options?.length) {
    return { ...base, type: "poll", text: view.caption || "", pollOptions: view.poll.options.map((o) => o.text), serverPoll: view.poll };
  }
  if (view.mediaKind === "video" && view.mediaUrl) {
    return { ...base, type: "video_thumb", videoSrc: view.mediaUrl, caption: view.caption || "" };
  }
  if (view.mediaKind === "image" && view.mediaUrl) {
    return { ...base, type: "image", image: view.mediaUrl, caption: view.caption || "" };
  }
  return { ...base, type: "text", text: view.caption || "", textOnly: true, ...(view.bgColor ? { bgColor: view.bgColor } : {}) };
}

/**
 * Adapts a real `VibeView` into the legacy mock-shaped `VibePost`
 * (`generateVibePost`'s output shape in skrimAlgorithm.ts). Same mismatch/
 * precedent as `pulsePostViewToLegacyShape` above. Carries `serverVibeId`
 * (always === view.id) so VibesScreen.tsx's `handleReact` can gate its real
 * setReaction/removeReaction call on it, matching its own existing
 * `serverVibeId`-only-for-'video'-type-Vibes convention exactly — every real
 * VibeView is a video (videoUrl is required server-side), so this is never
 * ambiguous.
 *
 * `vibeScore: 100` IS fabricated here, unlike Pulse's skrimScore/temperature
 * above — required, not decorative: VibesScreen.tsx reads `vibe.vibeScore`
 * directly (via the shared `vibeScoreOrDefault` guard after the Step 1 fix),
 * and the 'trending' tab's sort — `initial.sort((a,b) =>
 * b.vibeScore-a.vibeScore)` — still needs a real number to sort by, so this
 * real row still floats toward the front specifically in that view. As of
 * the fixed-cadence pass, `assembleVibesFeedLocal`'s own top-N cut no
 * longer depends on this value at all — the real row is spliced into a
 * fixed slot unconditionally (see `VIBES_REAL_CONTENT_SLOT_INDEX` in
 * skrimAlgorithm.ts), so `vibeScore: 100` here is now purely "don't crash
 * any vibeScore-reading code path," not "win a ranking slot." Mirrors the
 * exact same fabrication VibesScreen.tsx already applies to reshares and
 * new own-uploads (`vibeScore: 100` at both of that file's own creation
 * sites) — same convention, not a new one invented here.
 */
export function vibeViewToLegacyShape(view: VibeView, myUserId: string): any {
  const display = resolvePulseAuthorDisplay(view.authorUserId, myUserId);
  const avatar = display.avatar;
  const handle = display.handle;
  return {
    id: view.id,
    serverVibeId: view.id,
    authorUserId: view.authorUserId,
    type: view.vibeType || "video",
    user: display.displayName,
    handle,
    avatar,
    thumbnail: view.vibeType === "image" ? (view.imageUrl || "") : (view.thumbnailUrl || ""),
    ...(view.videoUrl ? { videoSrc: view.videoUrl } : {}),
    ...(view.vibeType === "text" && view.bgColor ? { bgColor: view.bgColor, colorTag: view.bgColor } : {}),
    duration: view.vibeType === "text" ? 15 : view.vibeType === "image" ? 10 : undefined,
    caption: view.caption || "",
    audio: (view as any).music?.title || view.audioContext || "Original Audio",
    // The real track, so everyone hears it (it used to be only the name).
    ...((view as any).music?.url ? {
      audioUrl: (view as any).music.url,
      start_ms: (view as any).music.startMs ?? 0,
      ...((view as any).music.durationS ? { duration: (view as any).music.durationS } : {}),
    } : {}),
    createdAt: new Date(view.createdAt).getTime(),
    isLiked: false,
    isSaved: false,
    likes: 0,
    pulseCount: 0,
    comments: view.commentCount || 0,
    shares: 0,
    saves: 0,
    // Low round 6 (VIB-B04): real reshare count and my reshare, from the server.
    reshares: view.repostCount ?? 0,
    isReshared: !!view.repostedByMe,
    reactions: view.reactionCounts || {},
    myReactionId: (view as any).myReaction ?? null,
    creatorCountry: view.creatorCountry || undefined,
    creatorLanguage: view.creatorLanguage || undefined,
    vibeScore: 100,
    mood: view.mood || undefined,
    isOwn: view.authorUserId === myUserId,
  };
}
