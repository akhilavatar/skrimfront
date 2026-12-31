import { formatClock } from '../lib/timeFormat';
import { ComposerEmojiButton, LinkCard, PostingBar, PostInsightsSheet, SaveFolderSheet, PulseSearchSheet } from '../components/pulse/PulseRound6';
import { charCounter, PULSE_MAX_CHARS, firstHttpsUrl, insertAt, uploadErrorMessage, createUndoWindow, type UndoWindow, lastSaveFolder, rememberSaveFolder, folderList } from '../lib/pulse/round6';
import { getLinkPreview, listPulseDrafts, savePulseDraft, deletePulseDraft, draftExtras, mergeServerDrafts } from '../lib/pulse/pulseExtrasApi';
import type { PulseLinkPreview } from '../lib/pulseContentApi';
import { muteUser as muteUserReal, blockUser as blockUserReal } from '../lib/privacyApi';
import { SponsoredCard } from '../components/ads/SponsoredCard';
import { decorationsFromSpark, FRAME_3D_IDS, isFrame3D, type Frame3D as Frame3DId } from '../lib/sparkDecorations';
import { FRAME_3D_META, FrameEdge } from '../components/three/Frame3D';
import { COLORS } from '../constants/colors';
import { WelcomeCard } from '../components/WelcomeCard';
import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useSettingsStore } from '../store/settingsStore';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AvatarWithRing } from '../components/ui';
import { saveRecord, getAllRecords, deleteRecord, compressImage } from '../lib/services/mediaStorage';
import { uploadToS3 } from '../lib/services/s3Upload';
import { scanMediaBatch } from '../lib/services/contentModeration';
import { useModerationLogStore } from '../store/moderationLogStore';
import {
  Heart, MessageCircle, Bookmark, MoreHorizontal, Zap,
  SmilePlus, RefreshCw, X, Play, ChevronLeft, ChevronRight,
  Music, MapPin, Quote, Flame, Plus, Image as ImageIcon, Video, Send,
  Tag, Hash, Search, Check, Clock, Calendar, Trash2, FileEdit, BarChart3,
  Pause, Volume2, VolumeX, Users, Lock,
  BookOpen, Bold, Italic, Heading1, Heading2, List,
  Handshake, Scissors, TrendingUp,
} from 'lucide-react';
import { likePost } from '../lib/mock/mockServices';
import { useSignalStore } from '../store/signalStore';
import { getPostModerationSettings, savePostModerationSettings } from '../lib/mock/mockSocialGraph';
// Real Privacy & Safety backend — username sets for this screen's existing
// local (mock/synthetic-content) mute/block feed filter. Real content is
// already excluded server-side for a muted/blocked author (contentRegistry.ts's
// general/unfiltered GET /posts) — this is just this pre-existing local
// filter now reading from the real lists instead of a local mock array.
import { getMutedUsernames, getBlockedUsernames } from '../lib/privacyApi';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { getLocalAccountId, accountScopedKey } from '../lib/localAccountScope';
import { saveFeedSnapshot, readFeedSnapshot } from '../lib/feedSnapshot';
import { useHiddenWords, matchedHiddenWord } from '../lib/hiddenWordsLocal';
import { createPost as createPostReal, createSpark as createSparkReal, deleteSpark as deleteSparkReal, setReaction, removeReaction, listPosts, getPost, pulsePostViewToLegacyShape, PulseContentApiError, votePoll as votePollReal, listFeedReposts as listFeedRepostsReal, type ReactionType } from '../lib/pulseContentApi';
import { resolvePulseAuthorDisplay, deletePost as deletePostReal, listMyScheduledPosts, reschedulePost } from '../lib/pulseContentApi';
import { getFollowing, getFollowers } from '../lib/userProfileApi';
import { ContentViewTracker } from '../components/ContentViewTracker';

interface PollState {
  voterIds: Record<string, number>;
  votesByOption: number[];
}

async function getPollState(postId: string, options: string[]): Promise<PollState> {
  const key = `poll_state_${postId}`;
  const stored = localStorage.getItem(key);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch (_) {}
  }
  const votesByOption = (options || []).map(() => 0);
  const poll = { voterIds: {}, votesByOption };
  localStorage.setItem(key, JSON.stringify(poll));
  return poll;
}

async function castVote(postId: string, options: string[], voterId: string, optionIndex: number): Promise<PollState> {
  const key = `poll_state_${postId}`;
  const poll = await getPollState(postId, options);
  
  const previousVote = poll.voterIds[voterId];
  if (previousVote !== undefined) {
    poll.votesByOption[previousVote] = Math.max(0, poll.votesByOption[previousVote] - 1);
  }
  
  poll.voterIds[voterId] = optionIndex;
  poll.votesByOption[optionIndex] = (poll.votesByOption[optionIndex] || 0) + 1;
  
  localStorage.setItem(key, JSON.stringify(poll));
  
  window.dispatchEvent(new Event('skrimchat_poll_updated'));
  return poll;
}
import { motion, AnimatePresence } from 'motion/react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { SKRIM_REACTIONS, reactionInfo } from '../lib/mock/mockData';
import { BadgeRow } from '../components/BadgeComponents';
import { ReactionRow } from '../components/ReactionRow';
import { triggerReactionAnimation } from '../lib/animations/reactionAnimations';
import { PulseCommentsSheet, PulseReshareSheet, PulseSendSheet } from '../components/PulseSheets';
import { getPostCommentCountLocal } from '../lib/mock/pulseComments';
import { generateMockStatsForBadge } from '../lib/mock/mockBadges';
import { incrementStat } from '../lib/mock/achievementEngine';
import { getSparks } from '../lib/mock/mockServices';
import { hideItem, listHiddenIds } from '../lib/repostsApi';
import { assembleFeed, getDefaultMood, MOODS, SPARK_MOODS, ALL_MOODS, postMatchesMood, MOCK_USERS, VELOCITY_MAP, generateSinglePost, calculateSkrimScore, getVibeTemperature, resolveMyUserId } from '../lib/mock/skrimAlgorithm';
import { takePendingPostFile } from '../lib/postHandoff';
import { SparkRow } from '../components/SparkRow';
import { SparkViewer } from '../components/SparkViewer';
import { SparkCreator } from '../components/SparkCreator';
import { StoryBehindSheet } from '../components/StoryBehindSheet';
import { CaptionWithHashtags } from '../components/CaptionWithHashtags';
import { useSavedStore } from '../store/savedStore';
import { friendlyError, isNetworkError } from '../lib/friendlyError';
import { MusicPicker } from '../components/MusicPicker';
import { LongformBody } from '../components/LongformBody';
import { LONGFORM_MIN_BODY_LENGTH, LONGFORM_TITLE_MAX_LENGTH, getLongformExcerpt, estimateReadTimeMinutes } from '../lib/longformFormat';
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';
import { StealthAvatar } from '../components/StealthAvatar';
import { useHideBottomTabs } from '../store/bottomTabsStore';
import { DateTimePicker } from '../components/ui/SkrimDatePicker';
import { PostMoreButton, PostMoreContext, PostOptionsSheet } from '../components/PostOptionsSheet';
import { deletePulsePostEverywhere, editPulsePostEverywhere, pulsePostIds, serverIdOf } from '../lib/pulsePostActions';
import { reportContent } from '../lib/pulseContentApi';
import { ensureUploadedMusic } from '../lib/musicUpload';
import { useFeedPlayback, claimFeedPlayback } from '../lib/feedPlayback';
import { ReactButton, ReactionSummary, reactionTotal } from '../components/PostReactions';
import { SkrimFrame, FrameBackdrop, useMediaShape } from '../components/SkrimFrame';
import { MoodBar } from '../components/MoodBar';
import { moodInfo } from '../lib/moods';
import { ArticleEditor, ArticleEditorStyles, ARTICLE_THEMES, coverBackground, readArticleProgress, saveArticleProgress, themeOf, type ArticleEditorHandle, type FormatState } from '../components/ArticleKit';
import { BookSheet, BookPicker } from '../components/BookSheet';
import { getBook as getBookApi, removeChapter as removeChapterApi, type Book } from '../lib/booksApi';
import { NEXT_CHAPTER_EVENT, takeNextChapterRequest, loadArticleDraft, saveArticleDraft, clearArticleDraft, draftSavedWords } from '../lib/books/round11';

function fmt(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000)     return (n / 1_000).toFixed(1) + 'K';
  return String(n);
}

// Resolves raw @handles (from caption text and/or photo tags) against
// MOCK_USERS so a mention signal can carry a real display name and
// avatar. Dedupes by handle and drops the poster's own handle so posting
// with your own @handle in the caption doesn't notify yourself.
function resolveMentionedUsers(
  rawHandles: string[],
  currentUserHandle?: string
): { user: string; handle: string; avatar: string }[] {
  const selfHandle = (currentUserHandle || '').replace('@', '').toLowerCase();
  const seen = new Set<string>();
  const resolved: { user: string; handle: string; avatar: string }[] = [];

  rawHandles.forEach((raw) => {
    const clean = raw.replace('@', '').toLowerCase();
    if (!clean || clean === selfHandle || seen.has(clean)) return;
    seen.add(clean);

    const match = MOCK_USERS.find(
      (u) => u.handle.replace('@', '').toLowerCase() === clean
    );
    resolved.push({
      user: match?.user || raw.replace('@', ''),
      handle: match?.handle || `@${clean}`,
      avatar: match?.avatar || DEFAULT_AVATAR,
    });
  });

  return resolved;
}

// ─── Reposts from the server ──────────────────────────────────────
// Reposts (plain and quote) by you and the people you follow, shaped like
// the RepostCard wrapper. Returns null if the server can't be reached, so
// the caller can fall back to this device's own recent reposts.
async function loadFeedReposts(myUserId: string): Promise<any[] | null> {
  try {
    const items = await listFeedRepostsReal({ limit: 30 });
    return items.map(({ repost, post }) => {
      const by = resolvePulseAuthorDisplay(repost.reposterUserId, myUserId);
      const original = pulsePostViewToLegacyShape(post, myUserId);
      const at = new Date(repost.createdAt).getTime();
      return {
        id: `repost_${repost.id}`,
        serverRepostId: repost.id,
        type: 'repost',
        repostedBy: { user: by.displayName, handle: by.handle, avatar: by.avatar, userId: repost.reposterUserId },
        quoteText: repost.quoteText || null,
        originalPost: original,
        time: formatRelativeTimeShort(at),
        createdAt: at,
        likes: 0, comments: 0, shares: 0,
        isLiked: false, isSaved: false,
        mood: original.mood || 'vibes',
      };
    });
  } catch (e) {
    console.warn('Could not load reposts from the server; showing this device\'s own.', e);
    return null;
  }
}

function formatRelativeTimeShort(ms: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

// ─── Server truth for real posts ──────────────────────────────────
// A real post (one with serverPostId) shows exactly what the server says:
// your reaction, the reaction / comment counts, whether you saved it.
// (Bug fix Nov 2026: these used to be overwritten by copies saved on this
// device, so a new phone forgot your reactions and a post you'd reacted to
// stopped showing other people's reactions.) Device copies are only used
// for old posts that never reached the server.
async function loadServerSavedIds(): Promise<Set<string>> {
  try {
    await useSavedStore.getState().hydrate();
  } catch { /* offline: fall back below */ }
  return new Set(useSavedStore.getState().savedPosts || []);
}

// Low round 6 (PUL-B31): posts this account hid, from the server, so a hidden
// post (and any repost of it) stays hidden after a reload and on every device.
let serverHiddenPostIds = new Set<string>();
async function refreshServerHiddenIds(): Promise<void> {
  try { serverHiddenPostIds = new Set(await listHiddenIds('pulse_post')); } catch { /* offline: keep the last list */ }
}
function isHiddenPost(p: any, deletedIds: string[]): boolean {
  if (!p) return false;
  const ids = [p.id, p.serverPostId, p.type === 'repost' ? p.originalPost?.id : null, p.type === 'repost' ? p.originalPost?.serverPostId : null].filter(Boolean);
  return ids.some((id: string) => deletedIds.includes(id) || serverHiddenPostIds.has(id));
}

/** Low round 6 (PUL-B14): "with @a, @b" names open each person's profile. */
function TaggedNames({ users }: { users: any[] }) {
  const navigate = useNavigate();
  return (
    <>
      {users.map((u: any, i: number) => {
        const handle = String(u.handle || '').replace(/^@/, '');
        const label = u.handle || u.user;
        return (
          <React.Fragment key={u.userId || handle || i}>
            {i > 0 && ', '}
            {handle ? (
              <button type="button" onClick={(e) => { e.stopPropagation(); navigate(`/profile/${handle}`); }} className="hover:underline focus-visible:underline">{label}</button>
            ) : label}
          </React.Fragment>
        );
      })}
    </>
  );
}

/** Low round 6 (PUL-B36): the server's repost count when it sent one, else this device's share count. */
function repostCountOf(post: any): number {
  return typeof post?.reposts === 'number' ? post.reposts : (post?.shares || 0);
}

function withServerTruth(p: any, local: {
  savedIds: Set<string>; savedList: string[]; likedList: string[]; likeCounts: Record<string, number>;
  shareCounts: Record<string, number>; myReactions: Record<string, string>; reactionCounts: Record<string, Record<string, number>>;
}): any {
  if (p && p.serverPostId) {
    return {
      ...p,
      isSaved: local.savedIds.has(p.serverPostId) || local.savedIds.has(p.id),
      shares: local.shareCounts[p.id] ?? p.shares,
    };
  }
  return {
    ...p,
    isSaved: local.savedList.includes(p.id),
    isLiked: local.likedList.includes(p.id),
    likes: local.likeCounts[p.id] ?? p.likes,
    comments: getPostCommentCountLocal(p.id, p.comments),
    shares: local.shareCounts[p.id] ?? p.shares,
    reactions: local.reactionCounts[p.id] ?? p.reactions,
    myReactionId: local.myReactions[p.id] || null,
  };
}

// @mentions and tags are notified by the server when a post goes live
// (pulsePostsService.notifyMentionsForPost) — nothing to do on this device.

export function safeUserString(user: any): string {
  if (!user) return 'User';
  if (typeof user === 'object') {
    return user.name || user.username || user.user || 'User';
  }
  return String(user);
}

export function safeHandleString(handle: any, userObj?: any): string {
  if (handle && typeof handle === 'string') return handle;
  if (userObj && typeof userObj === 'object') {
    const candidate = userObj.username || userObj.handle || userObj.user;
    if (candidate && typeof candidate === 'string') {
      return candidate.startsWith('@') ? candidate : `@${candidate}`;
    }
  }
  return '@user';
}

/** True when this post was written by the signed-in person (PUL-B32). */
export function isMyPulsePost(post: any, currentUser: { id?: string; username?: string } | null | undefined): boolean {
  if (!post) return false;
  if (post.isOwn === true) return true;
  const myId = resolveMyUserId();
  if (post.authorUserId && (post.authorUserId === myId || post.authorUserId === currentUser?.id)) return true;
  const handle = String(post.handle || '').replace(/^@/, '');
  return !!currentUser?.username && handle === currentUser.username;
}

export function safeAvatarString(avatar: any, userObj?: any): string {
  if (avatar && typeof avatar === 'string') return avatar;
  if (userObj && typeof userObj === 'object' && userObj.avatar && typeof userObj.avatar === 'string') {
    return userObj.avatar;
  }
  return DEFAULT_AVATAR;
}

// Looks up a post by id, checking inside repost wrappers too — comments
// and the share sheet both need the *real* post (likes/comments/caption),
// not the thin repost record that just points at it.
function findPostById(posts: any[], id: string | null): any {
  if (!id) return null;
  for (const p of posts) {
    if (p.id === id) return p;
    if (p.type === 'repost' && p.originalPost?.id === id) return p.originalPost;
  }
  return null;
}

function LiveCounter({ count }: { count: number }) {
  return (
    <motion.span
      key={count}
      initial={{ y: 4, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="text-xs font-bold text-neon-purple whitespace-nowrap"
    >
      {fmt(count)}
    </motion.span>
  );
}

// ─── Text-only Tweet card ─────────────────────────────────────
// Supports an optional `bgColor` (hex string, set in the composer's color
// picker) for a solid-color background card — same shape as the classic
// "colored text post" pattern (Twitter/Threads-style). When bgColor isn't
// set (e.g. older posts created before this feature, or reposts of them),
// it falls back to the original deterministic gradient so nothing breaks.
function TextPost({ post, onLike, onComment, onShare, onSave, onReact, navigate, onPickerDown, onPickerUp, pickerPostId, triggerReaction, onMediaClick, isBackgroundMuted }: any) {
  const gradients = [
    'from-[#1a0030] to-[#0d001a]',
    'from-[#001a30] to-[#00060d]',
    'from-[#1a1a00] to-[#0d0d00]',
    'from-[#001a0d] to-[#000d06]',
    'from-[#1a000d] to-[#0d0006]',
  ];
  const gradient = gradients[post.id.charCodeAt(post.id.length - 1) % gradients.length];
  const hasCustomColor = !!post.bgColor;

  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const audioRef = useRef<HTMLAudioElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const hasMusic = !!post.music?.url;

  // Only the post that best fills the screen plays (see lib/feedPlayback).
  const isFeedActive = useFeedPlayback(containerRef, hasMusic);
  useEffect(() => {
    if (isFeedActive) {
      setIsPlaying(true);
      setMuted(false); // try with sound; falls back to silent if the browser blocks it
    } else {
      setIsPlaying(false);
    }
  }, [isFeedActive]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying && !isBackgroundMuted) {
      audio.muted = muted;
      audio.play().catch(err => {
        console.warn("Audio playback failed on TextPost, trying muted autoplay:", err);
        audio.muted = true;
        setMuted(true);
        audio.play().catch(e => {
          console.error("Muted audio playback failed on TextPost:", e);
        });
      });
    } else {
      audio.pause();
    }
  }, [isPlaying, muted, isBackgroundMuted]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = muted;
    }
  }, [muted]);

  // Synchronize audio starting point and custom trim duration loop
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !hasMusic || !post.music) return;

    const startSecs = (post.music.start_ms || 0) / 1000;
    const duration = post.music.duration_s || 15;
    const endSecs = startSecs + duration;

    // Set initial seek position
    audio.currentTime = startSecs;

    const handleTimeUpdate = () => {
      if (audio.currentTime >= endSecs || audio.currentTime < startSecs) {
        audio.currentTime = startSecs;
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [hasMusic, post.music?.url, post.music?.start_ms, post.music?.duration_s]);

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    // Tapping the song chip is a user action, so the browser allows the
    // song to start WITH sound here even when autoplay was blocked.
    if (muted || audio.paused) {
      claimFeedPlayback(containerRef.current);
      setMuted(false);
      setIsPlaying(true);
      audio.muted = false;
      audio.play().catch(err => { console.warn('Song could not play:', err); setMuted(true); });
    } else {
      setMuted(true);
      audio.muted = true;
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative mx-4 mb-6 rounded-3xl border border-white/8 overflow-hidden shadow-xl ${hasCustomColor ? '' : `bg-gradient-to-br ${gradient}`}`}
      style={hasCustomColor ? { backgroundColor: post.bgColor } : undefined}
    >
      {/* Reaction animations play on this layer (text/poll posts have no photo to draw on). */}
      <div id={`pulse-fx-${post.id}`} aria-hidden className="pointer-events-none absolute inset-0 z-20 rounded-[inherit]" />
      {hasMusic && (
        <audio
          ref={audioRef}
          src={post.music.url || null}
          muted={muted}
          playsInline
        />
      )}
      {/* User row */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate(`/profile/${safeHandleString(post.handle, post.user).replace('@', '')}`)}>
          <AvatarWithRing src={safeAvatarString(post.avatar, post.user)} size="sm" isStory={false} showOnlineDot username={safeHandleString(post.handle, post.user)} />
          <div>
            <div className="flex items-center gap-2">
              <span className={`font-bold text-sm ${hasCustomColor ? 'text-black/80' : 'text-white'}`}>{safeUserString(post.user)}</span>
            </div>
            <span className={`text-xs ${hasCustomColor ? 'text-black/50' : 'text-white/40'}`}>{safeHandleString(post.handle, post.user)} · {postTimeLabel(post)}</span>
          </div>
        </div>
        <PostMoreButton post={post} iconClassName={`w-5 h-5 ${hasCustomColor ? 'text-black/40' : 'text-white/30'}`} />
      </div>

      {/* Text body */}
      <div 
        className="px-4 pb-3 relative"
        onPointerDown={() => onPickerDown?.(post.id)}
        onPointerUp={onPickerUp}
        onPointerLeave={onPickerUp}
        onDoubleClick={() => onLike(post.id)}
      >
        {/* Reaction picker */}
        <AnimatePresence>
          {pickerPostId === post.id && (
            <motion.div
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0 }}
              className="absolute z-50 flex gap-2 bg-black/60 backdrop-blur-xl px-3 py-2 rounded-full border border-white/20 shadow-2xl left-1/2 -translate-x-1/2 top-full mt-2"
            >
              {SKRIM_REACTIONS.map(r => (
                <motion.div key={r.id} whileHover={{ scale: 1.4 }} className="px-1 cursor-pointer"
                  onClick={e => { e.stopPropagation(); triggerReaction(post.id, r); }}>
                  <span className="text-2xl">{r.emoji}</span>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <p className={`text-[15px] leading-relaxed font-medium ${hasCustomColor ? 'text-black' : 'text-white'}`}>
          {post.text && typeof post.text === 'string' ? post.text.split(' ').map((w: string, i: number) => (
            <React.Fragment key={`word_${i}`}>
              {w.startsWith('#') ? (
                <span
                  className="text-neon-blue font-semibold cursor-pointer hover:underline"
                  onClick={(e) => { e.stopPropagation(); navigate(`/hashtag/${encodeURIComponent(w)}`); }}
                >
                  {w}
                </span>
              ) : w.startsWith('@') ? (
                <span
                  className="text-neon-purple font-semibold cursor-pointer hover:underline"
                  onClick={(e) => { e.stopPropagation(); navigate(`/profile/${w.replace('@', '').replace(/[^\w]/g, '')}`); }}
                >
                  {w}
                </span>
              ) : (
                w
              )}
              {' '}
            </React.Fragment>
          )) : null}
        </p>
        {post.linkPreview && <div className="mt-3" onClick={(e) => e.stopPropagation()}><LinkCard preview={post.linkPreview} /></div>}
      </div>

      {/* Mood / music / tagged-people row */}
      <div className="px-4 pb-3 flex items-center gap-3 flex-wrap">
        {moodInfo(post.mood) && (
          <span className={`text-[10px] font-bold uppercase tracking-widest ${hasCustomColor ? 'text-black/40' : 'text-white/30'}`}>
            {moodInfo(post.mood)!.emoji} {moodInfo(post.mood)!.label}
          </span>
        )}
        {post.music && (
          <div 
            onClick={toggleMute}
            className={`flex items-center gap-2 px-2.5 py-1 rounded-full text-[10px] font-bold select-none cursor-pointer border ${hasCustomColor ? 'text-[#00B0FF] bg-[#00B0FF]/5 border-[#00B0FF]/20 hover:bg-[#00B0FF]/10' : 'text-neon-blue bg-neon-blue/10 border-neon-blue/20 hover:bg-neon-blue/20'} transition-all shadow-sm`}
          >
            {isPlaying && !muted ? (
              <div className="flex items-end gap-[2px] h-3 w-3">
                <span className="w-[1.5px] bg-neon-blue rounded-full animate-[equalizer_0.8s_infinite_alternate]" style={{ animationDelay: '0.1s' }} />
                <span className="w-[1.5px] bg-neon-purple rounded-full animate-[equalizer_1.2s_infinite_alternate]" style={{ animationDelay: '0.4s' }} />
                <span className="w-[1.5px] bg-neon-blue rounded-full animate-[equalizer_0.9s_infinite_alternate]" style={{ animationDelay: '0.2s' }} />
              </div>
            ) : (
              <Music className="w-3.5 h-3.5 text-gray-400 animate-pulse" />
            )}
            <span className="truncate max-w-[140px]">
              {post.music.title}
            </span>
            <span className={`text-[8px] font-bold px-1 py-0.5 rounded uppercase ${hasCustomColor ? 'bg-black/10 text-black/70' : 'bg-white/10 text-white/70'}`}>
              {muted ? "TAP TO PLAY" : "PLAYING"}
            </span>
          </div>
        )}
        {post.taggedUsers?.length > 0 && (
          <span className={`text-[10px] ${hasCustomColor ? 'text-black/40' : 'text-white/30'}`}>
            with <TaggedNames users={post.taggedUsers} />
          </span>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-col">
        <div className={`border-t px-4 py-3 flex items-center gap-5 ${hasCustomColor ? 'border-black/10' : 'border-white/5'}`}>
          <ReactButton postId={post.id} myReactionId={post.myReactionId} onReact={(id, r) => onReact?.(id, r)} tone={hasCustomColor ? 'light' : 'dark'} />
          <button aria-label="Comments" onClick={() => onComment(post.id)} className="flex items-center gap-1.5 group min-h-11 min-w-11">
            <MessageCircle className={`w-5 h-5 group-hover:text-neon-purple ${hasCustomColor ? 'text-black/40' : 'text-white/50'}`} />
            <span className={`text-xs ${hasCustomColor ? 'text-black/40' : 'text-white/50'}`}>{fmt(post.comments)}</span>
          </button>
          
          <button aria-label="Reshare" onClick={() => onShare(post.id, 'reshare')} className="flex items-center gap-1.5 group min-h-11 min-w-11">
            <svg viewBox="0 0 24 24" className={`w-5 h-5 transition-colors ${hasCustomColor ? 'text-black/40 group-hover:text-neon-purple' : 'text-white/50 group-hover:text-neon-purple'}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4.5 14.5v-3a4 4 0 0 1 4-4h7.5" />
              <path d="M13 4.5l3.5 3-3.5 3" />
              <path d="M19.5 9.5v3a4 4 0 0 1-4 4h-7.5" />
              <path d="M11 19.5l-3.5-3 3.5-3" />
            </svg>
            <span className={`text-xs ${post.isReposted ? 'text-green-500' : hasCustomColor ? 'text-black/40' : 'text-white/50'}`}>{fmt(repostCountOf(post))}</span>
          </button>
          <button aria-label="Send to a friend" onClick={() => onShare(post.id, 'send')} className="flex items-center gap-1.5 group min-h-11 min-w-11">
            <svg viewBox="0 0 24 24" className={`w-5 h-5 transition-colors ${hasCustomColor ? 'text-black/40 group-hover:text-neon-blue' : 'text-white/50 group-hover:text-neon-blue'}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 12h3l3-5 5 10 3-5h5" />
            <path d="M17 8l4 4-4 4" />
          </svg>
          </button>


          <button aria-label={post.isSaved ? "Remove from saved" : "Save"} aria-pressed={!!post.isSaved} {...saveHoldProps(post.id)} onClick={() => { if (consumeSaveHold()) return; onSave(post.id); }} className="ml-auto min-h-11 min-w-11 flex items-center justify-center">
            <Bookmark className={`w-5 h-5 ${post.isSaved ? 'text-neon-purple fill-neon-purple' : hasCustomColor ? 'text-black/30' : 'text-white/30'}`} />
          </button>
        </div>
        {reactionTotal(post.reactions) > 0 && (
          <div className="px-4 pb-3">
            <ReactionSummary reactions={post.reactions} contentType="pulse_post" contentId={serverIdOf(post)} />
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Poll card ──────────────────────────────────────────────────
// A poll post is its own type ('poll') rather than a text-post variant,
// since it needs vote state (per-option counts + "did I already vote")
// that lives in local persistence, not just local post
// fields. Votes are fetched once on mount and refreshed on the
// 'skrimchat_poll_updated' event so a vote made elsewhere (or by the
// local-storage fallback) shows up live.
function PollPost({ post, onLike, onComment, onShare, onSave, onReact, navigate, currentUser, onMediaClick }: any) {
  const [poll, setPoll] = useState<PollState | null>(null);
  const [voting, setVoting] = useState(false);
  const voterId = currentUser?.username || currentUser?.handle || 'guest';
  // Real polls (Nov 2026): options, counts and your vote come from the
  // server, so everyone sees the same poll and can vote. Older polls that
  // only ever lived on this device keep the device-only counts.
  const [serverPoll, setServerPoll] = useState<any>(post.serverPoll || null);
  useEffect(() => { setServerPoll(post.serverPoll || null); }, [post.serverPoll]);
  const isServerPoll = !!serverPoll && !!post.serverPostId;

  useEffect(() => {
    if (isServerPoll) return;
    let cancelled = false;
    getPollState(post.id, post.pollOptions).then(p => { if (!cancelled) setPoll(p); });
    const handleUpdate = () => getPollState(post.id, post.pollOptions).then(p => { if (!cancelled) setPoll(p); });
    window.addEventListener('skrimchat_poll_updated', handleUpdate);
    return () => { cancelled = true; window.removeEventListener('skrimchat_poll_updated', handleUpdate); };
  }, [post.id, isServerPoll]);

  const optionIds: string[] = isServerPoll ? serverPoll.options.map((o: any) => o.id) : [];
  const myVote: number | undefined = isServerPoll
    ? (serverPoll.myVote ? optionIds.indexOf(serverPoll.myVote) : -1) >= 0 ? optionIds.indexOf(serverPoll.myVote) : undefined
    : poll?.voterIds?.[voterId];
  const votesByOption: number[] = isServerPoll ? serverPoll.options.map((o: any) => o.votes) : (poll?.votesByOption || []);
  const totalVotes = votesByOption.reduce((a, b) => a + b, 0) || 0;
  const hasVoted = myVote !== undefined;

  const handleVote = async (optionIndex: number) => {
    if (voting) return;
    if (isServerPoll) {
      // Tap your own choice again to take your vote back.
      const choice = myVote === optionIndex ? null : optionIds[optionIndex];
      setVoting(true);
      try {
        setServerPoll(await votePollReal(post.serverPostId, choice));
      } catch (e) {
        console.warn('Poll vote failed', e);
      } finally {
        setVoting(false);
      }
      return;
    }
    if (myVote === optionIndex) return;
    setVoting(true);
    const updated = await castVote(post.id, post.pollOptions, voterId, optionIndex);
    setPoll(updated);
    setVoting(false);
  };

  return (
    <div className="relative mx-4 mb-6 rounded-3xl bg-[#12001a] border border-white/8 overflow-hidden shadow-xl">
      {/* Reaction animations play on this layer (text/poll posts have no photo to draw on). */}
      <div id={`pulse-fx-${post.id}`} aria-hidden className="pointer-events-none absolute inset-0 z-20 rounded-[inherit]" />
      {/* User row */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate(`/profile/${safeHandleString(post.handle, post.user).replace('@', '')}`)}>
          <AvatarWithRing src={safeAvatarString(post.avatar, post.user)} size="sm" isStory={false} showOnlineDot username={safeHandleString(post.handle, post.user)} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-white font-bold text-sm">{safeUserString(post.user)}</span>
            </div>
            <span className="text-white/40 text-xs">{safeHandleString(post.handle, post.user)} · {postTimeLabel(post)}</span>
            {post.taggedUsers?.length > 0 && <span className="block text-[10px] text-white/30">with <TaggedNames users={post.taggedUsers} /></span>}
          </div>
        </div>
        <PostMoreButton post={post} />
      </div>

      {/* Question */}
      {post.text && (
        <div className="px-4 pb-3">
          <p className="text-white text-[15px] leading-relaxed font-medium">{post.text}</p>
        </div>
      )}

      {/* Options */}
      <div className="px-4 pb-3 flex flex-col gap-2">
        {post.pollOptions.map((option: string, i: number) => {
          const votes = votesByOption[i] || 0;
          const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
          const isMine = myVote === i;
          return (
            <button
              key={`poll-opt-${i}`}
              onClick={() => handleVote(i)}
              disabled={voting}
              className={`relative w-full text-left rounded-xl border overflow-hidden px-3.5 py-3 transition-colors ${isMine ? 'border-neon-purple' : 'border-white/15 hover:border-white/30'}`}
            >
              {hasVoted && (
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  className={`absolute inset-y-0 left-0 ${isMine ? 'bg-neon-purple/25' : 'bg-white/10'}`}
                />
              )}
              <div className="relative flex items-center justify-between gap-3">
                <span className={`text-sm font-medium ${isMine ? 'text-white' : 'text-white/80'}`}>{option}</span>
                {hasVoted && (
                  <span className={`text-xs font-bold shrink-0 ${isMine ? 'text-neon-purple' : 'text-white/40'}`}>{pct}%</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
      {totalVotes > 0 && (
        <div className="px-4 pb-3">
          <span className="text-xs text-white/30">{fmt(totalVotes)} vote{totalVotes !== 1 ? 's' : ''}</span>
        </div>
      )}

      {/* Actions */}
      {reactionTotal(post.reactions) > 0 && (
        <div className="px-4 pb-2">
          <ReactionSummary reactions={post.reactions} contentType="pulse_post" contentId={serverIdOf(post)} />
        </div>
      )}
      <div className="border-t border-white/5 px-4 py-3 flex items-center gap-5">
        <ReactButton postId={post.id} myReactionId={post.myReactionId} onReact={(id, r) => onReact?.(id, r)} />
        <button aria-label="Comments" onClick={() => onComment(post.id)} className="flex items-center gap-1.5 group min-h-11 min-w-11">
          <MessageCircle className="w-5 h-5 text-white/50 group-hover:text-neon-purple" />
          <span className="text-xs text-white/50">{fmt(post.comments)}</span>
        </button>
        
        <button aria-label="Reshare" onClick={() => onShare(post.id, 'reshare')} className="flex items-center gap-1.5 group min-h-11 min-w-11">
          <svg viewBox="0 0 24 24" className="w-5 h-5 text-white/50 group-hover:text-neon-purple transition-colors" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.5 14.5v-3a4 4 0 0 1 4-4h7.5" />
            <path d="M13 4.5l3.5 3-3.5 3" />
            <path d="M19.5 9.5v3a4 4 0 0 1-4 4h-7.5" />
            <path d="M11 19.5l-3.5-3 3.5-3" />
          </svg>
        </button>
        <button aria-label="Send to a friend" onClick={() => onShare(post.id, 'send')} className="flex items-center gap-1.5 group min-h-11 min-w-11">
          <svg viewBox="0 0 24 24" className="w-5 h-5 text-white/50 group-hover:text-neon-blue transition-colors" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 12h3l3-5 5 10 3-5h5" />
            <path d="M17 8l4 4-4 4" />
          </svg>
        </button>

        <button aria-label={post.isSaved ? "Remove from saved" : "Save"} aria-pressed={!!post.isSaved} {...saveHoldProps(post.id)} onClick={() => { if (consumeSaveHold()) return; onSave(post.id); }} className="ml-auto min-h-11 min-w-11 flex items-center justify-center">
          <Bookmark className={`w-5 h-5 ${post.isSaved ? 'text-neon-purple fill-neon-purple' : 'text-white/30'}`} />
        </button>
      </div>
    </div>
  );
}

// ─── Repost / Quote card ───────────────────────────────────────
// A repost is "your action wrapping someone else's post" rather than a
// post type of its own — so instead of reimplementing image/video/text
// rendering a third time, this just shows who reposted (+ their optional
// quote) and then drops in the *same* card component the original post
// would've used. All interactions on the embedded post route back to the
// real post id via updatePostById, so liking a quoted post behaves
// identically to liking it in its native spot in the feed.
function RepostCard({ post, onLike, onComment, onShare, onSave, onReact, navigate, onPickerDown, onPickerUp, pickerPostId, triggerReaction, onStoryBehind, currentUser, onMediaClick, isBackgroundMuted }: any) {
  const original = post.originalPost;
  if (!original) return null;

  const sharedProps = {
    post: original, onLike, onComment, onShare, onSave, onReact, navigate,
    onPickerDown, onPickerUp, pickerPostId, triggerReaction, onStoryBehind, currentUser, onMediaClick, isBackgroundMuted,
  };

  return (
    <div className="mb-6">
      {/* Repost attribution */}
      <div className="flex items-center gap-2 px-4 pb-2 text-white/40 text-xs font-semibold">
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.5 14.5v-3a4 4 0 0 1 4-4h7.5" />
            <path d="M13 4.5l3.5 3-3.5 3" />
            <path d="M19.5 9.5v3a4 4 0 0 1-4 4h-7.5" />
            <path d="M11 19.5l-3.5-3 3.5-3" />
          </svg>
        <span className="cursor-pointer hover:underline" onClick={() => navigate(`/profile/${(post.repostedBy?.handle || '').replace('@', '')}`)}>
          {post.repostedBy.userId && post.repostedBy.userId === resolveMyUserId() ? 'You' : post.repostedBy.user}
        </span>
        <span>reposted</span>
        <span className="text-white/25">· {postTimeLabel(post)}</span>
      </div>

      {/* Quote bubble — only shown when the reposter added their own take */}
      {post.quoteText && (
        <div className="flex items-start gap-3 px-4 pb-3">
          <AvatarWithRing src={post.repostedBy.avatar} size="sm" isStory={false} username={post.repostedBy.handle} />
          <div className="flex-1 pt-1">
            <span className="text-white font-semibold text-sm">{post.repostedBy.user}</span>{' '}
            <span className="text-white/40 text-xs">{post.repostedBy.handle}</span>
            <p className="text-white text-[15px] leading-relaxed mt-0.5">{post.quoteText}</p>
          </div>
        </div>
      )}

      {/* Embedded original — bordered to read as "quoted content" when there's
          a quote on top of it, borderless when it's a plain instant repost */}
      <div className={post.quoteText ? 'mx-4 rounded-2xl border border-white/10 overflow-hidden pt-3' : ''}>
        {original.type === 'text' ? (
          <TextPost {...sharedProps} />
        ) : original.type === 'poll' ? (
          <PollPost {...sharedProps} />
        ) : original.type === 'multi_image' ? (
          <MultiImagePost {...sharedProps} />
        ) : original.type === 'video_thumb' ? (
          <VideoThumbPost {...sharedProps} />
        ) : (
          <ImagePost {...sharedProps} />
        )}
      </div>
    </div>
  );
}

// ─── Multi-image carousel ─────────────────────────────────────
function MultiImagePost({ post, onLike, onComment, onShare, onSave, onReact, navigate, onPickerDown, onPickerUp, pickerPostId, triggerReaction, onMediaClick, isBackgroundMuted }: any) {
  // Photo/video keeps its own shape inside the Skrim Frame (see components/SkrimFrame).
  const shape = useMediaShape(1);
  const [imgIdx, setImgIdx] = useState(0);
  const images = post.images || [post.image];
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const audioRef = useRef<HTMLAudioElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const hasMusic = !!post.music?.url;

  // Synchronize audio starting point and custom trim duration loop
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !hasMusic || !post.music) return;

    const startSecs = (post.music.start_ms || 0) / 1000;
    const duration = post.music.duration_s || 15;
    const endSecs = startSecs + duration;

    // Set initial seek position
    audio.currentTime = startSecs;

    const handleTimeUpdate = () => {
      if (audio.currentTime >= endSecs || audio.currentTime < startSecs) {
        audio.currentTime = startSecs;
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [hasMusic, post.music?.url, post.music?.start_ms, post.music?.duration_s]);

  // Only the post that best fills the screen plays (see lib/feedPlayback).
  const isFeedActive = useFeedPlayback(containerRef, hasMusic);
  useEffect(() => {
    if (isFeedActive) {
      setIsPlaying(true);
      setMuted(false); // try with sound; falls back to silent if the browser blocks it
    } else {
      setIsPlaying(false);
    }
  }, [isFeedActive]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.muted = muted;
      audio.play().catch(err => {
        console.warn("Audio playback failed, trying muted autoplay:", err);
        audio.muted = true;
        setMuted(true);
        audio.play().catch(e => {
          console.error("Muted audio playback failed:", e);
        });
      });
    } else {
      audio.pause();
    }
  }, [isPlaying, muted]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = muted;
    }
  }, [muted]);

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    // Tapping the song chip is a user action, so the browser allows the
    // song to start WITH sound here even when autoplay was blocked.
    if (muted || audio.paused) {
      claimFeedPlayback(containerRef.current);
      setMuted(false);
      setIsPlaying(true);
      audio.muted = false;
      audio.play().catch(err => { console.warn('Song could not play:', err); setMuted(true); });
    } else {
      setMuted(true);
      audio.muted = true;
    }
  };

  return (
    <div ref={containerRef} className="flex flex-col gap-3 pb-6 border-b border-white/5">
      {/* Header */}
      <div className="flex items-center justify-between px-4">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate(`/profile/${safeHandleString(post.handle, post.user).replace('@', '')}`)}>
          <AvatarWithRing src={safeAvatarString(post.avatar, post.user)} size="sm" isStory showOnlineDot username={safeHandleString(post.handle, post.user)} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-white text-sm font-semibold">{safeUserString(post.user)}</span>
            </div>
            <span className="text-xs text-gray-500">{safeHandleString(post.handle, post.user)} · {postTimeLabel(post)}</span>
            {post.taggedUsers?.length > 0 && <span className="block text-[10px] text-white/30">with <TaggedNames users={post.taggedUsers} /></span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {post.temperature && (
            <div className="px-2 py-0.5 rounded-full text-[10px] font-bold border"
              style={{ borderColor: post.temperature.color, color: post.temperature.color, backgroundColor: post.temperature.bgColor }}>
              {post.temperature.label}
            </div>
          )}
          <PostMoreButton post={post} iconClassName="w-5 h-5 text-gray-500" />
        </div>
      </div>

      {/* Carousel */}
      <SkrimFrame ratio={shape.ratio} glowSrc={images[imgIdx]}>
      <div className="relative w-full h-full overflow-hidden"
        id={`pulse-image-${post.id}`}
        onPointerDown={() => onPickerDown(post.id)}
        onPointerUp={onPickerUp}
        onPointerLeave={onPickerUp}
        onDoubleClick={() => onLike(post.id)}
        onClick={() => onMediaClick?.(images[imgIdx], 'image', images, imgIdx)}
      >
        {hasMusic && (
          <audio
            ref={audioRef}
            src={post.music.url || null}
            muted={muted}
            playsInline
          />
        )}
        <AnimatePresence mode="wait">
          <motion.img
            key={imgIdx}
            src={images[imgIdx]}
            alt={imgIdx === 0 && typeof post.imageAlt === 'string' ? post.imageAlt : ''}
            loading="lazy"
            onLoad={imgIdx === 0 ? shape.onImgLoad : undefined}
            className="w-full h-full object-cover"
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.2 }}
          />
        </AnimatePresence>

        {/* Dots */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
          {images.map((_: any, i: number) => (
            <div key={`image-dot-${i}`} className={`w-1.5 h-1.5 rounded-full transition-all ${i === imgIdx ? 'bg-white w-4' : 'bg-white/40'}`} />
          ))}
        </div>

        {/* Nav arrows */}
        {imgIdx > 0 && (
          <button aria-label="Back" onClick={() => setImgIdx(i => i - 1)}
            className="min-w-11 min-h-11 absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 rounded-full flex items-center justify-center z-10">
            <ChevronLeft className="w-6 h-6 text-white" />
          </button>
        )}
        {imgIdx < images.length - 1 && (
          <button aria-label="Next" onClick={() => setImgIdx(i => i + 1)}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/50 rounded-full flex items-center justify-center z-10">
            <ChevronRight className="w-4 h-4 text-white" />
          </button>
        )}

        {/* Reaction picker */}
        <AnimatePresence>
          {pickerPostId === post.id && (
            <motion.div
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0 }}
              className="absolute z-50 flex gap-2 bg-black/60 backdrop-blur-xl px-3 py-2 rounded-full border border-white/20 shadow-2xl left-1/2 -translate-x-1/2 bottom-1/4"
            >
              {SKRIM_REACTIONS.map(r => (
                <motion.div key={r.id} whileHover={{ scale: 1.4 }} className="px-1 cursor-pointer"
                  onClick={e => { e.stopPropagation(); triggerReaction(post.id, r); }}>
                  <span className="text-2xl">{r.emoji}</span>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Music Badge with Play/Mute controls */}
        {(post.music || post.audioContext) && (
          <div 
            onClick={hasMusic ? toggleMute : undefined}
            className={`absolute top-3 left-3 bg-black/60 hover:bg-black/80 transition-colors backdrop-blur-md rounded-full px-3 py-1.5 flex items-center gap-2 select-none z-20 ${hasMusic ? 'cursor-pointer border border-neon-purple/30 shadow-lg shadow-neon-purple/10' : ''}`}
          >
            {hasMusic ? (
              <>
                {isPlaying && !muted ? (
                  <div className="flex items-end gap-[2px] h-3 w-3">
                    <span className="w-[2px] bg-neon-blue rounded-full animate-[equalizer_0.8s_infinite_alternate]" style={{ animationDelay: '0.1s' }} />
                    <span className="w-[2px] bg-neon-purple rounded-full animate-[equalizer_1.2s_infinite_alternate]" style={{ animationDelay: '0.4s' }} />
                    <span className="w-[2px] bg-neon-blue rounded-full animate-[equalizer_0.9s_infinite_alternate]" style={{ animationDelay: '0.2s' }} />
                  </div>
                ) : (
                  <Music className="w-3.5 h-3.5 text-gray-400" />
                )}
                <span className="text-[10px] text-white/90 font-medium truncate max-w-[140px]">
                  {post.music?.title || post.audioContext || "Background Music"}
                </span>
                <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-white/10 text-white/70 uppercase">
                  {muted ? "TAP TO PLAY" : "PLAYING"}
                </span>
              </>
            ) : (
              <>
                <Music className="w-3 h-3 text-neon-purple" />
                <span className="text-[10px] text-white/90 truncate max-w-[120px]">{post.audioContext || "Original Audio"}</span>
              </>
            )}
          </div>
        )}

        {/* Image counter badge */}
        <div className="absolute top-3 right-3 bg-black/60 rounded-full px-2 py-0.5 text-xs text-white font-bold z-10">
          {imgIdx + 1}/{images.length}
        </div>
      </div>
      </SkrimFrame>

      {/* Actions + caption */}
      <PostActions post={post} onLike={onLike} onComment={onComment} onShare={onShare} onSave={onSave} onReact={onReact} navigate={navigate} />
    </div>
  );
}

// ─── Shared post actions row ──────────────────────────────────
// Round 6 (PUL-I09): hold the save button to pick a folder; a tap saves to the last one used.
let saveHoldTimer: ReturnType<typeof setTimeout> | null = null;
let saveHoldFired = false;
function consumeSaveHold(): boolean {
  if (!saveHoldFired) return false;
  saveHoldFired = false;
  return true;
}
function saveHoldProps(postId: string) {
  const clear = () => { if (saveHoldTimer) { clearTimeout(saveHoldTimer); saveHoldTimer = null; } };
  const open = () => { saveHoldFired = true; window.dispatchEvent(new CustomEvent('skrimchat_save_folder_pick', { detail: { postId } })); };
  return {
    onPointerDown: () => { clear(); saveHoldFired = false; saveHoldTimer = setTimeout(() => { saveHoldTimer = null; open(); }, 500); },
    onPointerUp: clear,
    onPointerLeave: clear,
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); clear(); open(); },
  };
}

function PostActions({ post, onLike, onComment, onShare, onSave, onReact, navigate, hideReshareAndSend }: any) {
  return (
    <div className="flex flex-col gap-2 px-4">
      <div className="flex items-center gap-4">
        <ReactButton postId={post.id} myReactionId={post.myReactionId} onReact={(id, r) => onReact?.(id, r)} size="lg" />
        <button aria-label="Comments" onClick={() => onComment(post.id)} className="flex items-center gap-1.5 group min-h-11 min-w-11">
          <MessageCircle className="w-6 h-6 text-white group-hover:text-neon-purple" />
          <span className="text-xs text-gray-300">{fmt(post.comments)}</span>
        </button>

        {!hideReshareAndSend && (
          <>
            {/* Reshare */}
            <button aria-label="Reshare" onClick={() => onShare(post.id, 'reshare')} className="flex items-center gap-1.5 group min-h-11 min-w-11">
              <svg viewBox="0 0 24 24" className="w-6 h-6 text-white group-hover:text-neon-purple transition-colors" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4.5 14.5v-3a4 4 0 0 1 4-4h7.5" />
                <path d="M13 4.5l3.5 3-3.5 3" />
                <path d="M19.5 9.5v3a4 4 0 0 1-4 4h-7.5" />
                <path d="M11 19.5l-3.5-3 3.5-3" />
              </svg>
              <span className={`text-xs ${post.isReposted ? 'text-green-400' : 'text-gray-300'}`}>{fmt(repostCountOf(post))}</span>
            </button>
            {/* Send */}
            <button aria-label="Send to a friend" onClick={() => onShare(post.id, 'send')} className="flex items-center gap-1.5 group min-h-11 min-w-11">
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white group-hover:text-neon-blue transition-colors" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12h3l3-5 5 10 3-5h5" />
                <path d="M17 8l4 4-4 4" />
              </svg>
            </button>
          </>
        )}

        <button aria-label={post.isSaved ? "Remove from saved" : "Save"} aria-pressed={!!post.isSaved} {...saveHoldProps(post.id)} onClick={() => { if (consumeSaveHold()) return; onSave(post.id); }} className="ml-auto min-h-11 min-w-11 flex items-center justify-center">
          <Bookmark className={`w-6 h-6 transition-all ${post.isSaved ? 'text-neon-purple fill-neon-purple' : 'text-white'}`} />
        </button>
      </div>
      {reactionTotal(post.reactions) > 0 && (
        <div>
          <ReactionSummary reactions={post.reactions} contentType="pulse_post" contentId={serverIdOf(post)} />
        </div>
      )}
      {post.caption && typeof post.caption === 'string' && (
        <p className="text-sm leading-relaxed">
          <span className="font-semibold text-white mr-2">{safeUserString(post.user)}</span>
          {post.caption.split(' ').map((w: string, i: number) => (
            <React.Fragment key={`caption_word_${i}`}>
              {w.startsWith('#') ? (
                <span
                  className="text-neon-blue cursor-pointer hover:underline"
                  onClick={(e) => { e.stopPropagation(); navigate?.(`/hashtag/${encodeURIComponent(w)}`); }}
                >
                  {w}
                </span>
              ) : (
                w
              )}
              {' '}
            </React.Fragment>
          ))}
        </p>
      )}
      {post.linkPreview && <LinkCard preview={post.linkPreview} />}
    </div>
  );
}

// ─── Video-thumb post ─────────────────────────────────────────
function VideoThumbPost({ post, onLike, onComment, onShare, onSave, onReact, navigate, onPickerDown, onPickerUp, pickerPostId, triggerReaction, onMediaClick, isBackgroundMuted }: any) {
  // Photo/video keeps its own shape inside the Skrim Frame (see components/SkrimFrame).
  const shape = useMediaShape(4 / 5);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const musicRef = useRef<HTMLAudioElement>(null);
  // Chosen song plays alongside the video; `muteOriginal` keeps the
  // video's own sound off for good, so the speaker button controls the song.
  const hasMusic = !!post.music?.url;
  const lockOriginal = !!post.muteOriginal;

  const isLocalVideo = post.videoSrc?.startsWith('data:video/') || post.image?.startsWith('data:video/');

  useEffect(() => {
    const audio = musicRef.current;
    if (!audio || !hasMusic) return;
    const start = (post.music.start_ms || 0) / 1000;
    const end = start + (post.music.duration_s || 30);
    const onTime = () => { if (audio.currentTime >= end || audio.currentTime < start) audio.currentTime = start; };
    audio.addEventListener('timeupdate', onTime);
    if (isPlaying && !isBackgroundMuted) {
      audio.muted = muted;
      if (audio.currentTime < start || audio.currentTime >= end) audio.currentTime = start;
      audio.play().catch(() => { audio.muted = true; audio.play().catch(() => {}); });
    } else {
      audio.pause();
    }
    return () => audio.removeEventListener('timeupdate', onTime);
  }, [hasMusic, isPlaying, muted, isBackgroundMuted, post.music?.url, post.music?.start_ms, post.music?.duration_s]);

  // Only the post that best fills the screen plays (see lib/feedPlayback).
  const isFeedActive = useFeedPlayback(containerRef, true);
  useEffect(() => {
    if (isFeedActive) {
      setIsPlaying(true);
      setMuted(false); // try with sound; falls back to silent if the browser blocks it
    } else {
      setIsPlaying(false);
    }
  }, [isFeedActive]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying && !isBackgroundMuted) {
      video.muted = muted || lockOriginal;
      video.play().catch(err => {
        console.warn("Video playback failed, trying muted autoplay:", err);
        // Fallback if browser blocks unmuted autoplay
        video.muted = true;
        setMuted(true);
        video.play().catch(e => {
          console.error("Muted video playback failed:", e);
        });
      });
    } else {
      video.pause();
    }
  }, [isPlaying, muted, isBackgroundMuted]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = muted || lockOriginal;
    }
  }, [muted, lockOriginal]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isPlaying) claimFeedPlayback(containerRef.current);
    setIsPlaying(prev => {
      const nextPlaying = !prev;
      if (nextPlaying) {
        setMuted(false); // Unmute when user clicks play
      }
      return nextPlaying;
    });
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextMuted = !muted;
    if (!nextMuted) claimFeedPlayback(containerRef.current);
    setMuted(nextMuted);
    const video = videoRef.current;
    if (video) {
      video.muted = nextMuted || lockOriginal;
      if (!nextMuted && video.paused) { setIsPlaying(true); video.play().catch(() => {}); }
    }
    const song = musicRef.current;
    if (song) {
      song.muted = nextMuted;
      // Start the song inside the tap itself, so the browser allows sound.
      if (!nextMuted) song.play().catch(err => console.warn('Song could not play:', err));
    }
  };

  return (
    <div ref={containerRef} className="flex flex-col gap-3 pb-6 border-b border-white/5">
      <div className="flex items-center justify-between px-4">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate(`/profile/${safeHandleString(post.handle, post.user).replace('@', '')}`)}>
          <AvatarWithRing src={safeAvatarString(post.avatar, post.user)} size="sm" isStory showOnlineDot username={safeHandleString(post.handle, post.user)} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-white text-sm font-semibold">{safeUserString(post.user)}</span>
            </div>
            <span className="text-xs text-gray-500">{safeHandleString(post.handle, post.user)} · {postTimeLabel(post)}</span>
            {post.taggedUsers?.length > 0 && <span className="block text-[10px] text-white/30">with <TaggedNames users={post.taggedUsers} /></span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {post.temperature && (
            <div className="px-2 py-0.5 rounded-full text-[10px] font-bold border"
              style={{ borderColor: post.temperature.color, color: post.temperature.color, backgroundColor: post.temperature.bgColor }}>
              {post.temperature.label}
            </div>
          )}
          <PostMoreButton post={post} iconClassName="w-5 h-5 text-gray-500" />
        </div>
      </div>

      <SkrimFrame ratio={shape.ratio} glowSrc={isLocalVideo ? null : post.image}>
      <div className="relative w-full h-full overflow-hidden group bg-black"
        id={`pulse-image-${post.id}`}
        onPointerDown={() => onPickerDown(post.id)}
        onPointerUp={onPickerUp} onPointerLeave={onPickerUp}
        onDoubleClick={() => onLike(post.id)}
        onClick={() => onMediaClick?.(post.videoSrc || post.image, 'video', undefined, undefined, { music: post.music, muteOriginal: !!post.muteOriginal })}
      >
        {!shape.fitsExactly && !isLocalVideo && <FrameBackdrop src={post.image} />}
        <video
          ref={videoRef}
          src={post.videoSrc || undefined}
          poster={isLocalVideo ? undefined : post.image || undefined}
          loop
          muted={muted || lockOriginal}
          playsInline
          onLoadedMetadata={shape.onVideoMeta}
          className={`relative w-full h-full ${shape.fitsExactly ? 'object-cover' : 'object-contain'} transition-transform duration-500 group-hover:scale-105 cursor-pointer`}
          onClick={togglePlay}
        />
        {hasMusic && <audio ref={musicRef} src={post.music.url} preload="none" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
        
        {/* Play/Pause Overlay Button */}
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div 
            whileHover={{ scale: 1.1 }} 
            whileTap={{ scale: 0.9 }}
            onClick={togglePlay}
            className={`w-16 h-16 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center border border-white/20 cursor-pointer shadow-2xl transition-opacity duration-300 ${isPlaying ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'}`}
          >
            {isPlaying ? (
              <Pause className="w-7 h-7 text-white fill-white" />
            ) : (
              <Play className="w-7 h-7 text-white fill-white ml-1" />
            )}
          </motion.div>
        </div>

        {/* Mute/Unmute Control (Only shown when playing) */}
        {isPlaying && (
          <button 
            onClick={toggleMute}
            className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/50 backdrop-blur-sm border border-white/10 flex items-center justify-center text-white hover:bg-black/70 transition"
          >
            {muted ? <VolumeX className="w-4 h-4 text-white/80" /> : <Volume2 className="w-4 h-4 text-white" />}
          </button>
        )}

        {/* Duration */}
        {!isPlaying && post.duration && (
          <div className="absolute bottom-3 right-3 bg-black/70 rounded px-1.5 py-0.5 text-xs text-white font-bold">{post.duration}</div>
        )}
        {/* Audio */}
        <div className="absolute bottom-3 left-3 flex items-center gap-1.5 bg-black/50 rounded-full px-2 py-1 z-10">
          <Music className="w-3 h-3 text-neon-purple" />
          <span className="text-[10px] text-white/80 truncate max-w-[140px]">
            {post.music?.title || post.audioContext || (lockOriginal ? 'No sound' : 'Original audio')}
          </span>
        </div>
        {/* Reaction picker */}
        <AnimatePresence>
          {pickerPostId === post.id && (
            <motion.div initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0 }}
              className="absolute z-50 flex gap-2 bg-black/60 backdrop-blur-xl px-3 py-2 rounded-full border border-white/20 shadow-2xl left-1/2 -translate-x-1/2 bottom-1/4">
              {SKRIM_REACTIONS.map(r => (
                <motion.div key={r.id} whileHover={{ scale: 1.4 }} className="px-1 cursor-pointer"
                  onClick={e => { e.stopPropagation(); triggerReaction(post.id, r); }}>
                  <span className="text-2xl">{r.emoji}</span>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      </SkrimFrame>

      <PostActions post={post} onLike={onLike} onComment={onComment} onShare={onShare} onSave={onSave} onReact={onReact} navigate={navigate} />
    </div>
  );
}

// ─── Standard image post ──────────────────────────────────────
function ImagePost({ post, onLike, onComment, onShare, onSave, onReact, navigate, onPickerDown, onPickerUp, pickerPostId, triggerReaction, onStoryBehind, onMorePress, onMediaClick, isBackgroundMuted }: any) {
  // Photo/video keeps its own shape inside the Skrim Frame (see components/SkrimFrame).
  const shape = useMediaShape(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const audioRef = useRef<HTMLAudioElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const hasMusic = !!post.music?.url;

  // Synchronize audio starting point and custom trim duration loop
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !hasMusic || !post.music) return;

    const startSecs = (post.music.start_ms || 0) / 1000;
    const duration = post.music.duration_s || 15;
    const endSecs = startSecs + duration;

    // Set initial seek position
    audio.currentTime = startSecs;

    const handleTimeUpdate = () => {
      if (audio.currentTime >= endSecs || audio.currentTime < startSecs) {
        audio.currentTime = startSecs;
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [hasMusic, post.music?.url, post.music?.start_ms, post.music?.duration_s]);

  // Only the post that best fills the screen plays (see lib/feedPlayback).
  const isFeedActive = useFeedPlayback(containerRef, hasMusic);
  useEffect(() => {
    if (isFeedActive) {
      setIsPlaying(true);
      setMuted(false); // try with sound; falls back to silent if the browser blocks it
    } else {
      setIsPlaying(false);
    }
  }, [isFeedActive]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.muted = muted;
      audio.play().catch(err => {
        console.warn("Audio playback failed, trying muted autoplay:", err);
        audio.muted = true;
        setMuted(true);
        audio.play().catch(e => {
          console.error("Muted audio playback failed:", e);
        });
      });
    } else {
      audio.pause();
    }
  }, [isPlaying, muted]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = muted;
    }
  }, [muted]);

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    // Tapping the song chip is a user action, so the browser allows the
    // song to start WITH sound here even when autoplay was blocked.
    if (muted || audio.paused) {
      claimFeedPlayback(containerRef.current);
      setMuted(false);
      setIsPlaying(true);
      audio.muted = false;
      audio.play().catch(err => { console.warn('Song could not play:', err); setMuted(true); });
    } else {
      setMuted(true);
      audio.muted = true;
    }
  };

  return (
    <div ref={containerRef} className="flex flex-col gap-3 pb-6 border-b border-white/5">
      {/* Header */}
      <div className="flex items-center justify-between px-4">
        <div className="flex items-center gap-3 cursor-pointer group" onClick={() => navigate(`/profile/${safeHandleString(post.handle, post.user).replace('@', '')}`)}>
          <AvatarWithRing src={safeAvatarString(post.avatar, post.user)} size="sm" isStory showOnlineDot username={safeHandleString(post.handle, post.user)} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold group-hover:underline text-white">{safeUserString(post.user)}</span>
            </div>
            <span className="text-xs text-gray-500">{safeHandleString(post.handle, post.user)} · {postTimeLabel(post)}</span>
            {post.taggedUsers?.length > 0 && <span className="block text-[10px] text-white/30">with <TaggedNames users={post.taggedUsers} /></span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {post.temperature && (
            <div className="px-2 py-0.5 rounded-full text-[10px] font-bold border relative overflow-hidden"
              style={{ borderColor: post.temperature.color, color: post.temperature.color, backgroundColor: post.temperature.bgColor }}>
              {(post.temperature.id === 'HOT' || post.temperature.id === 'NOVA') && (
                <div className="absolute inset-0 animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              )}
              {post.temperature.label}
            </div>
          )}
          <PostMoreButton post={post} iconClassName="w-5 h-5 text-gray-500" />
        </div>
      </div>

      {/* Image */}
      <SkrimFrame ratio={shape.ratio} glowSrc={post.image}>
      <div
        id={`pulse-image-${post.id}`}
        className="w-full h-full overflow-hidden relative group select-none"
        onPointerDown={() => onPickerDown(post.id)}
        onPointerUp={onPickerUp} onPointerLeave={onPickerUp}
        onDoubleClick={() => onLike(post.id)}
        onClick={() => onMediaClick?.(post.image, 'image')}
        onContextMenu={e => e.preventDefault()}
      >
        {hasMusic && (
          <audio
            ref={audioRef}
            src={post.music.url || null}
            muted={muted}
            playsInline
          />
        )}
        {!shape.fitsExactly && <FrameBackdrop src={post.image} />}
        <img src={post.image || null} alt={typeof post.imageAlt === 'string' ? post.imageAlt : ''} loading="lazy" onLoad={shape.onImgLoad}
          className={`relative w-full h-full ${shape.fitsExactly ? 'object-cover' : 'object-contain'} transition-transform duration-500 group-hover:scale-105 pointer-events-none`} />
        {/* 3D round S3: the post's frame, flat in the feed (it leans when the post is opened). */}
        <FrameEdge frame={post.frame3d} />
        
        {/* Music Badge with Play/Mute controls */}
        {(post.music || post.audioContext) && (
          <div 
            onClick={hasMusic ? toggleMute : undefined}
            className={`absolute top-3 left-3 bg-black/60 hover:bg-black/80 transition-colors backdrop-blur-md rounded-full px-3 py-1.5 flex items-center gap-2 select-none z-20 ${hasMusic ? 'cursor-pointer border border-neon-purple/30 shadow-lg shadow-neon-purple/10' : ''}`}
          >
            {hasMusic ? (
              <>
                {isPlaying && !muted ? (
                  <div className="flex items-end gap-[2px] h-3 w-3">
                    <span className="w-[2px] bg-neon-blue rounded-full animate-[equalizer_0.8s_infinite_alternate]" style={{ animationDelay: '0.1s' }} />
                    <span className="w-[2px] bg-neon-purple rounded-full animate-[equalizer_1.2s_infinite_alternate]" style={{ animationDelay: '0.4s' }} />
                    <span className="w-[2px] bg-neon-blue rounded-full animate-[equalizer_0.9s_infinite_alternate]" style={{ animationDelay: '0.2s' }} />
                  </div>
                ) : (
                  <Music className="w-3.5 h-3.5 text-gray-400" />
                )}
                <span className="text-[10px] text-white/90 font-medium truncate max-w-[140px]">
                  {post.music?.title || post.audioContext || "Background Music"}
                </span>
                <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-white/10 text-white/70 uppercase">
                  {muted ? "TAP TO PLAY" : "PLAYING"}
                </span>
              </>
            ) : (
              <>
                <Music className="w-3 h-3 text-neon-purple" />
                <span className="text-[10px] text-white/90 truncate max-w-[120px]">{post.audioContext || "Original Audio"}</span>
              </>
            )}
          </div>
        )}

        <AnimatePresence>
          {pickerPostId === post.id && (
            <motion.div initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0 }}
              className="absolute z-50 flex gap-2 bg-black/60 backdrop-blur-xl px-3 py-2 rounded-full border border-white/20 shadow-2xl left-1/2 -translate-x-1/2 bottom-1/4">
              {SKRIM_REACTIONS.map(r => (
                <motion.div key={r.id} whileHover={{ scale: 1.4 }} className="px-1 cursor-pointer"
                  onClick={e => { e.stopPropagation(); triggerReaction(post.id, r); }}>
                  <span className="text-2xl">{r.emoji}</span>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      </SkrimFrame>

      {/* Story behind */}
      {post.hasStory && (
        <div onClick={() => onStoryBehind(post.id)}
          className="mx-4 bg-white/5 border border-white/10 rounded-xl p-2.5 cursor-pointer hover:bg-white/10 transition-colors flex items-center justify-between group">
          <span className="text-xs text-gray-300 group-hover:text-neon-purple font-medium flex items-center gap-1.5"><BookOpen className="w-3.5 h-3.5" aria-hidden="true" />Story behind this</span>
          <span className="text-xs text-gray-500 group-hover:translate-x-1 transition-transform">→</span>
        </div>
      )}

      <PostActions post={post} onLike={onLike} onComment={onComment} onShare={onShare} onSave={onSave} onReact={onReact} navigate={navigate} />
    </div>
  );
}

// ─── Suggested User ───────────────────────────────────────────
function SuggestedUserCard({ post }: any) {
  const [followed, setFollowed] = useState(false);
  return (
    <div className="mx-4 mb-6 border border-white/10 bg-white/3 rounded-3xl p-4 flex flex-col gap-3">
      <div className="flex items-center gap-1.5 text-xs font-bold text-gray-400 uppercase tracking-wider">
        <SmilePlus className="w-3.5 h-3.5" /> Suggested for you
      </div>
      <div className="flex items-center gap-4">
        <img loading="lazy" decoding="async" src={post.user?.avatar || null} alt="" className="w-14 h-14 rounded-full object-cover border-2 border-neon-purple/30" />
        <div className="flex-1">
          <span className="text-white font-bold block">{post.user?.user}</span>
          <span className="text-gray-400 text-sm">{post.user?.handle}</span>
          <span className="text-[#FF6B00] text-xs font-bold mt-1 flex items-center gap-1"><Flame className="w-3 h-3" aria-hidden="true" />FLAME CREATOR</span>
        </div>
      </div>
      <div className="flex gap-2">
        <motion.button whileTap={{ scale: 0.95 }} onClick={() => setFollowed(f => !f)}
          className={`flex-1 font-bold rounded-full py-2.5 flex items-center justify-center gap-2 transition-all ${
            followed
              ? 'bg-white/10 border border-white/20 text-white'
              : 'bg-neon-purple text-white shadow-lg shadow-neon-purple/30'
          }`}>
          <Zap className="w-4 h-4 fill-current" />
          {followed ? 'Following' : 'Follow'}
        </motion.button>
        <motion.button whileTap={{ scale: 0.95 }}
          className="flex-1 bg-transparent border border-white/15 text-white font-bold rounded-full py-2.5 flex items-center justify-center gap-1.5 hover:bg-white/5">
          <X className="w-4 h-4" /> Dismiss
        </motion.button>
      </div>
    </div>
  );
}

// ─── Collab Post ──────────────────────────────────────────────
function CollabPost({ post, onLike, onComment, onShare, onSave, onReact, navigate, onPickerDown, onPickerUp, pickerPostId, triggerReaction }: any) {
  return (
    <div className="flex flex-col gap-3 pb-6 border-b border-white/5">
      <div className="flex items-center gap-3 px-4">
        <div className="flex -space-x-3">
          <img loading="lazy" decoding="async" src={post.user1.avatar || null} className="w-10 h-10 rounded-full border-2 border-[#121212] z-10 object-cover" alt="" />
          <img loading="lazy" decoding="async" src={post.user2.avatar || null} className="w-10 h-10 rounded-full border-2 border-[#121212] z-0 object-cover" alt="" />
        </div>
        <div>
          <span className="font-semibold text-white text-sm">{post.user1.handle} & {post.user2.handle}</span>
          <div className="text-xs text-neon-purple font-bold flex items-center gap-1"><Handshake className="w-3 h-3" aria-hidden="true" />COLLAB POST</div>
        </div>
        {/* The collab's creator (user1) owns the post. */}
        <div className="ml-auto">
          <PostMoreButton post={{ ...post, handle: post.handle || post.user1?.handle }} iconClassName="w-5 h-5 text-gray-500" />
        </div>
      </div>
      <div
        id={`pulse-image-${post.id}`}
        className="w-full relative aspect-square flex border-y border-white/10 overflow-hidden select-none"
        onPointerDown={() => onPickerDown?.(post.id)}
        onPointerUp={onPickerUp} onPointerLeave={onPickerUp}
        onDoubleClick={() => onLike(post.id)}
        onContextMenu={e => e.preventDefault()}
      >
        <img loading="lazy" decoding="async" src={post.image1 || null} alt="" className="w-1/2 object-cover pointer-events-none" />
        <div className="w-px h-full bg-gradient-to-b from-neon-purple via-neon-purple/50 to-transparent absolute left-1/2 z-10" />
        <img loading="lazy" decoding="async" src={post.image2 || null} alt="" className="w-1/2 object-cover pointer-events-none" />

        <AnimatePresence>
          {pickerPostId === post.id && (
            <motion.div initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0 }}
              className="absolute z-50 flex gap-2 bg-black/60 backdrop-blur-xl px-3 py-2 rounded-full border border-white/20 shadow-2xl left-1/2 -translate-x-1/2 bottom-1/4">
              {SKRIM_REACTIONS.map(r => (
                <motion.div key={r.id} whileHover={{ scale: 1.4 }} className="px-1 cursor-pointer"
                  onClick={e => { e.stopPropagation(); triggerReaction?.(post.id, r); }}>
                  <span className="text-2xl">{r.emoji}</span>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="px-4 text-sm flex items-start gap-2">
        <span className="font-bold text-white shrink-0">Collab:</span>
        <CaptionWithHashtags caption={post.caption} className="text-gray-300" />
      </div>
      <PostActions post={post} onLike={onLike} onComment={onComment} onShare={onShare} onSave={onSave} onReact={onReact} navigate={navigate} hideReshareAndSend />
    </div>
  );
}

// ─── Loading Skeleton ─────────────────────────────────────────
function PostSkeleton() {
  return (
    <div className="flex flex-col gap-3 pb-6 border-b border-white/5 animate-pulse">
      <div className="flex items-center gap-3 px-4">
        <div className="w-10 h-10 rounded-full bg-white/8" />
        <div className="w-28 h-3 bg-white/8 rounded" />
      </div>
      <div className="w-full aspect-square bg-white/5" />
      <div className="px-4 flex flex-col gap-2">
        <div className="w-full h-3 bg-white/5 rounded" />
        <div className="w-2/3 h-3 bg-white/5 rounded" />
      </div>
    </div>
  );
}

// ─── Time Capsule sealed overlay ────────────────────────────────
// Wraps an already-rendered post card (any type — text/image/video/poll/etc,
// unchanged) in a blur + lock overlay with a live countdown until
// post.unlockAt passes, then reveals the real card in place via its own
// local 1s timer — no page reload, and no dependency on posts state or the
// scheduled-pulse 30s poll. Deliberately visually distinct from a scheduled
// (not-yet-published) Pulse: a scheduled Pulse has NO card in the feed at
// all until it fires (see the skrimchat_scheduled_pulses poll below); a
// time capsule's card exists and is visible from the moment it's created,
// just sealed — this overlay is what makes that difference legible.
function SealedTimeCapsuleGate({ post, children }: { post: any; children: React.ReactNode }) {
  const [now, setNow] = useState(() => Date.now());
  const revealed = now >= post.unlockAt;

  useEffect(() => {
    if (revealed) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [revealed]);

  // When it opens, fetch the real content — before that the server sends
  // nothing readable to anyone but the author.
  useEffect(() => {
    if (!revealed || !post.sealed || !post.serverPostId) return;
    getPost(post.serverPostId)
      .then(view => window.dispatchEvent(new CustomEvent('skrimchat_capsule_opened', { detail: pulsePostViewToLegacyShape(view, resolveMyUserId()) })))
      .catch(() => { /* shown on the next refresh */ });
  }, [revealed, post.sealed, post.serverPostId]);

  if (revealed) return <>{children}</>;

  return (
    // Low round 6 (PUL-B10): tall enough that the badge never overflows a short sealed post.
    <div className="relative min-h-[260px]">
      <div className="pointer-events-none select-none blur-lg saturate-50 opacity-50" aria-hidden="true">
        {children}
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md border border-white/10 rounded-full pl-1.5 pr-3 py-1">
          <AvatarWithRing src={post.avatar} size="sm" isStory={false} username={post.handle} />
          <span className="text-white text-xs font-semibold">{post.user}</span>
        </div>
        <div className="flex flex-col items-center gap-1.5 bg-black/70 backdrop-blur-md border border-neon-purple/40 rounded-2xl px-5 py-4 shadow-[0_0_25px_rgba(176,38,255,0.25)]">
          <Lock className="w-6 h-6 text-neon-purple" />
          <span className="text-neon-purple text-xs font-black uppercase tracking-widest">Time Capsule</span>
          <span className="text-white font-bold text-lg tabular-nums">{formatCountdown(post.unlockAt - now)}</span>
          <span className="text-white/40 text-[10px]">Unlocks {formatScheduleLabel(post.unlockAt)}</span>
        </div>
      </div>
    </div>
  );
}

// ─── Real people to tag / collab with ─────────────────────────────
// The people you follow and who follow you (it used to be a list of sample
// users, which is now empty — so nobody could be tagged at all).
type PersonPick = { userId: string; user: string; handle: string; avatar: string };
let peopleCache: { at: number; list: PersonPick[] } | null = null;
function useRealPeople(): { people: PersonPick[]; loading: boolean } {
  const [people, setPeople] = useState<PersonPick[]>(peopleCache?.list || []);
  const [loading, setLoading] = useState(!peopleCache);
  useEffect(() => {
    if (peopleCache && Date.now() - peopleCache.at < 60_000) { setPeople(peopleCache.list); setLoading(false); return; }
    let alive = true;
    const me = resolveMyUserId();
    Promise.all([getFollowing(me, { limit: 200 }).catch(() => []), getFollowers(me, { limit: 200 }).catch(() => [])]).then(([a, b]) => {
      const seen = new Set<string>();
      const list: PersonPick[] = [];
      for (const p of [...a, ...b]) {
        if (!p?.userId || seen.has(p.userId) || p.userId === me) continue;
        seen.add(p.userId);
        list.push({ userId: p.userId, user: p.displayName || p.username || 'SkrimChat user', handle: p.username ? `@${p.username}` : '', avatar: p.avatarUrl || '' });
      }
      peopleCache = { at: Date.now(), list };
      if (alive) { setPeople(list); setLoading(false); }
    });
    return () => { alive = false; };
  }, []);
  return { people, loading };
}

// ─── Tag people sheet ──────────────────────────────────────────
// Search-and-select list (not on-photo position tagging — that's
// SparkCreator's job for Sparks). Pulse posts are often text-only or
// multi-image, so "who's in this" works better as a simple chip picker.
function TagPeopleSheet({ selected, onToggle, onClose }: {
  selected: { user: string; handle: string; avatar: string; userId?: string }[];
  onToggle: (u: { user: string; handle: string; avatar: string; userId?: string }) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const { people, loading } = useRealPeople();
  const results = people.filter(u =>
    u.user.toLowerCase().includes(query.toLowerCase()) || u.handle.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 z-[95]"
        onClick={onClose}
      />
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="sheet-panel w-full fixed bottom-0 left-0 right-0 z-[96] bg-[#0d0010] rounded-t-3xl border-t border-white/10 max-h-[80vh] flex flex-col"
      >
        <div className="flex justify-center pt-3 pb-1"><div className="w-10 h-1 rounded-full bg-white/20" /></div>
        <div className="flex items-center justify-between px-5 py-3 border-b border-white/8">
          <h3 className="text-white font-bold text-base">Tag people</h3>
          <button onClick={onClose} className="text-neon-purple text-sm font-bold">Done</button>
        </div>
        <div className="px-4 py-3">
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-3.5 py-2.5">
            <Search className="w-4 h-4 text-white/40" />
            <input
              autoFocus
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search people"
              className="flex-1 bg-transparent text-white text-sm outline-none placeholder-white/30"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-6">
          {results.length === 0 && (
            <p className="text-white/40 text-sm text-center px-6 py-8">
              {loading ? 'Loading your people…' : query ? 'Nobody matches that name.' : 'Follow people (or get followers) to tag them here.'}
            </p>
          )}
          {results.map(u => {
            const isSelected = selected.some((x: any) => (x.userId && x.userId === u.userId) || x.handle === u.handle);
            return (
              <button
                key={u.userId}
                onClick={() => onToggle(u)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 transition-colors"
              >
                {u.avatar ? <img loading="lazy" decoding="async" src={u.avatar} alt="" className="w-10 h-10 rounded-full object-cover" /> : <div className="w-10 h-10 rounded-full bg-gradient-to-br from-neon-purple to-neon-blue flex items-center justify-center text-white font-bold text-sm">{(u.user || '?').slice(0, 1).toUpperCase()}</div>}
                <div className="flex-1 text-left">
                  <div className="text-white text-sm font-semibold">{u.user}</div>
                  <div className="text-white/40 text-xs">{u.handle}</div>
                </div>
                {isSelected && (
                  <div className="w-5 h-5 rounded-full bg-neon-purple flex items-center justify-center">
                    <Check className="w-3.5 h-3.5 text-white" />
                  </div>
                )}
              </button>
            );
          })}
          {results.length === 0 && (
            <p className="text-center text-white/30 text-sm py-8">No one found</p>
          )}
        </div>
      </motion.div>
    </>
  );
}

// ─── Collab partner sheet ────────────────────────────────────
// Single-select search list for picking who a Collab Post is with.
// Mirrors TagPeopleSheet's look, but picking someone closes the sheet
// immediately since a collab post only ever has one partner.
function CollabPartnerSheet({ onPick, onClose }: {
  onPick: (u: { user: string; handle: string; avatar: string; userId?: string }) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const { people, loading } = useRealPeople();
  const results = people.filter(u =>
    u.user.toLowerCase().includes(query.toLowerCase()) || u.handle.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 z-[95]"
        onClick={onClose}
      />
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="sheet-panel w-full fixed bottom-0 left-0 right-0 z-[96] bg-[#0d0010] rounded-t-3xl border-t border-white/10 max-h-[80vh] flex flex-col"
      >
        <div className="flex justify-center pt-3 pb-1"><div className="w-10 h-1 rounded-full bg-white/20" /></div>
        <div className="flex items-center justify-between px-5 py-3 border-b border-white/8">
          <h3 className="text-white font-bold text-base flex items-center gap-2"><Handshake className="w-4 h-4 text-neon-purple" aria-hidden="true" />Collab with…</h3>
          <button onClick={onClose} className="text-neon-purple text-sm font-bold">Cancel</button>
        </div>
        <div className="px-4 py-3">
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-3.5 py-2.5">
            <Search className="w-4 h-4 text-white/40" />
            <input
              autoFocus
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search people"
              className="flex-1 bg-transparent text-white text-sm outline-none placeholder-white/30"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-6">
          {results.length === 0 && (
            <p className="text-white/40 text-sm text-center px-6 py-8">
              {loading ? 'Loading your people…' : query ? 'Nobody matches that name.' : 'Follow people (or get followers) to tag them here.'}
            </p>
          )}
          {results.map(u => (
            <button
              key={u.userId || u.handle}
              onClick={() => onPick(u)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 transition-colors"
            >
              {u.avatar ? <img loading="lazy" decoding="async" src={u.avatar} alt="" className="w-10 h-10 rounded-full object-cover" /> : <div className="w-10 h-10 rounded-full bg-gradient-to-br from-neon-purple to-neon-blue flex items-center justify-center text-white font-bold text-sm">{(u.user || '?').slice(0, 1).toUpperCase()}</div>}
              <div className="flex-1 text-left">
                <div className="text-white text-sm font-semibold">{u.user}</div>
                <div className="text-white/40 text-xs">{u.handle}</div>
              </div>
            </button>
          ))}
          {results.length === 0 && (
            <p className="text-center text-white/30 text-sm py-8">No one found</p>
          )}
        </div>
      </motion.div>
    </>
  );
}

// ─── MAIN PULSE SCREEN ────────────────────────────────────────
// ─── Pulse Create Sheet ──────────────────────────────────────
// One fluid composer instead of a "pick a type, then compose" wizard.
// You type like a tweet and drop in photos/a video like an Instagram
// post — Skrim decides the post shape from what you actually attached,
// so there's no upfront type lock-in and no separate "Gallery" mode
// that silently caps you at one photo.
type MediaItem = { id: string; url: string; kind: 'image' | 'video'; thumbnail?: string; file?: File };
const MAX_MEDIA = 10;

// Swatch palette for colored text posts — bright, legible-with-black-text
// colors in the same neon-leaning palette as the rest of Skrim's UI accents.
const POST_BG_COLORS = [
  '#FFD166', '#FF6B6B', '#4ECDC4', '#A78BFA', '#F472B6',
  '#34D399', '#60A5FA', '#FBBF24', '#FB7185', '#5EEAD4',
];

// Minimum lead time for a scheduled Pulse — mirrors how every real scheduler
// (Buffer, Later, even Instagram's own creator tools) refuses "right now"
// as a scheduled time, since that's just posting with extra steps.
const MIN_SCHEDULE_LEAD_MS = 5 * 60 * 1000;

function formatScheduleLabel(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
  const isTomorrow = d.toDateString() === tomorrow.toDateString();
  const time = formatClock(d);
  if (isToday) return `Today, ${time}`;
  if (isTomorrow) return `Tomorrow, ${time}`;
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}

// Live "time remaining" for a sealed time-capsule card's countdown — distinct
// from formatScheduleLabel above, which formats a fixed point in time (used
// for the composer chip/picker), not a duration.
function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return 'Unlocking…';
  const totalSeconds = Math.floor(msRemaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

// Local <input type="datetime-local"> works in naive "local time, no timezone"
// strings — converting through that round-trip (instead of toISOString, which
// is UTC) is what keeps the picker showing the time the user actually typed.
function tsToLocalInputValue(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function SchedulePicker({ isOpen, onClose, initialValue, onConfirm, onClear, title, subtitle, confirmVerb, confirmIcon: ConfirmIcon }: {
  isOpen: boolean;
  onClose: () => void;
  initialValue: number | null;
  onConfirm: (ts: number) => void;
  onClear: () => void;
  // Optional copy overrides — reused as-is (same date/time UI and 5-minute
  // minimum lead) by the Time Capsule picker below, which just needs
  // different framing, not a separate component.
  title?: string;
  subtitle?: string;
  confirmVerb?: string;
  confirmIcon?: React.ComponentType<{ className?: string }>;
}) {
  // Escape closes the picker (used for Schedule and Time Capsule) without
  // closing the composer underneath — it only handles the key while open.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen, onClose]);
  const minTs = Date.now() + MIN_SCHEDULE_LEAD_MS;
  // Low round 6 (PUL-B10): open on an hour from now (rounded to 5 minutes),
  // not on the 5-minute minimum, which was already too soon when pressed.
  const defaultTs = () => Math.ceil((Date.now() + 60 * 60000) / 300000) * 300000;
  const [draft, setDraft] = useState<string>(tsToLocalInputValue(initialValue && initialValue > minTs ? initialValue : defaultTs()));
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setDraft(tsToLocalInputValue(initialValue && initialValue > Date.now() + MIN_SCHEDULE_LEAD_MS ? initialValue : defaultTs()));
      setError('');
    }
  }, [isOpen, initialValue]);

  const quickPick = (minsFromNow: number) => {
    setDraft(tsToLocalInputValue(Date.now() + minsFromNow * 60000));
    setError('');
  };

  const handleConfirm = () => {
    const ts = new Date(draft).getTime();
    if (!ts || Number.isNaN(ts)) { setError('Pick a valid date & time'); return; }
    if (ts < Date.now() + MIN_SCHEDULE_LEAD_MS) { setError('Pick a time at least 5 minutes from now'); return; }
    onConfirm(ts);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-[95]"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="sheet-panel w-full fixed bottom-0 left-0 right-0 z-[96] bg-[#0d0010] rounded-t-3xl border-t border-white/10 px-5 pb-8 pt-3"
          >
            <div className="flex justify-center pb-3"><div className="w-10 h-1 rounded-full bg-white/20" /></div>
            <h3 className="text-white font-bold text-base mb-1">{title || 'Schedule Pulse'}</h3>
            <p className="text-white/40 text-xs mb-4">{subtitle || 'Skrim will post this for you automatically.'}</p>

            <div className="flex gap-2 mb-4">
              {[{ label: 'In 1 hour', mins: 60 }, { label: 'Tonight 8PM', mins: null }, { label: 'Tomorrow 9AM', mins: null }].map((opt, i) => (
                <button
                  key={opt.label}
                  onClick={() => {
                    if (i === 0) return quickPick(60);
                    const d = new Date();
                    if (i === 1) { d.setHours(20, 0, 0, 0); if (d.getTime() < Date.now() + MIN_SCHEDULE_LEAD_MS) d.setDate(d.getDate() + 1); }
                    if (i === 2) { d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); }
                    setDraft(tsToLocalInputValue(d.getTime()));
                    setError('');
                  }}
                  className="flex-1 text-center px-2 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 text-xs font-semibold hover:bg-white/10 hover:border-neon-purple/40 transition-colors"
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <label className="block text-white/50 text-xs font-semibold mb-1.5">Or pick exact date & time</label>
            <DateTimePicker
              label={confirmVerb === 'Seal until' ? 'Unlocks at' : 'Posts at'}
              value={draft}
              min={tsToLocalInputValue(minTs)}
              onChange={v => { setDraft(v); setError(''); }}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm outline-none focus:border-neon-purple/50"
            />
            {error && <p className="text-red-400 text-xs mt-2">{error}</p>}

            <div className="flex gap-2 mt-5">
              {initialValue && (
                <button
                  onClick={onClear}
                  className="px-4 py-3 rounded-full bg-white/5 border border-white/10 text-white/60 text-sm font-semibold"
                >
                  Clear
                </button>
              )}
              <button
                onClick={handleConfirm}
                className="flex-1 py-3 rounded-full bg-neon-purple text-white text-sm font-bold flex items-center justify-center gap-1.5"
              >
                {ConfirmIcon ? <ConfirmIcon className="w-4 h-4" /> : <Clock className="w-4 h-4" />} {confirmVerb || 'Schedule for'} {formatScheduleLabel(new Date(draft).getTime() || minTs)}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// Extract a preview frame from a video to use as a high-quality static thumbnail.
function generateVideoThumbnail(videoUrl: string): Promise<string> {
  const getFallback = (seed: string) => {
    const hash = seed.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const colors = [
      [COLORS.primary.neonPurple, COLORS.primary.neonBlue],
      ['#FF416C', '#FF4B2B'],
      ['#8A2387', '#E94057'],
      ['#3A1C71', '#D76D77'],
      ['#FF007F', '#7F00FF']
    ];
    const pair = colors[hash % colors.length];
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="100%" height="100%">
        <defs>
          <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:${pair[0]};stop-opacity:1" />
            <stop offset="100%" style="stop-color:${pair[1]};stop-opacity:1" />
          </linearGradient>
        </defs>
        <rect width="640" height="360" fill="url(#grad)" />
        <path d="M 0,30 L 640,30 M 0,90 L 640,90 M 0,150 L 640,150 M 0,210 L 640,210 M 0,270 L 640,270 M 0,330 L 640,330" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
        <path d="M 60,0 L 60,360 M 180,0 L 180,360 M 300,0 L 300,360 M 420,0 L 420,360 M 540,0 L 540,360" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
        <circle cx="320" cy="180" r="80" fill="white" opacity="0.1" filter="blur(15px)" />
        <g transform="translate(295, 155) scale(1.2)">
          <circle cx="20" cy="20" r="19" fill="rgba(0,0,0,0.4)" stroke="white" stroke-width="2" />
          <polygon points="16,12 28,20 16,28" fill="white" />
        </g>
        <text x="50%" y="80%" dominant-baseline="middle" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="16" font-weight="bold" letter-spacing="1" opacity="0.9">PULSE VIDEO</text>
      </svg>
    `.trim().replace(/"/g, "'").replace(/\n/g, '').replace(/ +/g, ' ');

    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  };

  // Add instant presets to avoid slow CORS timeouts on mock videos in Pulse Screen
  if (videoUrl.includes('mov_bbb.mp4')) {
    return Promise.resolve('https://images.unsplash.com/photo-1502082553048-f009c37129b9?w=400&h=700&fit=crop');
  }
  if (videoUrl.includes('mixkit')) {
    return Promise.resolve('https://images.unsplash.com/photo-1506318137071-a8e063b4bec0?w=400&h=700&fit=crop');
  }
  if (videoUrl.includes('vimeo.com') || videoUrl.includes('vimeo')) {
    return Promise.resolve('https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&h=700&fit=crop');
  }

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.style.display = 'none';
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    
    const timeoutId = setTimeout(() => {
      cleanup();
      resolve(getFallback(videoUrl));
    }, 1000);

    const cleanup = () => {
      clearTimeout(timeoutId);
      video.onseeked = null;
      video.onerror = null;
      video.onloadedmetadata = null;
      video.src = '';
      try {
        video.load();
      } catch (e) {}
    };

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 360;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          cleanup();
          resolve(dataUrl);
        } else {
          cleanup();
          resolve(getFallback(videoUrl));
        }
      } catch (err) {
        cleanup();
        resolve(getFallback(videoUrl));
      }
    };

    video.onerror = () => {
      cleanup();
      resolve(getFallback(videoUrl));
    };

    video.onloadedmetadata = () => {
      // Seek slightly forward to get a clear frame (avoiding initial black frame)
      video.currentTime = Math.min(0.5, video.duration || 0);
    };

    video.src = videoUrl;
    video.load();
  });
}

function PulseCreateSheet({ isOpen, onClose, currentUser, onPost, onSchedule, draft, onSaveDraft, onDiscardDraft, onOpenLongform, initialMood, onPostingStart, onPostingFailed }: {
  /** Improvements round 6 (PUL-P-I10): close on Post and give 5 s to Undo. Resolves false when undone. */
  onPostingStart?: () => Promise<boolean>;
  /** The post couldn't go (upload failed): open the composer again with everything still in it. */
  onPostingFailed?: () => void;
  /** Open with this mood already chosen (e.g. from an empty mood's "be the first" button). */
  initialMood?: string | null;
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  onPost: (post: any) => void;
  onSchedule?: (post: any, scheduledFor: number) => void;
  draft?: any | null;
  onSaveDraft?: (draft: any) => void;
  onDiscardDraft?: () => void;
  // Switches out of this fluid text/photo/video composer entirely into the
  // dedicated full-screen Article composer (see LongformComposerSheet) —
  // only offered while nothing's been typed/attached yet (see the button's
  // own visibility guard below), so there's never a "discard this draft?"
  // conflict between the two composers.
  onOpenLongform?: () => void;
}) {
  const [text, setText] = useState('');
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [mediaLimitWarning, setMediaLimitWarning] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [videoTrimStart, setVideoTrimStart] = useState<number>(0);
  const [videoTrimDuration, setVideoTrimDuration] = useState<number>(30);
  const [isReading, setIsReading] = useState(false);
  const [mood, setMood] = useState<string>(getDefaultMood());
  const [music, setMusic] = useState<{ url: string; title: string; start_ms: number; duration_s?: number } | null>(null);
  // Video posts: silence the video's own sound (e.g. so the chosen music plays instead).
  const [muteOriginal, setMuteOriginal] = useState(false);
  const [taggedUsers, setTaggedUsers] = useState<{ user: string; handle: string; avatar: string; userId?: string }[]>([]);
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [showMusicPicker, setShowMusicPicker] = useState(false);
  const [showTagPicker, setShowTagPicker] = useState(false);
  const [showSchedulePicker, setShowSchedulePicker] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [bgColor, setBgColor] = useState<string | null>(null);
  const [showPollEditor, setShowPollEditor] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [scheduledFor, setScheduledFor] = useState<number | null>(null);
  // Time Capsule: distinct from scheduledFor above — a scheduled Pulse
  // doesn't exist in the feed until it fires; a time capsule posts
  // immediately but stays sealed/blurred until timeCapsuleUnlockAt passes.
  // Mutually exclusive with scheduledFor (see the picker confirm handlers
  // below) since "doesn't exist yet" and "exists but sealed" can't both
  // describe the same post.
  const [timeCapsuleUnlockAt, setTimeCapsuleUnlockAt] = useState<number | null>(null);
  const [showTimeCapsulePicker, setShowTimeCapsulePicker] = useState(false);
  const [isCollabMode, setIsCollabMode] = useState(false);
  const [collabPartner, setCollabPartner] = useState<{ user: string; handle: string; avatar: string } | null>(null);
  const [showCollabPicker, setShowCollabPicker] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  // Improvements round 6: link card (PUL-P-I05), photo descriptions (PUL-P-I06),
  // and keeping everything when a post is undone (PUL-P-I10).
  const [linkPreview, setLinkPreview] = useState<PulseLinkPreview | null>(null);
  const [linkLoading, setLinkLoading] = useState(false);
  const [dismissedLinks, setDismissedLinks] = useState<string[]>([]);
  const [altById, setAltById] = useState<Record<string, string>>({});
  // 3D round S3: a frame with depth around a single-photo post.
  const [postFrame3d, setPostFrame3d] = useState<Frame3DId | null>(null);
  const [altEditingId, setAltEditingId] = useState<string | null>(null);
  const resumeAfterUndoRef = useRef(false);
  const counter = charCounter(text.length);
  const linkUrl = useMemo(() => firstHttpsUrl(text), [text]);
  useEffect(() => {
    if (!isOpen || !linkUrl || dismissedLinks.includes(linkUrl)) { setLinkPreview(null); setLinkLoading(false); return; }
    if (linkPreview?.url === linkUrl) return;
    let alive = true;
    setLinkLoading(true);
    const t = setTimeout(() => {
      getLinkPreview(linkUrl)
        .then((p) => { if (alive) setLinkPreview(p); })
        .catch(() => { if (alive) setLinkPreview(null); })
        .finally(() => { if (alive) setLinkLoading(false); });
    }, 600);
    return () => { alive = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkUrl, isOpen, dismissedLinks]);
  const insertEmoji = (emoji: string) => {
    const el = textareaRef.current;
    const { value, cursor } = insertAt(text, emoji, el?.selectionStart, el?.selectionEnd);
    setText(value);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(cursor, cursor); });
  };

  const reset = () => {
    setText('');
    setMedia([]);
    setMediaLimitWarning(null);
    setLinkPreview(null);
    setDismissedLinks([]);
    setAltById({}); setPostFrame3d(null);
    setAltEditingId(null);
    setVideoDuration(0);
    setVideoTrimStart(0);
    setVideoTrimDuration(30);
    setIsReading(false);
    setMood(getDefaultMood());
    setMuteOriginal(false);
    setMusic(null);
    setTaggedUsers([]);
    setShowMoodPicker(false);
    setShowMusicPicker(false);
    setShowTagPicker(false);
    setShowSchedulePicker(false);
    setShowColorPicker(false);
    setBgColor(null);
    setShowPollEditor(false);
    setPollOptions(['', '']);
    setScheduledFor(null);
    setTimeCapsuleUnlockAt(null);
    setShowTimeCapsulePicker(false);
    setIsCollabMode(false);
    setCollabPartner(null);
    setShowCollabPicker(false);
  };

  useEffect(() => {
    const video = previewVideoRef.current;
    if (!video || !media.some(m => m.kind === 'video')) return;

    video.currentTime = videoTrimStart;

    const handleTimeUpdate = () => {
      const maxTime = videoTrimStart + videoTrimDuration;
      if (video.currentTime >= maxTime || video.currentTime < videoTrimStart) {
        video.currentTime = videoTrimStart;
      }
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [media, videoTrimStart, videoTrimDuration]);

  // Hydrate from a selected draft when the sheet opens with one — runs only
  // on the isOpen transition (not on every draft object change) so editing
  // doesn't get stomped by a stale prop re-render.
  useEffect(() => {
    if (isOpen && draft) {
      setText(draft.text || '');
      setMedia(draft.media || []);
      setMood(draft.mood || getDefaultMood());
      setMusic(draft.music || null);
      setTaggedUsers(draft.taggedUsers || []);
      setScheduledFor(draft.scheduledFor && draft.scheduledFor > Date.now() ? draft.scheduledFor : null);
      setTimeCapsuleUnlockAt(draft.timeCapsuleUnlockAt && draft.timeCapsuleUnlockAt > Date.now() ? draft.timeCapsuleUnlockAt : null);
      if (draft.collabPartner) { setIsCollabMode(true); setCollabPartner(draft.collabPartner); }
      setBgColor(draft.bgColor || null);
      setPollOptions(draft.pollOptions || ['', '']);
      setShowPollEditor(!!(draft.pollOptions && draft.pollOptions.length > 0));
    } else if (isOpen && resumeAfterUndoRef.current) {
      // Undo after Post (PUL-P-I10): everything the person wrote is still here.
      resumeAfterUndoRef.current = false;
    } else if (isOpen && !draft) {
      reset();
      if (initialMood) setMood(initialMood);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Inserts a hashtag token at the cursor (or appends one) instead of just
  // tacking "#" on the end — typing immediately after tapping #Tag should
  // feel like writing a tag, not bolting text onto whatever was already there.
  const insertHashtag = () => {
    const el = textareaRef.current;
    if (!el) { setText(t => (t ? t + ' #' : '#')); return; }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const needsSpaceBefore = start > 0 && !/\s/.test(text[start - 1] ?? ' ');
    const insert = `${needsSpaceBefore ? ' ' : ''}#`;
    const next = text.slice(0, start) + insert + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + insert.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const toggleTaggedUser = (u: { user: string; handle: string; avatar: string }) => {
    setTaggedUsers(prev =>
      prev.some(x => x.handle === u.handle) ? prev.filter(x => x.handle !== u.handle) : [...prev, u]
    );
  };

  const validPollOptions = pollOptions.map(o => o.trim()).filter(Boolean);
  const isPollMode = showPollEditor;
  // A poll needs a question (text) and at least 2 filled-in options to be
  // postable — anything less isn't a real poll yet.
  const hasContent = isPollMode
    ? text.trim().length > 0 && validPollOptions.length >= 2
    : text.trim().length > 0 || media.length > 0;

  // Closing with unsaved content behaves like X/Instagram: it's saved as a
  // draft automatically rather than silently thrown away. Scheduling info
  // isn't carried into the draft — a draft is "not posted yet" by definition,
  // so resuming it should re-open the schedule picker fresh rather than
  // silently re-arming a timestamp that may now be in the past.
  const handleClose = () => {
    const draftHasContent = text.trim().length > 0 || media.length > 0 || validPollOptions.length > 0;
    if (draftHasContent && onSaveDraft) {
      // Low round 6 (PUL-B13): the collab partner, schedule and capsule time are kept too.
      onSaveDraft({
        text, media, mood, music, taggedUsers, bgColor, pollOptions: isPollMode ? pollOptions : undefined,
        collabPartner: isCollabMode ? collabPartner : undefined,
        scheduledFor: scheduledFor && scheduledFor > Date.now() ? scheduledFor : undefined,
        timeCapsuleUnlockAt: timeCapsuleUnlockAt && timeCapsuleUnlockAt > Date.now() ? timeCapsuleUnlockAt : undefined,
      });
    } else if (!draftHasContent && draft && onDiscardDraft) {
      onDiscardDraft();
    }
    reset();
    onClose();
  };

  const handleDiscard = () => {
    onDiscardDraft?.();
    reset();
    onClose();
  };

  // Autosize the textarea so a one-liner stays compact and a longer
  // thought grows the box instead of scrolling inside a fixed area.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [text, isOpen]);

  // Reading a fresh batch of files NEVER clears what's already attached —
  // this is the actual fix for "only one image adds": the old composer
  // replaced the whole images array on every file-input change. Here we
  // always append, whether it's the first photo or the fifth, and a mix
  // of images + a single video is allowed in one post (capped to keep
  // the gallery viewer sane — one video per post, since autoplay-scrubbing
  // five videos in one card isn't a real pattern on any platform).
  const handleFiles = (fileList: FileList | null) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const hasVideoAlready = media.some(m => m.kind === 'video');
    const room = MAX_MEDIA - media.length;
    const usable = files.slice(0, Math.max(room, 0)).filter(f => {
      if (f.type.startsWith('video/')) return !hasVideoAlready && media.length === 0; // video must be the only attachment
      return f.type.startsWith('image/');
    });
    if (!usable.length) return;

    setIsReading(true);
    setMediaLimitWarning(null);

    Promise.all(usable.map(f => new Promise<MediaItem>(resolve => {
      const r = new FileReader();
      r.onload = () => {
        const fileUrl = r.result as string;
        if (f.type.startsWith('video/')) {
          const videoElement = document.createElement('video');
          videoElement.preload = 'metadata';
          const objectUrl = URL.createObjectURL(f);
          videoElement.src = objectUrl;
          videoElement.onloadedmetadata = () => {
            URL.revokeObjectURL(objectUrl);
            const duration = videoElement.duration;
            setVideoDuration(duration);
            setVideoTrimStart(0);
            setVideoTrimDuration(Math.min(30, duration));

            let warning: string | null = null;
            if (duration > 120) {
              warning = `Video auto-trimmed! Length exceeds the 2-minute standard. It will auto-trim to the first 2 minutes (120s).`;
            } else if (duration < 30) {
              warning = `Video is too short (${Math.floor(duration)}s). The minimum is 30s; it will auto-loop to meet the standard.`;
            } else {
              warning = `Standard met! Video duration is ${Math.floor(duration)}s (within the 30s to 2 min range).`;
            }
            setMediaLimitWarning(warning);

            // Clean up videoElement right away
            videoElement.onloadedmetadata = null;
            videoElement.onerror = null;
            videoElement.src = '';
            try { videoElement.load(); } catch (e) {}

            generateVideoThumbnail(fileUrl)
               .then(thumb => {
                 resolve({
                   id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                   url: fileUrl,
                   kind: 'video',
                   thumbnail: thumb,
                   file: f,
                 });
               })
               .catch((err) => {
                 console.error("Failed to generate video thumbnail:", err);
                 resolve({
                   id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                   url: fileUrl,
                   kind: 'video',
                   file: f,
                 });
               });
           };
           videoElement.onerror = () => {
             videoElement.onloadedmetadata = null;
             videoElement.onerror = null;
             videoElement.src = '';
             try { videoElement.load(); } catch (e) {}
 
             generateVideoThumbnail(fileUrl)
               .then(thumb => {
                 resolve({
                   id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                   url: fileUrl,
                   kind: 'video',
                   thumbnail: thumb,
                   file: f,
                 });
               })
               .catch((err) => {
                 console.error("Failed to generate video thumbnail:", err);
                 resolve({
                   id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                   url: fileUrl,
                   kind: 'video',
                   file: f,
                 });
               });
           };
         } else {
           compressImage(fileUrl)
             .then(compressedUrl => {
               resolve({
                 id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                 url: compressedUrl,
                 kind: 'image',
                 file: f,
               });
             })
             .catch((err) => {
               console.error("Failed to compress image:", err);
               resolve({
                 id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                 url: fileUrl,
                 kind: 'image',
                 file: f,
               });
             });
        }
      };
      r.readAsDataURL(f);
    })))
    .then(async (items) => {
      // Auto-moderation gate: every image/video is scanned before it's
      // allowed into the composer. Flagged media is dropped automatically —
      // no confirmation from the poster or manual review is required.
      const { results, anyFlagged } = await scanMediaBatch(items);
      const passed = results.filter(r => !r.moderation.flagged);
      if (anyFlagged) {
        results.filter(r => r.moderation.flagged).forEach(r => {
          useModerationLogStore.getState().logAutoBlock({
            surface: 'pulse',
            mediaKind: r.kind,
            score: r.moderation.score,
            categories: r.moderation.categories,
            source: r.moderation.source,
            userHandle: currentUser?.handle,
          });
        });
        setMediaLimitWarning('Some of your media was removed automatically for violating our adult-content guidelines.');
      }
      setMedia(prev => [...prev, ...passed]);
      setIsReading(false);
    });
  };

  // A picture handed over by another screen (Skrim Rail's travel card) when the composer opens.
  useEffect(() => {
    if (!isOpen || draft) return;
    const handed = takePendingPostFile('post');
    if (!handed) return;
    const list = new DataTransfer();
    list.items.add(handed.file);
    handleFiles(list.files);
    if (handed.caption) setText(handed.caption);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it opens
  }, [isOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files);
    e.target.value = ''; // allow re-picking the same file later
  };

  const removeMedia = (id: string) => {
    setMedia(prev => {
      const remaining = prev.filter(m => m.id !== id);
      if (!remaining.some(m => m.kind === 'video')) {
        setMediaLimitWarning(null);
      }
      return remaining;
    });
  };

  const handlePost = async () => {
    if (isCollabMode) {
      if (!collabPartner || media.filter(m => m.kind === 'image').length !== 2 || media.length !== 2) return;
    } else if (isPollMode) {
      if (!text.trim() || validPollOptions.length < 2) return;
    } else if (!text.trim() && media.length === 0) {
      return;
    }
    const id = `pulse_${Date.now()}`;

    // PUL-P-I10: the sheet closes now and a "Posting…" bar gives 5 seconds to Undo.
    const goingLiveNow = !(scheduledFor && scheduledFor > Date.now());
    if (goingLiveNow && onPostingStart) {
      resumeAfterUndoRef.current = true;
      const go = await onPostingStart();
      if (!go) return; // undone: the composer opens again as it was
      resumeAfterUndoRef.current = false;
    }

    // Upload all attached files in parallel to S3. A failed upload here
    // must not silently continue — `item.url` would still be the local
    // blob: URL created when the file was picked, and that value is what
    // ends up in the real backend's `mediaUrl` (see buildPulseCreateInput/
    // publishPulse below) if we let it through: a blob: URL is meaningless
    // to any other viewer, and even breaks on THIS device after reload.
    let uploadFailed = false;
    let uploadError: unknown = null;
    setMediaLimitWarning(null);
    const uploadedMediaItems = await Promise.all(
      media.map(async (item) => {
        if (item.file) {
          try {
            const result = await uploadToS3(item.file, 'pulse-media', id, item.file.name);
            return {
              ...item,
              url: result.url,
            };
          } catch (err) {
            console.warn(`Upload failed for ${item.id}`, err);
            uploadFailed = true;
            uploadError = err;
          }
        }
        return item;
      })
    );

    if (uploadFailed) {
      // PUL-I04: say why (uploads not set up on this server, no connection…).
      setMediaLimitWarning(`${uploadErrorMessage(uploadError)}`);
      if (goingLiveNow && onPostingStart) { resumeAfterUndoRef.current = true; onPostingFailed?.(); }
      return;
    }

    // A song uploaded from this device is only a local blob: link — upload
    // it too, so everyone else can hear it.
    let postMusic = music;
    try {
      postMusic = await ensureUploadedMusic(music, 'pulse-media', id);
    } catch (err) {
      console.warn('Music upload failed', err);
      setMediaLimitWarning('Your song couldn’t be uploaded, please try again.');
      if (goingLiveNow && onPostingStart) { resumeAfterUndoRef.current = true; onPostingFailed?.(); }
      return;
    }

    const base = {
      id,
      user: currentUser?.displayName || currentUser?.username || 'You',
      handle: `@${currentUser?.username || 'you'}`,
      avatar: currentUser?.avatar || '',
      time: 'now',
      createdAt: Date.now(),
      likes: 0,
      comments: 0,
      shares: 0,
      reactions: { pulse: 0, blaze: 0, vibe: 0, nova: 0, slay: 0 },
      isLiked: false,
      isSaved: false,
      mood,
      music: postMusic,
      audioUrl: postMusic?.url || undefined,
      taggedUsers,
      // PUL-P-I05 / PUL-P-I06
      ...(linkPreview && !dismissedLinks.includes(linkPreview.url) ? { linkPreview } : {}),
    };

    const video = uploadedMediaItems.find(m => m.kind === 'video');
    const images = uploadedMediaItems.filter(m => m.kind === 'image').map(m => m.url);
    const firstImage = uploadedMediaItems.find(m => m.kind === 'image');
    const firstImageAlt = firstImage ? (altById[firstImage.id] || '').trim() || undefined : undefined;

    let newPost: any;
    if (isCollabMode && collabPartner) {
      newPost = {
        ...base,
        type: 'collab_post',
        user1: { user: currentUser?.username || 'You', handle: `@${currentUser?.handle || 'you'}`, avatar: currentUser?.avatar || '' },
        user2: collabPartner,
        image1: images[0],
        image2: images[1] || images[0],
        caption: text,
      };
    } else if (isPollMode) {
      newPost = { ...base, type: 'poll', text, pollOptions: validPollOptions };
    } else if (video) {
      const trimmedVideoSrc = videoDuration > 0
        ? `${video.url}#t=${videoTrimStart},${videoTrimStart + videoTrimDuration}`
        : video.url;
      newPost = { 
        ...base, 
        type: 'video_thumb', 
        videoSrc: trimmedVideoSrc, 
        thumbnail: video.thumbnail || video.url, 
        image: video.thumbnail || video.url, 
        caption: text, 
        duration: `${Math.floor(videoTrimDuration)}s`,
        muteOriginal,
      };
    } else if (images.length > 1) {
      newPost = { ...base, type: 'multi_image', images, image: images[0], caption: text, imageAlt: firstImageAlt };
    } else if (images.length === 1) {
      newPost = { ...base, type: 'image', image: images[0], caption: text, imageAlt: firstImageAlt, ...(postFrame3d ? { frame3d: postFrame3d } : {}) };
    } else {
      newPost = { ...base, type: 'text', text, bgColor: bgColor || undefined };
    }

    if (scheduledFor && scheduledFor > Date.now()) {
      onSchedule?.(newPost, scheduledFor);
    } else if (timeCapsuleUnlockAt && timeCapsuleUnlockAt > Date.now()) {
      // Unlike scheduling, a time capsule posts NOW — it's immediately in
      // the feed (onPost, same as a normal post), just rendered sealed
      // (see SealedTimeCapsuleGate) until unlockAt passes.
      onPost({ ...newPost, isTimeCapsule: true, unlockAt: timeCapsuleUnlockAt });
    } else {
      onPost(newPost);
      // Notify anyone @mentioned in the caption or tagged in the photo —
      // only for posts going live now; scheduled posts are notified when
      // they actually publish (see the scheduled-post publish flow below).
    }
    if (draft && onDiscardDraft) onDiscardDraft();
    reset();
  };

  const canPost = isCollabMode
    ? (!!collabPartner && media.length === 2 && media.every(m => m.kind === 'image'))
    : isPollMode
      ? (text.trim().length > 0 && validPollOptions.length >= 2)
      : (text.trim().length > 0 || media.length > 0);
  // PUL-I01: over 4000 characters can't be posted (the counter shows red).
  const canPostNow = canPost && text.length <= PULSE_MAX_CHARS;
  const isScheduling = !!scheduledFor && scheduledFor > Date.now();
  const isSealingCapsule = !!timeCapsuleUnlockAt && timeCapsuleUnlockAt > Date.now();
  const hasVideo = media.some(m => m.kind === 'video');

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-[80] backdrop-blur-sm"
            onClick={handleClose}
          />
          {/* Sheet */}
          <motion.div
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="sheet-panel w-full fixed bottom-0 left-0 right-0 sm:mx-auto sm:max-w-[560px] z-[90] bg-[#0d0010] rounded-t-3xl border-t border-white/10 max-h-[90vh] flex flex-col"
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/8">
              <button onClick={handleClose} className="text-white/50 text-sm">Cancel</button>
              <span className="text-white font-bold text-base">{isScheduling ? 'Schedule Pulse' : isSealingCapsule ? 'Time Capsule Pulse' : 'New Pulse'}</span>
              <button
                onClick={handlePost}
                disabled={!canPostNow}
                className={`text-sm font-bold px-4 py-1.5 rounded-full transition-all ${canPostNow ? 'bg-neon-purple text-white' : 'bg-white/10 text-white/30'}`}
              >
                {isScheduling ? 'Schedule' : isSealingCapsule ? 'Seal' : 'Post'}
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
              {/* User row */}
              <div className="flex items-center gap-3">
                <AvatarWithRing src={currentUser?.avatar} size="sm" isStory={false} showOnlineDot username={currentUser?.handle} />
                <span className="text-white font-semibold text-sm">{currentUser?.username || 'You'}</span>
              </div>

              {/* Text area — grows with content, no caption/post-type split.
                  When a background color is picked, it wraps in a colored
                  card preview so what you see while typing is what posts. */}
              {bgColor ? (
                <div className="rounded-2xl p-4" style={{ backgroundColor: bgColor }}>
                  <textarea
                    ref={textareaRef}
                    autoFocus
                    value={text}
                    onChange={e => setText(e.target.value)}
                    placeholder="What's happening?"
                    rows={3}
                    className="w-full bg-transparent text-black text-[19px] font-semibold leading-relaxed placeholder-black/40 resize-none outline-none min-h-[60px]"
                  />
                </div>
              ) : (
                <textarea
                  ref={textareaRef}
                  autoFocus
                  value={text}
                  onChange={e => setText(e.target.value)}
                  placeholder={isPollMode ? 'Ask a question…' : "What's happening?"}
                  rows={3}
                  className="w-full bg-transparent text-white text-[17px] leading-relaxed placeholder-white/25 resize-none outline-none min-h-[60px]"
                />
              )}
              {/* PUL-I01: character counter, red at 3980 and over 4000 */}
              {counter.show && (
                <p data-testid="composer-char-counter" aria-live="polite"
                  className={`self-end text-xs font-semibold tabular-nums ${counter.tone === 'over' ? 'text-red-400' : counter.tone === 'warn' ? 'text-amber-300' : 'text-white/40'}`}>
                  {counter.label}{text.length > PULSE_MAX_CHARS ? ` · ${text.length - PULSE_MAX_CHARS} over the limit` : ''}
                </p>
              )}
              {/* PUL-P-I05: link card for the first https link, with Remove */}
              {!isPollMode && (linkLoading || linkPreview) && (
                <LinkCard
                  preview={linkPreview}
                  loading={linkLoading && !linkPreview}
                  onRemove={() => { if (linkUrl) setDismissedLinks(prev => [...prev, linkUrl]); setLinkPreview(null); }}
                />
              )}

              {/* Poll editor — 2 to 4 options, inline under the question text.
                  Lives in the composer (not a separate sheet) since a poll
                  is really just "text post + structured choices", same
                  spirit as how media attaches without a modal. */}
              {isPollMode && (
                <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 p-3">
                  {pollOptions.map((opt, i) => (
                    <div key={`poll-creator-opt-${i}`} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={opt}
                        onChange={e => setPollOptions(prev => prev.map((o, idx) => idx === i ? e.target.value : o))}
                        placeholder={`Option ${i + 1}`}
                        maxLength={60}
                        className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm outline-none focus:border-neon-purple/50"
                      />
                      {pollOptions.length > 2 && (
                        <button aria-label="Close"
                          onClick={() => setPollOptions(prev => prev.filter((_, idx) => idx !== i))}
                          className="hit-44 w-8 h-8 shrink-0 rounded-full bg-white/5 flex items-center justify-center text-white/40 hover:text-red-400"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {pollOptions.length < 4 && (
                    <button
                      onClick={() => setPollOptions(prev => [...prev, ''])}
                      className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-neon-purple text-xs font-semibold hover:bg-neon-purple/10 transition-colors"
                    >
                      <Plus className="w-4 h-4" /> Add option
                    </button>
                  )}
                  <button
                    onClick={() => { setShowPollEditor(false); setPollOptions(['', '']); }}
                    className="text-white/30 text-xs self-start hover:text-white/50"
                  >
                    Remove poll
                  </button>
                </div>
              )}

              {/* Media preview — Instagram-style grid, but lives inline under the text like a tweet attachment */}
              {media.length > 0 && !isPollMode && !bgColor && (
                <div className="flex flex-col gap-2">
                  <div className={`grid gap-2 ${media.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                    {media.map(item => (
                      <div key={item.id} className={`relative rounded-xl overflow-hidden bg-black ${media.length === 1 && item.kind === 'video' ? 'aspect-video' : 'aspect-square'}`}>
                        {item.kind === 'video' ? (
                          <video ref={previewVideoRef} src={item.url || null} className="w-full h-full object-cover" controls />
                        ) : (
                          <img loading="lazy" decoding="async" src={item.url || null} alt={altById[item.id] || ''} className="w-full h-full object-cover" />
                        )}
                        {/* PUL-P-I06: describe the photo for people using screen readers */}
                        {item.kind === 'image' && (
                          <button type="button" onClick={() => setAltEditingId(item.id)} data-testid="alt-text-button"
                            className="absolute bottom-1.5 left-1.5 min-h-8 px-2 rounded-full bg-black/60 backdrop-blur text-white text-[11px] font-bold">
                            {altById[item.id] ? 'ALT ✓' : '+ ALT'}
                          </button>
                        )}
                        <button aria-label="Remove"
                          onClick={() => removeMedia(item.id)}
                          className="hit-44 absolute top-1.5 right-1.5 w-6 h-6 bg-black/60 rounded-full flex items-center justify-center"
                        >
                          <X className="w-3.5 h-3.5 text-white" />
                        </button>
                      </div>
                    ))}
                    {!hasVideo && media.length < MAX_MEDIA && (
                      <button aria-label="Add"
                        onClick={() => fileInputRef.current?.click()}
                        className="aspect-square rounded-xl border-2 border-dashed border-white/20 flex items-center justify-center hover:border-neon-purple/50 hover:bg-neon-purple/5 transition-colors"
                      >
                        <Plus className="w-6 h-6 text-white/30" />
                      </button>
                    )}
                  </div>
                  {altEditingId && media.some(m => m.id === altEditingId) && (
                    <div className="rounded-xl border border-white/10 bg-white/5 p-3 flex flex-col gap-2" data-testid="alt-text-editor">
                      <label htmlFor="pulse-alt-text" className="text-white/80 text-xs font-semibold">Describe this photo</label>
                      <textarea id="pulse-alt-text" rows={2} maxLength={500}
                        value={altById[altEditingId] || ''}
                        onChange={e => setAltById(prev => ({ ...prev, [altEditingId]: e.target.value }))}
                        placeholder="For example: My sister laughing on a beach at sunset"
                        className="w-full bg-transparent text-white text-sm outline-none resize-none placeholder-white/30" />
                      <div className="flex items-center justify-between">
                        <span className="text-white/40 text-[11px]">Read out by screen readers, and shown if the photo can't load.</span>
                        <button type="button" onClick={() => setAltEditingId(null)} className="min-h-9 px-3 rounded-full bg-neon-purple text-white text-xs font-bold">Done</button>
                      </div>
                    </div>
                  )}
                  {/* 3D round S3: a frame for a single-photo post. */}
                  {media.length === 1 && media[0].kind === 'image' && (
                    <div role="radiogroup" aria-label="Frame" className="flex flex-wrap items-center gap-1.5">
                      <span className="text-white/50 text-[11px] font-bold mr-1">Frame</span>
                      {([null, ...FRAME_3D_IDS] as const).map((id) => (
                        <button
                          key={id ?? 'none'}
                          type="button"
                          role="radio"
                          aria-checked={postFrame3d === id}
                          onClick={() => setPostFrame3d(id)}
                          className={`min-h-9 px-3 rounded-full text-[11px] font-bold border ${postFrame3d === id ? 'bg-neon-purple/30 border-neon-purple text-white' : 'bg-white/5 border-white/10 text-white/70'}`}
                        >
                          {id ? FRAME_3D_META[id].label : 'None'}
                        </button>
                      ))}
                    </div>
                  )}
                  {mediaLimitWarning && (
                    <div className="p-2.5 rounded-xl bg-neon-purple/10 border border-neon-purple/25 flex items-center gap-2 text-xs text-white/90">
                      <Zap className="w-4 h-4 shrink-0 text-neon-purple" aria-hidden="true" />
                      <span className="font-medium">{mediaLimitWarning}</span>
                    </div>
                  )}

                  {/* Video Trimmer widget for Pulse */}
                  {videoDuration > 0 && media.some(m => m.kind === 'video') && (
                    <div className="bg-skrim-surface border border-neon-purple/30 rounded-2xl p-4 flex flex-col gap-4 mt-1 shadow-[0_8px_32px_rgba(176,38,255,0.08)]">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-neon-purple font-black uppercase tracking-widest flex items-center gap-1"><Scissors className="w-3 h-3" aria-hidden="true" />Video Trimmer</span>
                          <span className="text-[10px] bg-white/5 border border-white/10 text-white/60 px-2 py-0.5 rounded-full truncate max-w-[150px] font-medium">
                            Clip Region Selector
                          </span>
                        </div>
                        {/* Duration Selector */}
                        <div className="flex bg-white/5 p-0.5 rounded-lg border border-white/10">
                          {[30, 60, 120].map(d => {
                            if (videoDuration < d) return null;
                            return (
                              <button
                                key={d}
                                type="button"
                                onClick={() => {
                                  const actualD = Math.min(d, videoDuration);
                                  setVideoTrimDuration(actualD);
                                  if (videoTrimStart + actualD > videoDuration) {
                                    setVideoTrimStart(Math.max(0, videoDuration - actualD));
                                  }
                                }}
                                className={`px-2.5 py-1 rounded-md text-[9px] font-bold transition-all ${videoTrimDuration === d ? 'bg-neon-purple text-white' : 'text-white/40 hover:text-white'}`}
                              >
                                {d >= 60 ? `${d / 60}m` : `${d}s`}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Filmstrip Track representation */}
                      <div className="relative h-6 bg-white/5 rounded-lg overflow-hidden border border-white/10 flex items-center">
                        <div className="absolute inset-0 flex items-center justify-between px-1 gap-[3px] opacity-25 pointer-events-none">
                          {Array.from({ length: 12 }).map((_, idx) => (
                            <div key={idx} className="flex-1 h-5 border border-white/10 rounded-sm bg-gradient-to-b from-white/5 to-transparent flex flex-col justify-between p-0.5">
                              <div className="flex justify-between">
                                <div className="w-1 h-1 rounded-full bg-white/40" />
                                <div className="w-1 h-1 rounded-full bg-white/40" />
                              </div>
                              <div className="flex justify-between">
                                <div className="w-1 h-1 rounded-full bg-white/40" />
                                <div className="w-1 h-1 rounded-full bg-white/40" />
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Highlighted selection area */}
                        <div 
                          className="absolute h-full bg-gradient-to-r from-neon-purple/20 to-neon-blue/20 border-l-2 border-r-2 border-neon-blue flex items-center justify-between shadow-[inset_0_0_12px_rgba(0,240,255,0.15)]"
                          style={{ 
                            left: `${(videoTrimStart / videoDuration) * 100}%`, 
                            width: `${(videoTrimDuration / videoDuration) * 100}%` 
                          }}
                        >
                          <div className="w-1 h-3 bg-neon-blue rounded-full ml-0.5" />
                          <div className="w-1 h-3 bg-neon-blue rounded-full mr-0.5" />
                        </div>
                      </div>

                      {/* Sliders and Labels */}
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between items-center text-[10px] text-white/50 font-medium font-mono">
                          <span>Start: {Math.floor(videoTrimStart)}s</span>
                          <span>End: {Math.floor(videoTrimStart + videoTrimDuration)}s</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(0, videoDuration - videoTrimDuration)}
                          step={0.5}
                          value={videoTrimStart}
                          onChange={e => {
                            setVideoTrimStart(Number(e.target.value));
                          }}
                          className="w-full accent-neon-blue cursor-ew-resize py-1"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {isReading && (
                <div className="flex items-center gap-2 text-white/40 text-xs">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Adding media…
                </div>
              )}

              {isCollabMode && (
                <div className="flex flex-wrap items-center gap-2">
                  {collabPartner ? (
                    <button
                      onClick={() => setShowCollabPicker(true)}
                      className="flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full bg-neon-purple/10 border border-neon-purple/30 text-neon-purple text-xs font-semibold"
                    >
                      <img loading="lazy" decoding="async" src={collabPartner.avatar || null} alt="" className="w-5 h-5 rounded-full object-cover" />
                      <Handshake className="w-3.5 h-3.5" aria-hidden="true" />{collabPartner.handle}
                    </button>
                  ) : (
                    <button
                      onClick={() => setShowCollabPicker(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neon-purple/10 border border-neon-purple/30 text-neon-purple text-xs font-semibold"
                    >
                      <Users className="w-3.5 h-3.5" /> Choose a collab partner
                    </button>
                  )}
                  <span className={`text-[11px] ${media.length > 2 || media.some(m => m.kind !== 'image') ? 'text-red-400' : 'text-white/30'}`}>{media.length > 2 ? `A collab post takes exactly 2 photos. Remove ${media.length - 2}.` : media.some(m => m.kind !== 'image') ? 'A collab post takes photos only.' : 'Add 2 photos: yours, then theirs'}</span>
                </div>
              )}

              {/* Selected mood / music / tagged-people / scheduled-time / time-capsule
                  chips — only shown once set, so the composer stays clean until you
                  actually attach something. */}
              {(music || taggedUsers.length > 0 || scheduledFor || timeCapsuleUnlockAt || media.some(m => m.kind === 'video')) && (
                <div className="flex flex-wrap gap-2">
                  {media.some(m => m.kind === 'video') && (
                    <button
                      type="button"
                      aria-pressed={muteOriginal}
                      onClick={() => setMuteOriginal(v => !v)}
                      title={muteOriginal ? 'The video’s own sound is off' : 'The video’s own sound is on'}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold transition-colors ${muteOriginal ? 'bg-neon-pink/10 border-neon-pink/40 text-neon-pink' : 'bg-white/5 border-white/15 text-white/70 hover:bg-white/10'}`}
                    >
                      {muteOriginal ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      {muteOriginal ? 'Original sound off' : 'Original sound on'}
                    </button>
                  )}
                  {scheduledFor && (
                    <button
                      onClick={() => setScheduledFor(null)}
                      className="flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-full bg-gold/10 border border-gold/30 text-gold text-xs font-semibold"
                    >
                      <Clock className="w-3.5 h-3.5" /> {formatScheduleLabel(scheduledFor)}
                      <X className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  )}
                  {timeCapsuleUnlockAt && (
                    <button
                      onClick={() => setTimeCapsuleUnlockAt(null)}
                      className="flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-full bg-neon-purple/10 border border-neon-purple/30 text-neon-purple text-xs font-semibold"
                    >
                      <Lock className="w-3.5 h-3.5" /> Unlocks {formatScheduleLabel(timeCapsuleUnlockAt)}
                      <X className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  )}
                  {music && (
                    <button
                      onClick={() => setMusic(null)}
                      className="flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-full bg-neon-blue/10 border border-neon-blue/30 text-neon-blue text-xs font-semibold"
                    >
                      <Music className="w-3.5 h-3.5" /> {music.title}
                      <X className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  )}
                  {taggedUsers.map(u => (
                    <button
                      key={u.handle}
                      onClick={() => toggleTaggedUser(u)}
                      className="flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-full bg-neon-purple/10 border border-neon-purple/30 text-neon-purple text-xs font-semibold"
                    >
                      <Tag className="w-3.5 h-3.5" /> {u.handle}
                      <X className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Attach bar — always visible, like a tweet composer's toolbar */}
            {/* Low round 6 (PUL-B15): wraps onto a second row on a phone instead of hiding tools off the edge. */}
            {/* Low round 12 (VIS-B16): every tool shows in the same colour until it is turned on. */}
            {/* Improvements round 6 (PUL-P-I10): the tools sit in a tidy grid (two rows on a wide screen), never off the edge. */}
            <div data-testid="composer-tools" className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] items-center gap-1 px-4 py-3 border-t border-white/8 [&>button]:justify-center [&>button]:min-w-0 [&>button]:whitespace-nowrap [&>button]:overflow-hidden">
              <ComposerEmojiButton onPick={insertEmoji} />
              {media.length === 0 && !isPollMode && !bgColor && (
                <>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-11 flex items-center gap-1.5 px-2.5 py-2 rounded-full text-white/70 hover:bg-white/10 hover:text-white transition-colors text-xs font-semibold shrink-0"
                  >
                    <ImageIcon className="w-5 h-5" /> Photos
                  </button>
                  {!isCollabMode && (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-11 flex items-center gap-1.5 px-2.5 py-2 rounded-full text-white/70 hover:bg-white/10 hover:text-white transition-colors text-xs font-semibold shrink-0"
                    >
                      <Video className="w-5 h-5" /> Video
                    </button>
                  )}
                </>
              )}
              {media.length === 0 && !isPollMode && !isCollabMode && (
                <button
                  onClick={() => setShowColorPicker(true)}
                  className={`min-h-11 flex items-center gap-1.5 px-2.5 py-2 rounded-full transition-colors text-xs font-semibold shrink-0 ${bgColor ? 'bg-white/10' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
                  style={bgColor ? { color: bgColor } : undefined}
                >
                  <span className="w-5 h-5 rounded-full border border-white/30 shrink-0" style={{ backgroundColor: bgColor || 'transparent' }} />
                  Color
                </button>
              )}
              {media.length === 0 && !bgColor && !isCollabMode && (
                <button
                  onClick={() => setShowPollEditor(v => !v)}
                  className={`min-h-11 flex items-center gap-1.5 px-2.5 py-2 rounded-full transition-colors text-xs font-semibold shrink-0 ${isPollMode ? 'text-neon-purple bg-neon-purple/10' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
                >
                  <BarChart3 className="w-5 h-5" /> Poll
                </button>
              )}
              {/* Article entry point — only while this composer is still
                  blank, so switching over never has to reconcile with
                  partially-typed short-post state (media/poll/collab/color). */}
              {media.length === 0 && !isPollMode && !isCollabMode && !bgColor && text.trim() === '' && onOpenLongform && (
                <button
                  onClick={() => { reset(); onClose(); onOpenLongform(); }}
                  className="min-h-11 flex items-center gap-1.5 px-2.5 py-2 rounded-full text-white/70 hover:bg-white/10 hover:text-white transition-colors text-xs font-semibold shrink-0"
                >
                  <BookOpen className="w-5 h-5" /> Write
                </button>
              )}
              {!isPollMode && !bgColor && (
                <button
                  onClick={() => {
                    if (isCollabMode) {
                      setIsCollabMode(false);
                      setCollabPartner(null);
                    } else {
                      setIsCollabMode(true);
                      setShowCollabPicker(true);
                    }
                  }}
                  className={`min-h-11 flex items-center gap-1.5 px-2.5 py-2 rounded-full transition-colors text-xs font-semibold shrink-0 ${isCollabMode ? 'text-neon-purple bg-neon-purple/10' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
                >
                  <Users className="w-5 h-5" /> Collab
                </button>
              )}
              <button
                onClick={() => setShowTagPicker(true)}
                className={`min-h-11 flex items-center gap-1.5 px-2.5 py-2 rounded-full transition-colors text-xs font-semibold shrink-0 ${taggedUsers.length > 0 ? 'text-neon-purple bg-neon-purple/10' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
              >
                <Tag className="w-5 h-5" /> Tag
              </button>
              <button
                onClick={insertHashtag}
                className="min-h-11 flex items-center gap-1.5 px-2.5 py-2 rounded-full text-white/70 hover:bg-white/10 hover:text-white transition-colors text-xs font-semibold shrink-0"
              >
                <Hash className="w-5 h-5" /> #Tag
              </button>
              <button
                onClick={() => setShowMoodPicker(true)}
                className="min-h-11 flex items-center gap-1.5 px-2.5 py-2 rounded-full text-white/70 hover:bg-white/10 hover:text-white transition-colors text-xs font-semibold shrink-0"
              >
                <span className="text-base leading-none">{moodInfo(mood)?.emoji || '🎭'}</span> {moodInfo(mood)?.label || 'Mood'}
              </button>
              <button
                onClick={() => setShowMusicPicker(true)}
                className={`min-h-11 flex items-center gap-1.5 px-2.5 py-2 rounded-full transition-colors text-xs font-semibold shrink-0 ${music ? 'text-neon-blue bg-neon-blue/10' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
              >
                <Music className="w-5 h-5" /> Music
              </button>
              <button
                onClick={() => setShowSchedulePicker(true)}
                className={`min-h-11 flex items-center gap-1.5 px-2.5 py-2 rounded-full transition-colors text-xs font-semibold shrink-0 ${scheduledFor ? 'text-gold bg-gold/10' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
              >
                <Clock className="w-5 h-5" /> Schedule
              </button>
              <button
                onClick={() => setShowTimeCapsulePicker(true)}
                className={`min-h-11 flex items-center gap-1.5 px-2.5 py-2 rounded-full transition-colors text-xs font-semibold shrink-0 ${timeCapsuleUnlockAt ? 'text-neon-purple bg-neon-purple/10' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
              >
                <Lock className="w-5 h-5" /> Time Capsule
              </button>
              {media.length === 0 && !isPollMode && !bgColor && (
                <span className="ml-auto text-white/25 text-[11px] pr-1 shrink-0 whitespace-nowrap">Up to {MAX_MEDIA} photos, or 1 video</span>
              )}
            </div>
          </motion.div>

          {/* Collab partner picker — opens as soon as Collab mode is toggled on;
              closing without picking falls back out of collab mode entirely. */}
          <AnimatePresence>
            {showCollabPicker && (
              <CollabPartnerSheet
                onPick={(u) => { setCollabPartner(u); setShowCollabPicker(false); }}
                onClose={() => {
                  setShowCollabPicker(false);
                  if (!collabPartner) setIsCollabMode(false);
                }}
              />
            )}
          </AnimatePresence>

          {/* Mood picker — small popover sheet, mirrors the feed's own MOODS list
              so what you pick here is exactly what the feed/badge can match on. */}
          <AnimatePresence>
            {showMoodPicker && (
              <>
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="fixed inset-0 bg-black/60 z-[95]"
                  onClick={() => setShowMoodPicker(false)}
                />
                <motion.div
                  initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
                  transition={{ type: 'spring', damping: 28, stiffness: 300 }}
                  className="sheet-panel w-full fixed bottom-0 left-0 right-0 z-[96] bg-[#0d0010] rounded-t-3xl border-t border-white/10 px-5 pb-8 pt-3"
                >
                  <div className="flex justify-center pb-3"><div className="w-10 h-1 rounded-full bg-white/20" /></div>
                  <h3 className="text-white font-bold text-base">Pick a mood <span className="text-white/40 font-medium">(optional)</span></h3>
                  <p className="text-xs text-white/40 mb-4">Helps the right people find your post. Without a mood it still shows under All.</p>
                  <div className="grid grid-cols-3 gap-3">
                    {MOODS.map(m => (
                      <button
                        key={m.id}
                        onClick={() => { setMood(mood === m.id ? '' : m.id); setShowMoodPicker(false); }}
                        className={`flex flex-col items-center gap-1 py-3.5 rounded-2xl border transition-colors ${mood === m.id ? '' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                        style={mood === m.id ? { borderColor: m.color, backgroundColor: `${m.color}22` } : undefined}
                      >
                        <span className="text-2xl">{m.emoji}</span>
                        <span className="text-xs font-semibold text-white/85">{m.label}</span>
                        <span className="px-1 text-center text-[9px] leading-tight text-white/40">{m.hint}</span>
                      </button>
                    ))}
                  </div>
                  {mood && (
                    <button onClick={() => { setMood(''); setShowMoodPicker(false); }} className="mt-3 w-full rounded-2xl bg-white/5 py-2.5 text-xs font-semibold text-white/60 hover:bg-white/10">
                      No mood
                    </button>
                  )}
                </motion.div>
              </>
            )}
          </AnimatePresence>

          {/* Color picker — solid background swatches for a colored text post,
              same popover-sheet pattern as the mood picker above. */}
          <AnimatePresence>
            {showColorPicker && (
              <>
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="fixed inset-0 bg-black/60 z-[95]"
                  onClick={() => setShowColorPicker(false)}
                />
                <motion.div
                  initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
                  transition={{ type: 'spring', damping: 28, stiffness: 300 }}
                  className="sheet-panel w-full fixed bottom-0 left-0 right-0 z-[96] bg-[#0d0010] rounded-t-3xl border-t border-white/10 px-5 pb-8 pt-3"
                >
                  <div className="flex justify-center pb-3"><div className="w-10 h-1 rounded-full bg-white/20" /></div>
                  <h3 className="text-white font-bold text-base mb-4">Pick a background color</h3>
                  <div className="grid grid-cols-5 gap-3">
                    {POST_BG_COLORS.map(c => (
                      <button
                        key={c}
                        onClick={() => { setBgColor(c); setShowColorPicker(false); }}
                        className={`aspect-square rounded-full border-2 transition-all ${bgColor === c ? 'border-white scale-110' : 'border-transparent'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  {bgColor && (
                    <button
                      onClick={() => { setBgColor(null); setShowColorPicker(false); }}
                      className="w-full mt-5 py-3 rounded-full bg-white/5 border border-white/10 text-white/60 text-sm font-semibold"
                    >
                      Remove color
                    </button>
                  )}
                </motion.div>
              </>
            )}
          </AnimatePresence>

          {/* Tag people — search & select chips, distinct from on-photo position
              tagging used in SparkCreator; Pulse posts aren't always photos, so a
              simple "who's in this" list fits text-only and multi-image posts alike. */}
          <AnimatePresence>
            {showTagPicker && (
              <TagPeopleSheet
                selected={taggedUsers}
                onToggle={toggleTaggedUser}
                onClose={() => setShowTagPicker(false)}
              />
            )}
          </AnimatePresence>

          <MusicPicker
            isOpen={showMusicPicker}
            onClose={() => setShowMusicPicker(false)}
            onSelect={(m) => {
              setMusic(m);
              // Adding music to a video usually means replacing its sound.
              if (m && media.some(x => x.kind === 'video')) setMuteOriginal(true);
              setShowMusicPicker(false);
            }}
            currentMusic={music}
            context="Pulse"
          />

          <SchedulePicker
            isOpen={showSchedulePicker}
            onClose={() => setShowSchedulePicker(false)}
            initialValue={scheduledFor}
            onConfirm={(ts) => { setScheduledFor(ts); setTimeCapsuleUnlockAt(null); setShowSchedulePicker(false); }}
            onClear={() => { setScheduledFor(null); setShowSchedulePicker(false); }}
          />

          {/* Time Capsule uses the same picker UI/logic as Schedule (proven
              date/time-picking mechanism), just different copy and a
              different target field — confirming one clears the other. */}
          <SchedulePicker
            isOpen={showTimeCapsulePicker}
            onClose={() => setShowTimeCapsulePicker(false)}
            initialValue={timeCapsuleUnlockAt}
            onConfirm={(ts) => { setTimeCapsuleUnlockAt(ts); setScheduledFor(null); setShowTimeCapsulePicker(false); }}
            onClear={() => { setTimeCapsuleUnlockAt(null); setShowTimeCapsulePicker(false); }}
            title="Time Capsule"
            subtitle="This Pulse posts now, sealed — it stays blurred for everyone (including you) until it unlocks."
            confirmVerb="Seal until"
            confirmIcon={Lock}
          />

          {/* Single hidden input handles photos and a video — file.type decides
              how each one is treated, so there's no mode to get locked into. */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            multiple={!hasVideo}
            className="hidden"
            onChange={handleFileChange}
          />
        </>
      )}
    </AnimatePresence>
  );
}

// ─── Long-form Article composer ──────────────────────────────────
// A genuinely separate full-screen composer (fixed inset-0, not the
// PulseCreateSheet bottom sheet) rather than another mode flag bolted
// onto that already-sprawling component — a title + large body editor
// doesn't fit the compact bottom-sheet paradigm the way Poll/Collab's
// small inline blocks do. Reuses SchedulePicker (Schedule + Time Capsule,
// same mutually-exclusive pattern as PulseCreateSheet) since both are
// generic, type-agnostic date pickers, not photo/poll-specific.
//
// Deliberately does NOT carry over mood/music/tagging/drafts from the
// short-post composer — none of those were asked for here, and an
// article doesn't need them for a first cut; adding them would just be
// unused-feature bloat on a composer this new.
function LongformComposerSheet({ isOpen, onClose, currentUser, onPost, onSchedule, initialBookId }: {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  onPost: (post: any) => void;
  onSchedule?: (post: any, scheduledFor: number) => void;
  /** Improve round 11 (COI-I08): open with this book picked as the next chapter. */
  initialBookId?: string | null;
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [scheduledFor, setScheduledFor] = useState<number | null>(null);
  const [timeCapsuleUnlockAt, setTimeCapsuleUnlockAt] = useState<number | null>(null);
  const [showSchedulePicker, setShowSchedulePicker] = useState(false);
  const [showTimeCapsulePicker, setShowTimeCapsulePicker] = useState(false);
  const editorRef = useRef<ArticleEditorHandle>(null);
  const [plainLength, setPlainLength] = useState(0);
  const [fmt, setFmt] = useState<FormatState>({ bold: false, italic: false, h1: false, h2: false, list: false });
  // Cover: a colour theme, or a photo (uploaded when you post).
  const [cover, setCover] = useState<{ theme?: string; file?: File; preview?: string } | null>(null);
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [posting, setPosting] = useState(false);
  // Optional: post this article as the next chapter of a book (off by default).
  const [chosenBook, setChosenBook] = useState<Book | null>(null);
  const [showBookPicker, setShowBookPicker] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);
  // Improve round 11 (COI-I08): the draft saves on this phone while you write.
  const draftArmed = useRef(false);
  const [draftNote, setDraftNote] = useState<string | null>(null);

  const reset = () => {
    draftArmed.current = false;
    setDraftNote(null);
    setTitle('');
    setBody('');
    setScheduledFor(null);
    setTimeCapsuleUnlockAt(null);
    setShowSchedulePicker(false);
    setShowTimeCapsulePicker(false);
    setPlainLength(0);
    setCover(null);
    setShowCoverPicker(false);
    setPosting(false);
    setChosenBook(null);
    setShowBookPicker(false);
    editorRef.current?.clear();
  };

  useEffect(() => {
    if (!isOpen) reset();
  }, [isOpen]);

  // Restore a saved draft (and the book picked for it) when the sheet opens.
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      const draft = loadArticleDraft();
      if (draft && editorRef.current) {
        setTitle(draft.title);
        editorRef.current.setHtml(draft.html);
        setDraftNote(draftSavedWords(draft.savedAt));
      }
      const bookId = initialBookId || draft?.bookId || null;
      if (bookId) {
        getBookApi(bookId).then(b => { if (active) setChosenBook(b); }).catch(() => { /* book gone */ });
      }
      draftArmed.current = true;
    }, 60);
    return () => { active = false; window.clearTimeout(timer); };
  }, [isOpen, initialBookId]);

  // Save while writing (a second after you stop typing).
  useEffect(() => {
    if (!isOpen || !draftArmed.current) return;
    const timer = window.setTimeout(() => {
      if (!draftArmed.current) return;
      saveArticleDraft({ title, html: editorRef.current?.getHtml() || '', bookId: chosenBook?.id || null });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [isOpen, title, body, chosenBook]);

  const discardDraft = () => {
    clearArticleDraft();
    draftArmed.current = false;
    setTitle('');
    editorRef.current?.clear();
    setChosenBook(null);
    setDraftNote(null);
    draftArmed.current = true;
  };

  const bodyLength = plainLength;
  // A minimum body length is what actually makes this a distinct mode from
  // the short-post composer — without it, "Write" would just be a second
  // way to make the exact same text post.
  const meetsMinLength = bodyLength >= LONGFORM_MIN_BODY_LENGTH;
  const canPost = title.trim().length > 0 && meetsMinLength;
  const isScheduling = !!scheduledFor && scheduledFor > Date.now();
  const isSealingCapsule = !!timeCapsuleUnlockAt && timeCapsuleUnlockAt > Date.now();

  const handleClose = () => {
    // Keep what you wrote: save it once more before the editor is cleared.
    if (draftArmed.current) {
      saveArticleDraft({ title, html: editorRef.current?.getHtml() || '', bookId: chosenBook?.id || null });
    }
    reset();
    onClose();
  };

  const handlePost = async () => {
    if (!canPost || posting) return;
    const id = `pulse_${Date.now()}`;
    // Upload a cover photo first so everyone sees it.
    let postCover: { theme?: string; imageUrl?: string } | undefined;
    if (cover?.file) {
      setPosting(true);
      try {
        const up = await uploadToS3(cover.file, 'pulse-media', id, cover.file.name || 'cover.jpg');
        postCover = { imageUrl: up.url };
      } catch (err) {
        console.warn('Cover upload failed', err);
        setPosting(false);
        window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `Your cover photo couldn't be uploaded. ${uploadErrorMessage(err)} You can pick a colour instead.` }));
        return;
      }
    } else if (cover?.theme) {
      postCover = { theme: cover.theme };
    }
    const excerpt = getLongformExcerpt(body);
    const newPost = {
      id,
      user: currentUser?.displayName || currentUser?.username || 'You',
      handle: `@${currentUser?.username || 'you'}`,
      avatar: currentUser?.avatar || '',
      time: 'now',
      createdAt: Date.now(),
      likes: 0,
      comments: 0,
      shares: 0,
      reactions: { pulse: 0, blaze: 0, vibe: 0, nova: 0, slay: 0 },
      isLiked: false,
      isSaved: false,
      type: 'longform',
      title: title.trim(),
      body,
      // Plain-text excerpt — doubles as the searchable/notification "text"
      // field every other post type already carries (mention detection,
      // ScheduledPulsesSheet/DraftsSheet label fallbacks all read
      // post.text || post.caption generically).
      text: excerpt,
      readTimeMin: estimateReadTimeMinutes(body),
      cover: postCover,
      ...(chosenBook ? { bookId: chosenBook.id } : {}),
    };

    if (scheduledFor && scheduledFor > Date.now()) {
      onSchedule?.(newPost, scheduledFor);
    } else if (timeCapsuleUnlockAt && timeCapsuleUnlockAt > Date.now()) {
      onPost({ ...newPost, isTimeCapsule: true, unlockAt: timeCapsuleUnlockAt });
    } else {
      onPost(newPost);
    }
    clearArticleDraft();
    reset();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed inset-0 bg-[#0d0010] z-[92] flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/8 shrink-0">
              <button onClick={handleClose} className="text-white/50 text-sm">Cancel</button>
              <span className="text-white font-bold text-base flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-neon-purple" />
                {isScheduling ? 'Schedule Article' : isSealingCapsule ? 'Time Capsule Article' : 'Write Article'}
              </span>
              <button
                onClick={handlePost}
                disabled={!canPost || posting}
                className={`text-sm font-bold px-4 py-1.5 rounded-full transition-all ${canPost && !posting ? 'bg-neon-purple text-white' : 'bg-white/10 text-white/30'}`}
              >
                {posting ? 'Posting…' : isScheduling ? 'Schedule' : isSealingCapsule ? 'Seal' : 'Post'}
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-3 mx-auto w-full max-w-[720px]">
              <ArticleEditorStyles />
              {/* Cover — a colour theme or a photo */}
              {cover ? (
                <div className="relative h-36 sm:h-44 rounded-3xl overflow-hidden shrink-0 ring-1 ring-white/10" style={cover.preview ? { backgroundImage: `url("${cover.preview}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : coverBackground({ theme: cover.theme })}>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <div className="absolute bottom-3 right-3 flex gap-2">
                    <button onClick={() => setShowCoverPicker(v => !v)} className="rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur hover:bg-black/80">Change</button>
                    <button onClick={() => { setCover(null); setShowCoverPicker(false); }} className="rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white/80 backdrop-blur hover:bg-black/80">Remove</button>
                  </div>
                </div>
              ) : !showCoverPicker && (
                <button onClick={() => setShowCoverPicker(true)} className="flex items-center gap-2 self-start rounded-full border border-dashed border-white/20 px-3.5 py-2 text-xs font-semibold text-white/60 hover:border-neon-purple/50 hover:text-white">
                  <ImageIcon className="w-4 h-4" /> Add a cover
                </button>
              )}
              {showCoverPicker && (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                  {ARTICLE_THEMES.map(t => (
                    <button
                      key={t.id}
                      onClick={() => { setCover({ theme: t.id }); setShowCoverPicker(false); }}
                      title={t.label}
                      aria-label={`${t.label} cover`}
                      aria-pressed={cover?.theme === t.id}
                      className="flex flex-col items-center gap-1"
                    >
                      <span className={`block h-10 w-14 rounded-xl ring-2 transition ${cover?.theme === t.id ? 'ring-white' : 'ring-transparent hover:ring-white/40'}`} style={{ backgroundImage: t.bg }} />
                      {/* Improvements round 6 (PUL-I04): each colour has its name */}
                      <span className={`text-[11px] ${cover?.theme === t.id ? 'text-white font-semibold' : 'text-white/60'}`}>{t.label}</span>
                    </button>
                  ))}
                  <button onClick={() => coverInputRef.current?.click()} className="flex h-10 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/15">
                    <ImageIcon className="w-4 h-4" /> Photo
                  </button>
                  <input ref={coverInputRef} type="file" accept="image/*" className="hidden" onChange={e => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    if (!f.type.startsWith('image/')) return;
                    setCover({ file: f, preview: URL.createObjectURL(f) });
                    setShowCoverPicker(false);
                  }} />
                </div>
              )}
              <div className="flex items-center gap-3">
                <AvatarWithRing src={currentUser?.avatar} size="sm" isStory={false} showOnlineDot username={currentUser?.handle} />
                <span className="text-white font-semibold text-sm">{currentUser?.username || 'You'}</span>
              </div>

              <input
                value={title}
                onChange={e => setTitle(e.target.value.slice(0, LONGFORM_TITLE_MAX_LENGTH))}
                placeholder="Title"
                className="w-full bg-transparent text-white text-[26px] font-black leading-tight placeholder-white/20 outline-none"
              />

              <ArticleEditor
                ref={editorRef}
                placeholder="Tell your story… (Ctrl+B bold · Ctrl+I italic · Ctrl+1 heading · type - for a list)"
                onChange={(md, len) => { setBody(md); setPlainLength(len); }}
                onFormatChange={setFmt}
              />

              {draftNote && (
                <div data-testid="article-draft-note" className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-xs text-white/70">
                  <span>{draftNote}</span>
                  <button onClick={discardDraft} className="font-semibold text-white/80 hover:text-white">Discard</button>
                </div>
              )}

              <div className="flex items-center justify-between text-xs pb-2" aria-live="polite">
                {/* Low round 10 (BOK-B07): say plainly how much more is needed before you can post. */}
                <span className={meetsMinLength ? 'text-neon-blue font-semibold' : 'text-white/70'}>
                  {meetsMinLength
                    ? `${bodyLength} characters ✓`
                    : `${bodyLength} / ${LONGFORM_MIN_BODY_LENGTH} characters · write ${LONGFORM_MIN_BODY_LENGTH - bodyLength} more to post`}
                </span>
                <span className="text-white/60">{estimateReadTimeMinutes(body)} min read</span>
              </div>

              {/* Selected schedule/time-capsule chips — same convention as
                  PulseCreateSheet's chip row. */}
              {(scheduledFor || timeCapsuleUnlockAt) && (
                <div className="flex flex-wrap gap-2">
                  {scheduledFor && (
                    <button
                      onClick={() => setScheduledFor(null)}
                      className="flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-full bg-gold/10 border border-gold/30 text-gold text-xs font-semibold"
                    >
                      <Clock className="w-3.5 h-3.5" /> {formatScheduleLabel(scheduledFor)}
                      <X className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  )}
                  {timeCapsuleUnlockAt && (
                    <button
                      onClick={() => setTimeCapsuleUnlockAt(null)}
                      className="flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-full bg-neon-purple/10 border border-neon-purple/30 text-neon-purple text-xs font-semibold"
                    >
                      <Lock className="w-3.5 h-3.5" /> Unlocks {formatScheduleLabel(timeCapsuleUnlockAt)}
                      <X className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Formatting toolbar + schedule/time-capsule bar */}
            <div className="flex items-center gap-1 px-4 py-3 border-t border-white/8 overflow-x-auto no-scrollbar shrink-0">
              <button aria-label="Bold (Ctrl+B)" onMouseDown={e => e.preventDefault()} onClick={() => editorRef.current?.bold()} title="Bold (Ctrl+B)" aria-pressed={fmt.bold} className={`p-2 rounded-full transition-colors shrink-0 ${fmt.bold ? 'bg-neon-purple/20 text-neon-purple' : 'text-white/60 hover:bg-white/10 hover:text-white'}`}>
                <Bold className="w-5 h-5" />
              </button>
              <button aria-label="Italic (Ctrl+I)" onMouseDown={e => e.preventDefault()} onClick={() => editorRef.current?.italic()} title="Italic (Ctrl+I)" aria-pressed={fmt.italic} className={`p-2 rounded-full transition-colors shrink-0 ${fmt.italic ? 'bg-neon-purple/20 text-neon-purple' : 'text-white/60 hover:bg-white/10 hover:text-white'}`}>
                <Italic className="w-5 h-5" />
              </button>
              <button aria-label="Heading (Ctrl+1)" onMouseDown={e => e.preventDefault()} onClick={() => editorRef.current?.heading(1)} title="Heading (Ctrl+1)" aria-pressed={fmt.h1} className={`p-2 rounded-full transition-colors shrink-0 ${fmt.h1 ? 'bg-neon-purple/20 text-neon-purple' : 'text-white/60 hover:bg-white/10 hover:text-white'}`}>
                <Heading1 className="w-5 h-5" />
              </button>
              <button aria-label="Subheading (Ctrl+2)" onMouseDown={e => e.preventDefault()} onClick={() => editorRef.current?.heading(2)} title="Subheading (Ctrl+2)" aria-pressed={fmt.h2} className={`p-2 rounded-full transition-colors shrink-0 ${fmt.h2 ? 'bg-neon-purple/20 text-neon-purple' : 'text-white/60 hover:bg-white/10 hover:text-white'}`}>
                <Heading2 className="w-5 h-5" />
              </button>
              <button aria-label="Bullet list (Ctrl+Shift+8)" onMouseDown={e => e.preventDefault()} onClick={() => editorRef.current?.list()} title="Bullet list (Ctrl+Shift+8)" aria-pressed={fmt.list} className={`p-2 rounded-full transition-colors shrink-0 ${fmt.list ? 'bg-neon-purple/20 text-neon-purple' : 'text-white/60 hover:bg-white/10 hover:text-white'}`}>
                <List className="w-5 h-5" />
              </button>
              <div className="w-px h-5 bg-white/10 mx-1 shrink-0" />
              {chosenBook ? (
                <button onClick={() => setChosenBook(null)} title="Post as a standalone article instead" className="flex items-center gap-1.5 px-2.5 py-2 rounded-full bg-neon-purple/15 text-neon-purple text-xs font-semibold shrink-0">
                  <BookOpen className="w-5 h-5" /> Chapter {chosenBook.chapterCount + 1} · <span className="max-w-[140px] truncate">{chosenBook.title}</span> <X className="w-3.5 h-3.5 opacity-70" />
                </button>
              ) : (
                <button onClick={() => setShowBookPicker(true)} className="flex items-center gap-1.5 px-2.5 py-2 rounded-full text-white/60 hover:bg-white/10 hover:text-white text-xs font-semibold shrink-0">
                  <BookOpen className="w-5 h-5" /> Add to a book
                </button>
              )}
              <button
                onClick={() => setShowSchedulePicker(true)}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-full transition-colors text-xs font-semibold shrink-0 ${scheduledFor ? 'text-gold bg-gold/10' : 'text-white/60 hover:bg-white/10 hover:text-white'}`}
              >
                <Clock className="w-5 h-5" /> Schedule
              </button>
              <button
                onClick={() => setShowTimeCapsulePicker(true)}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-full transition-colors text-xs font-semibold shrink-0 ${timeCapsuleUnlockAt ? 'text-neon-purple bg-neon-purple/10' : 'text-white/60 hover:bg-white/10 hover:text-white'}`}
              >
                <Lock className="w-5 h-5" /> Time Capsule
              </button>
            </div>
          </motion.div>

          <BookPicker
            open={showBookPicker}
            onClose={() => setShowBookPicker(false)}
            onChosen={(b) => setChosenBook(b)}
            defaultNewTitle={title.trim()}
            cover={cover?.theme ? { theme: cover.theme } : undefined}
          />
          <SchedulePicker
            isOpen={showSchedulePicker}
            onClose={() => setShowSchedulePicker(false)}
            initialValue={scheduledFor}
            onConfirm={(ts) => { setScheduledFor(ts); setTimeCapsuleUnlockAt(null); setShowSchedulePicker(false); }}
            onClear={() => { setScheduledFor(null); setShowSchedulePicker(false); }}
          />
          <SchedulePicker
            isOpen={showTimeCapsulePicker}
            onClose={() => setShowTimeCapsulePicker(false)}
            initialValue={timeCapsuleUnlockAt}
            onConfirm={(ts) => { setTimeCapsuleUnlockAt(ts); setScheduledFor(null); setShowTimeCapsulePicker(false); }}
            onClear={() => { setTimeCapsuleUnlockAt(null); setShowTimeCapsulePicker(false); }}
            title="Time Capsule"
            subtitle="This Article posts now, sealed — it stays blurred for everyone (including you) until it unlocks."
            confirmVerb="Seal until"
            confirmIcon={Lock}
          />
        </>
      )}
    </AnimatePresence>
  );
}

// ─── Long-form Article feed card ─────────────────────────────────
// Preview-only: title + a plain-text excerpt (post.text, already
// markdown-stripped at compose time by getLongformExcerpt) + a "Read
// more" affordance — deliberately NOT the full formatted body, so the
// feed scroll list stays cheap and an article actually reads as a
// distinct, denser thing in the feed rather than just a taller TextPost.
// Full formatted body only renders in LongformReaderView.
function LongformFeedCard({ post, onLike, onComment, onShare, onSave, onReact, navigate, onOpenLongform, onOpenBook }: any) {
  const progressId = post.serverPostId || post.id;
  const progress = readArticleProgress(progressId);
  const theme = themeOf(post.cover);
  return (
    <div className="relative mx-4 mb-6 rounded-3xl border border-white/8 bg-white/[0.03] overflow-hidden shadow-xl">
      <div id={`pulse-fx-${post.id}`} aria-hidden className="pointer-events-none absolute inset-0 z-20 rounded-[inherit]" />
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate(`/profile/${safeHandleString(post.handle, post.user).replace('@', '')}`)}>
          <AvatarWithRing src={safeAvatarString(post.avatar, post.user)} size="sm" isStory={false} showOnlineDot username={safeHandleString(post.handle, post.user)} />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-white">{safeUserString(post.user)}</span>
            </div>
            <span className="text-xs text-white/40">{safeHandleString(post.handle, post.user)} · {postTimeLabel(post)}</span>
          </div>
        </div>
        <PostMoreButton post={post} />
      </div>

      {post.book && (
        <button onClick={() => onOpenBook?.(post.book.id)} className="mx-4 mb-2 flex max-w-[calc(100%-2rem)] items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-white/80 hover:bg-white/10">
          <BookOpen className="w-3.5 h-3.5 text-neon-purple shrink-0" />
          <span className="truncate">Chapter {post.book.chapterNumber} · {post.book.title || 'Book'}</span>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
        </button>
      )}
      <button onClick={() => onOpenLongform(post.id)} className="group block w-full text-left px-4 pb-4">
        {/* Magazine cover with the title on it */}
        <div className="relative overflow-hidden rounded-2xl ring-1 ring-white/10" style={coverBackground(post.cover)}>
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
          <div className="relative flex min-h-[170px] flex-col justify-end p-4 sm:min-h-[200px]">
            <span className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-white backdrop-blur">
              <BookOpen className="w-3.5 h-3.5" /> Article · {post.readTimeMin || 1} min read
            </span>
            <h3 className="text-white font-black text-2xl leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)] transition-transform duration-300 group-hover:translate-x-0.5">{post.title}</h3>
          </div>
          {progress > 0 && progress < 100 && (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15"><div className="h-full bg-white" style={{ width: `${progress}%` }} /></div>
          )}
        </div>
        <p className="mt-3 text-white/65 text-sm leading-relaxed line-clamp-2">{post.text}</p>
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-white" style={{ backgroundImage: (theme || { bg: 'linear-gradient(135deg,#B026FF,#FF2D87)' }).bg }}>
          {progress >= 100 ? 'Read again ✓' : progress > 0 ? `Continue · ${progress}%` : 'Read'} <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </button>

      <PostActions post={post} onLike={onLike} onComment={onComment} onShare={onShare} onSave={onSave} onReact={onReact} navigate={navigate} />
    </div>
  );
}

// ─── Long-form Article reader ────────────────────────────────────
// A genuine full-screen reading view (fixed inset-0, its own scroll
// container) rather than a taller card or a half-height sheet like
// StoryBehindSheet — a distinct reading experience per the phase spec.
// Renders post.body through LongformBody, the same markdown-subset
// parser the composer's toolbar writes into.
function LongformReaderView({ isOpen, onClose, post, onLike, onComment, onShare, onSave, onReact, navigate, onOpenChapter, onOpenBook }: any) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // Chapter navigation when this article is part of a book.
  const [bookInfo, setBookInfo] = useState<Book | null>(null);
  const bookId = post?.book?.id;
  useEffect(() => {
    if (!isOpen || !bookId) { setBookInfo(null); return; }
    let active = true;
    getBookApi(bookId).then(b => active && setBookInfo(b)).catch(() => active && setBookInfo(null));
    return () => { active = false; };
  }, [isOpen, bookId]);
  const chapters = bookInfo?.chapters || [];
  const myPostId = post?.serverPostId || post?.id;
  const idx = chapters.findIndex(c => c.postId === myPostId);
  const prevChapter = idx > 0 ? chapters[idx - 1] : null;
  const nextChapter = idx >= 0 && idx < chapters.length - 1 ? chapters[idx + 1] : null;
  const [progress, setProgress] = useState(0);
  const progressId = post?.serverPostId || post?.id;
  const theme = themeOf(post?.cover);
  const glow = theme?.glow || ['#B026FF', '#00F0FF'];

  // Reading progress: a thin bar while reading; the furthest point is remembered.
  useEffect(() => {
    const el = scrollRef.current;
    if (!isOpen || !el) return;
    setProgress(0);
    const saved = readArticleProgress(progressId);
    if (saved > 0 && saved < 100) {
      requestAnimationFrame(() => { el.scrollTop = (el.scrollHeight - el.clientHeight) * (saved / 100); });
    } else {
      el.scrollTop = 0;
    }
    const onScroll = () => {
      const max = el.scrollHeight - el.clientHeight;
      const pct = max <= 0 ? 100 : (el.scrollTop / max) * 100;
      setProgress(pct);
      saveArticleProgress(progressId, pct >= 97 ? 100 : pct);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [isOpen, progressId]);

  return (
    <AnimatePresence>
      {isOpen && post && (
        <motion.div
          initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
          transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          className="fixed inset-0 bg-skrim-bg z-[92] flex flex-col overflow-hidden"
        >
          {/* Reading Ambience — the article's own colours glow softly behind the text */}
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            {post.cover?.imageUrl ? (
              <div className="absolute -inset-20 opacity-25 blur-[90px] saturate-150" style={{ backgroundImage: `url("${post.cover.imageUrl}")`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
            ) : (
              <>
                <div className="absolute -top-40 -left-32 h-[520px] w-[520px] rounded-full opacity-25 blur-[110px]" style={{ backgroundColor: glow[0] }} />
                <div className="absolute -bottom-40 -right-32 h-[520px] w-[520px] rounded-full opacity-20 blur-[110px]" style={{ backgroundColor: glow[1] }} />
              </>
            )}
          </div>

          <div className="relative flex items-center gap-3 px-4 py-3 border-b border-white/8 shrink-0 bg-skrim-bg/70 backdrop-blur">
            <button onClick={onClose} aria-label="Close article" className="p-1.5 -ml-1.5 rounded-full hover:bg-white/10">
              <ChevronLeft className="w-5 h-5 text-white" />
            </button>
            <div className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer" onClick={() => navigate(`/profile/${safeHandleString(post.handle, post.user).replace('@', '')}`)}>
              <AvatarWithRing src={safeAvatarString(post.avatar, post.user)} size="sm" isStory={false} showOnlineDot username={safeHandleString(post.handle, post.user)} />
              <div className="min-w-0">
                <div className="text-white font-semibold text-sm truncate">{safeUserString(post.user)}</div>
                <div className="text-white/40 text-xs">{postTimeLabel(post)} · {post.readTimeMin || 1} min read</div>
              </div>
            </div>
            <span className="text-xs font-semibold text-white/50 tabular-nums">{Math.round(progress)}%</span>
            <div className="absolute inset-x-0 bottom-0 h-0.5 bg-white/5">
              <div className="h-full transition-[width] duration-150" style={{ width: `${progress}%`, backgroundImage: `linear-gradient(90deg, ${glow[0]}, ${glow[1]})` }} />
            </div>
          </div>

          <div ref={scrollRef} className="relative flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[680px] px-5 py-6">
              <div className="relative mb-6 overflow-hidden rounded-3xl ring-1 ring-white/10" style={coverBackground(post.cover)}>
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="relative flex min-h-[200px] flex-col justify-end p-5 sm:min-h-[260px]">
                  {post.book ? (
                    <button onClick={() => onOpenBook?.(post.book.id)} className="mb-2 inline-flex w-fit max-w-full items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur hover:bg-black/60">
                      <BookOpen className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">Chapter {post.book.chapterNumber} · {post.book.title || 'Book'}</span>
                    </button>
                  ) : (
                    <span className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-white backdrop-blur">
                      <BookOpen className="w-3.5 h-3.5" /> Article
                    </span>
                  )}
                  <h1 className="text-white font-black text-[30px] leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]">{post.title}</h1>
                </div>
              </div>
              <LongformBody body={post.body || ''} className="pb-6 text-[17px]" />
              {post.book && (prevChapter || nextChapter) && (
                <div className="mb-6 grid grid-cols-2 gap-3">
                  {prevChapter ? (
                    <button onClick={() => onOpenChapter?.(prevChapter.postId)} className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left hover:bg-white/[0.08]">
                      <ChevronLeft className="w-4 h-4 shrink-0 text-white/60" />
                      <span className="min-w-0"><span className="block text-[11px] text-white/45">Chapter {prevChapter.chapterNumber}</span><span className="block truncate text-sm font-semibold text-white">{prevChapter.title}</span></span>
                    </button>
                  ) : <span />}
                  {nextChapter ? (
                    <button onClick={() => onOpenChapter?.(nextChapter.postId)} className="flex items-center justify-end gap-2 rounded-2xl p-3 text-right text-white" style={{ backgroundImage: `linear-gradient(135deg, ${glow[0]}, ${glow[1]})` }}>
                      <span className="min-w-0"><span className="block text-[11px] text-white/80">Next · Chapter {nextChapter.chapterNumber}</span><span className="block truncate text-sm font-bold">{nextChapter.title}</span></span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  ) : (
                    <button onClick={() => onOpenBook?.(post.book.id)} className="flex items-center justify-end gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-right text-sm font-semibold text-white/80 hover:bg-white/[0.08]">
                      {bookInfo?.status === 'completed' ? 'The end · See the book' : 'Latest chapter · See the book'} <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
              <div className="border-t border-white/8 pt-4 pb-10">
                <PostActions post={post} onLike={onLike} onComment={onComment} onShare={onShare} onSave={onSave} onReact={onReact} navigate={navigate} />
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ScheduledPulsesSheet({ isOpen, onClose, scheduled, onCancel, onPostNow, onReschedule }: {
  isOpen: boolean;
  onClose: () => void;
  scheduled: any[];
  onCancel: (id: string) => void;
  onPostNow: (id: string) => void;
  onReschedule: (id: string, ts: number) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-[80] backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="sheet-panel w-full fixed bottom-0 left-0 right-0 z-[90] bg-[#0d0010] rounded-t-3xl border-t border-white/10 max-h-[80vh] flex flex-col"
          >
            <div className="flex justify-center pt-3 pb-1"><div className="w-10 h-1 rounded-full bg-white/20" /></div>
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/8">
              <span className="text-white font-bold text-base">Scheduled Pulses</span>
              <button onClick={onClose} className="text-white/50 text-sm">Done</button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2.5">
              {scheduled.length === 0 ? (
                <p className="text-center text-white/30 text-sm py-10">Nothing scheduled right now.</p>
              ) : scheduled.map(s => (
                <div key={s.id} className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-2xl p-3">
                  {s.post?.image ? (
                    <img loading="lazy" decoding="async" src={s.post.image || null} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                      <Hash className="w-5 h-5 text-white/30" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm truncate">{s.post?.caption || s.post?.text || 'Pulse'}</p>
                    <p className="text-gold text-xs font-semibold flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" /> {formatScheduleLabel(s.scheduledFor)}
                    </p>
                  </div>
                  <button onClick={() => onPostNow(s.id)} className="px-2.5 h-8 rounded-full bg-neon-purple/20 text-neon-purple text-xs font-bold shrink-0">Post now</button>
                  <button onClick={() => setEditingId(s.id)} aria-label="Change time" className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center shrink-0">
                    <Clock className="w-3.5 h-3.5 text-white/60" />
                  </button>
                  <button
                    onClick={() => onCancel(s.id)}
                    aria-label="Cancel scheduled Pulse"
                    className="w-8 h-8 rounded-full bg-white/5 hover:bg-red-500/20 flex items-center justify-center shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-white/50 hover:text-red-400" />
                  </button>
                </div>
              ))}
              <SchedulePicker
                isOpen={editingId !== null}
                onClose={() => setEditingId(null)}
                initialValue={scheduled.find(x => x.id === editingId)?.scheduledFor ?? null}
                onConfirm={(ts: number) => { if (editingId) onReschedule(editingId, ts); setEditingId(null); }}
                onClear={() => setEditingId(null)}
              />
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

/**
 * Medium round 4 (PUL-B04/PUL-B09/PUL-B34): a post's time label worked out
 * from when it was actually posted, so your own copy doesn't say "now"
 * forever and a scheduled post doesn't say "Just now". Falls back to the
 * stored label when there's no timestamp.
 */
function postTimeLabel(post: any): string {
  const raw = post?.createdAt ?? post?.timestamp;
  const ts = typeof raw === 'number' ? raw : typeof raw === 'string' ? Date.parse(raw) : NaN;
  // Improvements round 6 (PUL-I06): an edited post says so next to its time.
  const edited = post?.editedAt ? ' · edited' : '';
  if (!Number.isFinite(ts)) return (post?.time || '') + edited;
  if (ts > Date.now() + 60_000) return `goes live ${formatScheduleLabel(ts)}`;
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1) return 'now' + edited;
  return timeAgoLabel(ts) + edited;
}

function timeAgoLabel(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}


// PUL-B07: drafts live in this device's storage, which is small. Big
// photos/videos (data: URLs) can overflow it. Try the full draft first;
// if that fails, keep the words without the inline media; if even that
// fails, report it instead of claiming "Saved to Drafts".
function stripInlineMedia(d: any): any {
  const out: any = {};
  for (const [k, v] of Object.entries(d || {})) {
    if (typeof v === 'string' && v.startsWith('data:')) continue;
    if (Array.isArray(v)) { out[k] = v.filter(x => !(typeof x === 'string' && x.startsWith('data:'))); continue; }
    out[k] = v;
  }
  return out;
}
function persistPulseDrafts(list: any[]): { ok: boolean; mediaDropped: boolean; list: any[] } {
  try { localStorage.setItem('skrimchat_pulse_drafts', JSON.stringify(list)); return { ok: true, mediaDropped: false, list }; } catch {}
  const slim = list.map(stripInlineMedia);
  try { localStorage.setItem('skrimchat_pulse_drafts', JSON.stringify(slim)); return { ok: true, mediaDropped: true, list: slim }; } catch {}
  return { ok: false, mediaDropped: false, list };
}

function DraftsSheet({ isOpen, onClose, drafts, onResume, onDelete }: {
  isOpen: boolean;
  onClose: () => void;
  drafts: any[];
  onResume: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-[80] backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="sheet-panel w-full fixed bottom-0 left-0 right-0 z-[90] bg-[#0d0010] rounded-t-3xl border-t border-white/10 max-h-[80vh] flex flex-col"
          >
            <div className="flex justify-center pt-3 pb-1"><div className="w-10 h-1 rounded-full bg-white/20" /></div>
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/8">
              <span className="text-white font-bold text-base">Drafts</span>
              <button onClick={onClose} className="text-white/50 text-sm">Done</button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2.5">
              {drafts.length === 0 ? (
                <p className="text-center text-white/30 text-sm py-10">No drafts saved.</p>
              ) : drafts.map(d => {
                const thumb = d.media?.[0]?.url;
                return (
                  <div
                    key={d.id}
                    onClick={() => onResume(d.id)}
                    className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-2xl p-3 text-left hover:bg-white/[0.07] transition-colors cursor-pointer"
                  >
                    {thumb ? (
                      <img loading="lazy" decoding="async" src={thumb || null} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" />
                    ) : d.bgColor ? (
                      <div className="w-12 h-12 rounded-xl shrink-0" style={{ backgroundColor: d.bgColor }} />
                    ) : d.pollOptions?.length ? (
                      <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                        <BarChart3 className="w-5 h-5 text-neon-purple" />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                        <FileEdit className="w-5 h-5 text-white/30" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm truncate">{d.text || (d.media?.length ? `${d.media.length} attachment${d.media.length !== 1 ? 's' : ''}` : 'Empty draft')}</p>
                      <p className="text-white/40 text-xs mt-0.5">{timeAgoLabel(d.updatedAt || Date.now())}{d.mediaLeftOnOtherDevice ? ' · photos are on your other device' : d.serverDraftId ? ' · on all your devices' : ''}</p>
                    </div>
                    <button aria-label="Delete"
                      onClick={(e) => { e.stopPropagation(); onDelete(d.id); }}
                      className="w-8 h-8 rounded-full bg-white/5 hover:bg-red-500/20 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-white/50 hover:text-red-400" />
                    </button>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ─── Per-post filtered words mini-editor ─────────────────────────────────────
function CommentWordFilter({ postId, initialWords, onSave }: { postId: string; initialWords: string[]; onSave: (words: string[]) => void }) {
  const [words, setWords] = useState<string[]>(initialWords);
  const [input, setInput] = useState('');
  const add = () => {
    const w = input.trim().toLowerCase();
    if (w && !words.includes(w)) { const next = [...words, w]; setWords(next); onSave(next); }
    setInput('');
  };
  const remove = (w: string) => { const next = words.filter(x => x !== w); setWords(next); onSave(next); };
  return (
    <div className="bg-white/5 rounded-2xl border border-white/10 p-4">
      <p className="font-bold text-white text-sm mb-1">Filter words on this post</p>
      <p className="text-white/40 text-xs mb-3">Comments containing these words will be hidden</p>
      <div className="flex gap-2 mb-3">
        <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()}
          placeholder="Add a word…"
          className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/30 outline-none focus:border-neon-purple/40" />
        <button onClick={add} className="px-3 py-2 rounded-xl bg-neon-purple/20 border border-neon-purple/30 text-neon-purple text-sm font-bold hover:bg-neon-purple/30 transition">Add</button>
      </div>
      {words.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {words.map(w => (
            <div key={w} className="flex items-center gap-1.5 px-3 py-1 bg-white/10 rounded-full border border-white/10">
              <span className="text-white text-xs font-semibold">{w}</span>
              <button aria-label="Close" onClick={() => remove(w)} className="hit-44 text-white/40 hover:text-red-400 transition"><X className="w-3 h-3" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface FullscreenMedia {
  url: string;
  type: 'image' | 'video';
  images?: string[];
  initialIndex?: number;
  /** The song chosen for a video post; plays in step with the video. */
  music?: { url: string; title?: string; start_ms?: number; duration_s?: number } | null;
  /** The poster turned the video's own sound off. */
  muteOriginal?: boolean;
}

/**
 * Full-screen video that respects the post's sound choices: the video's own
 * sound stays off when the poster turned it off, and the chosen song plays
 * (from the chosen start point, looping that part) in step with the video.
 */
function FullscreenVideo({ url, music, muteOriginal }: { url: string; music?: FullscreenMedia['music']; muteOriginal?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const songRef = useRef<HTMLAudioElement>(null);
  const [songMuted, setSongMuted] = useState(false);
  const hasSong = !!music?.url;
  const start = (music?.start_ms || 0) / 1000;
  const end = start + (music?.duration_s || 30);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const song = songRef.current;
    const playSong = () => {
      if (!song) return;
      if (song.currentTime < start || song.currentTime >= end) song.currentTime = start;
      song.play().catch(err => console.warn('Song could not play:', err));
    };
    const pauseSong = () => song?.pause();
    const loop = () => { if (song && (song.currentTime >= end || song.currentTime < start)) song.currentTime = start; };
    // Keep the video's own sound off when the poster turned it off — even if
    // the player's built-in speaker button is pressed. When both sounds are
    // allowed, the song follows the player's mute button.
    const onVolume = () => {
      if (muteOriginal) { if (!video.muted) video.muted = true; }
      else if (song) song.muted = video.muted;
    };
    // Jumping to the chosen start only works once the song file has loaded.
    const seekToStart = () => { if (song && song.currentTime < start) song.currentTime = start; };
    video.addEventListener('play', playSong);
    video.addEventListener('pause', pauseSong);
    video.addEventListener('ended', pauseSong);
    video.addEventListener('volumechange', onVolume);
    song?.addEventListener('timeupdate', loop);
    song?.addEventListener('loadedmetadata', seekToStart);
    if (song && song.readyState >= 1) seekToStart();
    if (!video.paused) playSong();
    return () => {
      song?.removeEventListener('loadedmetadata', seekToStart);
      video.removeEventListener('play', playSong);
      video.removeEventListener('pause', pauseSong);
      video.removeEventListener('ended', pauseSong);
      video.removeEventListener('volumechange', onVolume);
      song?.removeEventListener('timeupdate', loop);
      song?.pause();
    };
  }, [hasSong, start, end, muteOriginal, url]);

  useEffect(() => { if (songRef.current) songRef.current.muted = songMuted; }, [songMuted]);

  return (
    <>
      <video ref={videoRef} src={url || undefined} controls autoPlay muted={!!muteOriginal} className="max-w-full max-h-full" playsInline />
      {hasSong && <audio ref={songRef} src={music!.url} preload="auto" />}
      {hasSong && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 flex items-center gap-2">
          {hasSong && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const song = songRef.current;
                if (song && song.paused && videoRef.current && !videoRef.current.paused) song.play().catch(() => {});
                setSongMuted(m => !m);
              }}
              aria-label={songMuted ? 'Turn the song on' : 'Turn the song off'}
              className="flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur hover:bg-black/80"
            >
              {songMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Music className="w-3.5 h-3.5" />}
              <span className="max-w-[200px] truncate">{music?.title || 'Song'}</span>
            </button>
          )}
        </div>
      )}
    </>
  );
}

function FullscreenMediaModal({ media, onClose }: { media: FullscreenMedia | null, onClose: () => void }) {
  const [index, setIndex] = useState(media?.initialIndex || 0);

  useEffect(() => {
    if (media) setIndex(media.initialIndex || 0);
  }, [media]);

  if (!media) return null;

  const isMulti = !!media.images && media.images.length > 1;
  const currentUrl = isMulti ? media.images![index] : media.url;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[99999] bg-black/95 backdrop-blur-md flex items-center justify-center"
        onClick={onClose}
      >
        <button aria-label="Close" onClick={onClose} className="hit-44 absolute top-6 right-6 p-2 bg-white/10 rounded-full hover:bg-white/20 transition z-50">
          <X className="w-6 h-6 text-white" />
        </button>

        {isMulti && (
          <div className="absolute top-8 left-1/2 -translate-x-1/2 text-white/50 text-sm font-medium z-50">
            {index + 1} / {media.images!.length}
          </div>
        )}

        <div className="relative w-full h-full flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
          {media.type === 'video' ? (
            <FullscreenVideo url={currentUrl} music={media.music} muteOriginal={media.muteOriginal} />
          ) : (
            <TransformWrapper>
              <TransformComponent wrapperClass="!w-screen !h-screen flex items-center justify-center">
                <img loading="lazy" decoding="async" src={currentUrl || null} alt="" className="max-w-full max-h-[85vh] object-contain select-none cursor-zoom-in" />
              </TransformComponent>
            </TransformWrapper>
          )}

          {isMulti && index > 0 && (
            <button aria-label="Back"
              onClick={(e) => { e.stopPropagation(); setIndex(i => i - 1); }}
              className="min-w-11 min-h-11 inline-flex items-center justify-center absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-black/50 rounded-full text-white hover:bg-black/80 transition"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}

          {isMulti && index < (media.images!.length - 1) && (
            <button aria-label="Next"
              onClick={(e) => { e.stopPropagation(); setIndex(i => i + 1); }}
              className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-black/50 rounded-full text-white hover:bg-black/80 transition"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
export default function PulseScreen() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // A post opened from a link / notification stays pinned on top this visit.
  const focusedPostRef = useRef<any>(null);
  // Improvements round 10 (SIG-I02): the post a notification opened glows for 2 s.
  const [glowPostId, setGlowPostId] = useState<string | null>(null);
  useEffect(() => {
    if (!glowPostId) return;
    const t = setTimeout(() => setGlowPostId(null), 2000);
    return () => clearTimeout(t);
  }, [glowPostId]);
  const currentUser = useCurrentUser();
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  // Namespaces the like/comment-count localStorage keys below by the current
  // account so Account B never inherits Account A's likes on the same
  // browser (see localAccountScope.ts).
  const myAccountId = getLocalAccountId(currentUser);
  const { savePost, unsavePost, hydrate: hydrateStore } = useSavedStore();
  const [posts, setPosts] = useState<any[]>([]);
  const [sparks, setSparks] = useState<any[]>([]);
  const [activeUserIndex, setActiveUserIndex] = useState<number | null>(null);
  const [isSparkCreatorOpen, setIsSparkCreatorOpen] = useState(false);
  const [pendingChallenge, setPendingChallenge] = useState<{ challengerHandle: string; challengeText: string } | null>(null);
  const [pendingChain, setPendingChain] = useState<{ prompt: string; chainId: string } | null>(null);
  const [isPulseCreateOpen, setIsPulseCreateOpen] = useState(false);
  // Mood to pre-select when the composer opens from an empty mood's button.
  const [composerMood, setComposerMood] = useState<string | null>(null);
  const [isLongformComposerOpen, setIsLongformComposerOpen] = useState(false);
  // Improve round 11 (COI-I08): "Write next chapter" from a book opens the composer with it picked.
  const [nextChapterBookId, setNextChapterBookId] = useState<string | null>(null);
  useEffect(() => {
    const open = () => {
      const id = takeNextChapterRequest();
      if (!id) return;
      setNextChapterBookId(id);
      setIsLongformComposerOpen(true);
    };
    open();
    window.addEventListener(NEXT_CHAPTER_EVENT, open);
    return () => window.removeEventListener(NEXT_CHAPTER_EVENT, open);
  }, []);
  const [openLongformPostId, setOpenLongformPostId] = useState<string | null>(null);
  // A chapter opened from a book may not be in the feed — keep it here.
  const [readerExtraPost, setReaderExtraPost] = useState<any | null>(null);
  const [openBookId, setOpenBookId] = useState<string | null>(null);
  const [bookPickerPost, setBookPickerPost] = useState<any | null>(null);
  // Medium round 4 (PUL-B09): the list comes from the server, where
  // scheduling now happens (the old localStorage list was never filled).
  const [scheduledPulses, setScheduledPulses] = useState<any[]>(() => {
    return [];
  });
  const [showScheduledSheet, setShowScheduledSheet] = useState(false);
  const [drafts, setDrafts] = useState<any[]>(() => {
    try { return JSON.parse(localStorage.getItem('skrimchat_pulse_drafts') || '[]'); } catch { return []; }
  });
  const [showDraftsSheet, setShowDraftsSheet] = useState(false);
  // Improvements round 6 (PUL-I03): drafts are kept on the server too, so they
  // show on every device (photos stay on the device they were added on).
  const syncDraftToServer = useCallback(async (entry: any) => {
    try {
      const saved = await savePulseDraft(entry.serverDraftId, String(entry.text || ''), draftExtras(entry));
      if (!entry.serverDraftId) {
        setDrafts(prev => {
          const next = prev.map(d => d.id === entry.id ? { ...d, serverDraftId: saved.id } : d);
          persistPulseDrafts(next);
          return next;
        });
      }
    } catch { /* stays on this device; tried again next time it's saved */ }
  }, []);
  const removeServerDraft = (d: any) => { if (d?.serverDraftId) void deletePulseDraft(d.serverDraftId).catch(() => undefined); };
  useEffect(() => {
    let alive = true;
    listPulseDrafts()
      .then(server => {
        if (!alive || server.length === 0) return;
        setDrafts(prev => {
          const next = mergeServerDrafts(prev, server);
          persistPulseDrafts(next);
          return next;
        });
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);
  // PUL-P-I10: "Posting…" bar with a 5 second Undo.
  const [postingPhase, setPostingPhase] = useState<'waiting' | 'posting' | null>(null);
  const [insightsPostId, setInsightsPostId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const undoWindowRef = useRef<UndoWindow | null>(null);
  const startPosting = useCallback(async (): Promise<boolean> => {
    setIsPulseCreateOpen(false);
    const w = createUndoWindow(5000);
    undoWindowRef.current = w;
    setPostingPhase('waiting');
    const go = await w.done;
    undoWindowRef.current = null;
    if (!go) {
      setPostingPhase(null);
      setIsPulseCreateOpen(true);
      return false;
    }
    setPostingPhase('posting');
    return true;
  }, []);
  const postingFailed = useCallback(() => {
    setPostingPhase(null);
    setIsPulseCreateOpen(true);
  }, []);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [newPostsCount, setNewPostsCount] = useState(0);
  // Pulse feed mood tab. Defaults to "All" so nobody's posts are hidden
  // until you pick a mood. (New storage key: the old one defaulted to a
  // time-of-day mood that silently did nothing.)
  const [selectedMood, setSelectedMood] = useState(() => localStorage.getItem('skrimchat_feed_mood') || ALL_MOODS);
  // Real Spark mood filter — a SEPARATE concept from selectedMood above
  // (Pulse post feed's own mood tabs, a different vocabulary — see
  // SPARK_MOODS's doc comment in skrimAlgorithm.ts). null = "All".
  const [sparkMoodFilter, setSparkMoodFilter] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'foryou' | 'following' | 'trending'>('foryou');
  const [followsNobody, setFollowsNobody] = useState(false);
  const [pickerPostId, setPickerPostId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState('');
  const [activeCommentsPostId, setActiveCommentsPostId] = useState<string | null>(null);
  const [activeResharePostId, setActiveResharePostId] = useState<string | null>(null);
  const [activeSendPostId, setActiveSendPostId] = useState<string | null>(null);
  const [storyBehindPostId, setStoryBehindPostId] = useState<string | null>(null);
  const [commentControlsPostId, setCommentControlsPostId] = useState<string | null>(null);
  const [commentControlsSettings, setCommentControlsSettings] = useState<any>(null);

  let editedTexts: Record<string, string> = {};
  try {
    editedTexts = JSON.parse(localStorage.getItem('skrimchat_edited_post_texts') || '{}');
  } catch (e) {}

  // Improvement round 3 (PUL-P-I02): posts with a hidden word fold into a strip.
  const hiddenWords = useHiddenWords();
  const [revealedHiddenIds, setRevealedHiddenIds] = useState<Set<string>>(() => new Set());

  const displayedPosts = React.useMemo(() => {
    const seen = new Set<string>();
    const unique: any[] = [];
    for (const p of posts) {
      if (!p || !p.id) continue;
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      
      if (editedTexts[p.id] !== undefined) {
        unique.push({
          ...p,
          text: editedTexts[p.id],
          caption: editedTexts[p.id],
        });
      } else {
        unique.push(p);
      }
    }
    return unique;
  }, [posts, editedTexts]);
  const [fullscreenMedia, setFullscreenMedia] = useState<FullscreenMedia | null>(null);

  const handleMediaClick = (url: string, type: 'image' | 'video', images?: string[], initialIndex?: number, extras?: { music?: FullscreenMedia['music']; muteOriginal?: boolean }) => {
    setFullscreenMedia({ url, type, images, initialIndex, music: extras?.music, muteOriginal: extras?.muteOriginal });
  };

  const sentinelRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pressTimer = useRef<NodeJS.Timeout | null>(null);
  const touchStartY = useRef(0);
  const touchMoveY = useRef(0);
  const pageRef = useRef(0);
  const pendingNewPulsesRef = useRef<any[]>([]);

  // Get viewed sparks
  const [viewedSparks, setViewedSparks] = useState<Set<string>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem('skrimchat_viewed_sparks') || '[]')); } catch { return new Set(); }
  });

  const handleSparkViewed = React.useCallback((sparkId: string) => {
    setViewedSparks(prev => {
      const next = new Set(prev);
      next.add(sparkId);
      // Persist
      try { localStorage.setItem('skrimchat_viewed_sparks', JSON.stringify([...next])); } catch (e) {}
      return next;
    });
    // Also mark on the spark objects so SparkRow ring turns grey immediately
    setSparks(prev => prev.map(s => s.id === sparkId ? { ...s, hasViewed: true } : s));
  }, []);

  // "Add to your Spark" (repost) happens inside SparkViewer, which writes directly
  // to localStorage and has no React state link back to this screen. Listen for its
  // event so the new spark appears in the row immediately instead of only after a
  // full re-fetch (tab switch / reload).
  useEffect(() => {
    let t: NodeJS.Timeout;
    const onReposted = (e: Event) => {
      const repost = (e as CustomEvent).detail;
      if (!repost?.id) return;
      t = setTimeout(() => {
        setSparks(prev => (prev.some(s => s.id === repost.id) ? prev : [repost, ...prev]));
      }, 0);
    };
    window.addEventListener('skrimchat_spark_reposted', onReposted);
    // Low round 6 (SPK-B08): an accepted collab shows as accepted right away.
    const onCollabAccepted = (e: Event) => {
      const id = (e as CustomEvent).detail?.id;
      if (id) setSparks(prev => prev.map(sp => (sp.id === id ? { ...sp, status: 'accepted' } : sp)));
    };
    window.addEventListener('skrimchat_spark_collab_accepted', onCollabAccepted);
    // Round 6 (SPK-I07): Undo right after a re-share takes it back off the row.
    const onReshareUndone = (e: Event) => {
      const id = (e as CustomEvent).detail?.id;
      if (id) setSparks(prev => prev.filter(sp => sp.id !== id && sp.serverSparkId !== id));
    };
    window.addEventListener('skrimchat_spark_reshare_undone', onReshareUndone);
    return () => {
      window.removeEventListener('skrimchat_spark_reshare_undone', onReshareUndone);
      window.removeEventListener('skrimchat_spark_reposted', onReposted);
      window.removeEventListener('skrimchat_spark_collab_accepted', onCollabAccepted);
      clearTimeout(t);
    };
  }, []);

  // When a Challenge sticker is accepted in SparkViewer, it stashes the
  // challenge in localStorage and navigates here with `?challenge=1` since
  // this is the only screen that actually mounts SparkCreator. Pick that up
  // and pop the composer straight open with the challenge context attached,
  // then clear both the param and the stashed challenge so it doesn't
  // resurface on a later visit.
  useEffect(() => {
    if (searchParams.get('challenge') !== '1') return;
    try {
      const pending = JSON.parse(localStorage.getItem('skrimchat_pending_challenge') || 'null');
      if (pending) {
        setPendingChallenge({
          challengerHandle: pending.challengerHandle || '',
          challengeText: pending.challengeText || '',
        });
        setIsSparkCreatorOpen(true);
        localStorage.removeItem('skrimchat_pending_challenge');
      }
    } catch {}
    searchParams.delete('challenge');
    setSearchParams(searchParams, { replace: true });
  }, [searchParams]);

  // Creator round 2: ?create=post opens the Pulse post composer and
  // ?create=spark opens the Spark creator (Promote's "post first" step
  // links here). The param is cleared so it doesn't reopen later.
  useEffect(() => {
    const what = searchParams.get('create');
    if (!what) return;
    if (what === 'post') setIsPulseCreateOpen(true);
    else if (what === 'spark') setIsSparkCreatorOpen(true);
    searchParams.delete('create');
    setSearchParams(searchParams, { replace: true });
  }, [searchParams]);

  // When an "Add Yours" chain is accepted in SparkViewer, it stashes the
  // chain in localStorage and navigates here with `?chain=1`. Pick that up
  // and pop the composer straight open with the chain context attached,
  // then clear both the param and the stashed chain.
  // Open an article from a link: ?article=<postId> (Library shelf) or a
  // notification's ?id=<postId>. Only articles open in the reader.
  useEffect(() => {
    const id = searchParams.get('article') || searchParams.get('id');
    if (!id) return;
    let active = true;
    getPost(id)
      .then(view => {
        if (!active) return;
        const mapped = pulsePostViewToLegacyShape(view, resolveMyUserId());
        if (view.kind === 'article') {
          setReaderExtraPost(mapped);
          setOpenLongformPostId(mapped.id);
          return;
        }
        // Any other post (a shared link, a mention / comment / reaction
        // notification): pin it to the top of the feed so it's right there.
        focusedPostRef.current = mapped;
        setPosts(prev => [mapped, ...prev.filter(p => p.id !== mapped.id)]);
        containerRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' });
        setGlowPostId(mapped.id);
        // Low round 8 (SIG-B13): a comment notification opens the comments too.
        if (searchParams.get('comment')) setActiveCommentsPostId(mapped.id);
      })
      // Medium round 4 (PUL-B30): say so instead of silently showing the feed.
      .catch((err) => {
        if (!active) return;
        toast(isNetworkError(err) ? "Couldn't open that post. You're offline or the server can't be reached." : "This post isn't available. It may have been deleted, or you can't see it.", 4000);
      })
      .finally(() => {
        const next = new URLSearchParams(searchParams);
        next.delete('article'); next.delete('id'); next.delete('comment');
        setSearchParams(next, { replace: true });
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.get('article'), searchParams.get('id')]);

  useEffect(() => {
    if (searchParams.get('chain') !== '1') return;
    try {
      const pending = JSON.parse(localStorage.getItem('skrimchat_pending_chain') || 'null');
      if (pending) {
        setPendingChain({
          prompt: pending.prompt || '',
          chainId: pending.chainId || '',
        });
        setIsSparkCreatorOpen(true);
        localStorage.removeItem('skrimchat_pending_chain');
      }
    } catch {}
    searchParams.delete('chain');
    setSearchParams(searchParams, { replace: true });
  }, [searchParams]);

  // PUL-B32: the "is this my post" check compared against currentUser.handle,
  // which doesn't exist, so Comment settings never opened for the author.
  // Safe comment controls validator & settings loader
  useEffect(() => {
    if (commentControlsPostId) {
      const ccPost = posts.find(p => p.id === commentControlsPostId);
      const isMyPost = isMyPulsePost(ccPost, currentUser);
      if (!ccPost || !isMyPost) {
        setCommentControlsPostId(null);
        setCommentControlsSettings(null);
      } else {
        getPostModerationSettings((ccPost && serverIdOf(ccPost)) || commentControlsPostId).then(settings => {
          setCommentControlsSettings(settings);
        });
      }
    } else {
      setCommentControlsSettings(null);
    }
  }, [commentControlsPostId, posts, currentUser]);

  // True Pulse reposts (PulseShareSheet's "Repost" / "Quote") land in the main
  // feed, not just Sparks. Same pattern as above: the sheet writes to
  // localStorage and fires an event, we prepend it here so it shows up
  // instantly at the top of the feed without waiting on a refetch.
  useEffect(() => {
    let t: NodeJS.Timeout;
    const onFeedRepost = (e: Event) => {
      const repost = (e as CustomEvent).detail;
      if (!repost?.id) return;
      t = setTimeout(() => {
        const origId = repost.originalPost?.serverPostId;
        setPosts(prev => {
          const bumped = origId ? prev.map(p => (p.serverPostId === origId && !p.isReposted ? { ...p, isReposted: true, reposts: repostCountOf(p) + 1 } : p)) : prev;
          return bumped.some(p => p.id === repost.id) ? bumped : [repost, ...bumped];
        });
      }, 0);
    };
    // The optimistic repost above is reverted if the real POST /reposts
    // call fails (PulseSheets.tsx's buildRepost) — without this, a failed
    // repost would leave a permanent fake card in the feed.
    const onFeedRepostFailed = (e: Event) => {
      const repostId = (e as CustomEvent).detail;
      if (!repostId) return;
      setPosts(prev => prev.filter(p => p.id !== repostId));
    };
    window.addEventListener('skrimchat_post_reposted', onFeedRepost);
    const onCapsuleOpened = (e: any) => {
      const fresh = e?.detail;
      if (fresh?.id) setPosts(prev => prev.map(p => (p.id === fresh.id ? { ...p, ...fresh, sealed: false } : p)));
    };
    window.addEventListener('skrimchat_capsule_opened', onCapsuleOpened);
    window.addEventListener('skrimchat_post_repost_failed', onFeedRepostFailed);
    // Medium round 4 (PUL-B35): an undone repost leaves your feed too.
    const onUnreposted = (e: Event) => {
      const d = (e as CustomEvent).detail || {};
      if (d.originalContentId) setPosts(prev => prev.map(p => (p.serverPostId === d.originalContentId && p.isReposted ? { ...p, isReposted: false, reposts: Math.max(0, repostCountOf(p) - 1) } : p)));
      setPosts(prev => prev.filter(p => !(p.type === 'repost' && p.repostedBy?.handle && (p.serverRepostId === d.repostId || (p.originalPost?.serverPostId === d.originalContentId && p.isMine !== false && p.repostedBy?.handle === `@${currentUserRef.current?.username || ''}`)))));
      try {
        const stored: any[] = JSON.parse(localStorage.getItem('skrimchat_reposts') || '[]');
        localStorage.setItem('skrimchat_reposts', JSON.stringify(stored.filter(r => r?.originalPost?.serverPostId !== d.originalContentId)));
      } catch { /* ignore */ }
    };
    window.addEventListener('skrimchat_post_unreposted', onUnreposted);
    return () => {
      window.removeEventListener('skrimchat_post_unreposted', onUnreposted);
      window.removeEventListener('skrimchat_post_reposted', onFeedRepost);
      window.removeEventListener('skrimchat_capsule_opened', onCapsuleOpened);
      window.removeEventListener('skrimchat_post_repost_failed', onFeedRepostFailed);
      clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    let t: NodeJS.Timeout;
    const handleUpdated = () => {
      t = setTimeout(() => {
        doRefreshFetch();
      }, 0);
    };
    window.addEventListener('skrimchat_custom_posts_updated', handleUpdated);
    window.addEventListener('skrimchat_post_deleted', handleUpdated);
    return () => {
      window.removeEventListener('skrimchat_custom_posts_updated', handleUpdated);
      window.removeEventListener('skrimchat_post_deleted', handleUpdated);
      clearTimeout(t);
    };
  }, []);

  const refreshScheduled = useCallback(async () => {
    try {
      const views = await listMyScheduledPosts();
      setScheduledPulses(views.map(v => ({ id: v.id, scheduledFor: Date.parse(v.createdAt), post: { caption: v.caption, image: v.mediaUrl && v.mediaKind === 'image' ? v.mediaUrl : null } })));
    } catch (e) {
      console.warn('Could not load scheduled posts', e);
    }
  }, []);
  useEffect(() => {
    void refreshScheduled();
    // When one goes live, refresh the list (the feed shows the post itself).
    const t = window.setInterval(() => {
      setScheduledPulses(prev => {
        if (prev.some(s => s.scheduledFor <= Date.now())) void refreshScheduled();
        return prev;
      });
    }, 30_000);
    return () => window.clearInterval(t);
  }, [refreshScheduled]);

  const groupedSparks = React.useMemo(() => {
    const groups: Record<string, any> = {};
    // Low round 6 (SPK-B10): one ring per person, and each Spark once, even
    // when the same Spark arrives twice (local copy and server copy) or the
    // same person arrives once by id and once by handle.
    const seenSparkIds = new Set<string>();
    const groupKeyOf = (userObj: any) => {
      const handle = String(userObj?.username || '').replace('@', '').toLowerCase();
      return handle || userObj?.id || 'unknown';
    };
    sparks.forEach(spark => {
      if (spark.expiresAt && spark.expiresAt <= Date.now()) return;
      // Low round 6 (SPK-B18): the mood chip also limits what the viewer plays.
      if (sparkMoodFilter && String(spark.mood || "").toLowerCase() !== sparkMoodFilter.toLowerCase()) return;
      const sparkKey = String(spark.serverSparkId || spark.id);
      if (seenSparkIds.has(sparkKey)) return;
      seenSparkIds.add(sparkKey);

      const addToGroup = (userObj: any, isOwnGroup: boolean) => {
        if (!userObj) return;
        const uId = groupKeyOf(userObj);
        if (!groups[uId]) {
          groups[uId] = {
            id: userObj.id || uId,
            userId: userObj.id || uId,
            user: userObj,
            isOwn: isOwnGroup,
            sparks: [],
            maxEnergy: 0,
            hasViewed: false,
            energy: 'COLD',
            expiresAt: 0
          };
        }
        if (!groups[uId].sparks.find((s: any) => s.id === spark.id)) {
          groups[uId].sparks.push(spark);
        }
      };

      const isCreatorOwn = spark.isOwn || (spark.user?.username === currentUser?.username);
      addToGroup(spark.user, isCreatorOwn);

      // Add to collab partner's group if collab is accepted (not when the
      // partner is the same person as the creator)
      if (spark.isCollab && spark.status === 'accepted' && spark.collabPartner && groupKeyOf(spark.collabPartner) !== groupKeyOf(spark.user)) {
        const isPartnerOwn = spark.collabPartner.username === currentUser?.username;
        addToGroup(spark.collabPartner, isPartnerOwn);
      }
    });
    // Compute group-level hasViewed: true only if ALL sparks in the group have been viewed
    Object.values(groups).forEach((group: any) => {
      group.sparks.sort((a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0));
      group.hasViewed = group.sparks.length > 0 && group.sparks.every((s: any) => s.hasViewed || viewedSparks.has(s.id));
    });
    return Object.values(groups).sort((a, b) => {
      if (a.isOwn && !b.isOwn) return -1;
      if (!a.isOwn && b.isOwn) return 1;
      if (!a.hasViewed && b.hasViewed) return -1;
      if (a.hasViewed && !b.hasViewed) return 1;
      const aNewest = Math.max(...a.sparks.map((s: any) => s.createdAt || 0), 0);
      const bNewest = Math.max(...b.sparks.map((s: any) => s.createdAt || 0), 0);
      return bNewest - aNewest;
    });
  }, [sparks, viewedSparks, sparkMoodFilter]);

  const toast = useCallback((msg: string, ms = 2500) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), ms);
  }, []);

  // ── "..." menu on feed cards: edit / delete your own post, report others ──
  const [optionsPost, setOptionsPost] = useState<any | null>(null);
  const isOwnPost = useCallback((p: any) => {
    if (!p) return false;
    if (p.isOwn === true) return true;
    const mine = String(currentUser?.username || '').replace('@', '').toLowerCase();
    const theirs = String(p.handle || '').replace('@', '').toLowerCase();
    return !!mine && mine === theirs;
  }, [currentUser?.username]);
  const matchesPost = (a: any, b: any) => {
    const ids = new Set(pulsePostIds(b));
    return ids.has(a.id) || (a.serverPostId && ids.has(a.serverPostId));
  };
  // Open any chapter in the reader: from the feed if it's there, else from the server.
  const openChapter = useCallback(async (postId: string) => {
    const inFeed = posts.find(p => p.id === postId || p.serverPostId === postId);
    if (inFeed) { setReaderExtraPost(null); setOpenLongformPostId(inFeed.id); return; }
    try {
      const view = await getPost(postId);
      const mapped = pulsePostViewToLegacyShape(view, resolveMyUserId());
      setReaderExtraPost(mapped);
      setOpenLongformPostId(mapped.id);
    } catch { toast("Couldn't open that chapter"); }
  }, [posts]);

  const handleOptionsDelete = useCallback(async (post: any) => {
    await deletePulsePostEverywhere(post);
    setPosts(prev => prev.filter(p => !matchesPost(p, post)));
    toast('Post deleted');
  }, [toast]);
  const handleOptionsEdit = useCallback(async (post: any, text: string) => {
    await editPulsePostEverywhere(post, text);
    const t = text.trim();
    setPosts(prev => prev.map(p => (!matchesPost(p, post) ? p
      : p.type === 'longform' ? { ...p, body: t, text: getLongformExcerpt(t), readTimeMin: estimateReadTimeMinutes(t) }
      : { ...p, text: t, caption: t })));
    toast('Post updated');
  }, [toast]);
  const handleOptionsReport = useCallback(async (post: any, reason: 'spam' | 'harassment' | 'inappropriate' | 'other') => {
    const id = serverIdOf(post);
    if (!id) throw new Error('This post can’t be reported.');
    await reportContent('pulse_post', id, reason);
    toast('Thanks — we’ll review this post.');
  }, [toast]);

  // False once a page comes back short (fewer than 10 real posts): there is
  // nothing further to fetch, so infinite scroll must stop. Without this the
  // scroll sentinel stayed visible on a short real feed and re-requested the
  // next (empty) page endlessly, tripping the backend's rate limit
  // ("Too many requests"). The old synthetic feed always returned 10 posts,
  // which hid the problem.
  const hasMoreRef = useRef(true);
  // PUL-B01: a failed "load more" used to leave the scroll trigger on
  // screen, which asked for the next page, and the next, forever. Now a
  // failure stops paging until the person taps Try again.
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);

  // PUL-B24: one place that knows how to fetch a page for each tab, so
  // pull-to-refresh and the "new pulses" button show the Following feed on
  // the Following tab (they used to always load For You).
  const fetchTabPage = useCallback(async (tab: 'foryou' | 'following' | 'trending', mood: string, offset: number): Promise<{ posts: any[]; followsNobody: boolean }> => {
    const myUserId = resolveMyUserId();
    if (tab !== 'following') {
      return { posts: await assembleFeed(mood, offset, 10, [], tab), followsNobody: false };
    }
    // Errors are thrown, not hidden as an empty feed, so the screen can say so.
    const followingProfiles = await getFollowing(myUserId, { limit: 200 });
    const followingIds = followingProfiles.map(p => p.userId);
    if (followingIds.length === 0) return { posts: [], followsNobody: true };
    const views = await listPosts({ authorIds: followingIds, limit: 10, offset, mood });
    return { posts: views.map(v => pulsePostViewToLegacyShape(v, myUserId)), followsNobody: false };
  }, []);

  const loadPage = useCallback((page: number, append: boolean, mood: string, tab: 'foryou' | 'following' | 'trending') => {
    if (isLoadingMore && append) return;
    if (append) setIsLoadingMore(true);
    // Improvement round 3 (PUL-P-I01): show the last saved first page at once.
    const snapshotKey = accountScopedKey(`pulse:${tab}:${mood || 'all'}`, myAccountId);
    let showingSnapshot = false;
    if (!append) {
      setError(null);
      const snap = page === 0 ? readFeedSnapshot(snapshotKey) : null;
      if (snap) {
        const focusedSnap = focusedPostRef.current;
        setPosts(focusedSnap ? [focusedSnap, ...snap.filter((p: any) => p.id !== focusedSnap.id)] : snap);
        setLoading(false);
        showingSnapshot = true;
      } else {
        setLoading(true);
      }
    }

    setTimeout(async () => {
      try {
        // Followed-nobody is a distinct, honest empty state (setFollowsNobody),
        // not just "zero results this page".
        const pageResult = await fetchTabPage(tab, mood, page * 10);
        const newPosts = pageResult.posts;
        if (!append) setFollowsNobody(pageResult.followsNobody);
        hasMoreRef.current = newPosts.length >= 10;
        setLoadMoreFailed(false);
        let savedList: string[] = [];
        let likedList: string[] = [];
        let likeCounts: Record<string,number> = {};
        let commentCounts: Record<string,number> = {};
        let shareCounts: Record<string,number> = {};
        let myReactions: Record<string,string> = {};
        let reactionCounts: Record<string, Record<string,number>> = {};

        try {
          savedList = useSavedStore.getState().savedPosts; // Medium round 4 (PUL-B28): server list, not the old unscoped key
          likedList = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_liked_posts', myAccountId)) || '[]');
          likeCounts = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_like_counts', myAccountId)) || '{}');
          commentCounts = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_comment_counts', myAccountId)) || '{}');
          shareCounts = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_share_counts', myAccountId)) || '{}');
          myReactions = JSON.parse(localStorage.getItem('skrimchat_my_reactions') || '{}');
          reactionCounts = JSON.parse(localStorage.getItem('skrimchat_post_reactions') || '{}');
        } catch (e) {
          console.error("Failed to parse some local storage items in loadPage:", e);
        }
        const savedIds = await loadServerSavedIds();
        const synced = newPosts.map(p => withServerTruth(p, { savedIds, savedList, likedList, likeCounts, shareCounts, myReactions, reactionCounts }));

        const muted = await getMutedUsernames();
        const blocked = await getBlockedUsernames();

        if (append) {
          setPosts(prev => {
            let deletedIds: string[] = [];
            try {
              deletedIds = JSON.parse(localStorage.getItem('skrimchat_deleted_post_ids') || '[]');
            } catch (e) {}

            const filterPost = (p: any) => {
              if (isHiddenPost(p, deletedIds)) return false;
              const handle = (p.handle || p.user?.username || p.userName || '').replace('@', '');
              return !muted.has(handle) && !blocked.has(handle) && postMatchesMood(p, mood);
            };

            const ids = new Set<string>();
            prev.forEach((p: any) => { ids.add(p.id); if (p.serverPostId) ids.add(p.serverPostId); });
            const fresh = synced.filter(p => !ids.has(p.id)).filter(filterPost);
            return [...prev, ...fresh];
          });
          setIsLoadingMore(false);
        } else {
          // Reposts live outside the algorithmic feed (they're user actions, not
          // generated content) so they're stored separately and stitched onto the
          // front of page 0 — same idea as a real timeline, where your own
          // reposts always surface above the ranked feed.
          let reposts: any[] = [];
          let customPosts: any[] = [];
          try {
            customPosts = await getAllRecords('pulses');
          } catch (e) {}
          // Reposts come from the server (yours + people you follow), so your
          // followers see them too; this device's copies are only a fallback.
          const [serverReposts] = await Promise.all([loadFeedReposts(resolveMyUserId()), refreshServerHiddenIds()]);
          if (serverReposts) {
            const savedForReposts = await loadServerSavedIds();
            for (const r of serverReposts) r.originalPost.isSaved = savedForReposts.has(r.originalPost.serverPostId);
            reposts = tab === 'following' ? serverReposts.filter(r => r.repostedBy.userId !== resolveMyUserId()) : serverReposts;
          }
          else { try { reposts = JSON.parse(localStorage.getItem('skrimchat_reposts') || '[]'); } catch (e) {} }
          
          let deletedIds: string[] = [];
          try {
            deletedIds = JSON.parse(localStorage.getItem('skrimchat_deleted_post_ids') || '[]');
          } catch (e) {}

          // Filter out posts from muted or blocked users as well as deleted ones
          const filterPost = (p: any) => {
            if (isHiddenPost(p, deletedIds)) return false;
            const handle = (p.handle || p.user?.username || p.userName || '').replace('@', '');
            return !muted.has(handle) && !blocked.has(handle) && postMatchesMood(p, mood);
          };
          const filteredSynced = synced.filter(filterPost);
          const filteredReposts = reposts.filter(filterPost);
          // Local copies of posts that already exist on the server would
          // otherwise appear twice (local copy + real post).
          const syncedIds = new Set(synced.map((p: any) => p.id));
          let filteredCustomPosts = customPosts
            .filter((p: any) => !syncedIds.has(p.id) && !(p.serverPostId && syncedIds.has(p.serverPostId)))
            .filter(filterPost);
          // PUL-B16: a device copy of a server post that isn't on this page
          // may have been deleted elsewhere (another phone). Ask the server
          // about each (few, capped) and drop the ones it no longer has.
          const toCheck = filteredCustomPosts.filter((p: any) => p.serverPostId).slice(0, 20);
          if (toCheck.length > 0) {
            const gone = new Set<string>();
            await Promise.all(toCheck.map(async (p: any) => {
              try { await getPost(p.serverPostId); }
              catch (e) {
                if (e instanceof PulseContentApiError && e.code === 'not_found') {
                  gone.add(p.id);
                  try { await deleteRecord('pulses', p.id); } catch {}
                }
              }
            }));
            if (gone.size > 0) filteredCustomPosts = filteredCustomPosts.filter((p: any) => !gone.has(p.id));
          }
          // Trending keeps the server's "Rising" order and shows only posts it ranked.
          // SET-B02: with Regional Boost on, For You keeps the server's order
          // (same-city posts first); only this phone's own items are sorted.
          const keepServerOrder = tab === 'foryou' && useSettingsStore.getState().regionalBoostEnabled;
          const localFirst = page === 0 ? [...filteredCustomPosts, ...filteredReposts] : [];
          let combined: any[];
          if (tab === 'trending') combined = filteredSynced;
          else if (keepServerOrder) combined = [...localFirst.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)), ...filteredSynced];
          else combined = [...localFirst, ...filteredSynced].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          const focused = focusedPostRef.current;
          setPosts(focused ? [focused, ...combined.filter((p: any) => p.id !== focused.id)] : combined);
          setLoading(false);
          if (page === 0) saveFeedSnapshot(snapshotKey, filteredSynced);
        }
      } catch (err: any) {
        console.error("Error loading pulse page:", err);
        // Stop paging until the person asks again (PUL-B01).
        hasMoreRef.current = false;
        if (append) {
          pageRef.current = Math.max(0, page - 1);
          setLoadMoreFailed(true);
        } else if (showingSnapshot) {
          // Keep the saved posts on screen; just say they may be old.
          toast("Couldn't refresh Pulse. Showing your last saved posts.", 3500);
        } else {
          setError("Couldn't load Pulse. Check your connection and try again.");
        }
        setLoading(false);
        setIsLoadingMore(false);
      }
    }, append ? 100 : 150);
  }, [isLoadingMore, fetchTabPage, myAccountId, toast]);

  // Initial load
  useEffect(() => {
    setLoading(true);
    pageRef.current = 0; hasMoreRef.current = true;
    hasMoreRef.current = true;
    loadPage(0, false, selectedMood, activeTab);
  }, [selectedMood, activeTab]);

  // Sparks fetch — kept as its OWN effect, keyed only by the Spark-specific
  // mood filter (not Pulse's selectedMood/activeTab, which sparks have
  // never actually respected — see sparkMoodFilter's own doc comment).
  const [sparksError, setSparksError] = useState<string | null>(null);
  const [sparksReload, setSparksReload] = useState(0);
  useEffect(() => {
    getSparks(sparkMoodFilter || undefined).then(s => {
      // Medium round 5 (SPK-B09): say when only this phone's own Sparks could be shown.
      setSparksError((s as any).loadFailed ? "Couldn't load Sparks." : null);
      // Re-apply persisted "viewed" state — getSparks() returns raw mock/stored
      // records that don't know about what the user has already seen this session.
      setSparks(s.map((spark: any) => ({
        ...spark,
        hasViewed: spark.hasViewed || viewedSparks.has(spark.id),
      })));
    });
  }, [sparkMoodFilter, sparksReload]);

  // Infinite scroll sentinel
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && !loading && !isLoadingMore && hasMoreRef.current) {
        pageRef.current += 1;
        loadPage(pageRef.current, true, selectedMood, activeTab);
      }
    }, { rootMargin: '300px' });
    if (sentinelRef.current) observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [loading, isLoadingMore, selectedMood, activeTab, loadPage]);

  // PUL-B24: the "new pulses" button never showed, because nothing ever
  // counted new posts. Every 45 seconds, while the screen is visible, look at
  // the first page of this tab and count real posts newer than the newest one
  // on screen. Tapping the button loads them (handleNewPostsTap).
  // PUL-B33: the phone's tab bar and the + button covered these sheets' comment box and Send button.
  const pulseSheetOpen = !!activeCommentsPostId || !!activeResharePostId || !!activeSendPostId;
  useHideBottomTabs(pulseSheetOpen);

  const postsForNewCheckRef = useRef<any[]>([]);
  postsForNewCheckRef.current = posts;
  useEffect(() => {
    if (activeTab === 'trending') return;
    let stopped = false;
    const check = async () => {
      if (stopped || document.visibilityState !== 'visible' || loading || refreshing || error) return;
      const shown = postsForNewCheckRef.current;
      if (shown.length === 0) return;
      try {
        const { posts: latest } = await fetchTabPage(activeTab, selectedMood, 0);
        if (stopped) return;
        const shownIds = new Set<string>();
        let newest = 0;
        for (const p of shown) {
          if (p?.id) shownIds.add(p.id);
          if (p?.serverPostId) shownIds.add(p.serverPostId);
          if ((p?.createdAt || 0) > newest) newest = p.createdAt || 0;
        }
        const me = resolveMyUserId();
        const count = latest.filter((p: any) =>
          !shownIds.has(p.id) && !(p.serverPostId && shownIds.has(p.serverPostId)) &&
          (p.createdAt || 0) > newest && p.authorUserId !== me,
        ).length;
        setNewPostsCount(count);
      } catch {
        // offline: try again next time
      }
    };
    const timer = setInterval(() => void check(), 45_000);
    return () => { stopped = true; clearInterval(timer); };
  }, [activeTab, selectedMood, loading, refreshing, error, fetchTabPage]);

  // (Removed: a 25s timer that added fake likes to real posts and queued
  //  generated posts from fake users as "new pulses". Production shows only
  //  real activity.)

  const doRefreshFetch = async (): Promise<boolean> => {
    let fresh: any[];
    try {
      const result = await fetchTabPage(activeTab, selectedMood, 0);
      fresh = result.posts;
      setFollowsNobody(result.followsNobody);
    } catch (err) {
      console.error("Pulse refresh failed:", err);
      toast("Couldn't refresh. Check your connection and try again.");
      return false;
    }
    setError(null);
    setLoadMoreFailed(false);
    hasMoreRef.current = fresh.length >= 10;
    let saved: string[] = [];
    let liked: string[] = [];
    let counts: Record<string,number> = {};
    let cc: Record<string,number> = {};
    let sc: Record<string,number> = {};
    let myReactions: Record<string,string> = {};
    let reactionCounts: Record<string, Record<string,number>> = {};

    try {
      saved = useSavedStore.getState().savedPosts; // Medium round 4 (PUL-B28)
      liked = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_liked_posts', myAccountId)) || '[]');
      counts = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_like_counts', myAccountId)) || '{}');
      cc = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_comment_counts', myAccountId)) || '{}');
      sc = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_share_counts', myAccountId)) || '{}');
      myReactions = JSON.parse(localStorage.getItem('skrimchat_my_reactions') || '{}');
      reactionCounts = JSON.parse(localStorage.getItem('skrimchat_post_reactions') || '{}');
    } catch (e) {
      console.error("Failed to parse local storage items in doRefreshFetch:", e);
    }
    let reposts: any[] = [];
    let customPosts: any[] = [];
    try {
      customPosts = await getAllRecords('pulses');
    } catch (e) {}
    const serverRepostsFresh = await loadFeedReposts(resolveMyUserId());
    if (serverRepostsFresh) {
      const savedForReposts = await loadServerSavedIds();
      for (const r of serverRepostsFresh) r.originalPost.isSaved = savedForReposts.has(r.originalPost.serverPostId);
      reposts = activeTab === 'following' ? serverRepostsFresh.filter(r => r.repostedBy.userId !== resolveMyUserId()) : serverRepostsFresh;
    }
    else { try { reposts = JSON.parse(localStorage.getItem('skrimchat_reposts') || '[]'); } catch (e) {} }

    // Filter out posts from muted or blocked users as well as deleted ones
    await refreshServerHiddenIds();
    let deletedIds: string[] = [];
    try {
      deletedIds = JSON.parse(localStorage.getItem('skrimchat_deleted_post_ids') || '[]');
    } catch (e) {}
    const muted = await getMutedUsernames();
    const blocked = await getBlockedUsernames();
    const filterPost = (p: any) => {
      if (isHiddenPost(p, deletedIds)) return false;
      const handle = (p.handle || p.user?.username || p.userName || '').replace('@', '');
      return !muted.has(handle) && !blocked.has(handle) && postMatchesMood(p, selectedMood);
    };

    const savedIdsFresh = await loadServerSavedIds();
    const freshSynced = fresh
      .map(p => withServerTruth(p, { savedIds: savedIdsFresh, savedList: saved, likedList: liked, likeCounts: counts, shareCounts: sc, myReactions, reactionCounts }))
      .filter(filterPost);

    const filteredReposts = reposts.filter(filterPost);
    // A post published from this device is saved locally AND on the
    // server; show the server copy only, so it never appears twice.
    const freshIds = new Set(freshSynced.map((p: any) => p.id));
    const filteredCustomPosts = customPosts
      .filter((p: any) => !freshIds.has(p.id) && !(p.serverPostId && freshIds.has(p.serverPostId)))
      .filter(filterPost);

    // Grab any pending simulated live pulses and prepend them!
    const pending = pendingNewPulsesRef.current;
    pendingNewPulsesRef.current = []; // Clear them since we are displaying them now!

    // The Following tab shows only people you follow, not your own posts
    // saved on this phone (PUL-B24).
    const byTime = (a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0);
    const keepServerOrder = activeTab === 'foryou' && useSettingsStore.getState().regionalBoostEnabled;
    const combined = activeTab === 'trending' ? freshSynced
      : activeTab === 'following' ? [...filteredReposts, ...freshSynced].sort(byTime)
      : keepServerOrder ? [...[...pending, ...filteredCustomPosts, ...filteredReposts].sort(byTime), ...freshSynced]
      : [...pending, ...filteredCustomPosts, ...filteredReposts, ...freshSynced].sort(byTime);

    setPosts(combined);
    setNewPostsCount(0);
    return true;
  };

  // Pull-to-refresh: keep the spinner + slight delay for tactile feedback
  const handleRefresh = () => {
    setRefreshing(true);
    pageRef.current = 0; hasMoreRef.current = true;
    setTimeout(() => {
      void doRefreshFetch().finally(() => setRefreshing(false));
    }, 1200);
  };

  // "X new pulses" toast tap: must feel instant — scroll to top right away,
  // load fresh posts immediately (no artificial delay), no spinner overlay
  // blocking the scroll. Scroll is deferred with a double rAF so it runs
  // *after* React has committed the refreshed post list to the DOM —
  // otherwise the container's scroll height hasn't updated yet and the
  // scrollTo call is a no-op.
  const handleNewPostsTap = () => {
    pageRef.current = 0; hasMoreRef.current = true;
    doRefreshFetch();

    // Scroll to the top of the container immediately
    if (containerRef.current) {
      containerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      containerRef.current.scrollTop = 0;
    }

    // Secondary fallback to ensure it scrolls even with React state render delays
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (containerRef.current) {
          containerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
          containerRef.current.scrollTop = 0;
        }
      });
    });

    setTimeout(() => {
      if (containerRef.current) {
        containerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
        containerRef.current.scrollTop = 0;
      }
    }, 100);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (containerRef.current?.scrollTop === 0) touchStartY.current = e.touches[0].clientY;
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (containerRef.current?.scrollTop === 0 && touchStartY.current > 0)
      touchMoveY.current = e.touches[0].clientY;
  };
  const handleTouchEnd = () => {
    if (touchMoveY.current - touchStartY.current > 80 && !refreshing) handleRefresh();
    touchStartY.current = 0; touchMoveY.current = 0;
  };

  // Reposts wrap an `originalPost` rather than being a real post themselves, so
  // every mutation (like/save/react/comment-count) needs to reach inside that
  // wrapper too — otherwise tapping like on a reposted card does nothing,
  // since no top-level item in `posts` has that id.
  const updatePostById = (postId: string, updater: (p: any) => any) => {
    setPosts(prev => prev.map(p => {
      if (p.id === postId) return updater(p);
      if (p.type === 'repost' && p.originalPost?.id === postId) {
        return { ...p, originalPost: updater(p.originalPost) };
      }
      return p;
    }));
  };

  // The ⚡ bolt is the "pulse" reaction: tapping it adds/removes your pulse
  // through the same real reactions API as the ⚡ chip (the old code called
  // a /posts/:id/like route that doesn't exist, so every tap was undone).
  const handleLike = async (postId: string) => {
    const p = posts.find((x: any) => x.id === postId);
    const mine = p?.myReactionId ?? null;
    await handleReact(postId, mine === 'pulse' ? null : 'pulse');
  };

  // Single source of truth for emoji reactions (🔥💀🚀 row + long-press image
  // picker both call this) so a tap from either entry point is reflected in
  // post.reactions and survives reloads, instead of each UI keeping its own
  // disconnected local copy.
  const handleReact = async (postId: string, reactionId: string | null) => {
    let previousMyReactionId: string | null = null;
    let previousReactions: Record<string, number> = {};
    let serverPostId: string | undefined;

    updatePostById(postId, (p) => {
      previousMyReactionId = p.myReactionId || null;
      previousReactions = p.reactions || {};
      serverPostId = p.serverPostId;

      let myReactions: Record<string, string> = {};
      try {
        myReactions = JSON.parse(localStorage.getItem('skrimchat_my_reactions') || '{}');
      } catch (e) {}
      // Server's answer first (posts loaded from the server), then this device's memory.
      const previousChoice = (p.myReactionId !== undefined ? p.myReactionId : myReactions[postId]) || null;

      const nextCounts = { ...(p.reactions || {}) };
      if (previousChoice) {
        nextCounts[previousChoice] = Math.max(0, (nextCounts[previousChoice] || 0) - 1);
      }
      if (reactionId) {
        nextCounts[reactionId] = (nextCounts[reactionId] || 0) + 1;
      }

      try {
        if (reactionId) {
          myReactions[postId] = reactionId;
        } else {
          delete myReactions[postId];
        }
        localStorage.setItem('skrimchat_my_reactions', JSON.stringify(myReactions));
        const store: Record<string, Record<string, number>> = JSON.parse(localStorage.getItem('skrimchat_post_reactions') || '{}');
        store[postId] = nextCounts;
        localStorage.setItem('skrimchat_post_reactions', JSON.stringify(store));
      } catch (e) {}

      if (reactionId) {
        incrementStat('reactionsSent', 1); incrementStat('pulseScore', 2);
        const reaction = reactionInfo(reactionId);
        const el = document.getElementById(`pulse-image-${postId}`) || document.getElementById(`pulse-fx-${postId}`);
        if (el && reaction) triggerReactionAnimation(el, reaction.id, reaction.emoji);
        // Real backend persistence (below, gated on serverPostId) creates a
        // real "reaction" notification server-side, which the Signal tab
        // now fetches for real — no local addSignal here anymore, avoiding
        // a duplicate signal for the same event.
      }

      return { ...p, reactions: nextCounts, myReactionId: reactionId, likes: nextCounts.pulse || 0, isLiked: reactionId === 'pulse' };
    });

    // Real backend persistence — only for a post that actually exists
    // server-side (i.e. was published from THIS device via createPostReal,
    // see publishPulse's serverPostId). The main feed's algorithmic mock
    // content (assembleFeed) never had a real pulse_post row to react to
    // in the first place — that's not a failure, there's simply nothing
    // real to call, so the optimistic + localStorage-persisted update
    // above (still read by loadPage/doRefreshFetch on load/refresh) is
    // left as the final state for that content, same as before this fix.
    if (!serverPostId) return;

    try {
      if (reactionId) {
        await setReaction('pulse_post', serverPostId, reactionId as ReactionType);
      } else {
        await removeReaction('pulse_post', serverPostId);
      }
    } catch (err) {
      console.warn("Real reaction request failed, reverting optimistic update", err);
      updatePostById(postId, (p) => {
        try {
          const myReactions: Record<string, string> = JSON.parse(localStorage.getItem('skrimchat_my_reactions') || '{}');
          if (previousMyReactionId) {
            myReactions[postId] = previousMyReactionId;
          } else {
            delete myReactions[postId];
          }
          localStorage.setItem('skrimchat_my_reactions', JSON.stringify(myReactions));
          const store: Record<string, Record<string, number>> = JSON.parse(localStorage.getItem('skrimchat_post_reactions') || '{}');
          store[postId] = previousReactions;
          localStorage.setItem('skrimchat_post_reactions', JSON.stringify(store));
        } catch (e) {}
        return { ...p, reactions: previousReactions, myReactionId: previousMyReactionId, likes: previousReactions.pulse || 0, isLiked: previousMyReactionId === 'pulse' };
      });
      const msg = err instanceof PulseContentApiError ? err.message : 'Reaction failed to send — please try again.';
      toast(`${msg}`);
    }
  };

  // Medium round 4 (PUL-B28): "Saved!" only once the server has it.
  const handleSave = async (postId: string) => {
    const isSaving = !useSavedStore.getState().savedPosts.includes(postId);
    const postObj = posts.find(p => p.id === postId) || posts.find(p => p.originalPost?.id === postId)?.originalPost;
    updatePostById(postId, (p) => ({ ...p, isSaved: isSaving }));
    const folder = isSaving ? lastSaveFolder() : '';
    const ok = isSaving ? await savePost(postId, postObj, folder || undefined) : await unsavePost(postId);
    if (!ok) {
      updatePostById(postId, (p) => ({ ...p, isSaved: !isSaving }));
      return;
    }
    toast(isSaving ? (folder ? `Saved to ${folder}` : 'Saved! Hold the save button to pick a folder.') : 'Removed from saved');
  };

  // Round 6 (PUL-I09): folder picker opened by holding a save button.
  const [saveFolderPostId, setSaveFolderPostId] = useState<string | null>(null);
  const saveCollections = useSavedStore((st) => st.collections);
  useEffect(() => {
    const onPick = (e: Event) => setSaveFolderPostId((e as CustomEvent).detail?.postId ?? null);
    window.addEventListener('skrimchat_save_folder_pick', onPick);
    return () => window.removeEventListener('skrimchat_save_folder_pick', onPick);
  }, []);
  const pickSaveFolder = async (folder: string) => {
    const postId = saveFolderPostId;
    setSaveFolderPostId(null);
    if (!postId) return;
    rememberSaveFolder(folder);
    const store = useSavedStore.getState();
    const already = store.savedPosts.includes(postId);
    const postObj = posts.find(p => p.id === postId) || posts.find(p => p.originalPost?.id === postId)?.originalPost;
    if (!already) updatePostById(postId, (p) => ({ ...p, isSaved: true }));
    const ok = already ? await store.moveToFolder(postId, folder) : await store.savePost(postId, postObj, folder);
    if (!ok) { if (!already) updatePostById(postId, (p) => ({ ...p, isSaved: false })); return; }
    toast(`Saved to ${folder}`);
  };

  const triggerReaction = (postId: string, r: any) => {
    setPickerPostId(null);
    handleReact(postId, r.id);
    const el = document.getElementById(`pulse-image-${postId}`) || document.getElementById(`pulse-fx-${postId}`);
    if (el) triggerReactionAnimation(el, r.id, r.emoji);
  };

  const handlePickerDown = (postId: string) => {
    pressTimer.current = setTimeout(() => setPickerPostId(postId), 500);
  };
  const handlePickerUp = () => {
    if (pressTimer.current) { clearTimeout(pressTimer.current); pressTimer.current = null; }
  };

  const updatePostCount = (postId: string, type: 'comments' | 'shares', delta: number) => {
    updatePostById(postId, (p) => {
      const next = { ...p, [type]: p[type] + delta };
      try {
        const key = type === 'comments' ? accountScopedKey('skrimchat_comment_counts', myAccountId) : accountScopedKey('skrimchat_share_counts', myAccountId);
        const store: Record<string,number> = JSON.parse(localStorage.getItem(key) || '{}');
        store[postId] = next[type];
        localStorage.setItem(key, JSON.stringify(store));
      } catch (e) {}
      return next;
    });
  };

  // Best-effort real backend mapping for a newly-published Pulse. Part 1's
  // createPulsePostSchema only supports a single caption + one mediaUrl/
  // mediaKind + audioContext + mood — poll options, collab pairing, and any
  // image beyond the first in a multi-image post have no server field to
  // land in yet, so those richer local post types are captured only
  // partially (caption/mood persist; the extra structure does not). This is
  // a known, flagged gap, not a bug — see this phase's summary.
  const buildPulseCreateInput = (newPost: any) => {
    // Articles: the full body (markdown), title and cover — not the preview.
    if (newPost.type === 'longform') {
      const c = newPost.cover;
      const cover = c?.imageUrl?.startsWith('https://') ? { imageUrl: c.imageUrl } : c?.theme ? { theme: c.theme } : undefined;
      return { kind: 'article' as const, title: String(newPost.title || '').slice(0, 200), caption: String(newPost.body || newPost.text || ''), cover, mood: newPost.mood || undefined, ...(newPost.bookId ? { bookId: String(newPost.bookId) } : {}) };
    }
    const caption: string = newPost.text || newPost.caption || newPost.title || '';
    const audioContext: string | undefined = newPost.music?.title || undefined;
    const mood: string | undefined = newPost.mood || undefined;
    let mediaUrl: string | undefined;
    let mediaKind: 'image' | 'video' | undefined;
    if (newPost.type === 'video_thumb' && newPost.videoSrc) {
      // Strip the local `#t=start,end` trim-range fragment — meaningless server-side.
      mediaUrl = String(newPost.videoSrc).split('#t=')[0];
      mediaKind = 'video';
    } else if (newPost.type === 'collab_post' && (newPost.image1 || newPost.image2)) {
      mediaUrl = newPost.image1 || newPost.image2;
      mediaKind = 'image';
    } else if (newPost.type === 'multi_image' && Array.isArray(newPost.images) && newPost.images.length > 0) {
      mediaUrl = newPost.images[0];
      mediaKind = 'image';
    } else if (newPost.type === 'image' && newPost.image) {
      mediaUrl = newPost.image;
      mediaKind = 'image';
    }
    // Coloured text post: the server stores the colour so it shows the
    // same after a refresh and for everyone else.
    const bgColor: string | undefined = !mediaUrl && typeof newPost.bgColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(newPost.bgColor) ? newPost.bgColor : undefined;
    // The song's link (not just its title) so it can be played back.
    const m = newPost.music;
    const music = m && typeof m.url === 'string' && m.url.startsWith('https://') && m.title
      ? { url: m.url, title: String(m.title).slice(0, 200), startMs: Math.max(0, Math.round(m.start_ms || 0)), ...(m.duration_s ? { durationS: Math.min(600, Math.max(1, Math.round(m.duration_s))) } : {}) }
      : undefined;
    const muteOriginal = mediaKind === 'video' ? !!newPost.muteOriginal : undefined;
    // Real polls, Time Capsules, schedules and tags all live on the server
    // now, so everyone sees the same thing (they used to stay on this phone).
    const pollOptions: string[] | undefined = newPost.type === 'poll' && Array.isArray(newPost.pollOptions)
      ? newPost.pollOptions.map((o: any) => String(o).trim()).filter(Boolean).slice(0, 6) : undefined;
    const unlockAt = newPost.isTimeCapsule && newPost.unlockAt > Date.now() ? new Date(newPost.unlockAt).toISOString() : undefined;
    const scheduledFor = newPost.scheduledFor && newPost.scheduledFor > Date.now() ? new Date(newPost.scheduledFor).toISOString() : undefined;
    const taggedUserIds = Array.from(new Set([
      ...((newPost.taggedUsers || []) as any[]).map(u => u?.userId).filter(Boolean),
      ...(newPost.type === 'collab_post' && newPost.user2?.userId ? [newPost.user2.userId] : []),
    ])) as string[];
    // Improvements round 6: photo description (PUL-P-I06) and link card (PUL-P-I05).
    const mediaAlt = mediaKind === 'image' && typeof newPost.imageAlt === 'string' && newPost.imageAlt.trim() ? newPost.imageAlt.trim().slice(0, 500) : undefined;
    // 3D round S3: a frame for a single-photo post.
    const frame3d = mediaKind === 'image' && newPost.type === 'image' && isFrame3D(newPost.frame3d) ? newPost.frame3d : undefined;
    const lp = newPost.linkPreview;
    const linkPreview = lp && typeof lp.url === 'string' && lp.url.startsWith('https://') && lp.title
      ? { url: lp.url, title: String(lp.title).slice(0, 200), ...(lp.description ? { description: String(lp.description).slice(0, 400) } : {}), ...(lp.siteName ? { siteName: String(lp.siteName).slice(0, 100) } : {}), ...(typeof lp.imageUrl === 'string' && lp.imageUrl.startsWith('https://') ? { imageUrl: lp.imageUrl } : {}) }
      : undefined;
    return {
      caption, mediaUrl, mediaKind, audioContext, mood, bgColor, music, muteOriginal,
      ...(mediaAlt ? { mediaAlt } : {}),
      ...(frame3d ? { frame3d } : {}),
      ...(linkPreview ? { linkPreview } : {}),
      ...(pollOptions && pollOptions.length >= 2 ? { pollOptions } : {}),
      ...(unlockAt ? { unlockAt } : {}),
      ...(scheduledFor ? { scheduledFor } : {}),
      ...(taggedUserIds.length ? { taggedUserIds } : {}),
    };
  };

  // Shared by both PulseCreateSheet (text/image/poll/collab) and
  // LongformComposerSheet (Article) — persistence/scheduling is entirely
  // type-agnostic (saveRecord('pulses', ...) and the scheduled-pulse queue
  // don't inspect post.type anywhere), so one publish/schedule path covers
  // both composers instead of duplicating this logic per composer.
  const publishPulse = async (newPost: any) => {
    // The post must reach the server — that's what makes it visible to
    // anyone else. If it doesn't, say so and keep it as a draft, instead of
    // quietly keeping a copy only this phone can see (which is how polls,
    // capsules and schedules used to look "posted" but reach nobody).
    let created: any;
    try {
      created = await createPostReal(buildPulseCreateInput(newPost));
    } catch (apiErr: any) {
      console.warn('Pulse post create failed', apiErr);
      setPostingPhase(null);
      const draftEntry = { id: `draft_${Date.now()}`, text: newPost.text || newPost.caption || '', mood: newPost.mood, music: newPost.music, taggedUsers: newPost.taggedUsers, bgColor: newPost.bgColor, pollOptions: newPost.pollOptions, updatedAt: Date.now() };
      const next = [draftEntry, ...drafts];
      const saved = persistPulseDrafts(next);
      if (saved.ok) void syncDraftToServer(draftEntry);
      if (!saved.ok) {
        // Keep the composer open so the words aren't lost.
        toast(`Couldn't post: ${friendlyError(apiErr, 'something went wrong').slice(0, 80)} Your post is still open, try again.`, 5000);
        return;
      }
      setDrafts(saved.list);
      setIsPulseCreateOpen(false);
      setActiveDraftId(null);
      setIsLongformComposerOpen(false);
      toast(`Couldn't post: ${friendlyError(apiErr, 'something went wrong').slice(0, 80)} It's saved in Drafts, try again.`, 5000);
      return;
    }
    setPostingPhase(null);
    // Show exactly what the server stored (sealed / scheduled / poll …).
    const serverShaped = { ...pulsePostViewToLegacyShape(created, resolveMyUserId()), ...(newPost.type === 'longform' ? {} : {}) };
    newPost.serverPostId = created.id;
    try {
      await saveRecord('pulses', { ...newPost, serverPostId: created.id });
      window.dispatchEvent(new CustomEvent('skrimchat_custom_posts_updated'));
    } catch (e) { /* the server has it; the device copy is only a cache */ }
    const fitsCurrentMood = postMatchesMood(serverShaped, selectedMood);
    if (fitsCurrentMood) setPosts(prev => [serverShaped, ...prev.filter(p => p.id !== serverShaped.id)]);
    setIsPulseCreateOpen(false);
    setActiveDraftId(null);
    setIsLongformComposerOpen(false);
    const postedMood = moodInfo(newPost.mood);
    toast(created.scheduled ? `⏰ Scheduled for ${formatScheduleLabel(new Date(created.createdAt).getTime())} — it goes live even if your phone is off`
      : created.unlockAt ? 'Time capsule sealed! Nobody can open it until it unlocks.'
      : !fitsCurrentMood ? `Posted to ${postedMood ? `${postedMood.emoji} ${postedMood.label}` : 'All'} — switch to that mood or All to see it`
      : newPost.type === 'longform' ? 'Article posted!' : 'Pulse posted!', fitsCurrentMood ? 2500 : 4000);
  };

  // Scheduling is done by the server now (it publishes at the right time
  // even when this app is closed) — the same publish call with a time.
  const scheduleNewPulse = async (post: any, scheduledFor: number) => {
    await publishPulse({ ...post, scheduledFor });
    void refreshScheduled();
  };

  return (
    <PostMoreContext.Provider value={setOptionsPost}>
    <div className="w-full h-full overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h)+2rem)] relative bg-skrim-bg"
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Focused feed column: comfortable reading width on big screens, full width on phones. */}
      <div className="mx-auto w-full max-w-[680px]">
      {/* New posts toast */}
      <AnimatePresence>
        {newPostsCount > 0 && !refreshing && (
          <motion.div
            initial={{ y: -100, opacity: 0, x: '-50%' }}
            animate={{ y: 72, opacity: 1, x: '-50%' }}
            exit={{ y: -100, opacity: 0, x: '-50%' }}
            className="fixed top-0 left-1/2 z-[9999] cursor-pointer pointer-events-auto"
            onClick={handleNewPostsTap}
          >
            <div className="bg-[rgba(20,20,20,0.95)] backdrop-blur-md border border-neon-purple shadow-[0_0_15px_rgba(176,38,255,0.3)] px-5 py-2 rounded-full flex items-center gap-2">
              <Zap className="w-4 h-4 text-neon-purple fill-neon-purple" />
              <span className="text-white text-sm font-bold">{newPostsCount} new pulse{newPostsCount > 1 ? 's' : ''}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="fixed top-20 left-1/2 transform -translate-x-1/2 z-[100] pointer-events-none">
            <div className="bg-[rgba(20,20,20,0.95)] backdrop-blur-md border border-neon-purple px-4 py-3 rounded-xl text-white text-sm font-medium shadow-lg">
              {toastMessage}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── HEADER ───────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-skrim-bg/90 backdrop-blur-md border-b border-white/5">
        {/* App name + search */}
        <div className="flex items-center justify-between px-4 pt-5 pb-2">
          <div>
            <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-neon-purple to-neon-blue bg-clip-text text-transparent">Pulse</h1>
            <p className="text-[10px] text-white/30 font-medium">What's happening right now</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setSearchOpen(true)} aria-label="Search Pulse" data-testid="pulse-search-button"
              className="w-11 h-11 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-white/70 hover:text-white">
              <Search className="w-5 h-5" />
            </button>
            {refreshing && <RefreshCw className="w-5 h-5 text-neon-purple animate-spin" />}
            {/* VEL-B18: your profile picture. With Veil's Stealth mode on, a triple tap opens Veil.
                Phones only: from 768px wide the sidebar is always shown, and it already has
                your name (opens Identity) and Veil in its menu. */}
            <div className="md:hidden" data-testid="pulse-profile-shortcut">
              <StealthAvatar className="w-9 h-9 rounded-full border border-white/10 object-cover" />
            </div>
          </div>
        </div>

        {/* For You / Following tabs */}
        <div className="flex px-4 pb-1 gap-2" role="tablist" aria-label="Feed">
          {(['foryou', 'following', 'trending'] as const).map(tab => {
            const TabIcon = tab === 'foryou' ? Zap : tab === 'following' ? Heart : Flame;
            return (
            <button key={tab} role="tab" aria-selected={activeTab === tab} onClick={() => { setActiveTab(tab); setLoading(true); pageRef.current = 0; hasMoreRef.current = true; }}
              className={`flex-1 min-h-11 py-2 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all duration-200 ${
                activeTab === tab
                  ? 'bg-neon-purple/15 text-neon-purple-text border border-neon-purple/30'
                  : 'text-white/60 hover:text-white/80 border border-transparent'
              }`}>
              <TabIcon className="w-4 h-4" aria-hidden="true" />
              {tab === 'foryou' ? 'For You' : tab === 'following' ? 'Following' : 'Trending'}
            </button>
            );
          })}
        </div>

        {/* Moods + Mood Weather */}
        <MoodBar
          selectedMood={selectedMood}
          onSelect={(id) => {
            if (selectedMood === id) return;
            setSelectedMood(id);
            localStorage.setItem('skrimchat_feed_mood', id);
            setLoading(true); pageRef.current = 0; hasMoreRef.current = true;
            const m = moodInfo(id);
            toast(m ? `${m.emoji} Showing ${m.label} posts` : 'Showing every mood');
          }}
        />
      </header>

      {/* ── SPARKS ───────────────────────────────────── */}
      <div className="border-b border-white/5">
        {/* Real Spark mood filter — GET /sparks?mood= exact-match, see
            SPARK_MOODS's doc comment for why this uses its own vocabulary
            distinct from Pulse's post-feed mood tabs above. */}
        {(groupedSparks.length > 0 || sparkMoodFilter !== null) && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-4 pt-3 pb-1">
          <span className="shrink-0 pr-1 text-[10px] font-black uppercase tracking-wider text-white/35">Sparks</span>
          <button
            onClick={() => setSparkMoodFilter(null)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all ${
              sparkMoodFilter === null ? 'bg-neon-purple text-white' : 'bg-white/5 text-white/50 hover:bg-white/10'
            }`}
          >
            All
          </button>
          {SPARK_MOODS.map(({ id, emoji, label }) => (
            <button
              key={id}
              onClick={() => setSparkMoodFilter(sparkMoodFilter === id ? null : id)}
              className={`shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all ${
                sparkMoodFilter === id ? 'bg-neon-purple text-white' : 'bg-white/5 text-white/50 hover:bg-white/10'
              }`}
              title={label}
            >
              <span>{emoji}</span>
              <span>{label}</span>
            </button>
          ))}
        </div>
        )}
        {loading ? (
          <div className="px-4 py-3 flex gap-4 overflow-x-auto no-scrollbar">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={`spark-skeleton-${i}`} className="flex flex-col items-center gap-1 min-w-[72px] animate-pulse opacity-40">
                <div className="w-16 h-16 rounded-full bg-white/10" />
                <div className="w-10 h-2 bg-white/10 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <SparkRow
            sparks={groupedSparks}
            onSparkClick={g => {
              const idx = groupedSparks.findIndex(x => x.userId === g.userId);
              if (idx >= 0) setActiveUserIndex(idx);
            }}
            onAddSpark={() => setIsSparkCreatorOpen(true)}
            error={sparksError}
            onRetry={() => setSparksReload(n => n + 1)}
            currentUser={currentUser}
            activeUserId={activeUserIndex !== null ? groupedSparks[activeUserIndex]?.userId : undefined}
          />
        )}
        {!loading && sparkMoodFilter !== null && !groupedSparks.some((g: any) => !g.isOwn && g.sparks?.length) && (
          <p className="px-4 pb-3 -mt-1 text-[11px] text-white/45" data-testid="spark-mood-empty">
            No {SPARK_MOODS.find((m) => m.id === sparkMoodFilter)?.label || ''} Sparks right now.{' '}
            <button onClick={() => setSparkMoodFilter(null)} className="text-neon-purple font-bold">Show all</button>
          </p>
        )}
      </div>

      {activeUserIndex !== null && (
        <SparkViewer groupedSparks={groupedSparks} initialUserIndex={activeUserIndex}
          onClose={() => setActiveUserIndex(null)} currentUser={currentUser}
          onSparkViewed={handleSparkViewed}
          onAddYours={(chain) => { setPendingChain(chain); setIsSparkCreatorOpen(true); }}
          onDelete={async (id: string) => {
            // This callback is reused by SparkViewer for three different
            // things: a real self-delete, declining someone else's collab
            // invite (calls onDelete with the OTHER person's real spark
            // id, which must never trigger a real DELETE call). Only the
            // first case should hit the real API —
            // gated on the target spark actually being ours and having a
            // real server id.
            const target = sparks.find(s => s.id === id);
            // Medium round 5 (SPK-B19): delete on the server first; if that
            // fails, keep the Spark and tell the viewer.
            if (target?.isOwn && target?.serverSparkId) {
              try {
                await deleteSparkReal(target.serverSparkId);
              } catch (apiErr) {
                console.warn('Real backend Spark delete failed:', apiErr);
                if (!(apiErr instanceof PulseContentApiError && apiErr.code === 'not_found')) return false;
              }
            }
            setSparks(prev => prev.filter(s => s.id !== id));
            try {
              await deleteRecord('sparks', id);
            } catch (e) {
              console.error("Failed to delete spark from IndexedDB:", e);
            }
          }} />
      )}
      <SparkCreator isOpen={isSparkCreatorOpen}
        onClose={() => { setIsSparkCreatorOpen(false); setPendingChallenge(null); setPendingChain(null); }}
        respondingToChallenge={pendingChallenge}
        respondingToChain={pendingChain}
        onPost={async (data: any) => {
          const newId = data.id || `spark_${Date.now()}`;
          const spark = {
            ...data,
            id: newId,
            // A Spark that IS an "Add Yours" prompt is the root of its own
            // chain — later responses link back to this id.
            addYoursChainId: data.addYoursChainId || (data.addYoursPrompt ? newId : undefined),
            user: currentUser,
            isOwn: true,
            createdAt: Date.now(),
            expiresAt: Date.now() + 86400000,
          };

          // Responding to a challenge: @mention the challenger so the server
          // notifies THEM (this used to put an "accepted your challenge" note
          // in your own notifications and a device-only list instead).
          if (pendingChallenge) {
            const challenger = String(pendingChallenge.challengerHandle || '').replace('@', '').trim();
            if (challenger && !new RegExp(`@${challenger}\\b`, 'i').test(spark.text || '')) {
              spark.text = `${spark.text || ''} @${challenger}`.trim();
            }
          }

          // Saved on the server first — a Spark that didn't reach the server
          // used to be kept silently on this phone only (nobody else saw it).
          try {
            const created = await createSparkReal({
              type: (spark.type === 'image' || spark.type === 'video') ? spark.type : 'text',
              // Text Sparks send their text; photo/video Sparks send their
              // caption (it used to be dropped, so others never saw it).
              textContent: String(spark.type === 'text' ? (spark.text || '') : (spark.caption || spark.text || '')).trim() || undefined,
              mediaUrl: spark.type === 'image' ? spark.image : spark.type === 'video' ? spark.video : undefined,
              backgroundTheme: spark.backgroundTheme || undefined,
              mood: spark.mood || undefined,
              visibility: spark.visibility || undefined,
              collabPartnerUserId: spark.isCollab && spark.collabPartner?.id ? spark.collabPartner.id : undefined,
              music: spark.music_url && /^https:\/\//.test(spark.music_url)
                ? { url: spark.music_url, title: spark.music_title || 'Music', startMs: Math.max(0, Math.round(spark.music_start_ms || 0)), ...(spark.music_duration_s ? { durationS: Math.max(1, Math.round(spark.music_duration_s)) } : {}) }
                : undefined,
              mediaDurationS: spark.type === 'video' && spark.duration ? Number(spark.duration) : undefined,
              // SPK-B01: text on the photo, filter, trim, tags and stickers.
              decorations: decorationsFromSpark(spark),
            });
            spark.id = created.id;
            spark.serverSparkId = created.id;
            if (spark.addYoursPrompt && !data.addYoursChainId) spark.addYoursChainId = created.id;
          } catch (apiErr) {
            console.warn('Spark create failed', apiErr);
            // Show the server's own reason (e.g. a collab partner who must
            // follow you) instead of always blaming the connection.
            toast(`Your Spark couldn't be posted. ${friendlyError(apiErr, 'Please try again.')}`, 5000);
            return false;
          }

          setSparks(prev => [spark, ...prev]);
          // Kept on this device too (for the Archive once it expires).
          try {
            await saveRecord('sparks', spark);
          } catch (e) {
            console.error("Failed to save spark to IndexedDB:", e);
          }
          setIsSparkCreatorOpen(false);
          setPendingChallenge(null);
          setPendingChain(null);
          toast(pendingChallenge ? 'Challenge response posted!' : pendingChain ? 'Added to the chain!' : 'Spark posted!');
          return true;
        }} />

      {/* ── FEED ─────────────────────────────────────── */}
      <div className="flex flex-col pt-4">
        {error ? (
          <div className="px-4 py-8 flex flex-col items-center justify-center text-center gap-3">
            <p className="text-red-400 font-medium text-sm">{error}</p>
            <button onClick={() => loadPage(0, false, selectedMood, activeTab)} className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold transition-all">
              Try Again
            </button>
          </div>
        ) : loading ? (
          Array.from({ length: 4 }).map((_, i) => <PostSkeleton key={`feed-loading-skeleton-${i}`} />)
        ) : activeTab === 'following' && followsNobody ? (
          <div className="px-4 py-6">
            <WelcomeCard
              title="Your Following feed is empty"
              message="Follow people to see their Pulses here."
              actionLabel="Find people"
              onAction={() => navigate('/discover')}
            />
          </div>
        ) : activeTab === 'following' && displayedPosts.length === 0 ? (
          <div className="px-4 py-6">
            <WelcomeCard
              title="Nothing new from your people"
              message="The people you follow haven't posted yet. Check back soon, or share something yourself."
              actionLabel="Create a Pulse"
              onAction={() => setIsPulseCreateOpen(true)}
            />
          </div>
        ) : activeTab === 'trending' && displayedPosts.length === 0 ? (
          <div className="px-4 py-6">
            <WelcomeCard
              title="Nothing is rising yet"
              message="Trending shows posts getting real reactions and comments right now. React to posts you love to lift them up."
              actionLabel="Back to For You"
              onAction={() => { setActiveTab('foryou'); setLoading(true); pageRef.current = 0; hasMoreRef.current = true; }}
            />
          </div>
        ) : displayedPosts.length === 0 && moodInfo(selectedMood) ? (
          <div className="px-4 py-6">
            <WelcomeCard
              title={`No ${moodInfo(selectedMood)!.emoji} ${moodInfo(selectedMood)!.label} posts yet`}
              message={`Be the first to set the ${moodInfo(selectedMood)!.label.toLowerCase()} mood — ${moodInfo(selectedMood)!.hint.toLowerCase()}.`}
              actionLabel={`Post something ${moodInfo(selectedMood)!.label}`}
              onAction={() => { setComposerMood(selectedMood); setIsPulseCreateOpen(true); }}
            />
          </div>
        ) : displayedPosts.length === 0 ? (
          <div className="px-4 py-6">
            <WelcomeCard
              message="Create a Pulse to get things going. Your posts and your friends' posts will show up here."
              actionLabel="Create a Pulse"
              onAction={() => setIsPulseCreateOpen(true)}
            />
          </div>
        ) : (() => {
          const isBackgroundMuted = activeUserIndex !== null || isSparkCreatorOpen || !!storyBehindPostId || !!fullscreenMedia;
          const feedCards = displayedPosts.map((post, idx) => {
            const uniqueKey = `${post.id || ""}_${idx}`;
            const hiddenMatch = !post.isOwn && !post.isMine && !revealedHiddenIds.has(post.id) ? matchedHiddenWord(post, hiddenWords) : null;
            if (hiddenMatch) {
              return (
                <div key={uniqueKey} className="mx-4 my-2 rounded-2xl border border-white/10 bg-white/[0.03] px-4 flex items-center justify-between gap-3 min-h-12">
                  <span className="text-white/55 text-[13px]">Hidden post · has a word you hid</span>
                  <button
                    onClick={() => setRevealedHiddenIds(prev => new Set(prev).add(post.id))}
                    className="min-h-11 px-3 text-neon-blue text-[13px] font-semibold"
                  >
                    Show
                  </button>
                </div>
              );
            }
            // Card selection is unchanged from before — just captured in a
            // variable now so a time-capsule post can wrap it in a sealed
            // overlay below instead of rendering it directly.
            const card = (() => {
              if (post.type === 'suggested_user') return <SuggestedUserCard key={uniqueKey} post={post} />;
              if (post.type === 'collab_post')    return (
                <CollabPost key={uniqueKey} post={post} onLike={handleLike}
                  onComment={setActiveCommentsPostId} onShare={(id: string, view?: string) => { if (view === 'send') setActiveSendPostId(id); else setActiveResharePostId(id); }}
                  onSave={handleSave} onReact={handleReact} navigate={navigate}
                  onPickerDown={handlePickerDown} onPickerUp={handlePickerUp}
                  pickerPostId={pickerPostId} triggerReaction={triggerReaction} />
              );
              if (post.type === 'repost')          return (
                <RepostCard key={uniqueKey} post={post} onLike={handleLike}
                  onComment={setActiveCommentsPostId} onShare={(id: string, view?: string) => { if (view === 'send') setActiveSendPostId(id); else setActiveResharePostId(id); }}
                  onSave={handleSave} onReact={handleReact} navigate={navigate}
                  onPickerDown={handlePickerDown} onPickerUp={handlePickerUp}
                  pickerPostId={pickerPostId} triggerReaction={triggerReaction}
                  onStoryBehind={setStoryBehindPostId} onMediaClick={handleMediaClick} currentUser={currentUser}
                  isBackgroundMuted={isBackgroundMuted} />
              );
              if (post.type === 'text')           return (
                <TextPost key={uniqueKey} post={post} onLike={handleLike}
                  onComment={setActiveCommentsPostId} onShare={(id: string, view?: string) => { if (view === 'send') setActiveSendPostId(id); else setActiveResharePostId(id); }}
                  onSave={handleSave} onReact={handleReact} navigate={navigate}
                  onPickerDown={handlePickerDown} onPickerUp={handlePickerUp}
                  pickerPostId={pickerPostId} triggerReaction={triggerReaction} onMediaClick={handleMediaClick}
                  isBackgroundMuted={isBackgroundMuted} />
              );
              if (post.type === 'poll')           return (
                <PollPost key={uniqueKey} post={post} onLike={handleLike}
                  onComment={setActiveCommentsPostId} onShare={(id: string, view?: string) => { if (view === 'send') setActiveSendPostId(id); else setActiveResharePostId(id); }}
                  onSave={handleSave} onReact={handleReact} navigate={navigate} currentUser={currentUser} />
              );
              if (post.type === 'longform')        return (
                <LongformFeedCard key={uniqueKey} post={post} onLike={handleLike}
                  onComment={setActiveCommentsPostId} onShare={(id: string, view?: string) => { if (view === 'send') setActiveSendPostId(id); else setActiveResharePostId(id); }}
                  onSave={handleSave} onReact={handleReact} navigate={navigate}
                  onOpenLongform={setOpenLongformPostId} onOpenBook={setOpenBookId} />
              );
              if (post.type === 'multi_image')    return (
                <MultiImagePost key={uniqueKey} post={post} onLike={handleLike}
                  onComment={setActiveCommentsPostId} onShare={(id: string, view?: string) => { if (view === 'send') setActiveSendPostId(id); else setActiveResharePostId(id); }}
                  onSave={handleSave} onReact={handleReact} navigate={navigate}
                  onPickerDown={handlePickerDown} onPickerUp={handlePickerUp}
                  pickerPostId={pickerPostId} triggerReaction={triggerReaction} onMediaClick={handleMediaClick}
                  isBackgroundMuted={isBackgroundMuted} />
              );
              if (post.type === 'video_thumb')    return (
                <VideoThumbPost key={uniqueKey} post={post} onLike={handleLike}
                  onComment={setActiveCommentsPostId} onShare={(id: string, view?: string) => { if (view === 'send') setActiveSendPostId(id); else setActiveResharePostId(id); }}
                  onSave={handleSave} onReact={handleReact} navigate={navigate}
                  onPickerDown={handlePickerDown} onPickerUp={handlePickerUp}
                  pickerPostId={pickerPostId} triggerReaction={triggerReaction} onMediaClick={handleMediaClick}
                  isBackgroundMuted={isBackgroundMuted} />
              );
              return (
                <ImagePost key={uniqueKey} post={post} onLike={handleLike}
                  onComment={setActiveCommentsPostId} onShare={(id: string, view?: string) => { if (view === 'send') setActiveSendPostId(id); else setActiveResharePostId(id); }}
                  onSave={handleSave} onReact={handleReact} navigate={navigate}
                  onPickerDown={handlePickerDown} onPickerUp={handlePickerUp}
                  pickerPostId={pickerPostId} triggerReaction={triggerReaction}
                  onStoryBehind={setStoryBehindPostId} onMediaClick={handleMediaClick}
                  isBackgroundMuted={isBackgroundMuted} />
              );
            })();

            // Creator Dashboard view tracking — real content only (a mock/
            // synthetic feed item has no serverPostId and this no-ops).
            const trackedCard = (
              <ContentViewTracker key={uniqueKey} contentType="pulse_post" contentId={(post as any).serverPostId}>
                {card}
              </ContentViewTracker>
            );
            if (glowPostId && post.id === glowPostId) {
              return (
                <div key={uniqueKey} data-testid="post-glow" className="rounded-2xl ring-2 ring-neon-purple/80 shadow-[0_0_24px_rgba(168,85,247,0.45)] transition-shadow duration-500">
                  {trackedCard}
                </div>
              );
            }

            if (post.scheduled && post.scheduledFor > Date.now()) {
              // Only the author ever receives a scheduled post before it goes live.
              return (
                <div key={uniqueKey} className="relative">
                  <div className="mx-4 mb-1.5 flex items-center gap-2 text-[11px] font-bold text-neon-blue">
                    <span>⏰ Scheduled · goes live {formatScheduleLabel(post.scheduledFor)}</span>
                    <span className="text-white/30 font-normal">Only you can see it until then</span>
                  </div>
                  <div className="opacity-60">{trackedCard}</div>
                </div>
              );
            }
            if (post.isTimeCapsule && post.unlockAt) {
              return <SealedTimeCapsuleGate key={uniqueKey} post={post}>{trackedCard}</SealedTimeCapsuleGate>;
            }
            if (activeTab === 'trending' && idx < 10) {
              // Live rank on Trending — "Rising" rewards fresh buzz, not old popularity.
              return (
                <div key={uniqueKey} className="relative">
                  <div className="px-4 pb-1.5 pt-1 flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-black tracking-wide ${idx === 0 ? 'bg-gradient-to-r from-[#FF6B00] to-[#FF2D87] text-white shadow-[0_0_14px_rgba(255,107,0,0.45)]' : 'bg-white/8 text-white/70 border border-white/10'}`}>
                      <TrendingUp className="w-3 h-3 inline -mt-0.5 mr-1" aria-hidden="true" />#{idx + 1} Rising
                    </span>
                  </div>
                  {trackedCard}
                </div>
              );
            }
            return trackedCard;
          });
          // PRO-B10: the paid ad, if any, sits after the third post, labelled Sponsored.
          if (activeTab !== 'following') feedCards.splice(Math.min(3, feedCards.length), 0, <SponsoredCard key="sponsored-pulse" placement="pulse_feed" fallback="spark_stories" />);
          return feedCards;
        })()}

        {isLoadingMore && (
          <div className="flex flex-col gap-4 pt-2">
            {[0, 1, 2].map(i => <PostSkeleton key={`sk${i}`} />)}
          </div>
        )}
        {loadMoreFailed && !isLoadingMore && (
          <div className="px-4 py-6 flex flex-col items-center gap-2 text-center">
            <p className="text-white/60 text-xs">Couldn't load more posts.</p>
            <button
              onClick={() => {
                setLoadMoreFailed(false);
                hasMoreRef.current = true;
                pageRef.current += 1;
                loadPage(pageRef.current, true, selectedMood, activeTab);
              }}
              className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold transition-all"
            >
              Try again
            </button>
          </div>
        )}
        <div ref={sentinelRef} className="h-4" />
      </div>

      {/* Sheets */}
      <PulseCommentsSheet isOpen={!!activeCommentsPostId} onClose={() => setActiveCommentsPostId(null)}
        currentUser={currentUser} postId={activeCommentsPostId || ''}
        serverPostId={serverIdOf(findPostById(posts, activeCommentsPostId))}
        postCommentCount={findPostById(posts, activeCommentsPostId)?.comments || 0}
        onCommentAdded={(newComment: any) => {
          updatePostCount(activeCommentsPostId || '', 'comments', 1);
          // Real backend persistence (addPostComment, only called on
          // success) creates a real "comment" notification server-side,
          // which the Signal tab now fetches for real — no local addSignal
          // here anymore, avoiding a duplicate signal for the same event.
        }} />
      <PulseReshareSheet
        isOpen={!!activeResharePostId}
        onClose={() => setActiveResharePostId(null)}
        post={findPostById(posts, activeResharePostId)}
        currentUser={currentUser}
        onShareComplete={(_: any, msg: string) => {
          toast(msg);
          if (/^(Quote )?[Rr]eposted —/.test(msg)) {
            updatePostCount(activeResharePostId || '', 'shares', 1);
          }
        }}
      />
      <PulseSendSheet
        isOpen={!!activeSendPostId}
        onClose={() => setActiveSendPostId(null)}
        post={findPostById(posts, activeSendPostId)}
        currentUser={currentUser}
        onShareComplete={() => { /* the sheet shows its own result message */ }}
      />
      <StoryBehindSheet isOpen={!!storyBehindPostId} onClose={() => setStoryBehindPostId(null)}
        post={posts.find(p => p.id === storyBehindPostId)} />

      {/* ── COMMENT CONTROLS SHEET ── */}
      <AnimatePresence>
        {commentControlsPostId && (() => {
          const ccPost = posts.find(p => p.id === commentControlsPostId);
          const isMyPost = isMyPulsePost(ccPost, currentUser);
          if (!ccPost || !isMyPost) return null;
          const settings = commentControlsSettings;
          if (!settings) return null;
          return (
            <motion.div key="cc-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-[300] backdrop-blur-sm" onClick={() => setCommentControlsPostId(null)}>
              <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                onClick={e => e.stopPropagation()}
                className="sheet-panel w-full fixed bottom-0 left-0 right-0 bg-skrim-surface rounded-t-3xl z-[301] p-6 pb-10 border-t border-white/10 shadow-2xl">
                <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto mb-5" />
                <h3 className="text-lg font-bold text-white mb-1">Comment Controls</h3>
                <p className="text-white/40 text-xs mb-5">Manage who can comment on this post</p>
                <div className="flex flex-col gap-3">
                  {/* Turn off comments toggle */}
                  <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/10">
                    <div>
                      <p className="font-bold text-white text-sm">Turn off commenting</p>
                      <p className="text-white/40 text-xs mt-0.5">No one can comment on this post</p>
                    </div>
                    <button
                      onClick={() => {
                        savePostModerationSettings((ccPost && serverIdOf(ccPost)) || commentControlsPostId, { commentsDisabled: !settings.commentsDisabled }).catch((err: any) => toast(`${err?.message || "Couldn't save"}`));
                        setCommentControlsPostId(null);
                        toast(settings.commentsDisabled ? 'Comments enabled' : 'Comments turned off');
                      }}
                      className={`relative w-12 h-6 rounded-full transition-colors ${settings.commentsDisabled ? 'bg-neon-purple' : 'bg-white/20'}`}>
                      <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-all ${settings.commentsDisabled ? 'left-6' : 'left-0.5'}`} />
                    </button>
                  </div>
                  {/* Filter words for this post */}
                  <CommentWordFilter postId={commentControlsPostId} initialWords={settings.filteredWords || []}
                    onSave={(words) => { savePostModerationSettings((ccPost && serverIdOf(ccPost)) || commentControlsPostId, { filteredWords: words }).catch((err: any) => toast(`${err?.message || "Couldn't save"}`)); }} />
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>


      {scheduledPulses.length > 0 && (
        <motion.button
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setShowScheduledSheet(true)}
          className="fixed bottom-[164px] right-5 z-50 h-10 pl-3 pr-3.5 rounded-full bg-[#0d0010] border border-gold/40 shadow-lg flex items-center gap-1.5"
        >
          <Clock className="w-4 h-4 text-gold" />
          <span className="text-gold text-xs font-bold">{scheduledPulses.length} scheduled</span>
        </motion.button>
      )}

      {/* ── DRAFTS BADGE ─────────────────────────────── */}
      {drafts.length > 0 && (
        <motion.button
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setShowDraftsSheet(true)}
          className={`fixed right-5 z-50 h-10 pl-3 pr-3.5 rounded-full bg-[#0d0010] border border-white/20 shadow-lg flex items-center gap-1.5 ${scheduledPulses.length > 0 ? 'bottom-[208px]' : 'bottom-[164px]'}`}
        >
          <FileEdit className="w-4 h-4 text-white/70" />
          <span className="text-white/70 text-xs font-bold">{drafts.length} draft{drafts.length !== 1 ? 's' : ''}</span>
        </motion.button>
      )}

      {/* ── CREATE POST FAB ─────────────────────────── */}
      {/* PUL-B33: hidden while a comments, reshare or send sheet is open, so it doesn't cover the sheet. */}
      {!pulseSheetOpen && <motion.button
        whileTap={{ scale: 0.9 }}
        onClick={() => { setActiveDraftId(null); setIsPulseCreateOpen(true); }}
        aria-label="Create a post"
        className="fixed bottom-24 right-5 z-50 w-14 h-14 rounded-full bg-neon-purple shadow-[0_0_20px_rgba(176,38,255,0.6)] flex items-center justify-center"
      >
        <Plus className="w-7 h-7 text-white" strokeWidth={2.5} />
      </motion.button>}

      {/* ── PULSE CREATE SHEET ──────────────────────── */}
      <PulseCreateSheet
        isOpen={isPulseCreateOpen}
        onClose={() => { setIsPulseCreateOpen(false); setActiveDraftId(null); setComposerMood(null); }}
        initialMood={composerMood}
        currentUser={currentUser}
        draft={activeDraftId ? drafts.find(d => d.id === activeDraftId) : null}
        onPost={publishPulse}
        onSchedule={scheduleNewPulse}
        onPostingStart={startPosting}
        onPostingFailed={postingFailed}
        onOpenLongform={() => setIsLongformComposerOpen(true)}
        onSaveDraft={(draftData: any) => {
          // Editing an existing draft updates it in place; starting fresh
          // creates a new one — both land in the same skrimchat_pulse_drafts
          // list so the Drafts sheet always reflects what's actually saved.
          const id = activeDraftId || `draft_${Date.now()}`;
          const serverDraftId = activeDraftId ? drafts.find(d => d.id === activeDraftId)?.serverDraftId : undefined;
          const entry = { id, ...draftData, ...(serverDraftId ? { serverDraftId } : {}), updatedAt: Date.now() };
          const next = activeDraftId
            ? drafts.map(d => d.id === activeDraftId ? entry : d)
            : [entry, ...drafts];
          const saved = persistPulseDrafts(next);
          if (!saved.ok) {
            toast(`Couldn't save this draft. This device's storage is full; remove some drafts and try again.`, 5000);
            return;
          }
          setDrafts(saved.list);
          void syncDraftToServer(saved.list.find((d: any) => d.id === id) || entry);
          setIsPulseCreateOpen(false);
          setActiveDraftId(null);
          toast(saved.mediaDropped ? 'Saved to Drafts without the photo or video (too large to keep on this device)' : 'Saved to Drafts', saved.mediaDropped ? 5000 : undefined);
        }}
        onDiscardDraft={() => {
          if (!activeDraftId) return;
          removeServerDraft(drafts.find(d => d.id === activeDraftId));
          const next = drafts.filter(d => d.id !== activeDraftId);
          setDrafts(next);
          try { localStorage.setItem('skrimchat_pulse_drafts', JSON.stringify(next)); } catch {}
        }}
      />

      {/* ── LONG-FORM ARTICLE COMPOSER + READER ─────── */}
      <LongformComposerSheet
        isOpen={isLongformComposerOpen}
        onClose={() => { setIsLongformComposerOpen(false); setNextChapterBookId(null); }}
        currentUser={currentUser}
        initialBookId={nextChapterBookId}
        onPost={publishPulse}
        onSchedule={scheduleNewPulse}
      />
      <LongformReaderView
        isOpen={!!openLongformPostId}
        onClose={() => { setOpenLongformPostId(null); setReaderExtraPost(null); }}
        post={posts.find(p => p.id === openLongformPostId) || (readerExtraPost?.id === openLongformPostId ? readerExtraPost : null)}
        onOpenChapter={openChapter}
        onOpenBook={(id: string) => setOpenBookId(id)}
        onLike={handleLike}
        onComment={setActiveCommentsPostId}
        onShare={(id: string, view?: string) => { if (view === 'send') setActiveSendPostId(id); else setActiveResharePostId(id); }}
        onSave={handleSave}
        onReact={handleReact}
        navigate={navigate}
      />

      <BookSheet
        bookId={openBookId}
        onClose={() => setOpenBookId(null)}
        currentPostId={openLongformPostId ? (posts.find(p => p.id === openLongformPostId)?.serverPostId || openLongformPostId) : null}
        onOpenChapter={(postId) => { setOpenBookId(null); openChapter(postId); }}
      />
      <BookPicker
        open={!!bookPickerPost}
        onClose={() => setBookPickerPost(null)}
        postId={bookPickerPost ? serverIdOf(bookPickerPost) : null}
        defaultNewTitle={bookPickerPost?.title || ''}
        cover={bookPickerPost?.cover?.theme ? { theme: bookPickerPost.cover.theme } : undefined}
        onChosen={(book, chapterNumber) => {
          const target = bookPickerPost;
          setPosts(prev => prev.map(p => (target && matchesPost(p, target) ? { ...p, book: { id: book.id, title: book.title, chapterNumber: chapterNumber || book.chapterCount } } : p)));
          toast(`Added as Chapter ${chapterNumber || book.chapterCount} of "${book.title}"`);
        }}
      />

      <ScheduledPulsesSheet
        isOpen={showScheduledSheet}
        onClose={() => setShowScheduledSheet(false)}
        scheduled={scheduledPulses}
        onCancel={async (id: string) => {
          if (!window.confirm('Cancel this scheduled Pulse? It will be deleted.')) return;
          try {
            await deletePostReal(id);
            setScheduledPulses(prev => prev.filter(s => s.id !== id));
            setPosts(prev => prev.filter(p => (p.serverPostId || p.id) !== id));
            toast('Scheduled Pulse canceled');
          } catch (e) {
            toast(`Couldn't cancel it: ${friendlyError(e, 'please try again.')}`);
          }
        }}
        onPostNow={async (id: string) => {
          try {
            await reschedulePost(id, null);
            setScheduledPulses(prev => prev.filter(s => s.id !== id));
            toast('Posted');
            loadPage(0, false, selectedMood, activeTab);
          } catch (e) {
            toast(`Couldn't post it now: ${friendlyError(e, 'please try again.')}`);
          }
        }}
        onReschedule={async (id: string, ts: number) => {
          try {
            await reschedulePost(id, new Date(ts).toISOString());
            void refreshScheduled();
            toast('Time changed');
          } catch (e) {
            toast(`Couldn't change the time: ${friendlyError(e, 'please try again.')}`);
          }
        }}
      />

      <DraftsSheet
        isOpen={showDraftsSheet}
        onClose={() => setShowDraftsSheet(false)}
        drafts={drafts}
        onResume={(id: string) => {
          setActiveDraftId(id);
          setShowDraftsSheet(false);
          setIsPulseCreateOpen(true);
        }}
        onDelete={(id: string) => {
          removeServerDraft(drafts.find(d => d.id === id));
          const next = drafts.filter(d => d.id !== id);
          setDrafts(next);
          try { localStorage.setItem('skrimchat_pulse_drafts', JSON.stringify(next)); } catch {}
          toast('Draft deleted');
        }}
      />

      <FullscreenMediaModal media={fullscreenMedia} onClose={() => setFullscreenMedia(null)} />
      <PostingBar phase={postingPhase} onUndo={() => undoWindowRef.current?.undo()} />
      <PulseSearchSheet
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        toLegacy={(v: any) => pulsePostViewToLegacyShape(v, resolveMyUserId())}
        onOpenPost={(p: any) => { setSearchOpen(false); const id = p?.serverPostId || p?.id; if (id) navigate(`/post/${encodeURIComponent(id)}`); }}
        onOpenPerson={(u) => { setSearchOpen(false); if (u.username) navigate(`/profile/${String(u.username).replace(/^@/, '')}`); }}
        onOpenTag={(tag) => { setSearchOpen(false); navigate(`/hashtag/${encodeURIComponent('#' + String(tag).replace(/^#/, ''))}`); }}
      />
      <SaveFolderSheet
        open={!!saveFolderPostId}
        folders={folderList(saveCollections)}
        current={saveFolderPostId ? saveCollections[saveFolderPostId] : undefined}
        onPick={pickSaveFolder}
        onClose={() => setSaveFolderPostId(null)}
      />
      {insightsPostId && <PostInsightsSheet postId={insightsPostId} onClose={() => setInsightsPostId(null)} />}
      <PostOptionsSheet
        post={optionsPost}
        isOwn={isOwnPost(optionsPost)}
        onClose={() => setOptionsPost(null)}
        onSaveEdit={handleOptionsEdit}
        onDelete={handleOptionsDelete}
        onReport={handleOptionsReport}
        onPromote={(p: any) => navigate('/promote', { state: { prefillContentId: p.serverPostId } })}
        onInsights={(p: any) => setInsightsPostId(p.serverPostId)}
        onHide={(p: any) => {
          // Low round 6 (PUL-B31): kept per account on the server (every
          // device, and its reposts too); this device's list is the offline copy.
          const sid = p.serverPostId || (p.type === 'repost' ? p.originalPost?.serverPostId : null);
          if (sid) {
            serverHiddenPostIds.add(sid);
            hideItem('pulse_post', sid).catch(() => toast('Hidden on this device. It may show again on another device.'));
          }
          try {
            const ids = JSON.parse(localStorage.getItem('skrimchat_deleted_post_ids') || '[]');
            ids.push(p.id); if (p.serverPostId) ids.push(p.serverPostId);
            localStorage.setItem('skrimchat_deleted_post_ids', JSON.stringify(Array.from(new Set(ids)).slice(-2000)));
          } catch { /* ignore */ }
          setPosts(prev => prev.filter(x => !matchesPost(x, p) && !(x.type === 'repost' && matchesPost(x.originalPost, p))));
          toast('Hidden — you won\'t see this post again');
        }}
        onMute={async (p: any) => {
          await muteUserReal(p.authorUserId);
          const fromAuthor = (x: any) => x.authorUserId === p.authorUserId || (x.type === 'repost' && x.originalPost?.authorUserId === p.authorUserId);
          setPosts(prev => prev.filter(x => !fromAuthor(x)));
          toast(`Muted ${p.handle || p.user} — their posts won't show in your feed`);
        }}
        onBlock={async (p: any) => {
          await blockUserReal(p.authorUserId);
          const fromAuthor = (x: any) => x.authorUserId === p.authorUserId || (x.type === 'repost' && (x.originalPost?.authorUserId === p.authorUserId || x.repostedBy?.userId === p.authorUserId));
          setPosts(prev => prev.filter(x => !fromAuthor(x)));
          toast(`Blocked ${p.handle || p.user}`);
        }}
        onCommentSettings={(p: any) => setCommentControlsPostId(p.id)}
        onBookAction={async (p: any) => {
          if (!p.book) { setBookPickerPost(p); return; }
          const id = serverIdOf(p);
          if (!id) return;
          try {
            await removeChapterApi(p.book.id, id);
            setPosts(prev => prev.map(x => (matchesPost(x, p) ? { ...x, book: null } : x)));
            toast('Removed from the book — it is now a standalone article');
          } catch { toast("Couldn't remove it from the book"); }
        }}
      />
      <style>{`
        @keyframes shimmer { 100% { transform: translateX(100%); } }
        @keyframes livePulse { 0%,100% { opacity:1;transform:scale(1); } 50% { opacity:0.5;transform:scale(1.3); } }
      `}</style>
          </div>
    </div>
    </PostMoreContext.Provider>
  );
}
