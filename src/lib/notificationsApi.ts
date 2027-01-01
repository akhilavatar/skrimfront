/**
 * src/lib/notificationsApi.ts
 *
 * Real client for skrimchat-signaling's Phase 0a notifications backend
 * (`src/notificationsRegistry.ts` — `GET /notifications`, `PATCH
 * /notifications/:id/read`, `POST /notifications/read-all`). Mirrors
 * pulseContentApi.ts's exact conventions: `getSignalingHttpUrl()` for the
 * base URL, an explicit `accessToken` `Authorization: Bearer` header (NOT
 * the generic apiClient, which defaults to the Cognito ID token and also
 * points at a different, unverified backend — `signalStore.ts`'s
 * pre-fix fetchSignals/markSignalAsRead/markAllAsRead had exactly this bug),
 * a typed error class, no localStorage fallback — a real failure is a real
 * thrown error.
 *
 * Also owns the raw-notification -> Signal adapter. Of the notification
 * `type` values skrimchat-signaling can actually create server-side today
 * (confirmed by reading every `createNotification` call site directly:
 * commentsRegistry.ts, contentRegistry.ts x2, reactionsRegistry.ts,
 * repostsRegistry.ts, services/sparksService.ts, services/worldsService.ts,
 * userProfileRegistry.ts's follow route, server.ts's new-message handler,
 * services/worldPostsService.ts's event/announcement fan-out),
 * exactly 12 raw type values exist — see KNOWN_NOTIFICATION_TYPES below.
 * Anything else is safely ignored (returns null), forward-compatible with a
 * future 13th real type rather than crashing or rendering a broken entry.
 *
 * Notifications completeness pass (2026-07-19): added `new_follower`/
 * `new_message`/`world_event`/`world_announcement` adaptation, plus the
 * `getNotificationPreferences`/`updateNotificationPreferences` client for
 * the real `GET`/`PATCH /notifications/preferences` routes.
 */

import { sharedRequest, invalidateShared } from "./sharedRequest";
import { warmAuthorDirectory } from "./pulseContentApi";
import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";
import { resolvePulseAuthorDisplay } from "./pulseContentApi";
import { listCommunities } from "./worldsApi";
import { reactionInfo } from "./mock/mockData";
import type { Signal } from "../store/signalStore";

/** Real notification ids are always Postgres UUIDs — used to tell a real fetched Signal apart from a locally-fabricated one (`notif-${Date.now()}-...`) when merging the two in signalStore.ts. */
export const REAL_NOTIFICATION_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class NotificationsApiError extends Error {
  code: "not_found" | "forbidden" | "invalid" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: NotificationsApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new NotificationsApiError("Not configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): NotificationsApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 400) return "invalid";
  if (status === 429) return "rate_limited";
  return "unknown";
}

export interface NotificationRow {
  id: string;
  recipientUserId: string;
  actorUserId: string | null;
  type: string;
  contentType: string | null;
  contentId: string | null;
  metadata: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

/** GET /notifications — the caller's own notifications, newest first, paginated. */
export async function listNotifications(options: { limit?: number; offset?: number } = {}): Promise<NotificationRow[]> {
  const params = new URLSearchParams();
  if (options.limit != null) params.set("limit", String(options.limit));
  if (options.offset != null) params.set("offset", String(options.offset));
  const qs = params.toString();
  // Low round 2 (CON-B12): screens that open together share one request.
  return sharedRequest(`notifications:${qs}`, 2000, () => fetchNotificationsPage(qs)).then((rows) => rows.slice());
}

async function fetchNotificationsPage(qs: string): Promise<NotificationRow[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/notifications${qs ? `?${qs}` : ""}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new NotificationsApiError(data?.error || `GET /notifications failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.notifications) ? data.notifications : [];
}

/** GET /notifications/unread-count — every unread notification, not just the loaded page (SIG-B01). */
export async function getUnreadNotificationCount(): Promise<number> {
  const res = await fetch(`${requireBaseUrl()}/notifications/unread-count`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success || typeof data.count !== "number") {
    throw new NotificationsApiError(data?.error || `GET /notifications/unread-count failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.count;
}

/** DELETE /notifications/:id — delete one of your notifications. */
export async function deleteNotificationRemote(notificationId: string): Promise<void> {
  invalidateShared("notifications:");
  const res = await fetch(`${requireBaseUrl()}/notifications/${encodeURIComponent(notificationId)}`, { method: "DELETE", headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw new NotificationsApiError(data?.error || `Couldn't delete (HTTP ${res.status})`, codeForStatus(res.status));
}

/** DELETE /notifications — clear all your notifications. */
export async function clearNotificationsRemote(): Promise<void> {
  invalidateShared("notifications:");
  const res = await fetch(`${requireBaseUrl()}/notifications`, { method: "DELETE", headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw new NotificationsApiError(data?.error || `Couldn't clear (HTTP ${res.status})`, codeForStatus(res.status));
}

/** PATCH /notifications/:notificationId/read */
export async function markNotificationRead(notificationId: string): Promise<void> {
  invalidateShared("notifications:");
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: "PATCH",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new NotificationsApiError(data?.error || `PATCH /notifications/:id/read failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/** POST /notifications/read-all — returns the count of notifications actually flipped to read. */
export async function markAllNotificationsRead(): Promise<number> {
  invalidateShared("notifications:");
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/notifications/read-all`, { method: "POST", headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new NotificationsApiError(data?.error || `POST /notifications/read-all failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return typeof data.updated === "number" ? data.updated : 0;
}

// -----------------------------------------------------------------------------
// Preferences — GET/PATCH /notifications/preferences (notifications
// completeness pass). Field names match notificationsService.ts's
// NotificationPreferences exactly — a caller who has never touched this
// screen gets all-true defaults back, same as the server's own fallback.
// -----------------------------------------------------------------------------

export interface NotificationPreferences {
  reactionsEnabled: boolean;
  commentsEnabled: boolean;
  repliesEnabled: boolean;
  worldEventsEnabled: boolean;
  newFollowersEnabled: boolean;
  newMessagesEnabled: boolean;
  blazeRemindersEnabled: boolean;
  soundEnabled: boolean;
  newVibesEnabled?: boolean;
  reactionMilestonesOnly?: boolean;
  blazeReminderTime?: string;
  updatedAt: string;
}

export type UpdateNotificationPreferencesInput = Partial<Omit<NotificationPreferences, "updatedAt">>;

/** GET /notifications/preferences */
export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  return sharedRequest("notification-prefs", 3000, fetchNotificationPreferences);
}

async function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/notifications/preferences`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new NotificationsApiError(data?.error || `GET /notifications/preferences failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.preferences as NotificationPreferences;
}

/** PATCH /notifications/preferences — partial update, only the fields actually passed are changed server-side. */
export async function updateNotificationPreferences(input: UpdateNotificationPreferencesInput): Promise<NotificationPreferences> {
  invalidateShared("notification-prefs");
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/notifications/preferences`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new NotificationsApiError(data?.error || `PATCH /notifications/preferences failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return data.preferences as NotificationPreferences;
}

// -----------------------------------------------------------------------------
// Raw notification -> Signal adapter
// -----------------------------------------------------------------------------

/** The only 12 raw `type` values skrimchat-signaling can create today — see this file's module doc comment for where each is created. */
const KNOWN_NOTIFICATION_TYPES = new Set([
  "reaction",
  "comment",
  "repost",
  "quote_repost",
  "spark_reshare",
  "vibe_reshare",
  "spark_collab_accepted",
  "spark_collab_invite",
  "orbit_icebreaker",
  "orbit_icebreaker_accepted",
  "world_join_approved",
  "world_join_denied",
  "world_join_request",
  "world_post_comment",
  "new_follower",
  "new_message",
  "mention",
  "world_event",
  "world_announcement",
  "calendar_reminder",
  "jyotish_daily",
  "betaal_waiting",
  "rail_late",
  "rail_near",
  "new_chapter",
  "follow_request",
  "follow_request_accepted",
  "message_request",
  "game_challenge",
  "missed_call",
  "comment_reply",
  "new_vibe",
  "blaze_reminder",
  "love_like",
  "love_match",
  "love_experiment",
  "love_experiment_reveal",
  "vyapora_enquiry",
  "vyapora_requirement",
  "vyapora_quote",
  "vyapora_quote_response",
  "vyapora_review",
  "vyapora_group_join",
  "vyapora_group_reached",
  "vyapora_group_cancelled",
  "vyapora_group_closed",
  "creator_game_review",
  "couples_game_invite",
]);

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

function emojiForReactionType(reactionType: unknown): string {
  return reactionInfo(typeof reactionType === "string" ? reactionType : null)?.emoji || "⚡";
}

function contentNoun(contentType: string | null): "vibe" | "spark" | "post" {
  if (contentType === "vibe") return "vibe";
  if (contentType === "spark") return "spark";
  return "post";
}

/**
 * Only `world_join_approved` rows need a world name — resolved via the
 * existing `listCommunities()` (worldsApi.ts) rather than inventing a new
 * lookup, per this pass's own instruction. Best-effort: a failure here
 * still lets every other notification render, just with a generic "the
 * world" fallback for this one type.
 */
async function buildWorldNameMap(rows: NotificationRow[]): Promise<Record<string, string>> {
  const needsNames = rows.some((r) => r.type === "world_join_approved" && r.contentId);
  if (!needsNames) return {};
  try {
    const communities = await listCommunities();
    const map: Record<string, string> = {};
    for (const c of communities) map[c.id] = c.name;
    return map;
  } catch {
    return {};
  }
}

function adaptOne(row: NotificationRow, myUserId: string, worldNameMap: Record<string, string>): Signal | null {
  if (!KNOWN_NOTIFICATION_TYPES.has(row.type)) return null;

  const actorUserId = row.actorUserId;
  const display = actorUserId
    ? resolvePulseAuthorDisplay(actorUserId, myUserId)
    : { displayName: "SkrimChat", initials: "SC", resolved: false };
  // Real profile photo (or the plain default) — no generated cartoon faces.
  const avatar = actorUserId ? ((display as any).avatar || "") : "";
  const metadata = row.metadata || {};
  // Only a real @username opens a profile (never a guess from the name).
  const handle: string = (display as any).handle || "";
  const profileUsername = actorUserId && display.resolved && handle.startsWith("@") && handle !== "@you" ? handle.slice(1) : undefined;

  const base = {
    id: row.id,
    actorUserId: actorUserId || undefined,
    profileUsername,
    user: display.displayName,
    avatar,
    isRead: !!row.readAt,
    time: formatRelativeTime(row.createdAt),
    createdAt: new Date(row.createdAt).getTime(),
  };

  switch (row.type) {
    case "new_chapter": {
      const m: any = metadata;
      const text = `published Chapter ${m.chapterNumber ?? ""} of "${m.bookTitle || "their book"}" 📖`;
      return { ...base, type: "pulse", text, postId: row.contentId || undefined };
    }
    case "reaction": {
      const emoji = emojiForReactionType((metadata as any).reactionType);
      const noun = contentNoun(row.contentType);
      const text = `reacted ${emoji} to your ${noun}`;
      if (row.contentType === "vibe") {
        return { ...base, type: "vibe_like", text, vibeId: row.contentId || undefined };
      }
      if (row.contentType === "spark") {
        return { ...base, type: "spark_like", text, sparkId: row.contentId || undefined };
      }
      return { ...base, type: "pulse", text, postId: row.contentId || undefined };
    }
    case "comment": {
      const preview = (metadata as any).commentPreview;
      const commentId = typeof (metadata as any).commentId === "string" ? (metadata as any).commentId : undefined;
      const noun = contentNoun(row.contentType);
      const text = typeof preview === "string" && preview ? `commented on your ${noun}: "${preview}"` : `commented on your ${noun}`;
      if (row.contentType === "vibe") {
        return { ...base, type: "vibe_comment", text, vibeId: row.contentId || undefined, commentId };
      }
      if (row.contentType === "spark") {
        // Spark replies are private messages to the Spark's creator.
        const replyText = typeof preview === "string" && preview ? `replied to your Spark: "${preview}"` : "replied to your Spark";
        return { ...base, type: "spark_reply", text: replyText, sparkId: row.contentId || undefined };
      }
      return { ...base, type: "comment", text, postId: row.contentId || undefined, commentId };
    }
    case "repost":
    case "quote_repost": {
      const quoteText = (metadata as any).quoteText;
      const noun = contentNoun(row.contentType);
      const text = typeof quoteText === "string" && quoteText ? `reposted your ${noun}: "${quoteText}"` : `reposted your ${noun}`;
      if (row.contentType === "vibe") {
        return { ...base, type: "repost", text, vibeId: row.contentId || undefined };
      }
      if (row.contentType === "spark") {
        return { ...base, type: "repost", text, sparkId: row.contentId || undefined };
      }
      return { ...base, type: "repost", text, postId: row.contentId || undefined };
    }
    case "spark_reshare": {
      const noun = contentNoun(row.contentType);
      const newSparkId = (metadata as any).newSparkId;
      return {
        ...base,
        type: "spark_reshare",
        text: `reshared your ${noun} as a Spark`,
        sparkId: typeof newSparkId === "string" ? newSparkId : undefined,
      };
    }
    case "vibe_reshare": {
      const noun = contentNoun(row.contentType);
      const newVibeId = (metadata as any).newVibeId;
      return {
        ...base,
        type: "vibe_reshare",
        text: `reshared your ${noun} as a Vibe`,
        vibeId: typeof newVibeId === "string" ? newVibeId : undefined,
      };
    }
    // Orbit: shown by the sender's Orbit nickname only (never their real
    // identity — the server doesn't even attach who sent it).
    case "orbit_icebreaker": {
      const m: any = metadata;
      const ice: Record<string, string> = { coffee: "☕ Coffee?", gaming: "🎮 Gaming?", movie: "🎬 Movie fan?", sayhi: "👋 Say Hi" };
      return {
        ...base,
        user: typeof m.nickname === "string" && m.nickname ? m.nickname : "Someone nearby",
        avatar: "",
        type: "orbit_icebreaker",
        text: `sent you an Orbit icebreaker ${ice[m.icebreakerType] || "👋"} — tap to reply`,
      };
    }
    // Orbit → Love mode. Likes are anonymous (no actor) until you match.
    case "love_like":
      return { ...base, user: "💜 Love", avatar: "", type: "love_like", text: (metadata as any).withComment ? "Someone liked your profile and left a note — open Love to see" : "Someone liked your profile — open Love to see" };
    case "love_match":
      return { ...base, type: "love_match", text: "is a match! 💜 Say hi", chatId: typeof (metadata as any).conversationId === "string" ? (metadata as any).conversationId : undefined };
    case "love_experiment":
      return { ...base, type: "love_experiment", text: "invited you to The Experiment 🧪" };
    // Orbit → Vyapora marketplace.
    case "vyapora_enquiry": {
      const m = metadata as any;
      return { ...base, type: "vyapora", text: `sent an enquiry for "${m.title}"${m.quantity ? ` — ${m.quantity} ${m.unit}` : ""}`, chatId: typeof m.conversationId === "string" ? m.conversationId : undefined };
    }
    case "vyapora_requirement": {
      const m = metadata as any;
      return { ...base, type: "vyapora", text: `needs ${m.quantity} ${m.unit}: "${m.title}"${m.district ? ` in ${m.district}` : ""} — send a quote`, vyaporaTab: "requirements" };
    }
    case "vyapora_quote": {
      const m = metadata as any;
      return { ...base, type: "vyapora", text: `sent a quote for "${m.title}": ₹${(Number(m.pricePaise) / 100).toLocaleString("en-IN")}/${m.unit}`, chatId: typeof m.conversationId === "string" ? m.conversationId : undefined };
    }
    case "vyapora_quote_response": {
      const m = metadata as any;
      // VYA-B20: say when the buyer simply went with another seller.
      const text = m.action === "accepted" ? `accepted your quote for "${m.title}"`
        : m.reason === "another_accepted" ? `went with another quote for "${m.title}"` : `declined your quote for "${m.title}"`;
      return { ...base, type: "vyapora", text, vyaporaTab: "requirements" };
    }
    case "vyapora_review":
      return { ...base, type: "vyapora", text: `rated your shop ${"⭐".repeat(Math.max(1, Math.min(5, Number((metadata as any).rating) || 0)))}`, vyaporaTab: "shop" };
    case "vyapora_group_join":
      return { ...base, type: "vyapora", text: `joined your group buy "${(metadata as any).title}"`, vyaporaTab: "groups" };
    case "vyapora_group_reached":
      return { ...base, user: "🛍️ Vyapora", avatar: "", type: "vyapora", text: `Group buy "${(metadata as any).title}" reached its target!`, vyaporaTab: "groups" };
    case "vyapora_group_cancelled":
      return { ...base, type: "vyapora", text: `cancelled the group buy "${(metadata as any).title}"`, vyaporaTab: "groups" };
    case "vyapora_group_closed":
      return { ...base, type: "vyapora", text: `closed the group buy "${(metadata as any).title}"`, vyaporaTab: "groups" };
    case "love_experiment_reveal":
      return { ...base, user: "🧪 The Experiment", avatar: "", type: "love_experiment", text: "Your results are ready — see what you both answered" };
    case "orbit_icebreaker_accepted": {
      const m: any = metadata;
      return {
        ...base,
        user: typeof m.nickname === "string" && m.nickname ? m.nickname : "Your Orbit match",
        avatar: "",
        type: "orbit_icebreaker_accepted",
        text: "accepted your Orbit icebreaker — say hi! 🪐",
      };
    }
    case "spark_collab_invite": {
      return { ...base, type: "spark_collab_invite", text: "invited you to a Spark collab — tap to accept or decline", sparkId: row.contentId || undefined };
    }
    case "spark_collab_accepted": {
      return { ...base, type: "spark_collab_accepted", text: "accepted your Spark collab", sparkId: row.contentId || undefined };
    }
    case "world_join_approved": {
      const worldName = (row.contentId && worldNameMap[row.contentId]) || "the world";
      return {
        ...base,
        type: "world_join",
        user: "SkrimChat",
        text: `Your request to join ${worldName} was approved`,
        worldId: row.contentId || undefined,
      };
    }
    case "world_join_denied": {
      // Low round 5 (WLD-B07): the owner declined the request.
      const worldName = typeof (metadata as any).worldName === "string" ? (metadata as any).worldName : "the World";
      return {
        ...base,
        type: "world_join",
        user: "SkrimChat",
        text: `Your request to join ${worldName} wasn't accepted this time`,
        worldId: row.contentId || undefined,
      };
    }
    case "world_join_request":
    case "world_post_comment": {
      const worldName = typeof (metadata as any).worldName === "string" ? (metadata as any).worldName : "your World";
      const worldId = typeof (metadata as any).worldId === "string" ? (metadata as any).worldId : row.contentType === "world" ? row.contentId || undefined : undefined;
      const text = row.type === "world_join_request" ? `asked to join ${worldName}` : `commented on your post in ${worldName}`;
      // Improvements round 3 (WLD-I01): a join request opens the requests sheet.
      return { ...base, type: "world_admin", text, worldId, ...(row.type === "world_join_request" ? { joinRequest: true } : {}) };
    }
    case "mention": {
      // Server-side @mentions and tags (sent when the post goes live).
      const m: any = metadata;
      const what = m.tagged ? "tagged you in a post" : m.inComment ? "mentioned you in a comment" : "mentioned you in a post";
      const text = m.sealed ? `${what} 🔒 (a Time Capsule — it opens later)` : typeof m.preview === "string" && m.preview ? `${what}: "${m.preview}"` : what;
      // A mention in a Vibe opens that Vibe; in a Pulse post, the post.
      if (row.contentType === "spark") return { ...base, type: "mention", text: text.replace("in a post", "in a Spark"), sparkId: row.contentId || undefined };
      const commentId = typeof m.commentId === "string" ? m.commentId : undefined;
      return row.contentType === "vibe"
        ? { ...base, type: "mention", text: text.replace("in a post", "in a Vibe"), vibeId: row.contentId || undefined, commentId }
        : { ...base, type: "mention", text, postId: row.contentId || undefined, commentId };
    }
    case "new_follower": {
      return { ...base, type: "new_follower", text: "started following you" };
    }
    case "follow_request": {
      // SIG-B10: once answered (on any device), show the answer instead of buttons.
      const st = (metadata as any).status;
      const requestStatus = st === "approved" || st === "denied" ? st : undefined;
      return { ...base, type: "follow_request", text: requestStatus === "approved" ? "now follows you" : "wants to follow you", requestId: (metadata as any).requestId || row.contentId || undefined, requestStatus };
    }
    case "follow_request_accepted": {
      // Improvements round 10 (SIG-I07): its own type, with a Say hi button.
      return { ...base, type: "follow_accepted", text: "accepted your follow request" };
    }
    case "message_request": {
      const intro = (metadata as any).introText;
      return { ...base, type: "message_request", text: typeof intro === "string" && intro ? `sent you a message request: "${intro}"` : "sent you a message request" };
    }
    case "missed_call": {
      // An unanswered, cancelled or unreachable call; opens the chat with them.
      const m: any = metadata;
      const conversationId = m.conversationId || row.contentId;
      return {
        ...base,
        type: "new_message",
        text: m.callType === "video" ? "tried to video call you 📞" : "tried to call you 📞",
        chatId: typeof conversationId === "string" ? conversationId : undefined,
      };
    }
    case "game_challenge": {
      const m: any = metadata;
      const game = typeof m.gameType === "string" ? m.gameType.replace(/_/g, " ") : "a game";
      const beat = typeof m.scoreToBeat === "number" ? ` — beat ${m.scoreToBeat}` : "";
      return { ...base, type: "game_challenge", text: `challenged you to ${game}${beat} 🎮`, chatId: typeof m.conversationId === "string" ? m.conversationId : undefined };
    }
    case "couples_game_invite": {
      // Couples round 2: your partner invited you to play a Couples game online.
      const m: any = metadata;
      const title = typeof m.title === "string" && m.title ? `"${m.title}"` : "a Couples game";
      return { ...base, type: "game_invite", text: `invited you to play ${title} 💞`, couplesSessionId: typeof m.sessionId === "string" ? m.sessionId : undefined };
    }
    case "comment_reply": {
      const preview = (metadata as any).commentPreview;
      const commentId = typeof (metadata as any).commentId === "string" ? (metadata as any).commentId : undefined;
      const text = typeof preview === "string" && preview ? `replied to your comment: "${preview}"` : "replied to your comment";
      if (row.contentType === "vibe") return { ...base, type: "vibe_reply", text, vibeId: row.contentId || undefined, commentId };
      if (row.contentType === "spark") return { ...base, type: "spark_reply", text, sparkId: row.contentId || undefined };
      return { ...base, type: "comment", text, postId: row.contentId || undefined, commentId };
    }
    case "new_vibe": {
      const preview = (metadata as any).preview;
      return { ...base, type: "new_vibe", text: typeof preview === "string" && preview ? `posted a new Vibe: "${preview}"` : "posted a new Vibe", vibeId: row.contentId || undefined };
    }
    case "blaze_reminder": {
      const days = Number((metadata as any).blazeRunDays) || 0;
      return { ...base, user: "🔥 Blaze Run", avatar: "", type: "grind_reminder", text: `Your ${days}-day Blaze Run ends tonight — open SkrimChat today to keep it going.` };
    }
    case "new_message": {
      const conversationId = (metadata as any).conversationId || row.contentId;
      return {
        ...base,
        type: "new_message",
        text: (metadata as any).isGroup
          ? (typeof (metadata as any).groupName === "string" && (metadata as any).groupName ? `sent a message in ${(metadata as any).groupName}` : "sent a message in your group")
          : "sent you a message",
        chatId: typeof conversationId === "string" ? conversationId : undefined,
      };
    }
    case "world_event":
    case "world_announcement": {
      // worldName travels in the notification's own metadata (see
      // worldPostsService.ts's fanOutWorldPostNotification) — unlike
      // world_join_approved above, no separate listCommunities() lookup is
      // needed here.
      const worldName = typeof (metadata as any).worldName === "string" ? (metadata as any).worldName : "a World";
      const text = row.type === "world_event" ? `posted a new event in ${worldName}` : `posted an announcement in ${worldName}`;
      const worldId = typeof (metadata as any).worldId === "string" ? (metadata as any).worldId : undefined;
      return { ...base, type: row.type as "world_event" | "world_announcement", text, worldId };
    }
    // Vikram aur Betaal round 10: the nightly reminder the player turned on.
    case "betaal_waiting": {
      return { ...base, user: "🌙 Vikram aur Betaal", avatar: "", type: "betaal_waiting", text: "Betaal is waiting with tonight's riddle." };
    }
    // Jyotish Mitra round 9: the daily horoscope (no actor, no birth details).
    case "jyotish_daily": {
      const m: any = metadata;
      const word = m.label === "good" ? "A good day" : m.label === "mixed" ? "A mixed day" : "Go gently today";
      const score = typeof m.score === "number" ? ` (${m.score}/100)` : "";
      return { ...base, user: "✨ Jyotish Mitra", avatar: "", type: "jyotish_daily", text: `${word}${score}. Tap for your horoscope.` };
    }
    // Skrim Rail round 9: a followed train is running late / close to your station (no actor).
    case "rail_late":
    case "rail_near": {
      const m: any = metadata;
      const n = typeof m.trainNumber === "string" ? m.trainNumber : "";
      const est = m.label === "timetable_estimate" ? " (by the timetable)" : "";
      const text = row.type === "rail_late"
        ? `Train ${n} is running about ${typeof m.delayMin === "number" ? m.delayMin : "?"} min late.`
        : m.stopsAway === 0
          ? `Train ${n} is at ${typeof m.stationName === "string" ? m.stationName : "your station"}${est}.`
          : `Train ${n} is ${typeof m.stopsAway === "number" ? m.stopsAway : "a few"} stop${m.stopsAway === 1 ? "" : "s"} from ${typeof m.stationName === "string" ? m.stationName : "your station"}${est}.`;
      return { ...base, user: "🚆 Skrim Rail", avatar: "", type: "rail", text, railTrain: n || undefined };
    }
    // Creator round 6: a reviewer's decision on your creator game (no actor).
    // Round 9 adds "removed" (deleted after player reports).
    case "creator_game_review": {
      const m: any = metadata;
      const title = typeof m.title === "string" && m.title ? `"${m.title}"` : "Your game";
      const text = m.decision === "approved" ? `${title} is live in Discover now.`
        : m.decision === "rejected" ? `${title} needs a change before it can go live. Tap to see the note.`
        : m.decision === "unhidden" ? `${title} is back in Discover.`
        : m.decision === "removed" ? (typeof m.note === "string" && m.note ? `${title} was removed. ${m.note}` : `${title} was removed after player reports.`)
        : `${title} is hidden while it's checked.`;
      return { ...base, user: "🎮 Creator games", avatar: "", type: "creator_game", text, gameId: typeof m.gameId === "string" ? m.gameId : undefined };
    }
    // Social Calendar reminder (from the server's reminder job — no actor).
    case "calendar_reminder": {
      const m: any = metadata;
      const who = typeof m.personName === "string" && m.personName ? m.personName : "Someone";
      const kind = m.eventType === "anniversary" ? "anniversary" : m.eventType === "birthday" ? "birthday" : "special day";
      const days = typeof m.daysUntil === "number" ? m.daysUntil : null;
      const when = days === 0 ? "is today" : days === 1 ? "is tomorrow" : days ? `is in ${days} days` : "is coming up";
      const text = kind === "special day" ? `${who} ${when}` : `${who}'s ${kind} ${when}`;
      return { ...base, user: days === 0 ? "🎉 Today" : "🗓️ Reminder", avatar: "", type: "calendar_reminder", text };
    }
    default:
      return null;
  }
}

/** Adapts a batch of raw notification rows into Signal[], dropping any row whose `type` isn't one of the 8 known real values. */
export async function adaptNotificationsToSignals(rows: NotificationRow[], myUserId: string): Promise<Signal[]> {
  const worldNameMap = await buildWorldNameMap(rows);
  // Real names for who did it ("Rajani tagged you"), not "Member #…".
  await warmAuthorDirectory(rows.map((r) => r.actorUserId)).catch(() => undefined);
  const out: Signal[] = [];
  for (const row of rows) {
    const signal = adaptOne(row, myUserId, worldNameMap);
    if (signal) out.push(signal);
  }
  return out;
}

/**
 * Same fallback chain used throughout this app (pulseComments.ts's
 * resolveMyUserId, groupChatMembership.ts, etc.) — duplicated per this
 * codebase's own "small helper, not shared" convention. Exported so
 * signalStore.ts's live "notification:new" WS handler can adapt a single
 * incoming row with the same identity resolution `fetchAdaptedSignals`
 * already uses, without re-deriving it a third time.
 */
export function resolveMyUserId(): string {
  const user = useAuthStore.getState().user as any;
  return user?.id || user?.username || "me";
}

/** Convenience: fetch + adapt in one call, for signalStore.ts's fetchSignals. */
export async function fetchAdaptedSignals(options: { limit?: number; offset?: number } = {}): Promise<Signal[]> {
  const rows = await listNotifications(options);
  return adaptNotificationsToSignals(rows, resolveMyUserId());
}
