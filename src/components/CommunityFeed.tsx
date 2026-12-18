import { formatClock } from '../lib/timeFormat';
import { COLORS } from '../constants/colors';
import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { PulseSendSheet } from './PulseSheets';
import { ReportContentSheet } from './ReportContentSheet';
import {
  Zap,
  MessageSquare,
  Share2,
  MoreVertical,
  Check,
  X,
  BarChart2,
  MessageSquareText,
  Megaphone,
  Calendar,
  Users,
  Lock,
  Image as ImageIcon,
  Video as VideoIcon,
  Flame,
  Sparkles,
  Pin,
  Bookmark,
  Flag,
  Link2,
} from "lucide-react";
import { useAuthStore } from "../store/authStore";
import { uploadToS3 } from "../lib/services/s3Upload";
import * as worldPostsApi from "../lib/worldPostsApi";
import { compressPhotoFile } from "../lib/worldCover";
import { eventQuickPicks, timeZoneLabel, loadWorldDraft, saveWorldDraft, clearWorldDraft, getSavedWorldPosts, toggleSavedWorldPost } from "../lib/worldRound9";
import { WorldPostsApiError, resolveWorldAuthorDisplay, type WorldPostView, type CreateWorldPostInput } from "../lib/worldPostsApi";
import { DatePicker, TimePicker } from './ui/SkrimDatePicker';
import { friendlyError } from '../lib/friendlyError';

const FILTER_TABS = [
  { id: "all", label: "All", icon: null },
  { id: "hot", label: "Hot", icon: Flame },
  { id: "new", label: "New", icon: Sparkles },
  { id: "pinned", label: "Pinned", icon: Pin },
  // Round 9 (WLD-I08): posts you saved on this phone.
  { id: "saved", label: "Saved", icon: Bookmark },
];

const REACTIONS = [
  { icon: "⚡", label: "Spark", id: "spark" },
  { icon: "🌟", label: "Epic", id: "epic" },
  { icon: "🔥", label: "Fire", id: "fire" },
  { icon: "🎯", label: "Aim", id: "aim" },
  { icon: "💎", label: "Rare", id: "rare" },
];

/**
 * Relative-time display for a post's real `createdAt` (server timestamptz,
 * always a real ISO instant — no timezone ambiguity the way eventDate/
 * eventTime below have, since createdAt is a genuine "now" the server
 * stamped, not a wall-clock-only concept).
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
 * eventDate/eventTime are wall-clock-only strings ("YYYY-MM-DD"/"HH:MM")
 * the server stores/returns verbatim (see worldPostsApi.ts's doc comment —
 * confirmed live: eventDate="2026-08-15"/eventTime="20:00" round-trips
 * byte-for-byte through create -> get). Formatting eventDate via
 * `new Date(eventDate).toLocaleDateString()` (the old, pre-backend
 * behavior) would parse it as UTC-midnight and then convert to the
 * viewer's LOCAL timezone for display — for a negative UTC-offset viewer
 * that can silently roll the calendar day backward. Anchoring both the
 * parse (explicit "Z") and the format (`timeZone: "UTC"`) keeps the
 * displayed date exactly the wall-clock value the server holds, matching
 * its "no per-world timezone concept" model instead of reintroducing a
 * client-side mismatch.
 */
/** Medium round 7 (WLD-B03): the creator's local date and time as an exact moment. */
function localEventStartIso(eventDate: string, eventTime: string): string | undefined {
  const [y, m, d] = eventDate.split("-").map(Number);
  const [hh, mm] = eventTime.split(":").map(Number);
  const local = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0);
  return Number.isNaN(local.getTime()) ? undefined : local.toISOString();
}

function formatEventDateUTC(eventDate: string): string {
  const d = new Date(`${eventDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return eventDate;
  return d.toLocaleDateString("en-IN", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

interface UIPost extends WorldPostView {
  author: string;
  authorInitials: string;
  authorLevel: "owner" | "admin" | "moderator" | "member" | "explorer";
  /** World-level flag (`world.paid`), not per-author — matches the pre-existing convention of badging every post in a paid world, no backend field needed since it's already a prop. */
  authorPaid: boolean;
  time: string;
  /**
   * Decorative-only defaults (no backend field — sparks/comments are
   * explicitly out of Phase 15's scope). Matches the pre-existing
   * behavior exactly: even before this wiring pass, PostCard's own spark
   * taps were local component state that never wrote back to this
   * top-level array either, so the "Hot" filter tab already only ever
   * reflected a post's STATIC seed value, never live taps.
   */
  sparks: number;
  hot: boolean;
}

/**
 * Decorates a real WorldPostView with display-only fields PostCard/EventCard
 * render. Two fields the backend has no concept of at all (confirmed
 * against worldPostsService.ts — Sparks/comments/paid-subscriber/exclusive
 * marking are explicitly out of this phase's scope) start at inert
 * defaults rather than being faked:
 *   - authorLevel: real only for the CURRENT user's own posts (isAdmin/
 *     userRole are passed into CommunityFeed for THIS account only — there
 *     is no per-author role lookup endpoint). Every other author defaults
 *     to "member" (the real minimum — only members can post at all), never
 *     guessed as admin/moderator.
 *   - sparks/comments/hot/isExclusive/authorPaid: local-only decoration,
 *     matches the pre-existing PostCard convention of ephemeral,
 *     non-persisted engagement state (comments were already hardcoded
 *     mock seed data reset on every mount, even before this wiring pass).
 */
function decoratePost(raw: WorldPostView, myUserId: string, isAdmin?: boolean, userRole?: string, worldPaid?: boolean, myRole?: string | null): UIPost {
  const display = resolveWorldAuthorDisplay(raw.authorUserId, myUserId);
  // The author's real role in this World (from the server).
  // Low round 5 (WLD-B05): a post you just made uses your own real role
  // (owner stays owner), the same as after a reload.
  const myLevel = (myRole === "owner" ? "owner" : userRole === "admin" || userRole === "moderator" || userRole === "member" ? userRole : isAdmin ? "admin" : "member") as UIPost["authorLevel"];
  const authorLevel: UIPost["authorLevel"] = raw.authorRole ?? (raw.authorUserId === myUserId ? myLevel : "member");
  return {
    ...raw,
    author: display.displayName,
    authorInitials: display.initials,
    authorLevel,
    authorPaid: !!worldPaid,
    time: formatRelativeTime(raw.createdAt),
    sparks: raw.sparkCount ?? 0,
    hot: (raw.sparkCount ?? 0) >= 10,
  };
}

/** Rebuilds the create payload for a fetched post — used by "Publish Now" (delete + recreate without scheduledFor, since there's no PATCH endpoint to just clear the field). */
function buildCreateInputFromPost(post: UIPost): CreateWorldPostInput {
  if (post.type === "text" || post.type === "announcement") {
    return { type: post.type, text: post.content || "", imageUrl: post.imageUrl, videoUrl: post.videoUrl, tag: post.tag };
  }
  if (post.type === "poll") {
    return { type: "poll", question: post.question || "", options: (post.options || []).map((o) => o.text) };
  }
  if (post.type === "achievement") {
    return { type: "achievement", subject: post.subject || "", achievement: post.achievement || "" };
  }
  return { type: "event", eventTitle: post.eventTitle || "", eventDate: post.eventDate || "", eventTime: post.eventTime, eventStartsAt: post.eventStartsAt, eventLocation: post.eventLocation };
}

export function CommunityFeed({
  world,
  colors,
  joined,
  isAdmin,
  userRole,
  myRole,
  onPostCount,
}: {
  world: any;
  colors: string[];
  joined?: boolean;
  isAdmin?: boolean;
  userRole?: "admin" | "moderator" | "member" | "explorer";
  myRole?: string | null;
  /** Improvements round 9 (WLD-I12): tells the owner checklist how many posts there are. */
  onPostCount?: (n: number) => void;
}) {
  const currentUser = useAuthStore((s) => s.user);
  const myUserId = currentUser?.id || currentUser?.username || "me";

  const canPost =
    !world.channelMode || world.channelMode !== "announcement"
      ? joined
      : isAdmin || userRole === "moderator";

  const [activeFilter, setActiveFilter] = useState("all");
  const [allPosts, setAllPosts] = useState<UIPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const prevDueIdsRef = useRef<Set<string> | null>(null);

  const [isComposing, setIsComposing] = useState(false);
  // Round 9 (WLD-I04): the bar's Photo, Poll and Event buttons open the composer on that type.
  const [composeType, setComposeType] = useState<"text" | "poll" | "event" | "photo">("text");
  const openComposer = (t: "text" | "poll" | "event" | "photo" = "text") => { setComposeType(t); setIsComposing(true); };
  const hasDraft = useMemo(() => !!loadWorldDraft(world.id), [world.id, isComposing]);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("Post published successfully!");
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [activeSharePost, setActiveSharePost] = useState<any>(null);
  const handleSharePost = (post: any) => {
    setActiveSharePost(post);
  };

  const [savedIds, setSavedIds] = useState<string[]>(() => getSavedWorldPosts(world.id));
  const handleToggleSave = (postId: string) => {
    const on = toggleSavedWorldPost(world.id, postId);
    setSavedIds(getSavedWorldPosts(world.id));
    showSuccessToast(on ? "Saved on this phone" : "Removed from Saved");
  };
  const handleCopyLink = async (postId: string) => {
    const link = `${window.location.origin}/world/${encodeURIComponent(world.id)}?post=${encodeURIComponent(postId)}`;
    try {
      await navigator.clipboard.writeText(link);
      showSuccessToast("Link copied");
    } catch {
      showErrorToast(null, "Couldn't copy the link on this phone.");
    }
  };
  const [reportPostId, setReportPostId] = useState<string | null>(null);

  const showSuccessToast = (msg: string) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };
  const showErrorToast = (err: unknown, fallback: string) => {
    // WLD-B29: no raw "Failed to fetch" when the connection drops.
    const msg = friendlyError(err, fallback);
    setErrorToast(msg);
    setTimeout(() => setErrorToast(null), 4000);
  };

  /**
   * Real backend fetch — replaces the old `world_posts_<id>` localStorage
   * blob entirely (Phase 15). Only attempted while `joined`: the server
   * membership-gates GET /worlds/:worldId/posts (403 not_a_member for a
   * non-member, confirmed live) — see this file's membership/authorization
   * note further down for why the old "browse blurred posts before
   * joining a paid world" preview was replaced with a plain join-gate
   * instead of papering over the 403.
   */
  const loadPosts = async () => {
    if (!joined || !world.id) return;
    setLoading(true);
    setLoadError(null);
    try {
      const raw = await worldPostsApi.listWorldPosts(world.id);
      setAllPosts(raw.map((p) => decoratePost(p, myUserId, isAdmin, userRole, world.paid, myRole)));
    } catch (err) {
      setLoadError(friendlyError(err, "Couldn't load posts. Check your connection."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world.id, joined]);

  // Re-partition due-vs-scheduled every 5s (both live in the same
  // server-fetched `allPosts`). Fix round 2 (WLD-B02): the server only
  // sends a not-yet-live post to its author and the World's owner, admins
  // and moderators, so for them this split still moves a post from the
  // queue into the feed when its time comes.
  useEffect(() => {
    const interval = setInterval(() => setNowTick(Date.now()), 5000);
    return () => clearInterval(interval);
  }, []);

  const posts = useMemo(
    () => allPosts.filter((p) => !p.scheduledFor || new Date(p.scheduledFor).getTime() <= nowTick),
    [allPosts, nowTick],
  );
  // Fix round 2 (WLD-B02): the scheduled queue is only for the World's
  // owner, admins and moderators, plus each author's own scheduled posts.
  // The server now leaves everyone else's scheduled posts out of the feed;
  // this keeps the box hidden for them too, in case an older server still
  // sends them.
  const canManageScheduled = !!isAdmin || userRole === "moderator";
  const scheduledPosts = useMemo(
    () =>
      allPosts.filter(
        (p) =>
          p.scheduledFor &&
          new Date(p.scheduledFor).getTime() > nowTick &&
          (canManageScheduled || p.authorUserId === myUserId),
      ),
    [allPosts, nowTick, canManageScheduled, myUserId],
  );

  // Toast once when a scheduled post crosses into "live" on this device.
  // Low round 5 (WLD-B05): only a post that was waiting as scheduled counts,
  // not one you just published.
  const prevScheduledIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const dueIds = new Set(posts.map((p) => p.id));
    if (prevDueIdsRef.current) {
      const newlyDue = [...dueIds].filter((id) => !prevDueIdsRef.current!.has(id) && prevScheduledIdsRef.current.has(id));
      if (newlyDue.length > 0) {
        showSuccessToast("A scheduled post is now live!");
      }
    }
    prevDueIdsRef.current = dueIds;
    prevScheduledIdsRef.current = new Set(scheduledPosts.map((p) => p.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts.length, scheduledPosts.length]);
  useEffect(() => { onPostCount?.(posts.length); }, [posts.length, onPostCount]);

  // Notifications completeness pass (2026-07-19): the local "world admin
  // action -> Signal signal" synthesis that used to live here (client-side,
  // fired only when a device happened to poll this feed and notice an
  // unseen announcement/event post from someone else) is REMOVED, not
  // adapted. skrimchat-signaling's worldPostsService.ts now fans out a
  // real, server-persisted `world_event`/`world_announcement` notification
  // to every other world member at post-creation time (see that service's
  // fanOutWorldPostNotification) — it already reaches the Signal feed via
  // the normal GET /notifications poll / "notification:new" WS push path
  // (notificationsApi.ts/signalStore.ts). Keeping this client-side
  // synthesis running alongside the real one would produce a visible
  // duplicate notification for the same post, not a harmless redundancy.

  const filteredPosts = posts.filter((p) => {
    if (activeFilter === "hot") return p.hot;
    if (activeFilter === "new") return true; // mock sorting
    if (activeFilter === "pinned") return p.pinned;
    if (activeFilter === "saved") return savedIds.includes(p.id);
    return true;
  });

  // Sort pinned to top in "all" — matches the server's own
  // `ORDER BY pinned DESC, created_at DESC`, kept here too since local
  // re-partitioning (scheduled -> live) can reorder relative to that.
  const sortedPosts = [...filteredPosts].sort((a, b) => {
    if (activeFilter === "all") {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
    }
    return 0;
  });

  const handlePost = async (input: CreateWorldPostInput) => {
    try {
      const created = await worldPostsApi.createWorldPost(world.id, input);
      const decorated = decoratePost(created, myUserId, isAdmin, userRole, world.paid, myRole);
      setAllPosts((prev) => [decorated, ...prev]);
      clearWorldDraft(world.id);
      setIsComposing(false);
      showSuccessToast(created.scheduledFor ? "Post scheduled successfully! 📅" : "Post published successfully! ✨");
    } catch (err) {
      showErrorToast(err, "Failed to create post");
    }
  };

  const handlePublishNow = async (sp: UIPost) => {
    try {
      await worldPostsApi.deleteWorldPost(world.id, sp.id);
      const created = await worldPostsApi.createWorldPost(world.id, buildCreateInputFromPost(sp));
      const decorated = decoratePost(created, myUserId, isAdmin, userRole, world.paid, myRole);
      setAllPosts((prev) => [decorated, ...prev.filter((p) => p.id !== sp.id)]);
      showSuccessToast("Post published successfully! ✨");
    } catch (err) {
      showErrorToast(err, "Failed to publish post");
    }
  };

  const handleCancelSchedule = async (sp: UIPost) => {
    try {
      await worldPostsApi.deleteWorldPost(world.id, sp.id);
      setAllPosts((prev) => prev.filter((p) => p.id !== sp.id));
      showSuccessToast("Scheduled post cancelled and removed!");
    } catch (err) {
      showErrorToast(err, "Failed to cancel scheduled post");
    }
  };

  const handleDelete = async (pId: string) => {
    const target = allPosts.find((p) => p.id === pId);
    try {
      await worldPostsApi.deleteWorldPost(world.id, pId);
      setAllPosts((prev) => prev.filter((p) => p.id !== pId));
      showSuccessToast(target?.type === "announcement" ? "Announcement removed successfully!" : "Post deleted successfully!");
    } catch (err) {
      showErrorToast(err, "Failed to delete post");
    }
  };

  const handleVote = async (postId: string, optionId: string) => {
    try {
      const result = await worldPostsApi.castWorldPostVote(world.id, postId, optionId);
      // Replace wholesale from the server's real, atomic tally — never
      // increment locally, or a vote switch would show a stale/duplicate
      // option (see worldPostsApi.ts's castWorldPostVote doc comment).
      setAllPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, options: result.options, totalVotes: result.totalVotes, votedId: result.votedId } : p)),
      );
    } catch (err) {
      showErrorToast(err, "Failed to cast vote");
    }
  };

  const handleRsvpChange = async (postId: string, going: boolean) => {
    try {
      const result = await worldPostsApi.setWorldPostRsvp(world.id, postId, going);
      setAllPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, attendeeCount: result.attendeeCount, rsvpd: result.rsvpd } : p)));
    } catch (err) {
      showErrorToast(err, "Failed to update RSVP");
    }
  };

  return (
    <div className="flex flex-col gap-6 mt-4">
      {/* Compose Bar / Join Gate */}
      {!joined ? (
        <div className="bg-skrim-surface-3 rounded-2xl p-4 flex flex-col items-center justify-center border border-white/5 shadow-inner">
          <span className="text-xl mb-2">🔒</span>
          <p className="text-[13px] font-bold text-white mb-3">
            Join this World to view and post
          </p>
          <button className="min-h-11 bg-white/10 hover:bg-white/20 text-white text-[12px] font-bold px-4 py-1.5 rounded-full border border-white/10 transition-colors pointer-events-none opacity-50">
            Join World
          </button>
        </div>
      ) : world.channelMode === "announcement" && !isAdmin && userRole !== "moderator" ? (
        <div className="bg-skrim-surface-3 rounded-2xl p-4 flex items-center gap-3 border border-white/5">
          <div className="w-8 h-8 rounded-full bg-skrim-surface-2 flex items-center justify-center shrink-0">
            <Megaphone className="w-4 h-4 text-skrim-muted" />
          </div>
          <div className="flex flex-col">
            <span className="text-[13px] font-bold text-white">Announcement channel</span>
            <span className="text-[11px] text-skrim-muted">Only admins & moderators can post here</span>
          </div>
          <Lock className="w-4 h-4 text-skrim-muted ml-auto shrink-0" />
        </div>
      ) : (
        <div className="bg-skrim-surface-4 rounded-2xl border border-white/5">
        <div role="button" tabIndex={0}
          onClick={() => openComposer("text")}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openComposer("text"); } }}
          className="p-3 flex items-center gap-3 cursor-pointer hover:bg-skrim-surface-2 transition-colors rounded-t-2xl"
        >
          <div
            className="w-8 h-8 rounded-full bg-[#202030] flex items-center justify-center text-[11px] font-bold text-white shadow-sm border border-white/5"
            style={{
              background: `linear-gradient(to bottom right, ${colors[0]}40, ${colors[1]}40)`,
            }}
          >
            ME
          </div>
          <div className="flex-1 text-[14px] text-skrim-muted">
            {hasDraft ? "Finish your draft…" : "Write something"}
          </div>
          {world.channelMode === "announcement" && (
            <span className="text-[10px] font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-sm border border-amber-400/20">
              📣 ANNOUNCE
            </span>
          )}
          <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/70">
            <MessageSquareText className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-center gap-1 px-2 pb-2 border-t border-white/5 pt-1.5">
          {isAdmin && (
            <button onClick={() => openComposer("photo")} className="min-h-11 flex-1 flex items-center justify-center gap-1.5 rounded-xl text-[12px] font-bold text-white/70 hover:bg-white/5">
              <ImageIcon className="w-4 h-4" /> Photo
            </button>
          )}
          {world.channelMode !== "announcement" && (
            <>
              <button onClick={() => openComposer("poll")} className="min-h-11 flex-1 flex items-center justify-center gap-1.5 rounded-xl text-[12px] font-bold text-white/70 hover:bg-white/5">
                <BarChart2 className="w-4 h-4" /> Poll
              </button>
              <button onClick={() => openComposer("event")} className="min-h-11 flex-1 flex items-center justify-center gap-1.5 rounded-xl text-[12px] font-bold text-white/70 hover:bg-white/5">
                <Calendar className="w-4 h-4" /> Event
              </button>
            </>
          )}
        </div>
        </div>
      )}

      {!joined ? null : (
        <>
          {/* Filters */}
          <div className="flex gap-4 border-b border-white/10 overflow-x-auto hide-scrollbar">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveFilter(tab.id)}
                aria-pressed={activeFilter === tab.id}
                className={`min-h-11 pb-3 pt-2 inline-flex items-center gap-1.5 text-sm font-bold tracking-wide relative whitespace-nowrap transition-colors ${
                  activeFilter === tab.id ? "text-white" : "text-white/60"
                }`}
              >
                {tab.icon && <tab.icon className="w-4 h-4" aria-hidden="true" />}
                {tab.label}
                {activeFilter === tab.id && (
                  <motion.div
                    layoutId="feed-filter"
                    className="absolute left-0 right-0 bottom-0 h-[2px] rounded-t-full"
                    style={{ background: colors[0] }}
                  />
                )}
              </button>
            ))}
          </div>

          {loading && allPosts.length === 0 && (
            <div className="text-center text-skrim-muted text-xs py-6">Loading posts…</div>
          )}
          {loadError && (
            <div className="bg-skrim-surface-3 border border-red-500/20 rounded-2xl p-4 flex items-center justify-between gap-3">
              <span className="text-[12px] text-red-400 font-medium">{loadError}</span>
              <button onClick={loadPosts} className="min-h-11 text-[11px] font-bold text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-full transition-colors shrink-0">
                Retry
              </button>
            </div>
          )}

          {/* Scheduled Posts Dashboard */}
          {scheduledPosts.length > 0 && (
            <div className="bg-skrim-surface-4 border border-amber-500/20 rounded-2xl p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span className="text-amber-400">📅</span>
                <span className="text-xs font-bold text-white uppercase tracking-wider">Scheduled Posts ({scheduledPosts.length})</span>
              </div>
              <p className="text-[11px] text-skrim-muted">
                These posts are queued and will automatically release to the community feed at their scheduled times. You can release them immediately or cancel the schedule.
              </p>
              <div className="flex flex-col gap-2">
                {scheduledPosts.map((sp) => (
                  <div key={sp.id} className="bg-[#1C1C28] border border-white/5 rounded-xl p-3 flex justify-between items-center flex-wrap gap-2">
                    <div className="flex flex-col gap-1 min-w-[150px] flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-white/5 text-white/70">{sp.type}</span>
                        {sp.tag && <span className="text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/30 px-1.5 py-0.5 rounded-full font-bold">🏷 {sp.tag}</span>}
                      </div>
                      <p className="text-xs text-white/90 line-clamp-2 mt-1">{sp.content || sp.question || sp.eventTitle || "No content"}</p>
                      <span className="text-[10px] text-amber-400 font-medium mt-0.5">📅 Scheduled for: {sp.scheduledFor ? new Date(sp.scheduledFor).toLocaleString() : ""}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handlePublishNow(sp)}
                        className="min-h-11 px-2.5 py-1 rounded-lg bg-amber-500 text-black font-bold text-[10px] hover:bg-amber-400 active:scale-95 transition-all"
                      >
                        Publish Now
                      </button>
                      <button aria-label="Cancel Schedule"
                        onClick={() => handleCancelSchedule(sp)}
                        className="min-h-11 p-1.5 rounded-lg hover:bg-white/5 text-white/40 hover:text-red-400 transition-colors min-w-11 inline-flex items-center justify-center"
                        title="Cancel Schedule"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Feed List */}
          <div className="flex flex-col gap-4 relative pb-10">
            {!loading && sortedPosts.length === 0 && !loadError && (
              <div className="text-center text-skrim-muted text-xs py-10">No posts yet — be the first to share something.</div>
            )}
            <AnimatePresence>
              {sortedPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  colors={colors}
                  joined={joined}
                  onShare={handleSharePost}
                  isAdmin={isAdmin}
                  userRole={userRole}
                  onDelete={handleDelete}
                  onVote={handleVote}
                  onRsvpChange={handleRsvpChange}
                  saved={savedIds.includes(post.id)}
                  onToggleSave={handleToggleSave}
                  onCopyLink={handleCopyLink}
                  onReport={setReportPostId}
                />
              ))}
            </AnimatePresence>
          </div>
        </>
      )}

      {/* Composer Sheet */}
      <AnimatePresence>
        {isComposing && (
          <Composer
            colors={colors}
            worldName={world.name}
            worldId={world.id}
            isAdmin={isAdmin}
            userRole={userRole}
            channelMode={world.channelMode}
            onClose={() => setIsComposing(false)}
            onSubmit={handlePost}
            initialType={composeType}
          />
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-[env(safe-area-inset-bottom,20px)+40px] inset-x-4 z-[150] bg-black/90 backdrop-blur-xl border border-white/10 p-4 rounded-xl shadow-2xl flex items-center gap-3"
            style={{ borderLeft: `4px solid ${colors[0]}` }}
          >
            <Zap
              className="w-5 h-5"
              style={{ color: colors[0] }}
              fill="currentColor"
            />
            <span className="font-bold text-white text-sm">
              {toastMessage}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error Toast — real backend failures (create/delete/vote/rsvp) surface here instead of silently no-oping */}
      <AnimatePresence>
        {errorToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-[env(safe-area-inset-bottom,20px)+40px] inset-x-4 z-[150] bg-black/90 backdrop-blur-xl border border-red-500/30 p-4 rounded-2xl shadow-xl flex items-start gap-3"
            style={{ borderLeft: `4px solid ${COLORS.semantic.error}` }}
          >
            <span className="text-red-400 font-bold text-sm flex-1">{errorToast}</span>
            <button aria-label="Close"
              onClick={() => setErrorToast(null)}
              className="hit-44 w-6 h-6 rounded-full bg-white/5 flex items-center justify-center text-white/50 hover:bg-white/10 hover:text-white transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share Toast */}
      <AnimatePresence>
        {shareToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-[env(safe-area-inset-bottom,20px)+40px] inset-x-4 z-[150] bg-black/90 backdrop-blur-xl border border-white/10 p-4 rounded-xl shadow-2xl flex items-center gap-3"
            style={{ borderLeft: `4px solid ${colors[0]}` }}
          >
            <Share2 className="w-5 h-5" style={{ color: colors[0] }} />
            <span className="font-bold text-white text-sm">{shareToast}</span>
          </motion.div>
        )}
      </AnimatePresence>
      <ReportContentSheet
        isOpen={!!reportPostId}
        onClose={() => setReportPostId(null)}
        contentType="world_post"
        contentId={reportPostId ?? ""}
        contentLabel="this post"
      />
      <PulseSendSheet
        isOpen={!!activeSharePost}
        onClose={() => setActiveSharePost(null)}
        post={activeSharePost}
        onShareComplete={() => setActiveSharePost(null)}
      />
    </div>
  );
}

function PostCard({
  post,
  colors,
  joined,
  onVote,
  onShare,
  onDelete,
  onRsvpChange,
  isAdmin,
  userRole,
  saved,
  onToggleSave,
  onCopyLink,
  onReport,
}: {
  saved?: boolean;
  onToggleSave?: (postId: string) => void;
  onCopyLink?: (postId: string) => void;
  onReport?: (postId: string) => void;
  post: UIPost;
  colors: string[];
  joined?: boolean;
  onVote: (pId: string, oId: string) => void;
  onShare: (post: any) => void;
  onDelete?: (pId: string) => void;
  onRsvpChange: (postId: string, going: boolean) => void;
  isAdmin?: boolean;
  userRole?: "admin" | "moderator" | "member" | "explorer";
}) {
  const myUserId = useAuthStore((st) => st.user?.id || st.user?.username || "me");
  const [sparks, setSparks] = useState(post.sparkCount ?? 0);
  const [sparked, setSparked] = useState(!!post.mySparked);
  const [showComments, setShowComments] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [pickerPos, setPickerPos] = useState({ x: 0, y: 0 });
  const [particles, setParticles] = useState<
    { id: number; angle: number; speed: number }[]
  >([]);

  // Real comments — saved on the server, seen by every member.
  const [comments, setComments] = useState<worldPostsApi.WorldComment[] | null>(null);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentCount, setCommentCount] = useState(post.commentCount ?? 0);
  const [sendingComment, setSendingComment] = useState(false);
  const canModerate = isAdmin || userRole === "moderator";
  // Round 9 (WLD-I08): press and hold a post for Report, Share or Save.
  const holdTimer = useRef<number | null>(null);
  const startHold = (e: React.PointerEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest("button, a, input, textarea, select")) return;
    holdTimer.current = window.setTimeout(() => setShowDropdown(true), 550);
  };
  const cancelHold = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  useEffect(() => {
    if (!showComments || comments) return;
    let alive = true;
    worldPostsApi
      .listWorldComments(post.worldId, post.id)
      .then(async (list) => {
        if (!alive) return;
        setComments(list);
        setCommentCount(list.length);
      })
      .catch((err) => alive && setCommentsError(err?.message || "Couldn't load comments."));
    return () => { alive = false; };
  }, [showComments, comments, post.worldId, post.id]);

  const commentAuthor = (c: worldPostsApi.WorldComment) => {
    if (c.isMine) return { name: "You", initials: "ME", avatar: null as string | null };
    const a = c.author;
    const name = a?.displayName || (a?.username ? `@${a.username}` : "Member");
    return { name, initials: name.replace("@", "").slice(0, 2).toUpperCase(), avatar: a?.avatar ?? null };
  };

  const handleAddComment = async () => {
    const text = commentDraft.trim();
    if (!text || sendingComment) return;
    setSendingComment(true);
    setCommentsError(null);
    try {
      const c = await worldPostsApi.addWorldComment(post.worldId, post.id, text);
      setComments((prev) => [...(prev ?? []), c]);
      setCommentCount((n) => n + 1);
      setCommentDraft("");
    } catch (err: any) {
      setCommentsError(err?.message || "Couldn't post your comment.");
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await worldPostsApi.deleteWorldComment(post.worldId, post.id, commentId);
      setComments((prev) => (prev ?? []).filter((c) => c.id !== commentId));
      setCommentCount((n) => Math.max(0, n - 1));
    } catch (err: any) {
      setCommentsError(err?.message || "Couldn't delete the comment.");
    }
  };

  const isHot = sparks >= 10;
  const isVolcanic = sparks >= 50;

  // Real like ("spark") — tap again to undo. Saved on the server.
  const handleSpark = (e: React.MouseEvent | React.TouchEvent, onlyAdd = false) => {
    if (onlyAdd && sparked) return;
    const next = !sparked;
    setSparked(next);
    setSparks((n: number) => Math.max(0, n + (next ? 1 : -1)));
    if (next) {
      const burst = Array.from({ length: 8 }).map((_, i) => ({
        id: Date.now() + i,
        angle: i * 45 * (Math.PI / 180),
        speed: 20 + Math.random() * 20,
      }));
      setParticles(burst);
      setTimeout(() => setParticles([]), 400);
    }
    worldPostsApi
      .setWorldPostSpark(post.worldId, post.id, next)
      .then((r) => { setSparks(r.sparkCount); setSparked(r.mySparked); })
      .catch(() => { setSparked(!next); setSparks((n: number) => Math.max(0, n + (next ? -1 : 1))); });
  };

  const handleLongPress = (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPickerPos({ x: rect.left, y: rect.top - 60 });
    setShowPicker(true);
  };

  const levelLabels = {
    member: { label: "Member", color: COLORS.text.grey400 },
    explorer: { label: "Member", color: COLORS.text.grey400 },
  };

  const renderRoleBadge = (username: string, authorLevel?: string) => {
    if (authorLevel === "owner") {
      return (
        <span className="text-[10px] bg-premium-gold/10 text-premium-gold border border-premium-gold/30 px-1.5 py-0.5 rounded font-black tracking-wide flex items-center gap-1">
          👑 Owner
        </span>
      );
    }
    if (authorLevel === "admin") {
      return (
        <span className="text-[10px] bg-red-500/10 text-red-400 border border-red-500/30 px-1.5 py-0.5 rounded font-black tracking-wide flex items-center gap-1 shadow-[0_0_8px_rgba(239,68,68,0.25)]">
          👑 Admin
        </span>
      );
    }
    // If Moderator
    if (authorLevel === "moderator") {
      return (
        <span className="text-[10px] bg-neon-blue/10 text-neon-blue border border-neon-blue/30 px-1.5 py-0.5 rounded font-black tracking-wide flex items-center gap-1 shadow-[0_0_8px_rgba(0,240,255,0.25)]">
          🛡️ Mod
        </span>
      );
    }
    // Default
    const badge = levelLabels[authorLevel as keyof typeof levelLabels] || levelLabels.explorer;
    return (
      <span
        className="text-[10px] px-1.5 py-0.5 rounded-sm font-bold bg-white/5 border border-white/5"
        style={{ color: badge.color }}
      >
        {badge.label}
      </span>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-20px" }}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      className={`bg-[rgba(255,255,255,0.04)] rounded-2xl p-4 border border-[rgba(255,255,255,0.06)] relative flex flex-col gap-3 ${post.type === "achievement" ? "border-yellow-500/30" : ""}`}
      style={{
        borderLeft: `3px solid ${post.type === "achievement" ? COLORS.semantic.warning : colors[0]}`,
      }}
    >
      {/* Background flair for announcement / achievement */}
      {post.type === "announcement" && (
        <div
          className="absolute inset-0 bg-gradient-to-b from-transparent to-black/20 pointer-events-none rounded-2xl"
          style={{
            backgroundImage: `linear-gradient(to bottom, ${colors[0]}10, transparent)`,
          }}
        />
      )}
      {post.type === "achievement" && (
        <div className="absolute inset-0 bg-yellow-500/5 pointer-events-none rounded-2xl overflow-hidden">
          {/* Achievement Confetti Mock */}
          <motion.div
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 200, opacity: [0, 1, 0] }}
            transition={{ duration: 2, ease: "easeOut" }}
            className="absolute top-0 left-1/4 w-2 h-2 bg-yellow-400 rounded-sm rotate-45"
          />
          <motion.div
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 250, opacity: [0, 1, 0], rotate: 180 }}
            transition={{ duration: 2.5, ease: "easeOut", delay: 0.2 }}
            className="absolute top-0 right-1/3 w-3 h-1 bg-orange-400 rounded-sm"
          />
        </div>
      )}

      {/* Headers */}
      {post.pinned && post.type !== "announcement" && (
        <div className="flex items-center gap-2 mb-1 relative z-10">
          <span className="text-[10px] font-bold text-skrim-muted uppercase tracking-wider flex items-center gap-1">
            <span className="text-[12px]">📌</span> Pinned
          </span>
        </div>
      )}
      {post.type === "announcement" && (
        <div className="flex items-center justify-between mb-1 relative z-10">
          <div className="bg-skrim-surface-2 px-2 py-0.5 rounded border border-white/10 flex items-center gap-1.5 shadow-sm">
            <Megaphone className="w-3 h-3 text-red-500" />
            <span className="text-[10px] font-bold text-white uppercase tracking-wider">
              Announcement
            </span>
          </div>
          {post.pinned && (
            <span className="text-[10px] font-bold text-skrim-muted uppercase tracking-wider flex items-center gap-1">
              📌 Pinned
            </span>
          )}
        </div>
      )}
      {post.type === "achievement" && (
        <div className="flex items-center gap-2 mb-1 relative z-10">
          <span className="text-[11px] font-black text-yellow-500 uppercase tracking-widest flex items-center gap-1">
            <span className="text-sm border border-yellow-500/30 rounded px-1 bg-yellow-500/10">
              🏆
            </span>{" "}
            WORLD ACHIEVEMENT
          </span>
        </div>
      )}

      {/* Hot Indicator */}
      {isHot && (
        <motion.div
          animate={{ scale: [1, 1.05, 1], opacity: [0.8, 1, 0.8] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute top-4 right-4 bg-gradient-to-r from-red-500 to-orange-500 text-white text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full shadow-[0_0_10px_rgba(239,68,68,0.5)] z-10"
        >
          {isVolcanic ? "🌋 Volcanic" : "🔥 Hot"}
        </motion.div>
      )}

      {/* Author Row */}
      {post.type !== "achievement" && (
        <div className="flex items-center gap-3 relative z-10">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold shadow-sm"
            style={{ background: colors[0], color: "#fff" }}
          >
            {post.authorInitials}
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[14px] font-bold text-white leading-none">
                {post.author}
              </span>
              {post.authorPaid && (
                <span className="text-[10px] bg-gradient-to-r from-premium-gold/20 to-premium-gold-light/20 border border-premium-gold/50 rounded text-black px-1.5 py-0.5 shadow-[0_0_10px_rgba(212,175,55,0.2)]">
                  💎
                </span>
              )}
              {renderRoleBadge(post.author, post.authorLevel)}
              {post.tag && (
                <span className="text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/30 px-1.5 py-0.5 rounded-full font-bold flex items-center gap-1">
                  🏷 {post.tag}
                </span>
              )}
            </div>
            <span className="text-[11px] text-skrim-muted mt-0.5">
              {post.time}
            </span>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="relative z-10 mt-1">
        {post.type === "achievement" ? (
          <div className="flex flex-col items-center justify-center p-4 text-center">
            <div className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-bold bg-gradient-to-br from-yellow-400 to-yellow-600 mb-4 shadow-[0_0_20px_rgba(250,204,21,0.4)] border-2 border-skrim-surface-2 text-black">
              {post.authorInitials}
            </div>
            <p className="text-[16px] text-white/90 leading-snug">
              <strong className="text-white">{post.subject}</strong> just became
              a <strong className="text-yellow-400">{post.achievement}</strong> in this
              World! 🎉
            </p>
          </div>
        ) : post.type === "poll" ? (
          <div className="flex flex-col gap-3">
            <p className="text-[15px] text-white/90 whitespace-pre-wrap">
              {post.question}
            </p>
            <div className="flex flex-col gap-2">
              {post.options?.map((opt) => {
                const totalVotes = post.totalVotes || 0;
                const percent = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                const maxVotes = Math.max(...(post.options?.map((o) => o.votes) || [0]));
                const isWinner = opt.votes > 0 && maxVotes === opt.votes;
                const isSelected = post.votedId === opt.id;
                const hasVoted = !!post.votedId;

                return (
                  <button
                    key={opt.id}
                    onClick={() => {
                      if (isSelected) return; // already this option — no-op
                      onVote(post.id, opt.id);
                    }}
                    className={`relative h-10 w-full rounded-lg overflow-hidden border flex items-center px-3 transition-colors ${
                      hasVoted
                        ? "bg-black/20 border-white/5"
                        : "bg-transparent border-white/10 hover:bg-white/5"
                    }`}
                  >
                    {/* Progress Bar (shows after vote) */}
                    {hasVoted && (
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${percent}%` }}
                        transition={{ duration: 0.6, ease: "easeOut" }}
                        className="absolute top-0 bottom-0 left-0 bg-white/10"
                        style={
                          isSelected
                            ? {
                                background: `linear-gradient(to right, ${colors[0]}40, ${colors[1]}60)`,
                              }
                            : {}
                        }
                      />
                    )}

                    <div className="relative z-10 w-full flex justify-between items-center text-[13px] font-bold">
                      <span className="flex items-center gap-2">
                        {hasVoted && isSelected && (
                          <Check className="w-3.5 h-3.5 text-white" />
                        )}
                        <span
                          className={
                            hasVoted
                              ? isSelected
                                ? "text-white"
                                : "text-white/60"
                              : "text-white/90"
                          }
                        >
                          {opt.text}
                        </span>
                      </span>
                      {hasVoted && (
                        <span
                          className={isWinner ? "text-white" : "text-white/50"}
                        >
                          {percent}%
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="text-[11px] text-skrim-muted flex items-center gap-1.5 mt-1">
              <span>{post.totalVotes || 0} votes</span>
              {post.votedId && <span className="text-white/40">· tap another option to change your vote</span>}
            </div>
          </div>
        ) : post.type === "event" ? (
          <EventCard post={post} colors={colors} onRsvpChange={onRsvpChange} />
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-[15px] text-white/90 whitespace-pre-wrap leading-relaxed line-clamp-3">
              {post.content}
            </p>
            {(post.content?.length || 0) > 200 && (
              <button
                className="min-h-11 text-[12px] font-bold text-left hover:underline w-max"
                style={{ color: colors[0] }}
              >
                Read more
              </button>
            )}
          </div>
        )}

        {/* Media Attachments */}
        {post.imageUrl && (
          <div className="mt-3 rounded-xl overflow-hidden border border-white/10 bg-black/30">
            <img
              src={post.imageUrl || undefined}
              alt="Post Attachment"
              referrerPolicy="no-referrer"
              className="w-full h-auto max-h-[420px] object-cover hover:scale-[1.01] transition-transform duration-300"
            />
          </div>
        )}
        {post.videoUrl && (
          <div className="mt-3 rounded-xl overflow-hidden border border-white/10 bg-black/30">
            <video
              src={post.videoUrl || undefined}
              controls
              className="w-full h-auto max-h-[420px] object-contain"
            />
          </div>
        )}
      </div>

      <div className="h-px w-full bg-[rgba(255,255,255,0.06)] mt-2 relative z-10" />

      {/* Action Row */}
      <div className="flex items-center justify-between relative z-10">
        <div className="flex items-center gap-1">
          <div className="relative">
            {/* Action Particles */}
            <AnimatePresence>
              {particles.length > 0 && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none w-1 h-1 z-0">
                  {particles.map((p) => (
                    <motion.div
                      key={p.id}
                      initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                      animate={{
                        x: Math.cos(p.angle) * p.speed,
                        y: Math.sin(p.angle) * p.speed,
                        opacity: 0,
                        scale: 0.2,
                      }}
                      transition={{ duration: 0.4, ease: "easeOut" }}
                      className="absolute w-1.5 h-1.5 rounded-full"
                      style={{ background: colors[0], filter: "blur(0.5px)" }}
                    />
                  ))}
                </div>
              )}
            </AnimatePresence>

            <button
              onClick={(e) => handleSpark(e)}
              aria-label={sparked ? "Remove spark" : "Spark this post"}
              onContextMenu={handleLongPress}
              onTouchStart={(e) => {
                const timer = setTimeout(() => handleLongPress(e), 500);
                (e.currentTarget as any).dataset.timer = timer.toString();
              }}
              onTouchEnd={(e) => {
                const timer = (e.currentTarget as any).dataset.timer;
                if (timer) clearTimeout(parseInt(timer));
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-colors relative z-10 ${
                sparked
                  ? "bg-skrim-surface-2 border border-white/5"
                  : "hover:bg-white/5"
              }`}
            >
              <Zap
                className={`w-4 h-4 transition-colors ${sparked ? "" : "text-skrim-muted"}`}
                style={sparked ? { color: colors[0], fill: colors[0] } : {}}
              />
              <span
                className={`text-[12px] font-bold ${sparked ? "text-white" : "text-skrim-muted"}`}
              >
                {sparks}
              </span>
            </button>
          </div>

          <button
            onClick={() => setShowComments(!showComments)}
            aria-label="Comments"
            className="min-h-11 flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-white/5 transition-colors"
          >
            <MessageSquare className="w-4 h-4 text-skrim-muted" />
            <span className="text-[12px] font-bold text-skrim-muted">
              {commentCount}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1 relative">
          <button
            onClick={() => onShare(post)}
            aria-label="Share post"
            className="min-h-11 p-2 rounded-full hover:bg-white/5 text-skrim-muted hover:text-white transition-colors min-w-11 inline-flex items-center justify-center"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowDropdown(!showDropdown)}
            aria-label="Post options"
            className={`p-2 rounded-full transition-colors ${showDropdown ? "bg-white/10 text-white" : "hover:bg-white/5 text-skrim-muted"}`}
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {showDropdown && (
            <>
              <div
                className="fixed inset-0 z-30 bg-transparent"
                onClick={() => setShowDropdown(false)}
              />
              <div className="absolute right-0 bottom-full mb-2 bg-skrim-surface-2 border border-white/10 rounded-xl py-1.5 shadow-2xl z-40 min-w-[180px] flex flex-col">
                <button
                  onClick={() => { onShare(post); setShowDropdown(false); }}
                  className="min-h-11 px-3 py-2 text-left hover:bg-white/5 text-white font-bold text-xs flex items-center gap-2"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share
                </button>
                <button
                  onClick={() => { onCopyLink?.(post.id); setShowDropdown(false); }}
                  className="min-h-11 px-3 py-2 text-left hover:bg-white/5 text-white font-bold text-xs flex items-center gap-2"
                >
                  <Link2 className="w-3.5 h-3.5" /> Copy link
                </button>
                <button
                  onClick={() => { onToggleSave?.(post.id); setShowDropdown(false); }}
                  className="min-h-11 px-3 py-2 text-left hover:bg-white/5 text-white font-bold text-xs flex items-center gap-2"
                >
                  <Bookmark className="w-3.5 h-3.5" /> {saved ? "Remove from Saved" : "Save on this phone"}
                </button>
                {post.author !== "You" && (
                  <button
                    onClick={() => { onReport?.(post.id); setShowDropdown(false); }}
                    className="min-h-11 px-3 py-2 text-left hover:bg-white/5 text-amber-300 font-bold text-xs flex items-center gap-2"
                  >
                    <Flag className="w-3.5 h-3.5" /> Report
                  </button>
                )}
                {(isAdmin || userRole === "moderator" || post.author === "You") && (
                  <button
                    onClick={() => {
                      onDelete?.(post.id);
                      setShowDropdown(false);
                    }}
                    className="min-h-11 px-3 py-2 text-left hover:bg-white/5 text-skrim-error font-bold text-xs flex items-center gap-2 transition-all"
                  >
                    <span>🗑</span> {post.type === "announcement" ? "Remove Announcement" : "Delete Post"}
                  </button>
                )}
                <button
                  onClick={() => setShowDropdown(false)}
                  className="min-h-11 px-3 py-2 text-left hover:bg-white/5 text-white/50 font-bold text-[11px] border-t border-white/5 transition-all mt-1"
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Reaction Picker Overlay */}
      <AnimatePresence>
        {showPicker && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-transparent"
              onClick={() => setShowPicker(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.9 }}
              style={{
                position: "fixed",
                left: Math.max(16, pickerPos.x - 50),
                top: pickerPos.y,
              }}
              className="z-50 bg-skrim-surface-2 border border-white/10 rounded-2xl p-2 shadow-2xl flex items-center gap-1 backdrop-blur-xl"
            >
              {REACTIONS.map((r, i) => (
                <button
                  key={r.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSpark(e as any, true);
                    setShowPicker(false);
                  }}
                  className="w-10 h-10 rounded-xl hover:bg-white/10 flex flex-col items-center justify-center gap-0.5 transition-all hover:scale-110 group relative"
                >
                  <div
                    className="absolute inset-0 bg-white/0 group-hover:bg-white/5 rounded-xl transition-colors"
                    style={{
                      background: `radial-gradient(circle, ${colors[0]}40 0%, transparent 70%)`,
                    }}
                  />
                  <span className="text-xl relative z-10">{r.icon}</span>
                  <span className="text-[8px] font-bold text-skrim-muted group-hover:text-white uppercase relative z-10">
                    {r.label}
                  </span>
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Comments Section */}
      <AnimatePresence>
        {showComments && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mt-2 relative z-10"
          >
            <div className="bg-skrim-surface-3 rounded-xl border border-white/5 p-3 flex flex-col gap-4">
              {commentsError && <p className="text-[12px] text-red-400 text-center">{commentsError}</p>}
              {comments === null && !commentsError ? (
                <p className="text-[12px] text-skrim-muted text-center py-2">Loading comments…</p>
              ) : (comments ?? []).length === 0 ? (
                <p className="text-[12px] text-skrim-muted text-center py-2">
                  No comments yet — be the first to say something.
                </p>
              ) : (
                (comments ?? []).map((c) => {
                  const who = commentAuthor(c);
                  return (
                    <div key={c.id} className="flex gap-3" data-testid="world-comment">
                      {who.avatar ? (
                        <img src={who.avatar} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-[#202030] flex shrink-0 items-center justify-center text-[10px] font-bold text-white shadow-sm">
                          {who.initials}
                        </div>
                      )}
                      <div className="flex flex-col gap-1 w-full min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[12px] font-bold text-white truncate">{who.name}</span>
                          <span className="text-[10px] text-skrim-muted">{formatRelativeTime(c.createdAt)}</span>
                          {(c.isMine || canModerate) && (
                            <button
                              onClick={() => handleDeleteComment(c.id)}
                              className="min-h-11 ml-auto text-[10px] font-bold text-skrim-muted hover:text-red-400"
                              aria-label="Delete comment"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                        <p className="text-[13px] text-white/90 leading-tight break-words">{c.text}</p>
                      </div>
                    </div>
                  );
                })
              )}

              <div className="h-px w-full bg-white/5 my-1" />

              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-skrim-surface-2 flex shrink-0 items-center justify-center text-[10px] font-bold text-white border border-white/5">
                  ME
                </div>
                <div className="flex-1 bg-skrim-surface-2 rounded-full h-10 border border-white/5 flex items-center px-3 gap-2 focus-within:border-white/20 transition-colors">
                  <input
                    type="text"
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value.substring(0, 1000))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddComment();
                      }
                    }}
                    placeholder="Add a comment..."
                    className="bg-transparent flex-1 text-[13px] text-white outline-none placeholder:text-skrim-muted"
                  />
                  <button
                    onClick={handleAddComment}
                    aria-label="Send comment"
                    disabled={!commentDraft.trim() || sendingComment}
                    className={`transition-colors ${commentDraft.trim() ? "text-white" : "text-skrim-muted"}`}
                    style={commentDraft.trim() ? { color: colors[0] } : {}}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function EventCard({ post, colors, onRsvpChange }: { post: UIPost; colors: string[]; onRsvpChange: (postId: string, going: boolean) => void }) {
  const [submitting, setSubmitting] = useState(false);
  const rsvpd = !!post.rsvpd;
  const attendeeCount = post.attendeeCount ?? 0;

  const handleRsvp = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onRsvpChange(post.id, !rsvpd);
    } finally {
      setSubmitting(false);
    }
  };

  // Medium round 7 (WLD-B03): an event with a time shows in the viewer's own time zone.
  const startsAt = post.eventStartsAt ? new Date(post.eventStartsAt) : null;
  const hasExactStart = !!startsAt && !Number.isNaN(startsAt.getTime());
  const formattedDate = hasExactStart
    ? startsAt!.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" })
    : post.eventDate ? formatEventDateUTC(post.eventDate) : "";
  const formattedTime = hasExactStart
    ? formatClock(startsAt!)
    : post.eventTime || "";

  return (
    <div className="flex flex-col gap-3">
      <div className="bg-skrim-surface-3 rounded-xl border border-white/10 overflow-hidden">
        <div
          className="h-2 w-full"
          style={{ background: `linear-gradient(to right, ${colors[0]}, ${colors[1]})` }}
        />
        <div className="p-4 flex flex-col gap-3">
          <h3 className="text-[16px] font-bold text-white">{post.eventTitle}</h3>
          <div className="flex flex-col gap-1.5 text-[13px] text-skrim-grey">
            {formattedDate && (
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>{formattedDate}{formattedTime ? ` · ${formattedTime}` : ""}{hasExactStart && formattedTime && timeZoneLabel(startsAt!) ? ` ${timeZoneLabel(startsAt!)}` : ""}</span>
              </div>
            )}
            {post.eventLocation && (
              <div className="flex items-center gap-2">
                <span className="text-base leading-none">📍</span>
                <span>{post.eventLocation}</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>{attendeeCount} {attendeeCount === 1 ? "person" : "people"} going</span>
            </div>
          </div>
          <button
            onClick={handleRsvp}
            disabled={submitting}
            className={`mt-1 w-full py-2.5 rounded-xl text-[13px] font-bold transition-all disabled:opacity-60 ${
              rsvpd
                ? "bg-white/5 border border-white/10 text-skrim-muted"
                : "text-white"
            }`}
            style={rsvpd ? {} : { background: `linear-gradient(to right, ${colors[0]}, ${colors[1]})` }}
          >
            {rsvpd ? "✓ I'm going · Tap to cancel" : "RSVP — I'm going!"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Composer({
  colors,
  worldName,
  worldId,
  isAdmin,
  userRole,
  channelMode,
  onClose,
  onSubmit,
  initialType,
}: {
  colors: string[];
  worldName: string;
  worldId?: string;
  isAdmin?: boolean;
  userRole?: "admin" | "moderator" | "member" | "explorer";
  channelMode?: string;
  onClose: () => void;
  onSubmit: (input: CreateWorldPostInput) => void | Promise<void>;
  initialType?: "text" | "poll" | "event" | "photo";
}) {
  // Round 9 (WLD-I04): pick up where you left off — one draft per World.
  const savedDraft = React.useMemo(() => (worldId ? loadWorldDraft(worldId) : null), [worldId]);
  const [content, setContent] = useState(savedDraft?.content ?? "");
  const [postType, setPostType] = useState<"text" | "poll" | "announcement" | "event">(() => {
    if (channelMode === "announcement") return "announcement";
    if (initialType === "poll" || initialType === "event") return initialType;
    if (initialType === "photo") return "text";
    return savedDraft && savedDraft.type !== "announcement" ? savedDraft.type : "text";
  });
  const [submitting, setSubmitting] = useState(false);

  // Poll State
  const [pollQ, setPollQ] = useState(savedDraft?.pollQ ?? "");
  const [pollOpts, setPollOpts] = useState(savedDraft?.pollOpts ?? ["", ""]);

  // Event State
  const [eventTitle, setEventTitle] = useState(savedDraft?.eventTitle ?? "");
  const [eventDate, setEventDate] = useState(savedDraft?.eventDate ?? "");
  const [eventTime, setEventTime] = useState(savedDraft?.eventTime ?? "");
  const [eventLocation, setEventLocation] = useState(savedDraft?.eventLocation ?? "");

  useEffect(() => {
    if (!worldId) return;
    saveWorldDraft(worldId, { type: postType, content, pollQ, pollOpts, eventTitle, eventDate, eventTime, eventLocation });
  }, [worldId, postType, content, pollQ, pollOpts, eventTitle, eventDate, eventTime, eventLocation]);
  // Round 9 (WLD-I05): quick time chips, in this phone's own time.
  const quickPicks = React.useMemo(() => eventQuickPicks(), []);
  const zoneLabel = React.useMemo(() => timeZoneLabel(), []);

  // Tag & Schedule State
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showTagSelector, setShowTagSelector] = useState(false);
  const [scheduledFor, setScheduledFor] = useState<string | null>(null);
  const [showSchedulePicker, setShowSchedulePicker] = useState(false);
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [scheduleTime, setScheduleTime] = useState("");

  // Media State
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedVideo, setAttachedVideo] = useState<string | null>(null);
  const [showImageSelector, setShowImageSelector] = useState(initialType === "photo" && !!isAdmin);
  const [showVideoSelector, setShowVideoSelector] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [videoUrlInput, setVideoUrlInput] = useState("");

  const imageInputRef = React.useRef<HTMLInputElement | null>(null);
  const videoInputRef = React.useRef<HTMLInputElement | null>(null);

  // Photos/videos are uploaded when you post, so every member can open
  // them (they used to be device-only data:/blob: links that broke for
  // everyone else). Until then we only keep a local preview.
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) { setMediaError("Photo is too big (max 15 MB)."); return; }
    setMediaError(null);
    setAttachedFile(file);
    setAttachedImage(URL.createObjectURL(file));
    setAttachedVideo(null);
    setShowImageSelector(false);
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) { setMediaError("Video is too big (max 100 MB)."); return; }
    setMediaError(null);
    setAttachedFile(file);
    setAttachedVideo(URL.createObjectURL(file));
    setAttachedImage(null);
    setShowVideoSelector(false);
  };

  const PREDEFINED_TAGS = ["General", "Gaming", "Meme", "Strategy", "LFT", "Questions"];

  const roleBadge =
    isAdmin ? { label: "Admin", color: colors[0] } :
    userRole === "moderator" ? { label: "Mod", color: "#A78BFA" } :
    userRole === "member" ? { label: "Member", color: "#34D399" } :
    { label: "Explorer", color: COLORS.text.grey400 };

  const canSubmit =
    postType === "poll"
      ? pollQ.trim().length > 0 && pollOpts.filter((o) => o.trim()).length >= 2
      : postType === "event"
      ? eventTitle.trim().length > 0 && eventDate.length > 0
      : content.trim().length > 0 || (isAdmin && (!!attachedImage || !!attachedVideo));

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return;

    // scheduledFor must be a real ISO instant (`z.string().datetime()`,
    // confirmed live) — the raw "YYYY-MM-DDTHH:MM" picker string 400s.
    const scheduledForIso = scheduledFor ? new Date(scheduledFor).toISOString() : undefined;

    let input: CreateWorldPostInput;
    let imageUrl: string | undefined;
    let videoUrl: string | undefined;
    if ((postType === "text" || postType === "announcement") && isAdmin && (attachedImage || attachedVideo)) {
      setMediaError(null);
      if (attachedFile) {
        try {
          setSubmitting(true);
          // Round 9 (WLD-I06): photos are made smaller before upload.
          const toUpload = attachedVideo ? attachedFile : await compressPhotoFile(attachedFile);
          const up = await uploadToS3(toUpload, "world-media", worldId, toUpload.name);
          if (attachedVideo) videoUrl = up.url; else imageUrl = up.url;
        } catch (err: any) {
          setSubmitting(false);
          setMediaError(err?.message || "Couldn't upload the file. Please try again.");
          return;
        }
      } else {
        const link = (attachedImage || attachedVideo) as string;
        if (!/^https:\/\//i.test(link)) { setMediaError("Links must start with https://"); return; }
        if (attachedVideo) videoUrl = link; else imageUrl = link;
      }
    }
    if (postType === "text" || postType === "announcement") {
      input = {
        type: postType,
        text: content.trim() || (videoUrl ? "🎬" : "📷"),
        imageUrl,
        videoUrl,
        tag: selectedTag || undefined,
        scheduledFor: scheduledForIso,
      };
    } else if (postType === "poll") {
      input = {
        type: "poll",
        question: pollQ.trim(),
        options: pollOpts.filter((o) => o.trim()).map((o) => o.trim()),
        scheduledFor: scheduledForIso,
      };
    } else {
      input = {
        type: "event",
        eventTitle: eventTitle.trim(),
        eventDate,
        eventTime: eventTime || undefined,
        // Medium round 7 (WLD-B03): the date and time are the creator's own local time.
        eventStartsAt: eventTime ? localEventStartIso(eventDate, eventTime) : undefined,
        eventLocation: eventLocation.trim() || undefined,
        scheduledFor: scheduledForIso,
      };
    }

    setSubmitting(true);
    try {
      await onSubmit(input);
      setAttachedFile(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[160] bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className="sheet-panel w-full fixed inset-x-0 bottom-0 z-[170] bg-skrim-surface-3 rounded-t-3xl border-t border-white/10 flex flex-col max-h-[90vh] pb-safe-bottom shadow-[0_-10px_40px_rgba(0,0,0,0.5)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/5 shrink-0">
          <button aria-label="Close"
            onClick={onClose}
            className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5 text-white/60" />
          </button>
          <h3 className="text-[12px] font-bold text-white uppercase tracking-widest">
            New World Post
          </h3>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit || submitting}
            className={`px-4 py-1.5 rounded-full text-[13px] font-bold transition-all ${
              canSubmit && !submitting ? "text-white" : "text-white/55 bg-white/5"
            }`}
            style={
              canSubmit && !submitting
                ? {
                    background: `linear-gradient(to right, ${colors[0]}, ${colors[1]})`,
                  }
                : {}
            }
          >
            {submitting ? "Posting…" : "Post →"}
          </button>
        </div>

        {/* User Context */}
        <div className="p-4 flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-full bg-[#202030] flex items-center justify-center text-[12px] font-bold text-white shadow-sm border border-white/5">
            ME
          </div>
          <div className="flex flex-col">
            <span className="text-[14px] text-white">
              Posting in <strong className="font-bold">{worldName}</strong>
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className="text-[10px] px-1.5 py-0.5 rounded-sm font-bold border"
                style={{ color: roleBadge.color, borderColor: `${roleBadge.color}40`, background: `${roleBadge.color}15` }}
              >
                {roleBadge.label}
              </span>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 flex flex-col gap-6 hide-scrollbar">
          {(postType === "text" || postType === "announcement") && (
            <div className="relative">
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value.substring(0, 500))}
                placeholder={
                  postType === "announcement"
                    ? "What's the announcement? 📣"
                    : `What do you want to share with this world?`
                }
                className="w-full bg-transparent text-[16px] text-white outline-none resize-none min-h-[150px] placeholder:text-skrim-muted"
                autoFocus
              />
              <div
                className={`absolute bottom-0 right-0 text-[10px] font-bold transition-colors ${content.length > 450 ? "text-skrim-error" : "text-skrim-muted"}`}
              >
                {content.length}/500
              </div>
            </div>
          )}

          {postType === "poll" && (
            <div className="flex flex-col gap-4 bg-skrim-surface-4 p-4 rounded-2xl border border-white/5">
              <div className="flex items-center gap-2 mb-2">
                <BarChart2 className="w-4 h-4" style={{ color: colors[0] }} />
                <h4 className="text-[12px] font-bold text-white uppercase tracking-wider">
                  Poll Builder
                </h4>
              </div>
              <input
                type="text"
                placeholder="Ask a question..."
                value={pollQ}
                onChange={(e) => setPollQ(e.target.value)}
                className="bg-skrim-surface-2 border border-white/10 rounded-xl px-4 py-3 text-[14px] text-white outline-none w-full focus:border-white/20 transition-colors"
              />
              <div className="flex flex-col gap-2">
                {pollOpts.map((opt, i) => (
                  <div key={i} className="flex items-center gap-2 group">
                    <div className="w-6 text-center text-skrim-muted text-[12px] font-bold">
                      {i + 1}.
                    </div>
                    <input
                      type="text"
                      placeholder={`Option ${i + 1}`}
                      value={opt}
                      onChange={(e) => {
                        const newOpts = [...pollOpts];
                        newOpts[i] = e.target.value;
                        setPollOpts(newOpts);
                      }}
                      className="bg-skrim-surface-2 border border-white/10 rounded-xl px-4 py-2.5 text-[14px] text-white outline-none flex-1 focus:border-white/20 transition-colors"
                    />
                    {pollOpts.length > 2 && (
                      <button aria-label="Close"
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setPollOpts(pollOpts.filter((_, idx) => idx !== i));
                        }}
                        className="min-h-11 p-2 text-skrim-muted hover:text-skrim-error transition-colors min-w-11 inline-flex items-center justify-center"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                {pollOpts.length < 4 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setPollOpts([...pollOpts, ""]);
                    }}
                    className="min-h-11 text-[12px] font-bold text-skrim-muted hover:text-white mt-1 py-2 w-max transition-colors"
                  >
                    + Add option (max 4)
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Event Form */}
          {postType === "event" && (
            <div className="flex flex-col gap-4 bg-skrim-surface-4 p-4 rounded-2xl border border-white/5">
              <div className="flex items-center gap-2 mb-1">
                <Calendar className="w-4 h-4" style={{ color: colors[0] }} />
                <h4 className="text-[12px] font-bold text-white uppercase tracking-wider">
                  Event Details
                </h4>
              </div>
              <input
                type="text"
                placeholder="Event title..."
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                className="bg-skrim-surface-2 border border-white/10 rounded-xl px-4 py-3 text-[14px] text-white outline-none w-full focus:border-white/20 transition-colors"
              />
              <div className="flex gap-2">
                <DatePicker
                  label="Event date"
                  value={eventDate}
                  onChange={(v) => setEventDate(v)}
                  className="flex-1 bg-skrim-surface-2 border border-white/10 rounded-xl px-3 py-2.5 text-[13px] text-white outline-none focus:border-white/20 transition-colors"
                />
                <TimePicker
                  label="Event time"
                  placeholder="Time"
                  value={eventTime}
                  onChange={(v) => setEventTime(v)}
                  className="w-[124px] bg-skrim-surface-2 border border-white/10 rounded-xl px-3 py-2.5 text-[13px] text-white outline-none focus:border-white/20 transition-colors"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {quickPicks.map((qp) => (
                  <button
                    key={qp.id}
                    type="button"
                    onClick={() => { setEventDate(qp.date); setEventTime(qp.time); }}
                    className={`min-h-9 px-3 rounded-full border text-[12px] font-bold ${eventDate === qp.date && eventTime === qp.time ? "bg-white/15 border-white/30 text-white" : "bg-skrim-surface-2 border-white/10 text-white/70"}`}
                  >
                    {qp.label}
                  </button>
                ))}
                {zoneLabel && <span className="text-[11px] text-skrim-muted">Times are in your time ({zoneLabel})</span>}
              </div>
              <input
                type="text"
                placeholder="Location (optional)..."
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
                className="bg-skrim-surface-2 border border-white/10 rounded-xl px-4 py-3 text-[14px] text-white outline-none w-full focus:border-white/20 transition-colors"
              />
              <div className="bg-skrim-surface-2 rounded-xl p-3 flex items-center gap-2">
                <Users className="w-4 h-4 text-skrim-muted" />
                <span className="text-[12px] text-skrim-muted">Members can RSVP after posting</span>
              </div>
            </div>
          )}

          {/* Post Type Selector */}
          <div>
            <h4 className="text-[10px] font-bold text-skrim-muted uppercase tracking-widest mb-2">
              Post Type
            </h4>
            <div className="flex gap-2 flex-wrap">
              {channelMode !== "announcement" && (
                <button
                  onClick={() => setPostType("text")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-bold transition-all ${postType === "text" ? "bg-white/10 border-white/20 text-white" : "bg-transparent border-white/5 text-skrim-muted hover:bg-white/5"}`}
                >
                  <MessageSquareText className="w-3.5 h-3.5" /> Text
                </button>
              )}
              {channelMode !== "announcement" && (
                <button
                  onClick={() => setPostType("poll")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-bold transition-all ${postType === "poll" ? "bg-white/10 border-white/20 text-white" : "bg-transparent border-white/5 text-skrim-muted hover:bg-white/5"}`}
                >
                  <BarChart2 className="w-3.5 h-3.5" /> Poll
                </button>
              )}
              {channelMode !== "announcement" && (
                <button
                  onClick={() => setPostType("event")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-bold transition-all ${postType === "event" ? "bg-white/10 border-white/20 text-white" : "bg-transparent border-white/5 text-skrim-muted hover:bg-white/5"}`}
                >
                  <Calendar className="w-3.5 h-3.5" /> Event
                </button>
              )}
              <button
                onClick={() => (isAdmin || userRole === "moderator") && setPostType("announcement")}
                disabled={!isAdmin && userRole !== "moderator"}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-bold transition-all ${
                  !isAdmin && userRole !== "moderator"
                    ? "bg-transparent border-white/5 text-skrim-muted/50 cursor-not-allowed"
                    : postType === "announcement"
                      ? "bg-white/10 border-white/20 text-white"
                      : "bg-transparent border-white/5 text-skrim-muted hover:bg-white/5"
                }`}
              >
                <Megaphone className="w-3.5 h-3.5" /> Announce
              </button>
            </div>
            <p className="text-[10px] text-skrim-muted mt-2">
              {isAdmin || userRole === "moderator"
                ? "Announcements are pinned to the top of the world."
                : "(Announce: admin & moderators only)"}
            </p>
          </div>

          {/* Active Status Chips (Dismissible Tags & Schedule) */}
          {(selectedTag || scheduledFor) && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5 mt-2">
              {selectedTag && (
                <div className="flex items-center gap-1.5 bg-purple-500/10 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all">
                  <span>🏷 {selectedTag}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setSelectedTag(null);
                    }}
                    className="min-h-11 hover:text-white transition-colors ml-1 font-bold text-xs"
                    title="Remove Tag"
                  >
                    ✕
                  </button>
                </div>
              )}
              {scheduledFor && (
                <div className="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all">
                  <span>📅 {new Date(scheduledFor).toLocaleDateString()} at {formatClock(new Date(scheduledFor))}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setScheduledFor(null);
                      setScheduleDate("");
                      setScheduleTime("");
                    }}
                    className="min-h-11 hover:text-white transition-colors ml-1 font-bold text-xs"
                    title="Cancel Schedule"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Attached Media Preview */}
          {mediaError && <p className="text-xs text-red-400 px-1" data-testid="composer-media-error">{mediaError}</p>}
          {(attachedImage || attachedVideo) && (
            <div className="relative bg-skrim-surface-4 border border-white/5 p-3 rounded-2xl flex flex-col gap-2 mt-2">
              <span className="text-[10px] font-bold text-skrim-muted uppercase tracking-wider block">Attached Media</span>
              <div className="relative rounded-xl overflow-hidden border border-white/10 bg-black/40">
                {attachedImage && (
                  <img
                    src={attachedImage || undefined}
                    alt="Attached preview"
                    className="w-full h-auto max-h-[180px] object-cover"
                    referrerPolicy="no-referrer"
                  />
                )}
                {attachedVideo && (
                  <video
                    src={attachedVideo || undefined}
                    controls
                    className="w-full h-auto max-h-[180px] object-contain"
                  />
                )}
                <button aria-label="Remove Media"
                  type="button"
                  onClick={() => {
                    setAttachedImage(null);
                    setAttachedVideo(null);
                    setAttachedFile(null);
                  }}
                  className="min-h-11 absolute top-2 right-2 bg-black/75 hover:bg-red-600/90 text-white rounded-full p-1.5 transition-all shadow-lg active:scale-95 min-w-11 inline-flex items-center justify-center"
                  title="Remove Media"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Active Selection Panels Drawer (Sits directly above toolbar, always visible when open) */}
        <AnimatePresence>
          {(showTagSelector || showSchedulePicker || showImageSelector || showVideoSelector) && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              className="px-4 py-3 shrink-0 max-h-[300px] overflow-y-auto border-t border-white/5 bg-[#12121A] flex flex-col gap-3 hide-scrollbar"
            >
              {/* Interactive Tag Selector */}
              {showTagSelector && (
                <div className="bg-skrim-surface-4 border border-white/5 p-3 rounded-xl flex flex-col gap-2">
                  <span className="text-[10px] font-bold text-skrim-muted uppercase tracking-wider block">Select Tag</span>
                  <div className="flex flex-wrap gap-1.5">
                    {PREDEFINED_TAGS.map((t) => (
                      <button
                        type="button"
                        key={t}
                        onClick={(e) => {
                          e.preventDefault();
                          setSelectedTag(t === selectedTag ? null : t);
                          setShowTagSelector(false);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border ${t === selectedTag ? "bg-purple-500/20 text-purple-200 border-purple-500/40" : "bg-white/5 text-white/70 border-transparent hover:bg-white/10"}`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Interactive Schedule Selector */}
              {showSchedulePicker && (
                <div className="bg-skrim-surface-4 border border-white/5 p-3 rounded-xl flex flex-col gap-2">
                  <span className="text-[10px] font-bold text-skrim-muted uppercase tracking-wider block">Set Scheduled Date & Time</span>
                  <div className="flex items-center gap-2">
                    <DatePicker
                      label="Post date"
                      min={(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })()}
                      value={scheduleDate}
                      onChange={(v) => setScheduleDate(v)}
                      className="bg-skrim-surface-2 text-white text-xs font-bold border border-white/10 rounded-xl px-3 py-2 outline-none focus:border-white/20 transition-all flex-1"
                    />
                    <TimePicker
                      label="Post time"
                      placeholder="Time"
                      value={scheduleTime}
                      onChange={(v) => setScheduleTime(v)}
                      className="bg-skrim-surface-2 text-white text-xs font-bold border border-white/10 rounded-xl px-3 py-2 outline-none focus:border-white/20 transition-all w-[124px]"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        if (scheduleDate) {
                          const when = `${scheduleDate}T${scheduleTime || "00:00"}`;
                          // Low round 5 (WLD-B04): a time that has already
                          // passed would post straight away, so say so.
                          if (new Date(when).getTime() <= Date.now()) {
                            setScheduleError("That time is in the past. Pick a later time.");
                            return;
                          }
                          setScheduledFor(when);
                        }
                        setScheduleError(null);
                        setShowSchedulePicker(false);
                      }}
                      className="min-h-11 px-3 py-2 rounded-xl bg-white/5 text-white text-xs hover:bg-white/10 font-bold transition-all"
                    >
                      Done
                    </button>
                  </div>
                  {scheduleError && <p role="alert" className="text-xs text-red-400">{scheduleError}</p>}
                </div>
              )}

              {/* Image Attachment Panel */}
              {showImageSelector && (
                <div className="bg-skrim-surface-4 border border-white/5 p-4 rounded-xl flex flex-col gap-3">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-skrim-muted uppercase tracking-wider block">Attach Image</span>
                    <button
                      type="button"
                      onClick={() => setShowImageSelector(false)}
                      className="min-h-11 text-skrim-muted hover:text-white text-xs font-bold"
                    >
                      ✕
                    </button>
                  </div>

                  {/* URL Paste */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Paste image URL (https://...)"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      className="bg-skrim-surface-2 text-white text-xs font-bold border border-white/10 rounded-xl px-3 py-2 outline-none focus:border-white/20 transition-all flex-1"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        if (imageUrlInput.trim()) {
                          setAttachedImage(imageUrlInput.trim());
                          setAttachedFile(null);
                          setAttachedVideo(null);
                          setImageUrlInput("");
                          setShowImageSelector(false);
                        }
                      }}
                      className="min-h-11 px-3 py-2 rounded-xl bg-purple-500/20 text-purple-200 border border-purple-500/30 text-xs hover:bg-purple-500/30 font-bold transition-all"
                    >
                      Attach
                    </button>
                  </div>

                  {/* File Upload via robust button/ref click */}
                  <div className="relative">
                    <input
                      type="file"
                      ref={imageInputRef}
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="w-full flex items-center justify-center gap-2 border border-dashed border-white/10 hover:border-white/20 hover:bg-white/5 rounded-xl py-3 px-4 text-xs font-bold text-white/80 cursor-pointer transition-all text-center"
                    >
                      <ImageIcon className="w-4 h-4 text-neon-blue" /> Upload Image File
                    </button>
                  </div>

                  {/* Sample Gallery */}
                  <div className="flex flex-col gap-1.5 mt-1">
                    <span className="text-[10px] font-bold text-skrim-muted uppercase tracking-widest">Or choose a sample image</span>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { url: "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=400&q=80", label: "Tournament" },
                        { url: "https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?auto=format&fit=crop&w=400&q=80", label: "Keyboard" },
                        { url: "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=400&q=80", label: "Setup" },
                        { url: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=400&q=80", label: "Gaming" }
                      ].map((img, i) => (
                        <button
                          type="button"
                          key={i}
                          onClick={() => {
                            setAttachedImage(img.url);
                            setAttachedVideo(null);
                            setShowImageSelector(false);
                          }}
                          className="relative h-12 rounded-lg overflow-hidden border border-white/10 hover:border-white/30 transition-all active:scale-95 group"
                          title={img.label}
                        >
                          <img src={img.url || undefined} alt={img.label} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <span className="text-[8px] font-black text-white tracking-wide uppercase px-1 bg-black/50 rounded">{img.label}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Video Attachment Panel */}
              {showVideoSelector && (
                <div className="bg-skrim-surface-4 border border-white/5 p-4 rounded-xl flex flex-col gap-3">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-skrim-muted uppercase tracking-wider block">Attach Video</span>
                    <button
                      type="button"
                      onClick={() => setShowVideoSelector(false)}
                      className="min-h-11 text-skrim-muted hover:text-white text-xs font-bold"
                    >
                      ✕
                    </button>
                  </div>

                  {/* URL Paste */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Paste direct MP4 video URL (https://...)"
                      value={videoUrlInput}
                      onChange={(e) => setVideoUrlInput(e.target.value)}
                      className="bg-skrim-surface-2 text-white text-xs font-bold border border-white/10 rounded-xl px-3 py-2 outline-none focus:border-white/20 transition-all flex-1"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        if (videoUrlInput.trim()) {
                          setAttachedVideo(videoUrlInput.trim());
                          setAttachedFile(null);
                          setAttachedImage(null);
                          setVideoUrlInput("");
                          setShowVideoSelector(false);
                        }
                      }}
                      className="min-h-11 px-3 py-2 rounded-xl bg-purple-500/20 text-purple-200 border border-purple-500/30 text-xs hover:bg-purple-500/30 font-bold transition-all"
                    >
                      Attach
                    </button>
                  </div>

                  {/* File Upload via robust button/ref click */}
                  <div className="relative">
                    <input
                      type="file"
                      ref={videoInputRef}
                      accept="video/*"
                      onChange={handleVideoUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => videoInputRef.current?.click()}
                      className="w-full flex items-center justify-center gap-2 border border-dashed border-white/10 hover:border-white/20 hover:bg-white/5 rounded-xl py-3 px-4 text-xs font-bold text-white/80 cursor-pointer transition-all text-center"
                    >
                      <VideoIcon className="w-4 h-4 text-neon-pink" /> Upload Video File
                    </button>
                  </div>

                  {/* Sample Gallery */}
                  <div className="flex flex-col gap-1.5 mt-1">
                    <span className="text-[10px] font-bold text-skrim-muted uppercase tracking-widest">Or choose a premium sample loop</span>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { url: "https://player.vimeo.com/external/371433846.sd.mp4?s=236da2f3c054273b1e2d1a337af9f16cfc9c7f1a&profile_id=139&oauth2_token_id=57447761", label: "Abstract Tech" },
                        { url: "https://player.vimeo.com/external/517616110.sd.mp4?s=d70bf03ee4054a01bc89a8fa0076a17b07df74b5&profile_id=165&oauth2_token_id=57447761", label: "Neon City" },
                        { url: "https://player.vimeo.com/external/459389137.sd.mp4?s=89e40fa39e6a84d4fa7522f671c6d3dfd71c4c96&profile_id=165&oauth2_token_id=57447761", label: "Retro Gaming" }
                      ].map((vid, i) => (
                        <button
                          type="button"
                          key={i}
                          onClick={() => {
                            setAttachedVideo(vid.url);
                            setAttachedImage(null);
                            setShowVideoSelector(false);
                          }}
                          className="min-h-11 bg-[#1C1C28] border border-white/5 hover:border-white/20 p-2 rounded-xl flex flex-col items-center justify-center text-center gap-1.5 transition-all hover:bg-white/5 active:scale-95 min-w-11"
                        >
                          <span className="text-xl">🎬</span>
                          <span className="text-[10px] font-extrabold text-white/80 uppercase tracking-wide leading-tight">{vid.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Toolbar */}
        <div className="p-3 border-t border-white/5 shrink-0 flex items-center justify-between bg-skrim-surface-3">
          <div className="flex items-center gap-2 text-skrim-muted flex-wrap">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setShowTagSelector(!showTagSelector);
                setShowSchedulePicker(false);
                setShowImageSelector(false);
                setShowVideoSelector(false);
              }}
              className={`p-2 transition-colors rounded-full flex items-center gap-1 ${showTagSelector ? "text-white bg-white/10" : "hover:text-white hover:bg-white/5"}`}
            >
              <span className="text-lg leading-none">🏷</span>{" "}
              <span className="text-[12px] font-bold">Tag</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setShowSchedulePicker(!showSchedulePicker);
                setShowTagSelector(false);
                setShowImageSelector(false);
                setShowVideoSelector(false);
              }}
              className={`p-2 transition-colors rounded-full flex items-center gap-1 ${showSchedulePicker ? "text-white bg-white/10" : "hover:text-white hover:bg-white/5"}`}
            >
              <span className="text-lg leading-none">📅</span>{" "}
              <span className="text-[12px] font-bold">Schedule</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setShowImageSelector(!showImageSelector);
                  setShowVideoSelector(false);
                  setShowTagSelector(false);
                  setShowSchedulePicker(false);
                }}
                className={`p-2 transition-colors rounded-full flex items-center gap-1 ${showImageSelector ? "text-white bg-white/10" : "hover:text-white hover:bg-white/5"}`}
              >
                <span className="text-lg leading-none">🖼</span>{" "}
                <span className="text-[12px] font-bold">Image</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setShowVideoSelector(!showVideoSelector);
                  setShowImageSelector(false);
                  setShowTagSelector(false);
                  setShowSchedulePicker(false);
                }}
                className={`p-2 transition-colors rounded-full flex items-center gap-1 ${showVideoSelector ? "text-white bg-white/10" : "hover:text-white hover:bg-white/5"}`}
              >
                <span className="text-lg leading-none">🎥</span>{" "}
                <span className="text-[12px] font-bold">Video</span>
              </button>
            )}
            <button
              type="button"
              className="min-h-11 p-2 hover:text-white transition-colors rounded-full hover:bg-white/5 flex items-center gap-1 min-w-11"
            >
              <span className="text-lg leading-none">🌍</span>{" "}
              <span className="text-[12px] font-bold">All</span>
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}
