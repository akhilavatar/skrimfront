/**
 * src/lib/worldPostsApi.ts
 *
 * Real Worlds v1 posts/channels + events/RSVP backend (skrimchat-signaling's
 * `world_posts`/`world_poll_votes`/`world_events`/`world_event_rsvps`
 * tables — Phase 15, src/worldPostsRegistry.ts / src/services/
 * worldPostsService.ts). Mirrors worldsApi.ts's exact conventions:
 * `getSignalingHttpUrl()` for the base URL, an access-token
 * `Authorization: Bearer` header, a typed error class, no localStorage
 * fallback — a real failure surfaces as a real error to the caller.
 *
 * Unlike worldsApi.ts (Phase 14), this backend was built WITHOUT a
 * pre-confirmed main-app wire contract — CommunityFeed.tsx made zero
 * backend calls before this pass, so the signaling side designed response
 * shapes as a best-effort mirror of main-app's in-memory post object
 * (confirmed by reading worldPostsService.ts's own doc comment, which says
 * exactly this). This file's shapes below were verified live against a
 * real running server (docker-compose postgres/redis, a throwaway test —
 * see the Worlds posts/events wiring pass) before being written, not
 * assumed. Two real reconciliation points found and handled here rather
 * than left as a silent mismatch:
 *
 *   1. `scheduledFor` requires a full `z.string().datetime()` value (an
 *      actual instant, e.g. `new Date(...).toISOString()`), NOT the raw
 *      `"YYYY-MM-DDTHH:MM"` string an `<input type="datetime-local">` (or
 *      this app's own separate date+time picker) produces — confirmed live,
 *      a bare picker string 400s. CommunityFeed.tsx's composer must convert
 *      before calling createPost.
 *   2. There is NO server-side `userId -> display name` endpoint for a
 *      post's `authorUserId` (same confirmed gap as
 *      groupChatMembership.ts's resolveGroupSenderDisplay for group chat
 *      messages) — `resolveWorldAuthorDisplay` below reuses the exact same
 *      contactResolution.ts-backed pattern for the identical reason.
 *
 * Sparks/comments (per-post reactions/comment threads) are explicitly out
 * of scope of the Phase 15 backend (confirmed in worldPostsService.ts's own
 * doc comment) — CommunityFeed.tsx keeps those as local, ephemeral,
 * non-persisted UI decoration, unchanged by this wiring pass.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";
import { listResolvedContacts } from "./contactResolution";
import { getCachedAuthor, warmAuthorDirectory } from "./pulseContentApi";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class WorldPostsApiError extends Error {
  code: "not_found" | "forbidden" | "channel_locked" | "invalid" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: WorldPostsApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new WorldPostsApiError("Worlds aren't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

/** `create` (403, announcement-mode channel lock) gets its own code so the composer can show a specific message rather than a generic "forbidden". */
function codeForStatus(status: number, action: "create" | "other"): WorldPostsApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return action === "create" ? "channel_locked" : "forbidden";
  if (status === 400) return "invalid";
  if (status === 429) return "rate_limited";
  return "unknown";
}

export type WorldPostType = "text" | "poll" | "announcement" | "event" | "achievement";

export interface WorldPostOption {
  id: string;
  text: string;
  votes: number;
}

export interface WorldPostView {
  id: string;
  worldId: string;
  authorUserId: string;
  type: WorldPostType;
  pinned: boolean;
  createdAt: string;
  scheduledFor: string | null;
  // text / announcement
  content?: string;
  imageUrl?: string;
  videoUrl?: string;
  tag?: string;
  // poll
  question?: string;
  options?: WorldPostOption[];
  totalVotes?: number;
  votedId?: string | null;
  // achievement
  subject?: string;
  achievement?: string;
  // event
  eventTitle?: string;
  eventDate?: string;
  eventTime?: string;
  /** Medium round 7 (WLD-B03): the exact start; shown in each viewer's own time. */
  eventStartsAt?: string;
  eventLocation?: string;
  attendeeCount?: number;
  rsvpd?: boolean;
  // Real likes ("sparks"), comment count, and the author's role in this World.
  sparkCount?: number;
  mySparked?: boolean;
  commentCount?: number;
  authorRole?: "owner" | "admin" | "moderator" | "member" | null;
}

export type CreateWorldPostInput =
  | { type: "text" | "announcement"; text: string; imageUrl?: string; videoUrl?: string; tag?: string; scheduledFor?: string }
  | { type: "poll"; question: string; options: string[]; scheduledFor?: string }
  | { type: "achievement"; subject: string; achievement: string; scheduledFor?: string }
  | { type: "event"; eventTitle: string; eventDate: string; eventTime?: string; eventStartsAt?: string; eventLocation?: string; scheduledFor?: string };

/**
 * POST /worlds/:worldId/posts. In an 'announcement'-mode world, a 403
 * throws with code 'channel_locked' — the composer should already have
 * hidden itself for a non-privileged caller (good UX), but a stale
 * membership/role cache on this device can still race a real server
 * rejection, so this must be handled, not assumed impossible.
 */
export async function createWorldPost(worldId: string, input: CreateWorldPostInput): Promise<WorldPostView> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds/${encodeURIComponent(worldId)}/posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldPostsApiError(data?.error || `POST .../posts failed: HTTP ${res.status}`, codeForStatus(res.status, "create"));
  }
  return data.post;
}

/** GET /worlds/:worldId/posts — pinned-first, then newest-first. A non-member throws 'forbidden'. */
export async function listWorldPosts(worldId: string): Promise<WorldPostView[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds/${encodeURIComponent(worldId)}/posts`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldPostsApiError(data?.error || `GET .../posts failed: HTTP ${res.status}`, codeForStatus(res.status, "other"));
  }
  const posts: WorldPostView[] = Array.isArray(data.posts) ? data.posts : [];
  await warmAuthorDirectory(posts.map((p) => p.authorUserId));
  return posts;
}

/** GET /worlds/:worldId/posts/:postId */
export async function getWorldPost(worldId: string, postId: string): Promise<WorldPostView> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds/${encodeURIComponent(worldId)}/posts/${encodeURIComponent(postId)}`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldPostsApiError(data?.error || `GET .../posts/:postId failed: HTTP ${res.status}`, codeForStatus(res.status, "other"));
  }
  return data.post;
}

/** DELETE /worlds/:worldId/posts/:postId — author or owner/admin/moderator only. */
export async function deleteWorldPost(worldId: string, postId: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds/${encodeURIComponent(worldId)}/posts/${encodeURIComponent(postId)}`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldPostsApiError(data?.error || `DELETE .../posts/:postId failed: HTTP ${res.status}`, codeForStatus(res.status, "other"));
  }
}

export interface CastVoteResult {
  options: WorldPostOption[];
  totalVotes: number;
  votedId: string;
}

/**
 * POST /worlds/:worldId/posts/:postId/vote — {optionId}. Race-safe
 * vote-switching: a repeat call with a different optionId atomically moves
 * the caller's single vote (DB-enforced via `(post_id, user_id)` PK, no
 * double-count possible) — the response's `options`/`totalVotes`/`votedId`
 * are the real post-switch tallies, so callers should replace their local
 * poll state with this response wholesale rather than incrementing counts
 * themselves, or a switch will show a stale/duplicated option.
 */
export async function castWorldPostVote(worldId: string, postId: string, optionId: string): Promise<CastVoteResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds/${encodeURIComponent(worldId)}/posts/${encodeURIComponent(postId)}/vote`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ optionId }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldPostsApiError(data?.error || `POST .../vote failed: HTTP ${res.status}`, codeForStatus(res.status, "other"));
  }
  return { options: data.options, totalVotes: data.totalVotes, votedId: data.votedId };
}

export interface SetRsvpResult {
  attendeeCount: number;
  rsvpd: boolean;
}

/** POST /worlds/:worldId/posts/:postId/rsvp — {going}. Idempotent either direction. */
export async function setWorldPostRsvp(worldId: string, postId: string, going: boolean): Promise<SetRsvpResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/worlds/${encodeURIComponent(worldId)}/posts/${encodeURIComponent(postId)}/rsvp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ going }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new WorldPostsApiError(data?.error || `POST .../rsvp failed: HTTP ${res.status}`, codeForStatus(res.status, "other"));
  }
  return { attendeeCount: data.attendeeCount, rsvpd: data.rsvpd };
}

export interface WorldAuthorDisplay {
  displayName: string;
  initials: string;
  /** false = displayName/initials below are a deterministic placeholder, not a resolved real identity — see this function's doc comment. */
  resolved: boolean;
}

/**
 * Best-effort author display for a post's real `authorUserId`. There is no
 * server-side `userId -> display name` endpoint anywhere in
 * skrimchat-signaling (confirmed by reading userResolveRegistry.ts
 * directly, same finding groupChatMembership.ts's resolveGroupSenderDisplay
 * already documents for group chat messages) — this can only recognize an
 * author this device has separately resolved via "Add Contact by Username"
 * (contactResolution.ts). `myUserId` gets "You" unconditionally, matching
 * CommunityFeed.tsx's pre-existing `author === "You"` convention used for
 * delete-button gating/badge rendering.
 */
export function resolveWorldAuthorDisplay(authorUserId: string, myUserId: string): WorldAuthorDisplay {
  if (authorUserId === myUserId) {
    return { displayName: "You", initials: "ME", resolved: true };
  }
  const cached = getCachedAuthor(authorUserId);
  if (cached && (cached.displayName || cached.username)) {
    const name = (cached.displayName || cached.username) as string;
    return { displayName: name, initials: name.slice(0, 2).toUpperCase(), resolved: true };
  }
  const resolvedContact = listResolvedContacts().find((c) => c.signalingUserId === authorUserId);
  if (resolvedContact) {
    const initials = resolvedContact.username.slice(0, 2).toUpperCase();
    return { displayName: resolvedContact.username, initials, resolved: true };
  }
  const shortId = authorUserId.length > 6 ? authorUserId.slice(-6) : authorUserId;
  return { displayName: `Member #${shortId}`, initials: shortId.slice(0, 2).toUpperCase(), resolved: false };
}


// ---- Comments & likes (saved on the server, seen by every member) ----------

/** The server sends the author's public profile and whether it's yours, never their account id. */
export interface WorldComment {
  id: string;
  postId: string;
  isMine: boolean;
  author: { username: string | null; displayName: string | null; avatar: string | null };
  text: string;
  createdAt: string;
}

async function call(method: string, path: string, body?: unknown): Promise<any> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...authHeaders() },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await parseJson(res);
  if (!res.ok || data?.success === false) {
    throw new WorldPostsApiError(data?.error || `${method} ${path} failed: HTTP ${res.status}`, codeForStatus(res.status, "other"));
  }
  return data;
}

const postPath = (worldId: string, postId: string) => `/worlds/${encodeURIComponent(worldId)}/posts/${encodeURIComponent(postId)}`;

export async function listWorldComments(worldId: string, postId: string): Promise<WorldComment[]> {
  return (await call("GET", `${postPath(worldId, postId)}/comments`)).comments ?? [];
}

export async function addWorldComment(worldId: string, postId: string, text: string): Promise<WorldComment> {
  return (await call("POST", `${postPath(worldId, postId)}/comments`, { text })).comment;
}

export async function deleteWorldComment(worldId: string, postId: string, commentId: string): Promise<void> {
  await call("DELETE", `${postPath(worldId, postId)}/comments/${encodeURIComponent(commentId)}`);
}

export async function setWorldPostSpark(worldId: string, postId: string, on: boolean): Promise<{ sparkCount: number; mySparked: boolean }> {
  const d = await call(on ? "POST" : "DELETE", `${postPath(worldId, postId)}/spark`);
  return { sparkCount: d.sparkCount, mySparked: d.mySparked };
}
