import { createRepost, deleteMyRepostOf } from '../lib/repostsApi';
import { takePendingVibeFile } from '../lib/vibeHandoff';
import { friendlyError } from '../lib/friendlyError';
import { oneCardPerOriginal } from '../lib/vibesFeed';
import { SponsoredCard } from '../components/ads/SponsoredCard';
import { showsVibesAd } from '../lib/promote/round11';
import { COLORS } from '../constants/colors';
import { LANGUAGE_ROOMS, getPreferredLanguage, setPreferredLanguage } from '../lib/languageRooms';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence, useMotionValue, useTransform } from 'motion/react';
import {
  Zap, MessageCircle, Share2, Bookmark, Volume2, VolumeX,
  Music, Heart, Play, Pause, ChevronUp, ChevronDown, Search, X,
  MoreHorizontal, Plus, Image as ImageIcon, Video, RefreshCw, Send,
  Hash, Tag, Repeat, Maximize, Minimize, Trash2,
  Flame, Sparkles, MapPin, User,
  Sprout, Scissors, Clapperboard,
} from 'lucide-react';
import { saveRecord, getAllRecords, deleteRecord, compressImage } from '../lib/services/mediaStorage';
import { scanMedia } from '../lib/services/contentModeration';
import { useModerationLogStore } from '../store/moderationLogStore';
import { assembleVibesFeed, getDefaultMood, MOODS, MOCK_USERS, resolveMyUserId, type VibePost } from '../lib/mock/skrimAlgorithm';
import { PulseSendSheet } from '../components/PulseSheets';
import { incrementStat } from '../lib/mock/achievementEngine';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { getLocalAccountId, accountScopedKey } from '../lib/localAccountScope';
import { MusicPicker, CURATED_TRACKS } from '../components/MusicPicker';
import { useSavedStore } from '../store/savedStore';
import { ReactionRow } from '../components/ReactionRow';
import { useNavigate } from 'react-router-dom';
import { useSignalStore } from '../store/signalStore';
import { useFollowStatus, followUser, unfollowUser } from '../lib/mock/mockSocialGraph';
import { SKRIM_REACTIONS, reactionInfo } from '../lib/mock/mockData';
import { triggerReactionAnimation } from '../lib/animations/reactionAnimations';
import { ContentViewTracker } from '../components/ContentViewTracker';
import { createVibe as createVibeReal, deleteVibe as deleteVibeReal, setReaction, removeReaction, listVibes, vibeViewToLegacyShape, getVibe as getVibeReal, listFeedVibeReshares, resolvePulseAuthorDisplay, PulseContentApiError, type ReactionType } from '../lib/pulseContentApi';
import { getFollowing, getMyProfile, updateMyProfile, getFollowStatus as getFollowStatusReal, followUser as followUserReal, unfollowUser as unfollowUserReal } from '../lib/userProfileApi';
import { detectArea } from '../lib/geoApi';
import { newestWithinDays, locationFromArea, NEON_SWATCHES, neonGradient, textOnColor, readTextVibeDraft, saveTextVibeDraft, clearTextVibeDraft, hashtagPath, mentionPath, serverVibeIdOf, vibeShareLink } from '../lib/vibes/round7';
import { flashToast } from '../lib/flashToast';
import { useAuthStore } from '../store/authStore';
import { VibeLongPressMenu, useVibeGestures } from '../components/vibes/VibeLongPressMenu';
import { ReportContentSheet } from '../components/ReportContentSheet';
import { hideItem, unhideItem } from '../lib/repostsApi';
import { isNetworkError } from '../lib/friendlyError';
import { getVibeComments, addVibeComment, type VibeComment } from '../lib/mock/vibeComments';
import { uploadToS3 } from '../lib/services/s3Upload';
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';
import { ensureUploadedMusic } from '../lib/musicUpload';
import { useDataSaver, useDataModeStore } from '../store/dataModeStore';
import { actionToast, delayedAction, retryToast } from '../lib/actionToast';
import { TimeAgo } from '../components/TimeAgo';

// ─── helpers ─────────────────────────────────────────────────
function fmt(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000)     return (n / 1_000).toFixed(1) + 'K';
  return String(n);
}

// Single accessor for a vibe's score display — a real VibeView (see
// pulseContentApi.ts) has no `vibeScore` field, so every read site needs
// the same fallback. Was previously three independent inline checks (two
// guarded with `|| 80`, two not) — the unguarded ones crashed on
// `undefined.toFixed(0)` the moment a real vibe reached that render path.
function vibeScoreOrDefault(vibe: Partial<VibePost> | null | undefined): number {
  return typeof vibe?.vibeScore === 'number' ? vibe.vibeScore : 80;
}

// ─── Floating emoji burst on double-tap ──────────────────────
function HeartBurst({ x, y, onDone }: { x: number; y: number; onDone: () => void }) {
  return (
    <div
      className="pointer-events-none fixed z-[200] select-none"
      style={{ left: x, top: y, transform: 'translate(-50%, -50%)' }}
    >
      {/* Expanding Ripple Rings */}
      <motion.div
        className="absolute -inset-8 rounded-full border-2 border-neon-blue/60 bg-gradient-to-r from-neon-purple/10 to-neon-blue/10 blur-[1px]"
        initial={{ scale: 0.1, opacity: 1 }}
        animate={{ scale: [0.1, 2.5], opacity: [1, 0], y: -50 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      />
      <motion.div
        className="absolute -inset-16 rounded-full border border-neon-purple/40"
        initial={{ scale: 0.1, opacity: 1 }}
        animate={{ scale: [0.1, 3], opacity: [0.8, 0], y: -80 }}
        transition={{ duration: 1.0, ease: 'easeOut', delay: 0.1 }}
      />
      {/* Main Floating Neon Zap Icon */}
      <motion.div
        initial={{ scale: 0, opacity: 1, rotate: -15 }}
        animate={{
          scale: [0, 1.8, 1.4, 0],
          opacity: [1, 1, 1, 0],
          y: -120,
          rotate: [0, 15, -10],
        }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
        onAnimationComplete={onDone}
        className="flex items-center justify-center p-3 rounded-full bg-black/45 backdrop-blur-md border border-neon-blue shadow-[0_0_20px_var(--color-neon-blue)]"
      >
        <Zap className="w-8 h-8 text-neon-blue fill-neon-blue" />
      </motion.div>
    </div>
  );
}

// ─── Action Button ────────────────────────────────────────────
function ActionBtn({
  icon, label, active, color = '#fff', onClick,
}: { icon: React.ReactNode; label: string; active?: boolean; color?: string; onClick?: () => void }) {
  return (
    <motion.button
      whileTap={{ scale: 0.8 }}
      onClick={onClick}
      className="flex flex-col items-center gap-1 select-none"
    >
      <motion.div
        animate={active ? { scale: [1, 1.3, 1] } : {}}
        transition={{ duration: 0.3 }}
        className="w-12 h-12 rounded-full bg-black/30 backdrop-blur-md flex items-center justify-center border border-white/10"
        style={{ boxShadow: active ? `0 0 14px ${color}88` : undefined }}
      >
        {icon}
      </motion.div>
      <span className="text-[11px] font-bold text-white/90 drop-shadow">{label}</span>
    </motion.button>
  );
}

// ─── Progress bar row ─────────────────────────────────────────
function ProgressBars({ total, current }: { total: number; current: number }) {
  return (
    <div className="flex gap-1 px-4">
      {Array.from({ length: Math.min(total, 10) }).map((_, i) => (
        <div key={`vibe-progress-${i}`} className="flex-1 h-[3px] rounded-full overflow-hidden bg-white/20">
          <motion.div
            className="h-full rounded-full bg-white"
            initial={{ width: i < current ? '100%' : '0%' }}
            animate={{
              width: i < current ? '100%' : i === current ? '100%' : '0%',
            }}
            transition={i === current ? { duration: 15, ease: 'linear' } : { duration: 0 }}
          />
        </div>
      ))}
    </div>
  );
}

/** Plain text with tappable #hashtags and @mentions (used for the big words of text Vibes). */
function TaggedText({ text }: { text: string }) {
  const navigate = useNavigate();
  const parts = String(text || '').split(/(\s+)/);
  return (
    <>
      {parts.map((w, i) => /^#[\p{L}\p{M}\p{N}_]+/u.test(w) ? (
        <button type="button" key={i} className="cursor-pointer hover:underline pointer-events-auto"
          onClick={(e) => { e.stopPropagation(); { const to = hashtagPath(w); if (to) navigate(to); } }}>{w}</button>
      ) : /^@[A-Za-z0-9_.]{2,30}/.test(w) ? (
        <button type="button" key={i} className="cursor-pointer hover:underline pointer-events-auto"
          onClick={(e) => { e.stopPropagation(); { const to = mentionPath(w); if (to) navigate(to); } }}>{w}</button>
      ) : <React.Fragment key={i}>{w}</React.Fragment>)}
    </>
  );
}

// ─── Caption with expand ──────────────────────────────────────
function Caption({ text }: { text: string }) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const safeText = typeof text === 'string' ? text : '';
  const isLong = safeText.length > 80;
  const shown = expanded || !isLong ? safeText : safeText.slice(0, 80) + '…';
  return (
    <p className="text-white/90 text-sm leading-relaxed drop-shadow">
      {shown.split(' ').map((w, i) => (
        <React.Fragment key={`word_${i}`}>
          {/^#[\p{L}\p{M}\p{N}_]+/u.test(w) ? (
            // Tap a #hashtag → that hashtag's page (it used to be just coloured).
            <button type="button"
              className="text-neon-blue font-semibold cursor-pointer hover:underline pointer-events-auto"
              onClick={(e) => { e.stopPropagation(); { const to = hashtagPath(w); if (to) navigate(to); } }}
            >{w}</button>
          ) : /^@[A-Za-z0-9_.]{2,30}/.test(w) ? (
            // Tap an @mention → that person's profile.
            <button type="button"
              className="text-neon-purple font-semibold cursor-pointer hover:underline pointer-events-auto"
              onClick={(e) => { e.stopPropagation(); { const to = mentionPath(w); if (to) navigate(to); } }}
            >{w}</button>
          ) : (
            w
          )}
          {' '}
        </React.Fragment>
      ))}
      {isLong && !expanded && (
        <button onClick={() => setExpanded(true)} className="text-white/50 font-bold ml-1">more</button>
      )}
    </p>
  );
}

// ─── Playable Audio URL Resolver Helper ─────────────────────────
export const getPlayableAudioUrl = (vibe: VibePost) => {
  if (vibe.audioUrl) return vibe.audioUrl;
  const title = vibe.audio || '';
  if (title.toLowerCase().includes('original audio')) return undefined;
  
  const found = CURATED_TRACKS.find(t => 
    title.toLowerCase().includes(t.title.toLowerCase()) || 
    t.title.toLowerCase().includes(title.toLowerCase())
  );
  if (found) return found.url;
  // No match: play nothing rather than a random, unrelated song (it used to
  // pick one by hashing the title).
  return undefined;
};

// ─── Shared comment list + input (desktop inline block and mobile
// slide-up panel both render this — same list/input JSX, different
// surrounding chrome) ────────────────────────────────────────────
function VibeCommentsListAndInput({
  comments,
  newComment,
  onNewCommentChange,
  onSubmit,
  variant,
  loadFailed = false,
  onRetry,
}: {
  comments: VibeComment[];
  newComment: string;
  onNewCommentChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  variant: 'desktop' | 'mobile';
  loadFailed?: boolean;
  onRetry?: () => void;
}) {
  const isMobile = variant === 'mobile';
  return (
    <>
      <div className={isMobile ? "flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar" : "flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1 custom-scrollbar"}>
        {comments.map((c, i) => (
          <div key={c.id || i} className={isMobile ? "flex gap-2.5 text-xs" : "flex gap-2 text-xs"}>
            <img
              src={(c as any).avatar || DEFAULT_AVATAR}
              className={isMobile ? "w-7 h-7 rounded-full object-cover shrink-0 border border-white/10" : "w-6 h-6 rounded-full object-cover shrink-0 border border-white/10"}
              alt=""
            />
            <div className={isMobile ? "flex-1 bg-white/5 p-2.5 rounded-xl border border-white/5" : "flex-1 bg-white/5 p-2 rounded-xl border border-white/5"}>
              <div className={isMobile ? "flex justify-between text-[10px] text-white/55 mb-1 font-mono" : "flex justify-between text-[10px] text-white/55 mb-0.5 font-mono"}>
                <span className="font-bold text-neon-purple">{c.user}</span>
                {c.createdAt ? <TimeAgo ms={c.createdAt} /> : <span>{c.time}</span>}
              </div>
              <p className={isMobile ? "text-white/90 leading-relaxed text-[11px] select-text" : "text-white/80 leading-normal text-[11px] select-text"}>{c.text}</p>
            </div>
          </div>
        ))}
        {loadFailed && (
          <div role="status" className={isMobile ? "text-center py-6 text-white/70 text-xs" : "text-center py-4 text-white/70 text-xs"}>
            Couldn't load comments.{' '}
            {onRetry && (
              <button type="button" onClick={onRetry} className="underline text-neon-blue font-semibold min-h-8 px-1">Try again</button>
            )}
          </div>
        )}
        {comments.length === 0 && !loadFailed && (
          <div className={isMobile ? "text-center py-12 text-white/55 text-xs select-none" : "text-center py-8 text-white/55 text-xs select-none"}>
            No comments yet — be the first!
          </div>
        )}
      </div>

      <form
        onSubmit={onSubmit}
        className={isMobile ? "flex gap-2 mt-3 pt-3 border-t border-white/5 shrink-0" : "flex gap-1.5 mt-2 pt-2 border-t border-white/5 shrink-0"}
      >
        <input
          type="text"
          value={newComment}
          onChange={(e) => onNewCommentChange(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder="Add a comment…"
          className={isMobile
            ? "flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white transition-all duration-300 focus:outline-none focus:bg-white/10 focus:border-neon-purple placeholder-white/20 font-mono"
            : "flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white transition-all duration-300 focus:outline-none focus:bg-white/10 focus:border-neon-purple focus:shadow-[0_0_15px_rgba(176,38,255,0.25)] placeholder-white/20 font-mono"}
        />
        <button aria-label="Send comment"
          type="submit"
          className={isMobile
            ? "px-4.5 rounded-xl bg-gradient-to-r from-neon-purple to-[#7B2cFF] text-white flex items-center justify-center transition-all duration-300 active:scale-95"
            : "px-3 rounded-xl bg-gradient-to-r from-neon-purple to-[#7B2cFF] hover:from-[#C046FF] hover:to-[#8B3cFF] text-white flex items-center justify-center transition-all duration-300 shrink-0 active:scale-95 hover:scale-105 hover:shadow-[0_0_15px_rgba(176,38,255,0.6)] cursor-pointer"}
        >
          <Send className={isMobile ? "w-4 h-4" : "w-3.5 h-3.5"} />
        </button>
      </form>
    </>
  );
}

// ─── Single Vibe Card ─────────────────────────────────────────
/** Your city = the first part of your profile location ("Hyderabad, Telangana" → "Hyderabad"). */
async function getMyCity(): Promise<string | null> {
  try {
    const p = await getMyProfile();
    const city = (p.location || '').split(',')[0].trim();
    return city || null;
  } catch {
    return null;
  }
}

/** The Vibe from a shared link (/vibes?id= or ?v=), or null. */
async function loadPinnedSharedVibe(): Promise<VibePost | null> {
  const qs = new URLSearchParams(window.location.search);
  const sharedId = qs.get('id') || qs.get('v');
  if (!sharedId || !/^[0-9a-f-]{36}$/i.test(sharedId)) return null;
  try {
    return vibeViewToLegacyShape(await getVibeReal(sharedId), resolveMyUserId()) as VibePost;
  } catch (err) {
    // Medium round 5 (VIB-B15): say why the feed opened instead of the Vibe.
    if (isNetworkError(err)) {
      flashToast("Couldn't open that Vibe. You're offline or the server can't be reached.");
    } else {
      // Improvement round 3 (VIB-I08): a clear card instead of a toast that's easy to miss.
      try { window.dispatchEvent(new CustomEvent('skrim_vibe_unavailable', { detail: sharedId })); } catch { /* ignore */ }
    }
    return null;
  }
}

/**
 * One entry per Vibe. A device copy (temporary id, `serverVibeId` set) and
 * the server's own copy (id === serverVibeId) are the same Vibe: keep the
 * server copy, drop the device copy. Reshare items ("::reshare::") are
 * separate on purpose. Order is kept.
 */
function dedupeVibes<T extends { id: string }>(list: T[]): T[] {
  const serverIds = new Set<string>();
  for (const v of list) {
    const sid = (v as any)?.serverVibeId;
    if (v && sid && v.id === sid) serverIds.add(sid);
  }
  const seen = new Set<string>();
  const out: T[] = [];
  for (const v of list) {
    if (!v || !v.id) continue;
    const sid = (v as any).serverVibeId as string | undefined;
    const isDeviceCopy = !!sid && v.id !== sid && !String(v.id).includes('::reshare::');
    if (isDeviceCopy && serverIds.has(sid!)) continue;
    const key = isDeviceCopy ? sid! : v.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(v);
  }
  return out;
}

/**
 * Vibe reshares by you and the people you follow, as feed items: the
 * original Vibe (same server id, so reactions/comments hit the original)
 * labelled "🔁 <name> reshared". Empty on any failure (offline etc.).
 */
async function loadVibeReshares(): Promise<VibePost[]> {
  try {
    const me = resolveMyUserId();
    const items = await listFeedVibeReshares({ limit: 30 });
    return items.map(({ repost, vibe }) => {
      const by = resolvePulseAuthorDisplay(repost.reposterUserId, me);
      const shaped: any = vibeViewToLegacyShape(vibe, me);
      return {
        ...shaped,
        id: `${shaped.id}::reshare::${repost.id}`,
        createdAt: new Date(repost.createdAt).getTime(),
        resharedBy: repost.reposterUserId === me ? 'You' : by.displayName,
        resharedByUserId: repost.reposterUserId,
      } as VibePost;
    });
  } catch {
    return [];
  }
}


/** Improvement round 3 (VIB-I05): three main tabs; the rest sit under "More". */
const MAIN_FILTER_IDS = ['foryou', 'following', 'trending'];
function VibeFilterBar({ filters, active, onPick, onSaved }: {
  filters: { id: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
  active: string;
  onPick: (id: string) => void;
  onSaved: () => void;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const main = filters.filter(f => MAIN_FILTER_IDS.includes(f.id));
  const more = filters.filter(f => !MAIN_FILTER_IDS.includes(f.id));
  const activeMore = more.find(f => f.id === active) || null;
  const pill = (on: boolean) => `shrink-0 inline-flex items-center gap-1 min-h-11 px-3.5 rounded-full text-sm font-bold transition-all duration-200 ${
    on ? 'bg-neon-purple text-white shadow-lg shadow-neon-purple/40' : 'bg-black/50 backdrop-blur text-white/85 border border-white/15'}`;
  return (
    <div className="absolute top-7 left-0 right-[112px] z-30">
      <div role="tablist" aria-label="Vibes feeds" className="flex gap-2 px-4 pb-1">
        {main.map(f => (
          <button key={f.id} role="tab" aria-selected={active === f.id} onClick={() => { setMoreOpen(false); onPick(f.id); }} className={pill(active === f.id)}>
            <f.icon className="w-3.5 h-3.5" aria-hidden="true" />
            {f.label}
          </button>
        ))}
        <button
          aria-haspopup="menu"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(v => !v)}
          className={pill(!!activeMore)}
        >
          {activeMore ? <activeMore.icon className="w-3.5 h-3.5" aria-hidden="true" /> : null}
          {activeMore ? activeMore.label : 'More'}
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </div>
      {moreOpen && (
        <>
          <div className="fixed inset-0 z-[-1]" onClick={() => setMoreOpen(false)} />
          <div role="menu" className="ml-4 mt-1 w-48 rounded-2xl bg-black/90 backdrop-blur-xl border border-white/10 p-1.5 shadow-2xl">
            {more.map(f => (
              <button key={f.id} role="menuitem" onClick={() => { setMoreOpen(false); onPick(f.id); }}
                className={`w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-sm font-semibold ${active === f.id ? 'bg-neon-purple/25 text-white' : 'text-white/85 hover:bg-white/10'}`}>
                <f.icon className="w-4 h-4" aria-hidden="true" />
                {f.label}
              </button>
            ))}
            <button role="menuitem" onClick={() => { setMoreOpen(false); onSaved(); }}
              className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-sm font-semibold text-white/85 hover:bg-white/10">
              <Bookmark className="w-4 h-4" aria-hidden="true" />
              Saved
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** True on screens ≥ 768px (Tailwind's `md`), live as the window resizes. */
function useIsDesktopLayout(): boolean {
  const query = '(min-width: 768px)';
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : true);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return matches;
}

/** Improvements round 2 (SET-I01): shown on a Vibe waiting for a tap because Data Saver is on. */
function DataSaverBadge() {
  return (
    <div className="absolute left-1/2 -translate-x-1/2 top-[calc(50%+40px)] z-20 pointer-events-none px-3 py-1 rounded-full bg-black/70 border border-white/15 text-white text-xs font-semibold whitespace-nowrap" data-testid="data-saver-badge">
      <Sprout className="w-3.5 h-3.5 inline -mt-0.5 mr-1 text-green-400" aria-hidden="true" />Data Saver on · tap to play
    </div>
  );
}

function VibeCard({
  vibe,
  isActive,
  muted,
  onToggleMute,
  onNext,
  onPrev,
  total,
  current,
  onDelete,
  isNext = false,
}: {
  vibe: VibePost;
  isActive: boolean;
  /** The Vibe right after the one playing (pre-loaded when that setting is on). */
  isNext?: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onNext: () => void;
  onPrev: () => void;
  total: number;
  current: number;
  onDelete?: (vibeId: string) => void;
}) {
  const { savePost, unsavePost, savedPosts, hydrate: hydrateStore } = useSavedStore();

  const avatarVal: any = vibe?.avatar;
  const userVal: any = vibe?.user;
  const handleVal: any = vibe?.handle;

  const displayAvatar = (avatarVal && typeof avatarVal === 'object') 
    ? (avatarVal.avatar || DEFAULT_AVATAR) 
    : (avatarVal || DEFAULT_AVATAR);

  const displayUser = (userVal && typeof userVal === 'object')
    ? (userVal.name || userVal.username || 'User')
    : (userVal || 'User');

  const displayHandle = (handleVal && typeof handleVal === 'object')
    ? (handleVal.username || '@user')
    : (handleVal || ((userVal && typeof userVal === 'object') ? `@${userVal.username}` : '@user'));

  useEffect(() => {
    hydrateStore();
  }, [hydrateStore]);
  const currentUser = useCurrentUser();
  const navigate = useNavigate();
  // Follow state straight from the server by the creator's account id (it
  // used to go through a username lookup that read "not following" on any
  // hiccup, so the button flipped back to FOLLOW after you'd followed).
  const authorId: string | null = (vibe as any).authorUserId || null;
  const legacyFollowStatus = useFollowStatus(authorId ? '' : vibe.handle);
  const [followingAuthor, setFollowingAuthor] = useState<boolean | null>(null);
  useEffect(() => {
    if (!authorId) return;
    let alive = true;
    const load = () => getFollowStatusReal(authorId).then(st => { if (alive) setFollowingAuthor(st.isFollowing); }).catch(() => {});
    load();
    const onChange = (e: any) => { if (!e?.detail?.userId || e.detail.userId === authorId) load(); };
    window.addEventListener('skrimchat_follow_changed', onChange);
    return () => { alive = false; window.removeEventListener('skrimchat_follow_changed', onChange); };
  }, [authorId]);
  const followStatus = { following: authorId ? !!followingAuthor : legacyFollowStatus.following };
  // Namespaces every like/comment localStorage key below by the current
  // account so Account B never inherits Account A's likes/comments on the
  // same browser (see localAccountScope.ts).
  const myAccountId = getLocalAccountId(currentUser);

  const saved = savedPosts.includes((vibe as any)?.serverVibeId || vibe?.id);

  // Improvements round 7 (VIB-I10): hold for the menu, swipe sideways to
  // move, right-click on a computer.
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [hiddenPending, setHiddenPending] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (hideTimer.current) clearTimeout(hideTimer.current); }, []);
  const gestures = useVibeGestures({ onLongPress: () => setMenuOpen(true), onNext, onPrev });
  const isOwnVibeCard = !!vibe && ((vibe as any).authorUserId
    ? (vibe as any).authorUserId === resolveMyUserId()
    : vibe.handle === `@${(currentUser?.username || '').replace('@', '')}`);
  const menuServerId = serverVibeIdOf(vibe as any);
  const toggleSaveFromMenu = async () => {
    const key = (vibe as any).serverVibeId || vibe.id;
    if (saved) {
      if (!(await unsavePost(key))) return;
      setToastMessage('Removed from saved vibes');
    } else {
      if (!(await savePost(key, vibe))) return;
      setToastMessage('Saved vibe to Identity');
    }
    setTimeout(() => setToastMessage(''), 2000);
  };
  const copyLinkFromMenu = async () => {
    const link = vibeShareLink(window.location.origin, vibe as any);
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setToastMessage('Link copied');
    } catch {
      setToastMessage("Couldn't copy the link");
    }
    setTimeout(() => setToastMessage(''), 2000);
  };
  const notInterested = async () => {
    if (!menuServerId) return;
    try {
      await hideItem('vibe', menuServerId);
    } catch (err) {
      setToastMessage(friendlyError(err, "Couldn't hide this Vibe. Try again."));
      setTimeout(() => setToastMessage(''), 2500);
      return;
    }
    setHiddenPending(true);
    // Gone from the feed after a few seconds, unless you tap Undo.
    hideTimer.current = setTimeout(() => {
      window.dispatchEvent(new CustomEvent('skrim_vibe_not_interested', { detail: vibe.id }));
    }, 5000);
  };
  const undoNotInterested = async () => {
    if (hideTimer.current) { clearTimeout(hideTimer.current); hideTimer.current = null; }
    setHiddenPending(false);
    if (menuServerId) {
      try { await unhideItem('vibe', menuServerId); } catch { /* the card stays; it may come back hidden after a reload */ }
    }
  };

  const [commentCount, setCommentCount] = useState(() => vibe?.comments ?? 0);
  const [burst, setBurst]   = useState<{ x: number; y: number } | null>(null);
  const [showComments, setShowComments] = useState(false);
  // Medium round 12 (JRN-B04): a comment notification links here with
  // &comment=, so open this Vibe's comments once.
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const linkedId = qs.get('id') || qs.get('v');
    const myId = (vibe as any)?.serverVibeId || vibe?.id;
    if (!qs.get('comment') || !linkedId || linkedId !== myId) return;
    setShowComments(true);
    qs.delete('comment');
    const rest = qs.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vibe?.id]);
  const [showShareSheet, setShowShareSheet] = useState(false);
  const [sharesCount, setSharesCount] = useState(() => {
    try {
      if (!vibe?.id) return vibe?.shares ?? 0;
      const counts: Record<string, number> = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_vibe_shares', myAccountId)) || '{}');
      return counts[vibe.id] ?? vibe?.shares ?? 0;
    } catch { return vibe?.shares ?? 0; }
  });

  // Low round 6 (VIB-B04): "reshared by me" and the count come from the
  // server with the Vibe, so they survive a reload and stay with the account.
  const [reshared, setReshared] = useState<boolean>(() => !!(vibe as any)?.isReshared);
  const [resharesCount, setResharesCount] = useState<number>(() => Number((vibe as any)?.reshares) || 0);
  useEffect(() => {
    setReshared(!!(vibe as any)?.isReshared);
    setResharesCount(Number((vibe as any)?.reshares) || 0);
  }, [vibe?.id, (vibe as any)?.isReshared, (vibe as any)?.reshares]);

  // Reshare (Nov 2026 fix): saved on the server as a repost of this Vibe —
  // any kind (video, photo, text) — so the people who follow you see it in
  // their Vibes feed ("🔁 you reshared"). It used to stay on this device
  // (and only video Vibes reached the server, where the feed hid them).
  const handleReshare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!vibe || !vibe.id) return;
    const isOwnVibe = (vibe as any).authorUserId ? (vibe as any).authorUserId === resolveMyUserId()
      : (vibe.handle === `@${(currentUser?.username || '').replace('@', '')}`);
    if (isOwnVibe) {
      setToastMessage("You can't reshare your own Vibe");
      setTimeout(() => setToastMessage(''), 2000);
      return;
    }
    const originalId = (vibe as any).serverVibeId as string | undefined;
    if (!originalId) {
      setToastMessage("This Vibe can't be reshared");
      setTimeout(() => setToastMessage(''), 2000);
      return;
    }
    if (reshared) {
      // Tap again → offer to undo (it used to just say "already reshared").
      // Improvement round 3 (VIB-I01): no "are you sure" box; Undo puts it back.
      try {
        // Low round 6 (VIB-B04): undo by the Vibe itself, not by searching recent reposts.
        await deleteMyRepostOf('vibe', originalId);
        setReshared(false);
        setResharesCount((c: number) => Math.max(0, c - 1));
        actionToast({
          message: 'Reshare removed',
          actionLabel: 'Undo',
          onAction: () => {
            createRepost('vibe', originalId)
              .then(() => { setReshared(true); setResharesCount((c: number) => c + 1); })
              .catch(() => retryToast("Couldn't put the reshare back.", () => { void createRepost('vibe', originalId).then(() => { setReshared(true); setResharesCount((c: number) => c + 1); }).catch(() => {}); }));
          },
        });
      } catch {
        retryToast("Couldn't remove the reshare.", () => { void handleReshare({ stopPropagation() {} } as React.MouseEvent); });
      }
      return;
    }
    // Improvement round 3 (VIB-I01): reshare at once, with Undo in the toast.
    try {
      await createRepost('vibe', originalId);
      setReshared(true);
      setResharesCount((c: number) => c + 1);
      actionToast({
        message: 'Reshared to your followers',
        actionLabel: 'Undo',
        onAction: () => {
          deleteMyRepostOf('vibe', originalId)
            .then(() => { setReshared(false); setResharesCount((c: number) => Math.max(0, c - 1)); })
            .catch(() => retryToast("Couldn't undo the reshare.", () => { void deleteMyRepostOf('vibe', originalId).then(() => { setReshared(false); setResharesCount((c: number) => Math.max(0, c - 1)); }).catch(() => {}); }));
        },
      });
      return;
    } catch (err: any) {
      if (err?.code === 'already_reposted' || /already/i.test(String(err?.message))) {
        setReshared(true);
        setToastMessage("You've already reshared this Vibe");
      } else {
        setToastMessage("Couldn't reshare — try again");
      }
    }
    setTimeout(() => setToastMessage(''), 2500);
  };

  const [newComment, setNewComment] = useState('');
  const [commentsList, setCommentsList] = useState<VibeComment[]>([]);
  const [commentsLoadFailed, setCommentsLoadFailed] = useState(false);
  const [commentsRetry, setCommentsRetry] = useState(0);

  // Interactive timeline seeker state
  const [duration, setDuration] = useState(15); // default duration
  const [currentTime, setCurrentTime] = useState(0);
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  useEffect(() => {
    setCurrentTime(0);
    setDuration(vibe?.duration || 15);
  }, [isActive, vibe?.id, vibe?.duration]);

  // Gated on isActive rather than mounting-time — every VibeCard in a
  // loaded feed page mounts simultaneously (only isActive distinguishes
  // the one actually in view), and the desktop layout's comments panel is
  // always inline-visible (no separate open/close interaction the way the
  // mobile slide-up panel has), so isActive is the one signal common to
  // both layouts for "this card's comment data is actually needed now" —
  // the same gate VibeCard's own video/audio autoplay already uses.
  useEffect(() => {
    if (!isActive || !vibe?.id) return;
    let cancelled = false;
    (async () => {
      const loaded = await getVibeComments((vibe as any).serverVibeId || vibe.id, vibe?.comments);
      if (!cancelled) {
        setCommentsList(loaded);
        setCommentsLoadFailed(!!(loaded as any).loadFailed);
      }
    })();
    return () => { cancelled = true; };
  }, [isActive, vibe?.id, myAccountId, commentsRetry]);

  const handleAddComment = async () => {
    if (!newComment.trim()) return;
    const text = newComment.trim();
    const newId = `${vibe.id}_${myAccountId}_${Date.now()}`;
    const added: VibeComment = {
      id: newId,
      user: currentUser?.username ? `@${currentUser.username.replace('@', '')}` : '@you',
      text,
      time: 'Just now',
      likes: 0,
    };
    setCommentsList(prev => [added, ...prev]);
    setNewComment('');
    setCommentCount(c => c + 1);
    try {
      const created = await addVibeComment((vibe as any).serverVibeId || vibe.id, added);
      setCommentsList(prev => prev.map(c => (c.id === newId ? { ...c, serverCommentId: created.id } : c)));
      // Real backend persistence (addVibeComment, above) creates a real
      // "comment" notification server-side, which the Signal tab now
      // fetches for real — no local addSignal here anymore, avoiding a
      // duplicate signal for the same event.
    } catch (err) {
      console.warn('Real addVibeComment request failed, reverting optimistic addition', err);
      setCommentsList(prev => prev.filter(c => c.id !== newId));
      setCommentCount(c => Math.max(0, c - 1));
      const msg = err instanceof PulseContentApiError ? err.message : 'Comment failed to send — please try again.';
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `${msg}` }));
    }
  };

  // A Vibe saved on the server uses the server's numbers and YOUR saved
  // reaction; only device-only Vibes fall back to this device's memory.
  const isServerVibe = !!(vibe as any)?.serverVibeId;
  const [activeReactionId, setActiveReactionId] = useState<string | null>(() => {
    if (isServerVibe) return (vibe as any)?.myReactionId ?? null;
    try {
      return localStorage.getItem(`skrimchat_vibe_reaction_${vibe?.id}`) || null;
    } catch (e) {
      return null;
    }
  });
  
  const [reactions, setReactions] = useState<Record<string, number>>(() => {
    if (isServerVibe) return { ...(vibe?.reactions || {}) };
    try {
      if (!vibe?.id) return vibe?.reactions || {};
      const stored = localStorage.getItem(`skrimchat_vibe_reactions_count_${vibe.id}`);
      return stored ? JSON.parse(stored) : (vibe.reactions || {});
    } catch {
      return vibe?.reactions || {};
    }
  });

  // ⚡ is a REAL reaction now (saved on the server, seen by everyone) —
  // it used to be a separate like that only lived on this device and sent
  // a fake "liked your vibe" notification to yourself. Tap = react / undo;
  // on phones, press and hold to pick a different reaction.
  const liked = !!activeReactionId;
  const totalReactions = Object.values(reactions || {}).reduce((sum: number, n: any) => sum + (Number(n) || 0), 0);
  const [showHoldReactions, setShowHoldReactions] = useState(false);
  const holdTimer = useRef<any>(null);
  const holdOpened = useRef(false);
  const startReactionHold = () => {
    holdOpened.current = false;
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(() => {
      holdOpened.current = true;
      setShowHoldReactions(true);
      // Improvement round 3 (VIB-I02): a small buzz says the picker opened.
      try { navigator.vibrate?.(10); } catch { /* not supported */ }
      try { localStorage.setItem('skrim_vibe_hold_hint_seen', '1'); } catch { /* ignore */ }
    }, 450);
  };
  const cancelReactionHold = () => { if (holdTimer.current) clearTimeout(holdTimer.current); };
  const toggleQuickPulse = () => {
    if (holdOpened.current) { holdOpened.current = false; return; } // the hold opened the picker
    handleReact(activeReactionId ? null : 'pulse', SKRIM_REACTIONS.find((r: any) => r.id === 'pulse'));
    if (!activeReactionId) { incrementStat('reactionsSent', 1); incrementStat('pulseScore', 3); }
    // Improvement round 3 (VIB-I02): once, tell people the other reactions are a hold away.
    if (!activeReactionId) {
      try {
        if (!localStorage.getItem('skrim_vibe_hold_hint_seen')) {
          localStorage.setItem('skrim_vibe_hold_hint_seen', '1');
          setTimeout(() => {
            setToastMessage('Tip: hold ⚡ to pick a different reaction');
            setTimeout(() => setToastMessage(''), 3000);
          }, 1600);
        }
      } catch { /* ignore */ }
    }
  };

  const handleReact = (rId: string | null, reactionObj?: any) => {
    const oldId = activeReactionId;
    if (oldId === rId) return; // same reaction as before — nothing to change
    const countsBefore = reactions;
    setActiveReactionId(rId);
    
    setReactions(prev => {
      const next = { ...prev };
      if (oldId) {
        next[oldId] = Math.max(0, (next[oldId] || 0) - 1);
      }
      if (rId) {
        next[rId] = (next[rId] || 0) + 1;
        if (reactionObj) {
          // Trigger floating visual effect and toast
          setBurst({ x: window.innerWidth / 2, y: window.innerHeight / 2.5 });
          setToastMessage(`Reacted with ${reactionObj.emoji} ${reactionObj.name}!`);
          setTimeout(() => setToastMessage(''), 1800);
        }
      }
      try {
        localStorage.setItem(`skrimchat_vibe_reactions_count_${vibe.id}`, JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    try {
      if (rId) {
        localStorage.setItem(`skrimchat_vibe_reaction_${vibe.id}`, rId);
        incrementStat('reactionsSent', 1);
        const reaction = reactionInfo(rId);
        const el = document.getElementById(`vibe-container-${vibe.id}`);
        if (el && reaction) {
          triggerReactionAnimation(el, reaction.id, reaction.emoji);
        }
        // Real backend persistence (below, gated on serverVibeId) creates a
        // real "reaction" notification server-side, which the Signal tab
        // now fetches for real — no local addSignal here anymore, avoiding
        // a duplicate signal for the same event.
      } else {
        localStorage.removeItem(`skrimchat_vibe_reaction_${vibe.id}`);
      }
    } catch (e) {}

    // Real backend persistence — only for a Vibe that actually exists
    // server-side (created via createVibeReal, `serverVibeId`-only for
    // 'video'-type Vibes — see this screen's handlePost). A
    // locally-generated mock Vibe has no real row to react to, so
    // there's nothing to call in that case (not a failure).
    if ((vibe as any)?.serverVibeId) {
      const serverVibeId = (vibe as any).serverVibeId as string;
      const req = rId
        ? setReaction('vibe', serverVibeId, rId as ReactionType)
        : removeReaction('vibe', serverVibeId);
      req
        .then((res: any) => {
          // The server's numbers are the real ones.
          if (res?.reactionCounts) setReactions({ ...res.reactionCounts });
          if (res && 'myReaction' in res) setActiveReactionId(res.myReaction ?? null);
        })
        .catch((apiErr) => {
          setReactions(countsBefore);
          setActiveReactionId(oldId);
          const msg = apiErr instanceof PulseContentApiError ? apiErr.message : 'Reaction failed to send — please try again.';
          setToastMessage(`${msg}`);
          setTimeout(() => setToastMessage(''), 2500);
        });
    }
  };

  const [toastMessage, setToastMessage] = useState('');

  const handleShare = () => {
    setShowShareSheet(true);
  };

  const handleShareComplete = (ok = true) => {
    setShowShareSheet(false);
    // Low round 6 (VIB-B12): only a share that went through counts.
    if (!ok) return;
    incrementStat('shares', 1);
    const newShares = sharesCount + 1;
    setSharesCount(newShares);
    try {
      const counts: Record<string, number> = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_vibe_shares', myAccountId)) || '{}');
      counts[vibe.id] = newShares;
      localStorage.setItem(accountScopedKey('skrimchat_vibe_shares', myAccountId), JSON.stringify(counts));
    } catch (e) {}
  };
  const lastTap = useRef(0);

  const dataSaver = useDataSaver();
  // Improvements round 2 (SET-I17): the playing Vibe loads fully; the next
  // one too when "Pre-load next Vibe" is on; the rest only load their size.
  const preloadNext = useDataModeStore((s) => s.preloadNextVibe);
  const videoPreload: 'none' | 'metadata' | 'auto' = dataSaver ? 'none' : isActive || (isNext && preloadNext) ? 'auto' : 'metadata';
  const [isPlaying, setIsPlaying] = useState(!dataSaver);
  const [showPlayOverlay, setShowPlayOverlay] = useState<'play' | 'pause' | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  // Only ONE layout is built — the one that matches the screen. Both used
  // to be built (one hidden with CSS) and both videos played, with sound,
  // out of sync (Nov 2026 fix).
  const isDesktopLayout = useIsDesktopLayout();
  const hasPlayback = !!(vibe as any)?.videoSrc || !!getPlayableAudioUrl(vibe);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tapTimeout = useRef<any>(null);
  const overlayTimeout = useRef<any>(null);

  // Component unmount cleanup to guarantee no audio leak
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
        audioRef.current = null;
      }
    };
  }, []);

  // Sync play/pause with active state (Data Saver: wait for a tap)
  useEffect(() => {
    if (isActive) {
      if (dataSaver) { setIsPlaying(false); return; }
      setIsPlaying(true);
      if (videoRef.current) {
        videoRef.current.play().catch(() => {});
      }
    } else {
      setIsPlaying(false);
      if (videoRef.current) {
        videoRef.current.pause();
      }
    }
  }, [isActive, dataSaver]);

  // Sync with local isPlaying state
  useEffect(() => {
    if (!videoRef.current) return;
    if (isPlaying && isActive) {
      videoRef.current.play().catch(() => {});
    } else {
      videoRef.current.pause();
    }
  }, [isPlaying, isActive]);

  const getOrInitAudio = () => {
    const audioUrl = getPlayableAudioUrl(vibe);
    if (!audioUrl) return null;

    if (!audioRef.current) {
      audioRef.current = new Audio(audioUrl);
      audioRef.current.loop = false;
    } else if (audioRef.current.src !== audioUrl) {
      audioRef.current.src = audioUrl;
      audioRef.current.loop = false;
    }
    return audioRef.current;
  };

  // Fullscreen state + handler for the media deck
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      const el = document.getElementById(`vibe-container-${vibe.id}`);
      setIsFullscreen(!!document.fullscreenElement && document.fullscreenElement === el);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [vibe.id]);

  const handleToggleFullscreen = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = document.getElementById(`vibe-container-${vibe.id}`);
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleToggleMuteWithGesture = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleMute();
    const nextMuted = !muted;
    const audio = getOrInitAudio();
    if (audio) {
      audio.muted = nextMuted;
      if (!nextMuted && isPlaying && isActive) {
        audio.play().catch((err) => {
          console.warn("Audio play failed on unmute gesture:", err);
        });
      }
    }
    if (videoRef.current) {
      videoRef.current.muted = nextMuted || !!vibe.audioUrl;
      if (!nextMuted && isPlaying && isActive) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  const handleTogglePlayWithGesture = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (muted) {
      onToggleMute();
    }
    setIsPlaying(prev => {
      const next = !prev;
      setShowPlayOverlay(next ? 'play' : 'pause');
      if (overlayTimeout.current) clearTimeout(overlayTimeout.current);
      overlayTimeout.current = setTimeout(() => {
        setShowPlayOverlay(null);
      }, 600);

      if (next && isActive) {
        const audio = getOrInitAudio();
        if (audio) {
          audio.muted = muted;
          audio.play().catch((err) => {
            console.warn("Audio play failed on play gesture:", err);
          });
        }
        if (videoRef.current) {
          videoRef.current.muted = muted || !!vibe.audioUrl;
          videoRef.current.play().catch(() => {});
        }
      } else {
        const audio = getOrInitAudio();
        if (audio) {
          audio.pause();
        }
        if (videoRef.current) {
          videoRef.current.pause();
        }
      }

      return next;
    });
  };

  // Unified Precise Time-Based Audio and Progress Playback Controller
  useEffect(() => {
    const audioUrl = getPlayableAudioUrl(vibe);
    if (!audioUrl) {
      if (vibe.videoSrc) {
        // Video manages its own playback progress via handleTimeUpdate
        return;
      }
      // Fallback virtual progress timeline for silent or text-only vibes
      const interval = setInterval(() => {
        if (isPlaying && isActive) {
          setCurrentTime(prev => {
            const next = prev + 0.05;
            if (next >= duration) {
              setTimeout(() => {
                onNext();
              }, 0);
              return 0;
            }
            return next;
          });
        }
      }, 50);
      return () => clearInterval(interval);
    }

    const audio = getOrInitAudio();
    if (!audio) return;

    audio.muted = muted;

    const startSec = (vibe.start_ms || 0) / 1000;
    const durationSec = duration;
    const endSec = startSec + durationSec;

    let retryOnInteraction: (() => void) | null = null;

    const cleanupInteractionListeners = () => {
      if (retryOnInteraction) {
        window.removeEventListener('click', retryOnInteraction);
        window.removeEventListener('touchstart', retryOnInteraction);
        window.removeEventListener('keydown', retryOnInteraction);
        window.removeEventListener('mousedown', retryOnInteraction);
        retryOnInteraction = null;
      }
    };

    let isAutoplayBlocked = false;

    const tryPlayAudio = () => {
      if (isPlaying && isActive && !isAutoplayBlocked) {
        audio.play().catch((err) => {
          console.warn("Autoplay blocked video/audio track:", err);
          isAutoplayBlocked = true;
          
          // Set up retry on user interaction
          if (!retryOnInteraction) {
            retryOnInteraction = () => {
              isAutoplayBlocked = false;
              if (isPlaying && isActive) {
                audio.play()
                  .then(() => {
                    console.log("Audio successfully played after user interaction");
                    cleanupInteractionListeners();
                  })
                  .catch((playErr) => {
                    console.warn("Retry play failed:", playErr);
                  });
              }
            };
            window.addEventListener('click', retryOnInteraction, { once: true });
            window.addEventListener('touchstart', retryOnInteraction, { once: true });
            window.addEventListener('keydown', retryOnInteraction, { once: true });
            window.addEventListener('mousedown', retryOnInteraction, { once: true });
          }
        });
      }
    };

    // Handle initial play/pause and position
    if (isPlaying && isActive) {
      if (audio.paused) {
        if (audio.currentTime < startSec || audio.currentTime >= endSec) {
          audio.currentTime = startSec;
        }
        tryPlayAudio();
      }
    } else {
      audio.pause();
    }

    // High-resolution interval to enforce precision playback boundaries and sync progress bar
    const interval = setInterval(() => {
      audio.muted = muted;

      if (isPlaying && isActive) {
        // Force play if it was paused
        if (audio.paused) {
          tryPlayAudio();
        }

        const curr = audio.currentTime;

        // Enforce boundary looping
        if (curr < startSec || curr >= endSec) {
          audio.currentTime = startSec;
          setCurrentTime(0);
          
          if (curr >= endSec) {
            setTimeout(() => {
              onNext();
            }, 0);
          }
        } else {
          // Sync current progress state precisely
          const elapsed = curr - startSec;
          setCurrentTime(Math.max(0, Math.min(elapsed, durationSec)));
        }
      } else {
        if (!audio.paused) {
          audio.pause();
        }
      }
    }, 50); // 50ms interval for flawless precision

    return () => {
      clearInterval(interval);
      cleanupInteractionListeners();
      audio.pause();
    };
  }, [isPlaying, isActive, muted, vibe.videoSrc, vibe.audio, vibe.audioUrl, vibe.start_ms, duration, onNext]);

  useEffect(() => {
    return () => {
      if (tapTimeout.current) clearTimeout(tapTimeout.current);
      if (overlayTimeout.current) clearTimeout(overlayTimeout.current);
      if (audioRef.current) {
        try {
          audioRef.current.pause();
          audioRef.current.src = "";
        } catch (e) {}
        audioRef.current = null;
      }
      if (videoRef.current) {
        try {
          videoRef.current.pause();
          videoRef.current.src = "";
        } catch (e) {}
      }
    };
  }, []);

  const dragY = useMotionValue(0);
  const imgScale = useTransform(dragY, [-200, 0, 200], [1.05, 1, 1.05]);

  if (!vibe) {
    return (
      <div className="w-full h-full bg-black flex items-center justify-center text-white/50 text-xs">
        No Vibe Content Available
      </div>
    );
  }

  const handleTap = (e: React.MouseEvent) => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      // double tap
      if (tapTimeout.current) {
        clearTimeout(tapTimeout.current);
        tapTimeout.current = null;
      }
      if (!activeReactionId) {
        handleReact('pulse', SKRIM_REACTIONS.find((r: any) => r.id === 'pulse'));
        incrementStat('reactionsSent', 1);
        incrementStat('pulseScore', 3);
      }
      setBurst({ x: e.clientX, y: e.clientY });
    } else {
      // single tap (Play/Pause)
      if (tapTimeout.current) clearTimeout(tapTimeout.current);
      tapTimeout.current = setTimeout(() => {
        setIsPlaying(prev => {
          const next = !prev;
          setShowPlayOverlay(next ? 'play' : 'pause');
          if (overlayTimeout.current) clearTimeout(overlayTimeout.current);
          overlayTimeout.current = setTimeout(() => {
            setShowPlayOverlay(null);
          }, 600);
          return next;
        });
        tapTimeout.current = null;
      }, 250);
    }
    lastTap.current = now;
  };



  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const cur = videoRef.current.currentTime;
      const dur = videoRef.current.duration || 15;
      setCurrentTime(cur);
      setDuration(dur);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration || 15);
    }
  };

  // Seeker timeline interaction callback
  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const newPercent = Math.min(Math.max((clickX / width) * 100, 0), 100);
    const newTime = (newPercent / 100) * duration;
    setCurrentTime(newTime);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
    }
    const audio = getOrInitAudio();
    if (audio) {
      audio.currentTime = (vibe.start_ms || 0) / 1000 + newTime;
      if (isPlaying && isActive) {
        audio.play().catch(() => {});
      }
    }
    setToastMessage(`Skipped to ${newTime.toFixed(1)}s!`);
    setTimeout(() => setToastMessage(''), 1500);
  };

  // Profile redirection handler
  const handleProfileClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const cleanVibeUser = (vibe.handle || '').replace(/^@/, '');
    const cleanCurrentUser = (currentUser?.username || '').replace(/^@/, '');
    
    if (cleanVibeUser === cleanCurrentUser) {
      navigate('/identity');
    } else {
      navigate(`/profile/${cleanVibeUser}`);
    }
  };

  // Social graph follow toggle callback
  const handleFollowToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const wasFollowing = followStatus.following;
    if (authorId) setFollowingAuthor(!wasFollowing); // instant; rolled back on failure
    try {
      if (authorId) {
        if (wasFollowing) await unfollowUserReal(authorId); else await followUserReal(authorId);
        window.dispatchEvent(new CustomEvent('skrimchat_follow_changed', { detail: { userId: authorId } }));
      } else if (wasFollowing) {
        await unfollowUser(vibe.handle || '');
      } else {
        await followUser(vibe.handle || '');
      }
      setToastMessage(wasFollowing ? `Unfollowed ${vibe.user || 'user'}` : `Following ${vibe.user || 'user'}!`);
      if (!wasFollowing) incrementStat('connectionsMade', 1);
    } catch {
      if (authorId) setFollowingAuthor(wasFollowing);
      setToastMessage("Couldn't update — try again");
    }
    setTimeout(() => setToastMessage(''), 2000);
  };

  const isMe = (vibe.handle || '').replace(/^@/, '') === (currentUser?.username || '').replace(/^@/, '');

  const handleDragEnd = (_: any, info: any) => {
    if (info.offset.y < -60) onNext();
    if (info.offset.y >  60) onPrev();
    dragY.set(0);
  };

  const handleTapMedia = (e: React.MouseEvent) => {
    const now = Date.now();
    if (muted) {
      onToggleMute();
    }
    if (now - lastTap.current < 300) {
      if (!activeReactionId) {
        handleReact('pulse', SKRIM_REACTIONS.find((r: any) => r.id === 'pulse'));
        incrementStat('reactionsSent', 1);
        incrementStat('pulseScore', 3);
      }
      setBurst({ x: e.clientX, y: e.clientY });
    } else {
      setIsPlaying(prev => {
        const next = !prev;
        if (next && isActive) {
          const audio = getOrInitAudio();
          if (audio) {
            audio.muted = muted;
            audio.play().catch((err) => {
              console.warn("Audio play failed on media tap:", err);
            });
          }
          if (videoRef.current) {
            videoRef.current.muted = muted || !!vibe.audioUrl;
            videoRef.current.play().catch(() => {});
          }
        } else {
          const audio = getOrInitAudio();
          if (audio) {
            audio.pause();
          }
          if (videoRef.current) {
            videoRef.current.pause();
          }
        }
        return next;
      });
    }
    lastTap.current = now;
  };

  return (
    <>
      {/* ────────────────── DESKTOP & TABLET LAYOUT (>= md) ────────────────── */}
      {isDesktopLayout && (
      <div className="hidden md:grid w-full h-full bg-[#08080C] pt-[76px] pb-3 px-4 md:px-6 md:grid-cols-12 md:gap-6 text-white md:overflow-hidden select-none">
        {/* LEFT COLUMN: Holographic Media Deck */}
        <div className="md:col-span-7 lg:col-span-8 flex flex-col h-full justify-between gap-4 overflow-hidden min-h-[350px] md:min-h-0">
          
          {/* Holographic Media Frame */}
          <div role="button" tabIndex={0} 
            id={`vibe-container-${vibe.id}`}
            onClick={handleTapMedia} {...gestures}
            className="relative flex-1 w-full bg-black/60 rounded-3xl border border-neon-purple/20 shadow-2xl shadow-neon-purple/10 overflow-hidden group cursor-pointer"
          >
            {vibe.videoSrc ? (
              <motion.video
                ref={videoRef}
                src={vibe.videoSrc || undefined}
                autoPlay={isActive && !dataSaver}
                preload={videoPreload}
                poster={vibe.thumbnail || undefined}
                muted={muted || !!vibe.audioUrl}
                playsInline
                className="absolute inset-0 w-full h-full object-contain"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4 }}
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onEnded={() => {
                  onNext();
                  if (videoRef.current) {
                    videoRef.current.currentTime = 0;
                    videoRef.current.play().catch(() => {});
                  }
                }}
              />
            ) : vibe.thumbnail ? (
              <motion.img
                src={vibe.thumbnail}
                alt=""
                className="absolute inset-0 w-full h-full object-contain"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4 }}
                draggable={false}
              />
            ) : (
              <div 
                className={`absolute inset-0 w-full h-full flex flex-col items-center justify-center p-8 select-text ${
                  !(vibe.bgColor || vibe.colorTag) ? 'bg-gradient-to-br from-[#1b0a2a] via-[#0D0D14] to-[#0d0010]' : ''
                }`}
                style={(vibe.bgColor || vibe.colorTag) ? { background: neonGradient(vibe.bgColor || vibe.colorTag) } : undefined}
              >
                <p className={`text-2xl md:text-4xl font-black text-center leading-relaxed max-w-xl font-sans tracking-tight ${
                  (vibe.bgColor || vibe.colorTag) ? '' : 'text-white'
                }`} style={(vibe.bgColor || vibe.colorTag) ? { color: textOnColor(vibe.bgColor || vibe.colorTag) } : undefined}>
                  <TaggedText text={vibe.caption} />
                </p>
              </div>
            )}

            {/* Futuristic subtle grid overlay & scanline */}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[size:100%_4px,6px_100%] pointer-events-none opacity-20" />
            
            {/* Edge glowing accents */}
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-neon-blue/40 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-neon-purple/40 to-transparent" />

            {/* Toast Signal Container inside Frame */}
            <AnimatePresence>
              {toastMessage && (
                <motion.div 
                  initial={{ opacity: 0, y: -20, x: "-50%" }}
                  animate={{ opacity: 1, y: 0, x: "-50%" }}
                  exit={{ opacity: 0, y: -20, x: "-50%" }}
                  className="absolute top-6 left-1/2 z-30 bg-black/90 backdrop-blur-md px-4 py-2 flex items-center gap-2 rounded-full border border-white/20 select-none pointer-events-none"
                >
                  <span className="text-white text-xs font-bold tracking-wider">{toastMessage}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Tap Play/Pause overlay */}
            <AnimatePresence>
              {!isPlaying && (
                <motion.div
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 1.2, opacity: 0 }}
                  className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/60 backdrop-blur-md border border-white/10 flex items-center justify-center z-20 pointer-events-none shadow-lg shadow-black/40"
                >
                  <Play className="w-6 h-6 text-white fill-white ml-0.5" />
                </motion.div>
              )}
            </AnimatePresence>
            {/* Improvements round 2 (SET-I01): say why the video is waiting. */}
            {dataSaver && !isPlaying && vibe.videoSrc && <DataSaverBadge />}

            {/* Double-tap burst */}
            {burst && (
              <HeartBurst x={burst.x} y={burst.y} onDone={() => setBurst(null)} />
            )}
          </div>

          {/* Console Deck Control Bar (Playbar) — single compact row */}
          <div className="flex items-center bg-[#0F0F15] border border-white/10 rounded-2xl p-2.5 px-3.5 w-full select-none gap-2.5 transition-all duration-300 hover:shadow-[0_0_25px_rgba(176,38,255,0.2),_0_0_50px_rgba(0,240,255,0.1)] hover:border-neon-purple/30">

            {/* Play / pause, progress and sound only when there's something to
                play (a video or music) — photo/text Vibes used to show them too. */}
            {hasPlayback ? (<>
            {/* Play / Pause */}
            <button
              onClick={handleTogglePlayWithGesture}
              title={isPlaying ? 'Pause' : 'Play'}
              className="p-2 rounded-xl bg-white/5 hover:bg-neon-purple/20 text-white transition-all duration-300 active:scale-95 hover:scale-110 border border-white/5 hover:border-neon-purple/30 hover:shadow-[0_0_15px_rgba(176,38,255,0.4)] shrink-0 cursor-pointer animate-none"
            >
              {isPlaying ? <Pause className="w-4 h-4 text-neon-blue" /> : <Play className="w-4 h-4 text-neon-purple fill-neon-purple" />}
            </button>

            {/* Seeker Line */}
            <div role="button" tabIndex={0}
              onClick={handleSeek}
              className="flex-1 h-[2px] bg-white/10 rounded-full relative cursor-pointer group/seeker transition-all duration-300 hover:h-[4px]"
              title="Click to Seek Vibe Progress"
            >
              {/* Click hit box padding */}
              <div className="absolute inset-y-[-10px] inset-x-0 cursor-pointer" />

              <div className="absolute inset-0 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-neon-purple via-[#7B2cFF] to-neon-blue rounded-full transition-all duration-100 ease-out group-hover/seeker:shadow-[0_0_8px_var(--color-neon-blue)]"
                  style={{ width: `${progress}%` }}
                />
              </div>

              {/* Seeker knob on hover — gorgeous pulsing glow */}
              <div
                className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-neon-blue shadow-[0_0_12px_var(--color-neon-blue),_0_0_4px_var(--color-neon-blue)] opacity-0 scale-50 group-hover/seeker:opacity-100 group-hover/seeker:scale-100 transition-all duration-300 pointer-events-none"
                style={{ left: `calc(${progress}% - 5px)` }}
              />
            </div>

            {/* Audio Sound Toggle */}
            <button
              onClick={handleToggleMuteWithGesture}
              title={muted ? 'Unmute' : 'Mute'}
              className="p-2 rounded-xl bg-white/5 hover:bg-neon-blue/20 text-white transition-all duration-300 active:scale-95 hover:scale-110 border border-white/5 hover:border-neon-blue/30 hover:shadow-[0_0_15px_rgba(0,240,255,0.4)] shrink-0 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-white/40" /> : <Volume2 className="w-4 h-4 text-neon-blue" />}
            </button>
            </>) : <div className="flex-1" />}

            {/* Fullscreen Toggle */}
            <button
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 hover:text-white transition-all duration-300 active:scale-95 hover:scale-110 border border-white/5 hover:border-white/20 hover:shadow-[0_0_15px_rgba(255,255,255,0.25)] shrink-0 cursor-pointer"
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
          </div>

        </div>

        {/* RIGHT COLUMN: Cybernetic Telemetry & Interactive Console */}
        <div 
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="md:col-span-5 lg:col-span-4 flex flex-col h-full gap-3 overflow-hidden min-h-0 md:min-h-0"
        >
          
          {/* Main Interface Console Board */}
          <div className="flex-1 bg-[#0D0D14]/90 backdrop-blur-lg border border-white/10 rounded-3xl p-3.5 flex flex-col gap-3 overflow-hidden min-h-0 shadow-2xl shadow-neon-purple/5">
            
            {/* Creator Profile & Circular Telemetry Header */}
            <div className="flex items-center justify-between border-b border-white/5 pb-2.5 shrink-0">
              <div className="flex items-center gap-3">
                {/* Holographic Avatar with Live Telemetry Progress Circular Border */}
                <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
                  {/* SVG circular progress indicator */}
                  <svg className="absolute inset-0 w-full h-full -rotate-90 scale-[1.08] select-none pointer-events-none drop-shadow-[0_0_6px_rgba(0,240,255,0.3)]" viewBox="0 0 36 36">
                    <path
                      className="text-white/5"
                      strokeWidth="2.5"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      strokeWidth="2.5"
                      strokeDasharray="100, 100"
                      strokeLinecap="round"
                      stroke="url(#avatar-vibe-grad)"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <defs>
                      <linearGradient id="avatar-vibe-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={COLORS.primary.neonPurple} />
                        <stop offset="100%" stopColor={COLORS.primary.neonBlue} />
                      </linearGradient>
                    </defs>
                  </svg>
                  <img 
                    src={displayAvatar || null} 
                    alt={displayUser} 
                    onClick={handleProfileClick}
                    className="w-9 h-9 rounded-full object-cover shadow-inner cursor-pointer hover:scale-105 active:scale-95 transition-transform z-10 border border-black" 
                  />
                </div>

                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button type="button" 
                      onClick={handleProfileClick}
                      className="font-bold text-sm text-white hover:text-neon-blue cursor-pointer transition-colors leading-none"
                    >
                      {displayUser}
                    </button>
                    {vibe?.creatorTier && (<span className="text-[8px] text-neon-purple font-black border border-neon-purple/40 px-1.5 py-0.5 rounded-full uppercase tracking-widest bg-neon-purple/10 select-none">
                      {vibe?.creatorTier}
                    </span>)}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <button type="button" 
                      onClick={handleProfileClick}
                      className="text-[11px] text-white/40 hover:text-white cursor-pointer transition-colors leading-none"
                    >
                      {displayHandle}
                    </button>
                    {vibe?.createdAt ? <TimeAgo ms={vibe.createdAt} className="text-[11px] text-white/40 leading-none" /> : null}
                  </div>
                </div>
              </div>

              {isMe ? (
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete?.(vibe.id);
                  }}
                  className="text-[10px] font-black px-2.5 py-1.5 rounded-xl tracking-wider transition-all active:scale-95 border border-red-500/30 text-red-500 bg-red-500/10 hover:bg-red-500/20 shrink-0"
                  title="Delete Vibe"
                >
                  DELETE
                </button>
              ) : (
                <button 
                  onClick={handleFollowToggle}
                  className={`text-[10px] font-black px-2.5 py-1.5 rounded-xl tracking-widest transition-all active:scale-95 border shrink-0 ${
                    followStatus.following 
                      ? 'text-white/40 bg-white/5 border-white/10 hover:bg-white/10' 
                      : 'text-neon-blue bg-neon-blue/10 hover:bg-neon-blue/20 border-neon-blue/30 hover:shadow-[0_0_10px_rgba(0,240,255,0.2)]'
                  }`}
                >
                  {followStatus.following ? 'FOLLOWING' : 'FOLLOW'}
                </button>
              )}
            </div>

          {(vibe as any).resharedBy && (
            <div className="flex items-center gap-1.5 text-[11px] text-neon-blue font-bold bg-neon-blue/10 border border-neon-blue/25 px-2.5 py-1 rounded-lg w-fit select-none shrink-0">
              <Repeat className="w-3 h-3 text-neon-blue" />
              <span>{(vibe as any).resharedBy} reshared</span>
            </div>
          )}

          {/* Cyber Broadcast Deck — Merged caption, mood tags, chroma color tag, and audio metadata */}
          <div className="bg-black/30 border border-white/5 rounded-2xl p-2.5 flex flex-col gap-2 relative overflow-hidden select-text shrink-0">
            {/* HUD Status Header */}
            <div className="flex items-center justify-between text-[8px] font-mono text-white/55 tracking-widest uppercase select-none border-b border-white/5 pb-1">
              <span>About this Vibe</span>
              {vibe.mood && (
                <span className="flex items-center gap-1 text-neon-blue font-black">
                  <span>{MOODS.find(m => m.id === vibe.mood)?.emoji || '✨'}</span>
                  <span className="capitalize">{vibe.mood}</span>
                </span>
              )}
            </div>

            {/* Caption text — not for text Vibes: their words are already
                shown big on the left (they used to appear twice). */}
            {vibe.type !== 'text' && (
            <div className="text-xs leading-relaxed max-h-[52px] overflow-y-auto custom-scrollbar pr-0.5 font-sans">
              <Caption text={vibe.caption} />
            </div>
            )}

            {/* Tags and Live Audio Row */}
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-white/50 border-t border-white/5 pt-1.5 select-none shrink-0">
              {/* Hashtags & color tag */}
              <div className="flex items-center gap-1.5 overflow-hidden">
                {(vibe.colorTag || vibe.bgColor) && (
                  <span className="inline-flex items-center gap-1">
                    <span 
                      className="w-1.5 h-1.5 rounded-full border border-white/20 shrink-0" 
                      style={{ backgroundColor: vibe.colorTag || vibe.bgColor }} 
                    />
                    <span className="text-[8px] opacity-60">Colour</span>
                  </span>
                )}
                {(vibe.hashtags && vibe.hashtags.length ? vibe.hashtags : (String(vibe.caption || '').match(/#[\p{L}\p{M}\p{N}_]+/gu) || [])).slice(0, 3).map((tag, idx) => (
                  <button type="button"
                    key={idx}
                    className="text-neon-blue font-bold text-[8px] hover:underline cursor-pointer"
                    onClick={(e) => { e.stopPropagation(); { const to = hashtagPath(String(tag)); if (to) navigate(to); } }}
                  >
                    {String(tag).startsWith('#') ? tag : `#${tag}`}
                  </button>
                ))}
              </div>

              {/* Inline Interactive Audio Widget */}
              <div className="flex items-center gap-1 text-neon-purple bg-neon-purple/10 px-2 py-0.5 rounded-lg border border-neon-purple/20 max-w-[130px] truncate select-none shrink-0">
                <Music className="w-2.5 h-2.5 animate-pulse shrink-0" />
                <span className="text-[8px] font-bold truncate leading-none uppercase" title={vibe.audio}>
                  {vibe.audio?.split('·')[0] || 'Audio'}
                </span>
              </div>
            </div>
          </div>

          {/* Unified Cyber Dock — Social buttons + reaction stream in a single high-density bar */}
          {/* Low round 6 (VIB-B17): when the panel is narrow the buttons move
              to a second line instead of covering the reaction chips. */}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 bg-white/5 border border-white/10 rounded-2xl p-1.5 px-2.5 select-none shrink-0">
            {/* Left: Interactive Reaction Sparks */}
            <div className="relative flex-1 overflow-hidden min-w-[200px]">
              <ReactionRow
                initialReactions={reactions}
                activeReactionId={activeReactionId}
                onReact={handleReact}
                contentType="vibe"
                contentId={(vibe as any).serverVibeId || null}
                className="scale-[0.85] origin-left"
              />
            </div>

            {/* Cyber Divider */}
            <div className="h-5 w-[1px] bg-white/10 shrink-0" />

            {/* Right: Social quick actions */}
            <div className="flex items-center gap-1 shrink-0">
              {/* Pulse Action button */}
              <button 
                aria-label={activeReactionId ? 'Remove your reaction' : 'React'}
                aria-pressed={!!activeReactionId}
                onClick={toggleQuickPulse}
                className={`p-1.5 rounded-lg border flex items-center gap-1 transition-all duration-300 ${
                  liked 
                    ? 'bg-neon-purple/15 border-neon-purple text-neon-purple hover:bg-neon-purple/25 shadow-lg shadow-neon-purple/10' 
                    : 'bg-white/5 border-white/5 text-white/60 hover:border-white/10 hover:text-white hover:bg-white/10'
                }`}
                title={activeReactionId ? 'Remove your reaction' : 'React'}
              >
                <Zap className={`w-3.5 h-3.5 ${liked ? 'fill-neon-purple' : ''}`} />
                <span className="text-[10px] font-mono font-bold leading-none">{fmt(totalReactions)}</span>
              </button>

              {/* Bookmark (Save) Action button */}
              <button aria-label={saved ? 'Remove from Saved' : 'Save to Identity'}
                aria-pressed={saved}
                onClick={async () => {
                  if (saved) {
                    if (!(await unsavePost((vibe as any).serverVibeId || vibe.id))) return;
                    setToastMessage("Removed from saved vibes");
                  } else {
                    if (!(await savePost((vibe as any).serverVibeId || vibe.id, vibe))) return;
                    setToastMessage("Saved vibe to Identity");
                  }
                  setTimeout(() => setToastMessage(''), 2000);
                }}
                className={`p-1.5 rounded-lg border flex items-center gap-1 transition-all duration-300 ${
                  saved 
                    ? 'bg-neon-blue/15 border-neon-blue text-neon-blue hover:bg-neon-blue/25 shadow-lg shadow-neon-blue/10' 
                    : 'bg-white/5 border-white/5 text-white/60 hover:border-white/10 hover:text-white hover:bg-white/10'
                }`}
                title={saved ? 'Remove from Saved' : 'Save to Identity'}
              >
                <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-neon-blue' : ''}`} />
              </button>

              {/* Reshare Action button */}
              <button 
                onClick={handleReshare}
                aria-label={reshared ? 'Undo reshare' : 'Reshare'}
                aria-pressed={reshared}
                className={`p-1.5 rounded-lg border flex items-center gap-1 transition-all duration-300 ${
                  reshared 
                    ? 'bg-green-500/15 border-green-500/40 text-green-500' 
                    : 'bg-white/5 border-white/5 text-white/60 hover:border-white/10 hover:text-white hover:bg-white/10'
                }`}
                title={reshared ? 'Undo reshare' : 'Reshare'}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span className="text-[10px] font-mono font-bold leading-none">{fmt(resharesCount)}</span>
              </button>

              {/* External Share button */}
              <button aria-label="Share" 
                onClick={handleShare}
                className="p-1.5 rounded-lg bg-white/5 border border-white/5 text-white/60 hover:border-white/10 hover:text-white flex items-center transition-all duration-300"
                title="Share"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Direct Comments Console Feed */}
          <div className="flex-1 flex flex-col bg-black/40 rounded-2xl border border-white/5 p-3 overflow-hidden min-h-[140px] transition-all duration-300 hover:border-neon-purple/20 hover:shadow-[0_0_15px_rgba(176,38,255,0.05)]">
            <div className="text-[10px] font-mono text-white/40 mb-2 tracking-wider flex items-center justify-between border-b border-white/5 pb-1 select-none shrink-0">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-neon-purple animate-pulse" />
                <span>Comments</span>
              </span>
              <span>{fmt(commentCount)}</span>
            </div>

            <VibeCommentsListAndInput
              comments={commentsList}
              loadFailed={commentsLoadFailed}
              onRetry={() => setCommentsRetry(r => r + 1)}
              newComment={newComment}
              onNewCommentChange={setNewComment}
              onSubmit={(e) => { e.preventDefault(); handleAddComment(); }}
              variant="desktop"
            />
          </div>

        </div>

      </div>

      </div>

      )}
      {/* ────────────────── MOBILE LAYOUT (< md) ────────────────── */}
      {!isDesktopLayout && (
      <div className="flex md:hidden flex-col w-full h-full relative bg-[#040406] text-white overflow-hidden select-none">
        
        {/* Full-Screen Immersive Portrait Media Viewport */}
        <div role="button" tabIndex={0} 
          id={`vibe-container-mobile-${vibe.id}`}
          onClick={handleTapMedia} {...gestures}
          className="absolute inset-0 w-full h-full bg-black z-0 cursor-pointer"
        >
          {dataSaver && !isPlaying && vibe.videoSrc && (
            <>
              <div className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/60 border border-white/15 flex items-center justify-center z-20 pointer-events-none">
                <Play className="w-7 h-7 text-white fill-white ml-0.5" />
              </div>
              <DataSaverBadge />
            </>
          )}
          {vibe.videoSrc ? (
            <motion.video
              ref={videoRef}
              src={vibe.videoSrc || undefined}
              autoPlay={isActive && !dataSaver}
              preload={videoPreload}
              poster={vibe.thumbnail || undefined}
              muted={muted || !!vibe.audioUrl}
              playsInline
              className="w-full h-full object-cover"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onEnded={() => {
                onNext();
                if (videoRef.current) {
                  videoRef.current.currentTime = 0;
                  videoRef.current.play().catch(() => {});
                }
              }}
            />
          ) : vibe.thumbnail ? (
            <motion.img
              src={vibe.thumbnail}
              alt=""
              className="w-full h-full object-cover"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
              draggable={false}
            />
          ) : (
            <div 
              className={`w-full h-full flex flex-col items-center justify-center p-6 select-text ${
                !(vibe.bgColor || vibe.colorTag) ? 'bg-gradient-to-br from-[#1b0a2a] via-[#0D0D14] to-[#0d0010]' : ''
              }`}
              style={(vibe.bgColor || vibe.colorTag) ? { background: neonGradient(vibe.bgColor || vibe.colorTag) } : undefined}
            >
              <p className={`text-xl font-black text-center leading-relaxed max-w-md font-sans tracking-tight ${
                (vibe.bgColor || vibe.colorTag) ? '' : 'text-white'
              }`} style={(vibe.bgColor || vibe.colorTag) ? { color: textOnColor(vibe.bgColor || vibe.colorTag) } : undefined}>
                <TaggedText text={vibe.caption} />
              </p>
            </div>
          )}

          {/* Futuristic matrix scanning grid lines & scanline overlays */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.35)_50%),linear-gradient(90deg,rgba(176,38,255,0.03),rgba(0,240,255,0.01),rgba(176,38,255,0.03))] bg-[size:100%_4px,6px_100%] pointer-events-none opacity-25" />
          
          {/* Subtle vignette/shadow layers for absolute readability */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/75 pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-black/40 to-transparent pointer-events-none" />

          {/* Double-tap burst */}
          {burst && (
            <HeartBurst x={burst.x} y={burst.y} onDone={() => setBurst(null)} />
          )}
        </div>

        {/* HUD Top Bar Overlay */}
        <div className="absolute top-[86px] left-4 right-4 flex items-center justify-between z-10 pointer-events-none">
          {vibe.mood ? (
            <div className="bg-black/40 backdrop-blur-md border border-white/10 px-3 py-1 rounded-full flex items-center gap-1.5 select-none">
              <span className="text-[11px] font-bold text-white/85">{String(vibe.mood).charAt(0).toUpperCase() + String(vibe.mood).slice(1)}</span>
            </div>
          ) : <div />}
          
          <div className="flex items-center gap-2 pointer-events-auto">
            {/* Quick sound switch (only when there's sound to switch) */}
            {hasPlayback && (
            <button
              onClick={handleToggleMuteWithGesture}
              className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90"
              title={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-white/40" /> : <Volume2 className="w-3.5 h-3.5 text-neon-blue" />}
            </button>
            )}
            {/* Fullscreen switch */}
            <button aria-label="Fullscreen"
              onClick={handleToggleFullscreen}
              className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90"
              title="Fullscreen"
            >
              <Maximize className="w-3.5 h-3.5 text-white/80" />
            </button>
          </div>
        </div>

        {/* HUD Right Actions Column Overlay */}
        <div className="absolute right-3.5 bottom-[calc(var(--bottom-nav-h)+5rem)] flex flex-col items-center gap-4.5 z-10 select-none pointer-events-auto">
          {/* Creator Profile Avatar with Live telemetry ring */}
          <div className="relative w-12 h-12 flex items-center justify-center">
            {/* SVG circle progress around avatar */}
            <svg className="absolute inset-0 w-full h-full -rotate-90 scale-[1.08] select-none pointer-events-none drop-shadow-[0_0_6px_rgba(0,240,255,0.4)]" viewBox="0 0 36 36">
              <path
                className="text-white/5"
                strokeWidth="2.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                strokeWidth="2.5"
                strokeDasharray={`${vibe.vibeScore || 80}, 100`}
                strokeLinecap="round"
                stroke="url(#avatar-vibe-grad-mobile)"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <defs>
                <linearGradient id="avatar-vibe-grad-mobile" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={COLORS.primary.neonPurple} />
                  <stop offset="100%" stopColor={COLORS.primary.neonBlue} />
                </linearGradient>
              </defs>
            </svg>
            <img 
              src={displayAvatar || null} 
              alt={displayUser} 
              onClick={handleProfileClick}
              className="w-10 h-10 rounded-full object-cover shadow-inner border border-black z-10" 
            />
          </div>

          {/* Delete (your own Vibe) — phones had no way to delete before. */}
          {isMe && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete?.(vibe.id);
              }}
              className="flex flex-col items-center gap-1 active:scale-95"
              aria-label="Delete Vibe"
            >
              <div className="w-11 h-11 rounded-full bg-black/40 backdrop-blur-md border border-red-500/30 flex items-center justify-center text-red-400">
                <Trash2 className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-bold text-white/70 drop-shadow-md">Delete</span>
            </button>
          )}

          {/* Pulse / Like Button */}
          <button 
            onClick={toggleQuickPulse}
            onPointerDown={startReactionHold}
            onPointerUp={cancelReactionHold}
            onPointerLeave={cancelReactionHold}
            className="flex flex-col items-center gap-1 group active:scale-95"
          >
            <div className={`w-11 h-11 rounded-full flex items-center justify-center border transition-all ${
              liked 
                ? 'bg-neon-purple/25 border-neon-purple text-neon-purple shadow-[0_0_15px_rgba(176,38,255,0.4)]' 
                : 'bg-black/40 backdrop-blur-md border-white/10 text-white/80'
            }`}>
              <Zap className={`w-5 h-5 ${liked ? 'fill-neon-purple' : ''}`} />
            </div>
            <span className="text-[11px] font-semibold text-white drop-shadow-md">{totalReactions > 0 ? fmt(totalReactions) : 'React'}</span>
          </button>
          {/* Press-and-hold reaction picker (phones have no reaction row). */}
          {showHoldReactions && (
            <>
              <div className="fixed inset-0 z-[60]" onClick={() => setShowHoldReactions(false)} />
              {/* Medium round 5 (VIB-B01): kept inside the screen; scrolls sideways when narrow. */}
              <div className="fixed left-2 right-2 mx-auto w-fit max-w-[calc(100vw-24px)] overflow-x-auto z-[61] rounded-2xl bg-black/85 backdrop-blur-xl border border-white/10 p-2 shadow-2xl" style={{ top: '35%' }}>
                <ReactionRow
                  initialReactions={reactions}
                  activeReactionId={activeReactionId}
                  onReact={(id: string | null, obj?: any) => { handleReact(id, obj); setShowHoldReactions(false); }}
                  contentType="vibe"
                  contentId={(vibe as any).serverVibeId || null}
                />
              </div>
            </>
          )}

          {/* Comments Button — Toggles comment drawer */}
          <button 
            onClick={() => setShowComments(true)}
            aria-label={`Comments${commentCount > 0 ? `, ${commentCount}` : ''}`}
            className="flex flex-col items-center gap-1 active:scale-95"
          >
            <div className="w-11 h-11 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center text-white/80">
              <MessageCircle className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-semibold text-white drop-shadow-md">{commentCount > 0 ? fmt(commentCount) : 'Comment'}</span>
          </button>

          {/* Save / Bookmark Button */}
          <button 
            onClick={async () => {
              if (saved) {
                if (!(await unsavePost((vibe as any).serverVibeId || vibe.id))) return;
                setToastMessage("Removed from saved vibes");
              } else {
                if (!(await savePost((vibe as any).serverVibeId || vibe.id, vibe))) return;
                setToastMessage("Saved vibe to Identity");
              }
              setTimeout(() => setToastMessage(''), 2000);
            }}
            aria-label={saved ? 'Remove from Saved' : 'Save to Identity'}
            aria-pressed={saved}
            title={saved ? 'Remove from Saved' : 'Save to Identity'}
            className="flex flex-col items-center gap-1 active:scale-95"
          >
            <div className={`w-11 h-11 rounded-full flex items-center justify-center border transition-all ${
              saved 
                ? 'bg-neon-blue/25 border-neon-blue text-neon-blue shadow-[0_0_15px_rgba(0,240,255,0.4)]' 
                : 'bg-black/40 backdrop-blur-md border-white/10 text-white/80'
            }`}>
              <Bookmark className={`w-5 h-5 ${saved ? 'fill-neon-blue' : ''}`} />
            </div>
            <span className="text-[11px] font-semibold text-white drop-shadow-md">{saved ? 'Saved' : 'Save'}</span>
          </button>

          {/* Reshare / Repost Button */}
          <button 
            onClick={handleReshare}
            aria-label={reshared ? 'Undo reshare' : 'Reshare'}
            aria-pressed={reshared}
            className="flex flex-col items-center gap-1 active:scale-95"
          >
            <div className={`w-11 h-11 rounded-full flex items-center justify-center border transition-all ${
              reshared 
                ? 'bg-green-500/25 border-green-500 text-green-500 shadow-[0_0_15px_rgba(34,197,94,0.4)]' 
                : 'bg-black/40 backdrop-blur-md border-white/10 text-white/80'
            }`}>
              <Repeat className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-semibold text-white drop-shadow-md">{resharesCount > 0 ? fmt(resharesCount) : 'Repost'}</span>
          </button>

          {/* External Share Link Button */}
          <button 
            onClick={handleShare}
            aria-label="Share"
            className="flex flex-col items-center gap-1 active:scale-95"
            title="Share"
          >
            <div className="w-11 h-11 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center text-white/80">
              <Share2 className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-semibold text-white drop-shadow-md">Share</span>
          </button>
        </div>

        {/* HUD Bottom Content Overlays (Metadata, Captions, Music Ticker) */}
        <div className="absolute left-4 right-18 bottom-[calc(var(--bottom-nav-h)+1.5rem)] flex flex-col gap-2.5 z-10 pointer-events-none select-text">
          
          {(vibe as any).resharedBy && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-neon-blue drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
              <Repeat className="w-3 h-3" /> {(vibe as any).resharedBy} reshared
            </div>
          )}
          {/* User profile identifier row */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <button type="button" 
              onClick={handleProfileClick}
              className="font-black text-sm text-white hover:text-neon-blue cursor-pointer drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
            >
              {displayHandle}
            </button>
            {vibe?.createdAt ? <TimeAgo ms={vibe.createdAt} className="text-[12px] text-white/70 font-semibold drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]" /> : null}
            {vibe?.creatorTier && (<span className="text-[7.5px] text-neon-purple font-black border border-neon-purple/55 px-1.5 py-0.5 rounded-full uppercase tracking-wider bg-neon-purple/20 select-none">
              {vibe?.creatorTier}
            </span>)}

          </div>

          {/* Expandable Caption Overlay — not for text Vibes, whose words are
              already shown big in the middle (they used to appear twice). */}
          {vibe.type !== 'text' && (
          <div className="text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] text-xs leading-relaxed max-h-[76px] overflow-y-auto no-scrollbar pointer-events-auto">
            <Caption text={vibe.caption} />
          </div>
          )}

          {/* Hashtag List */}
          {vibe.hashtags && vibe.hashtags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 select-none pointer-events-auto">
              {vibe.hashtags.slice(0, 3).map((tag, idx) => (
                <button type="button" key={idx}
                  onClick={(e) => { e.stopPropagation(); { const to = hashtagPath(String(tag)); if (to) navigate(to); } }}
                  className="text-neon-blue font-mono font-extrabold text-[10px] bg-black/40 px-2 py-0.5 rounded-md border border-neon-blue/25 shadow-sm hover:underline">
                  {String(tag).startsWith('#') ? tag : `#${tag}`}
                </button>
              ))}
            </div>
          )}

          {/* Curated looping Music capsule */}
          <div className="flex items-center gap-1.5 text-neon-purple bg-neon-purple/15 border border-neon-purple/35 rounded-full px-3 py-1 w-fit select-none pointer-events-auto max-w-[200px] truncate">
            <Music className="w-3.5 h-3.5 animate-pulse shrink-0 text-neon-purple" />
            <span className="text-[11px] font-semibold tracking-tight truncate leading-none">
              {vibe.audio?.split('·')[0] || 'Original Audio'}
            </span>
          </div>
        </div>

        {/* Timeline bottom seeker line (only when there's something to play) */}
        <div role="button" tabIndex={0} className={`absolute bottom-0 left-0 right-0 h-1 bg-white/10 z-10 pointer-events-auto cursor-pointer ${hasPlayback ? '' : 'hidden'}`} onClick={handleSeek}>
          <div 
            className="h-full bg-gradient-to-r from-neon-purple via-[#7B2cFF] to-neon-blue transition-all duration-100 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Sliding Comments Panel for Mobile */}
        <AnimatePresence>
          {showComments && (
            <>
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.6 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/70 z-30 pointer-events-auto"
                onClick={() => setShowComments(false)}
              />
              {/* Slide-Up Cyber comments console sheet */}
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 26, stiffness: 220 }}
                className="sheet-panel w-full absolute bottom-0 left-0 right-0 h-[65%] bg-[#0A0A0F]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl p-4 flex flex-col z-40 pointer-events-auto shadow-[0_-15px_30px_rgba(0,0,0,0.8)]"
              >
                {/* Grab handle */}
                <div className="flex justify-center mb-1.5 shrink-0"><div className="w-10 h-1 rounded-full bg-white/20" /></div>

                {/* Stream Header info */}
                <div className="flex items-center justify-between border-b border-white/5 pb-2.5 mb-3.5 shrink-0 select-none">
                  <span className="font-mono text-xs text-neon-blue font-black tracking-widest flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-neon-purple animate-pulse" />
                    Comments · {fmt(commentCount)}
                  </span>
                  <button 
                    onClick={() => setShowComments(false)}
                    className="text-white/40 hover:text-white text-[10px] font-black border border-white/10 px-2.5 py-1 rounded-lg uppercase tracking-wide transition-all bg-white/5 active:scale-95"
                  >
                    CLOSE
                  </button>
                </div>

                <VibeCommentsListAndInput
                  comments={commentsList}
                  loadFailed={commentsLoadFailed}
                  onRetry={() => setCommentsRetry(r => r + 1)}
                  newComment={newComment}
                  onNewCommentChange={setNewComment}
                  onSubmit={(e) => { e.preventDefault(); handleAddComment(); }}
                  variant="mobile"
                />
              </motion.div>
            </>
          )}
        </AnimatePresence>

      </div>

      )}

      {/* Share sheet popup shared by both platforms */}
      <PulseSendSheet
        isOpen={showShareSheet}
        onClose={() => setShowShareSheet(false)}
        post={{
          id: vibe.id,
          // The server's id for this Vibe, so "Send in Connect" can share it
          // (without it every send stopped at "can't be sent yet").
          serverVibeId: (vibe as any).serverVibeId || (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(vibe.id) ? vibe.id : undefined),
          image: vibe.thumbnail || undefined,
          video: vibe.videoSrc || undefined,
          user: vibe.user,
          handle: vibe.handle,
          avatar: vibe.avatar,
          caption: vibe.caption || '',
          text: vibe.caption || '',
          audio: vibe.audio || '',
          music_title: vibe.audio || undefined,
          audioUrl: vibe.audioUrl || getPlayableAudioUrl(vibe) || undefined,
          music_start_ms: vibe.start_ms || undefined,
          music_duration_s: vibe.duration || undefined,
          backgroundTheme: vibe.bgColor || vibe.colorTag,
          type: vibe.type || undefined,
          mood: vibe.mood || ''
        }}
        currentUser={currentUser}
        isVibe={true}
        onShareComplete={(_type: string, _msg: string, ok?: boolean) => {
          // The sheet shows its own result message (sent, or couldn't send).
          handleShareComplete(ok !== false);
        }}
      />
      <VibeLongPressMenu
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        saved={saved}
        isOwn={isOwnVibeCard}
        canLink={!!menuServerId}
        onToggleSave={() => { void toggleSaveFromMenu(); }}
        onReshare={() => { void handleReshare({ stopPropagation() {}, preventDefault() {} } as any); }}
        onCopyLink={() => { void copyLinkFromMenu(); }}
        onReport={() => setReportOpen(true)}
        onNotInterested={() => { void notInterested(); }}
      />
      {menuServerId && (
        <ReportContentSheet isOpen={reportOpen} onClose={() => setReportOpen(false)} contentType="vibe" contentId={menuServerId} contentLabel="this Vibe" />
      )}
      {hiddenPending && (
        <div className="absolute inset-0 z-[60] bg-black/90 flex flex-col items-center justify-center gap-3 text-center px-6" data-testid="vibe-hidden-notice">
          <p className="text-white font-bold text-base">Got it. You'll see fewer Vibes like this.</p>
          <button type="button" onClick={() => { void undoNotInterested(); }} className="min-h-11 px-6 rounded-full bg-white/10 border border-white/20 text-white font-bold text-sm hover:bg-white/20">Undo</button>
        </div>
      )}
    </>
  );
}

// Improvements round 7 (VIB-I09): neon colours first, each shown as a gradient.
const POST_BG_COLORS = [
  ...NEON_SWATCHES,
  '#FFD166', '#FF6B6B', '#4ECDC4', '#A78BFA', '#F472B6',
  '#34D399', '#60A5FA', '#FBBF24', '#FB7185', '#5EEAD4',
];

// ─── Vibe Create Sheet ─────────────────────────────────────────
// Same shape as Pulse's composer (photo/video + caption + mood + music),
// but tailored to Vibes: exactly one media item (a Vibe IS the clip, not
// an optional attachment), or a text-only Vibe with solid color backgrounds,
// and posting drops it straight into the feed.
function VibeCreateSheet({ isOpen, onClose, currentUser, onPost }: {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  onPost: (vibe: VibePost) => void;
}) {
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<'image' | 'video' | null>(null);
  const [mediaLimitWarning, setMediaLimitWarning] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [videoTrimStart, setVideoTrimStart] = useState<number>(0);
  const [videoTrimDuration, setVideoTrimDuration] = useState<number>(30);
  const [mood, setMood] = useState<string>(getDefaultMood());
  // Which Language Room this Vibe belongs to (saved as creatorLanguage).
  const [vibeLanguage, setVibeLanguage] = useState<string>(() => getPreferredLanguage());
  const [music, setMusic] = useState<{ url: string; title: string; start_ms: number } | null>(null);
  const [useOriginalAudio, setUseOriginalAudio] = useState<boolean>(true);
  const [imageDuration, setImageDuration] = useState<number>(15);
  const [isReading, setIsReading] = useState(false);
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [showMusicPicker, setShowMusicPicker] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [bgColor, setBgColor] = useState<string | null>(null);
  const [postType, setPostType] = useState<'text' | 'image' | 'video'>('text');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  // Improvements round 7 (VIB-I09): a text Vibe you didn't post is kept on
  // this phone and comes back next time you open New Vibe.
  const draftOwner = String(useAuthStore.getState().user?.sub || currentUser?.username || '');
  const [draftRestored, setDraftRestored] = useState(false);
  useEffect(() => {
    if (!isOpen) return;
    const d = readTextVibeDraft(draftOwner);
    if (d) {
      setPostType('text');
      setCaption(d.text);
      setBgColor(d.bgColor && /^#[0-9A-Fa-f]{6}$/.test(d.bgColor) ? d.bgColor : null);
      setDraftRestored(true);
    } else {
      setDraftRestored(false);
    }
    // Start typing straight away.
    const t = setTimeout(() => textareaRef.current?.focus(), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  useEffect(() => {
    if (!isOpen || postType !== 'text') return;
    const t = setTimeout(() => saveTextVibeDraft(draftOwner, { text: caption, bgColor }), 400);
    return () => clearTimeout(t);
  }, [isOpen, postType, caption, bgColor, draftOwner]);
  const discardDraft = () => {
    clearTextVibeDraft(draftOwner);
    setCaption('');
    setBgColor(null);
    setDraftRestored(false);
    textareaRef.current?.focus();
  };

  const reset = () => {
    setCaption('');
    setMediaUrl(null);
    setMediaKind(null);
    setMediaLimitWarning(null);
    setVideoDuration(0);
    setVideoTrimStart(0);
    setVideoTrimDuration(30);
    setMood(getDefaultMood());
    setMusic(null);
    setUseOriginalAudio(true);
    setImageDuration(15);
    setIsReading(false);
    setShowMoodPicker(false);
    setShowMusicPicker(false);
    setShowColorPicker(false);
    setBgColor(null);
    setPostType('text');
  };

  const handleClose = () => { reset(); onClose(); };

  useEffect(() => {
    const video = previewVideoRef.current;
    if (!video || mediaKind !== 'video') return;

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
  }, [mediaUrl, mediaKind, videoTrimStart, videoTrimDuration]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    takeFile(file);
  };
  // A file handed over by another screen (e.g. an Awaaz Uchhal replay clip) when New Vibe opens.
  useEffect(() => {
    if (!isOpen) return;
    const handed = takePendingVibeFile();
    if (!handed) return;
    takeFile(handed.file);
    if (handed.caption) setCaption(handed.caption);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  function takeFile(file: File) {
    const kind = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : null;
    if (!kind) return;
    setIsReading(true);

    if (kind === 'video') {
      const videoElement = document.createElement('video');
      videoElement.preload = 'metadata';
      const fileUrl = URL.createObjectURL(file);
      videoElement.src = fileUrl;
      videoElement.onloadedmetadata = () => {
        URL.revokeObjectURL(fileUrl);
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

        const r = new FileReader();
        r.onload = () => {
          setMediaUrl(r.result as string);
          setMediaKind(kind);
          setPostType(kind);
          setBgColor(null);
          setIsReading(false);
        };
        r.readAsDataURL(file);
      };
      videoElement.onerror = () => {
        // Clean up videoElement right away
        videoElement.onloadedmetadata = null;
        videoElement.onerror = null;
        videoElement.src = '';
        try { videoElement.load(); } catch (e) {}

        setMediaLimitWarning(null);
        const r = new FileReader();
        r.onload = () => {
          setMediaUrl(r.result as string);
          setMediaKind(kind);
          setPostType(kind);
          setBgColor(null);
          setIsReading(false);
        };
        r.readAsDataURL(file);
      };
    } else {
      setMediaLimitWarning(null);
      const r = new FileReader();
      r.onload = async () => {
        let rawUrl = r.result as string;
        try {
          rawUrl = await compressImage(rawUrl);
        } catch (err) {
          console.error("Failed to compress image:", err);
        }
        setMediaUrl(rawUrl);
        setMediaKind(kind);
        setPostType(kind);
        setBgColor(null);
        setIsReading(false);
      };
      r.readAsDataURL(file);
    }
  }

  // Autosize the textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [caption, isOpen]);

  const insertHashtag = () => {
    const el = textareaRef.current;
    if (!el) { setCaption(t => (t ? t + ' #' : '#')); return; }
    const start = el.selectionStart ?? caption.length;
    const end = el.selectionEnd ?? caption.length;
    const needsSpaceBefore = start > 0 && !/\s/.test(caption[start - 1] ?? ' ');
    const insert = `${needsSpaceBefore ? ' ' : ''}#`;
    const next = caption.slice(0, start) + insert + caption.slice(end);
    setCaption(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + insert.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const canPost = postType === 'text' ? caption.trim().length > 0 : !!mediaUrl;

  const handlePost = async () => {
    if (!canPost) return;

    // Auto-moderation gate: scan any attached media before this Vibe is
    // ever saved or shown. If it's flagged, the post is blocked automatically
    // — no confirmation from the poster and no manual team review needed.
    if (mediaUrl && (postType === 'image' || postType === 'video')) {
      const result = await scanMedia(mediaUrl, postType);
      if (result.flagged) {
        useModerationLogStore.getState().logAutoBlock({
          surface: 'vibe',
          mediaKind: postType,
          score: result.score,
          categories: result.categories,
          source: result.source,
          userHandle: currentUser?.handle,
        });
        actionToast({ message: 'This Vibe breaks the adult-content rules, so it wasn\'t posted.', durationMs: 6000 });
        return;
      }
    }

    const id = `vibe_user_${Date.now()}`;
    const parsedHashtags = caption.match(/#[\p{L}\p{M}\p{N}_]+/gu) || [];
    const finalUseOriginal = postType === 'video' ? useOriginalAudio : false;
    // A song from "My Audio" only exists on this device until it's uploaded.
    let vibeMusic = music;
    if (!finalUseOriginal) {
      try {
        vibeMusic = await ensureUploadedMusic(music, 'vibe-media', id);
      } catch (err) {
        console.warn('Vibe music upload failed', err);
        window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: "Your song couldn't be uploaded, please try again." }));
        return;
      }
    }
    const newVibe: VibePost = {
      id,
      type: postType,
      user: currentUser?.displayName || currentUser?.username || 'You',
      handle: `@${currentUser?.username || 'you'}`,
      avatar: currentUser?.avatar || '',
      thumbnail: postType === 'image' ? mediaUrl! : '',
      caption,
      audio: finalUseOriginal ? 'Original Audio 🎤' : (vibeMusic?.title || 'Original Audio 🎤'),
      audioUrl: finalUseOriginal ? undefined : (vibeMusic?.url || undefined),
      duration: postType === 'image' ? imageDuration : (postType === 'text' ? 15 : (videoDuration > 0 ? Math.floor(videoTrimDuration) : undefined)),
      start_ms: finalUseOriginal ? undefined : (vibeMusic ? vibeMusic.start_ms : undefined),
      mood,
      createdAt: Date.now(),
      likes: 0,
      pulseCount: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      reactions: { pulse: 0, blaze: 0, vibe: 0, dead: 0 },
      // Low round 6 (VIB-B06): no made-up country or score.
      creatorCountry: '',
      creatorTier: 'RISING',
      vibeScore: 0,
      watchTimeScore: 0,
      rewatchRatio: 0,
      colorTag: postType === 'text' && bgColor ? bgColor : undefined,
      bgColor: postType === 'text' && bgColor ? bgColor : undefined,
      hashtags: parsedHashtags,
      isLiked: false,
      isSaved: false,
      authorLocalId: getLocalAccountId(currentUser),
      ...(postType === 'video' ? {
        videoSrc: videoDuration > 0 
          ? `${mediaUrl}#t=${videoTrimStart},${videoTrimStart + videoTrimDuration}` 
          : mediaUrl 
      } : {}),
    } as VibePost;

    // Real backend persistence for all three Vibe types (video, image and
    // text), so friends see them and they appear in Language Rooms. Media is
    // uploaded to S3 first (the composer holds it as a base64 data: URL).
    // Best-effort: a failure keeps the Vibe locally, as before.
    try {
      const uploadDataUrl = async (dataUrl: string, ext: string) => {
        if (!dataUrl.startsWith('data:')) return dataUrl;
        const blob = await fetch(dataUrl).then(r => r.blob());
        return (await uploadToS3(blob, 'vibe-media', id, `${id}.${ext}`)).url;
      };
      const musicForServer = !finalUseOriginal && vibeMusic?.url && /^https:\/\//.test(vibeMusic.url)
        ? { url: vibeMusic.url, title: vibeMusic.title || 'Music', ...(vibeMusic.start_ms ? { startMs: Math.round(vibeMusic.start_ms) } : {}), ...(newVibe.duration ? { durationS: Math.max(1, Math.min(600, Math.round(newVibe.duration))) } : {}) }
        : undefined;
      const common = {
        caption: caption || undefined,
        audioContext: newVibe.audio || undefined,
        ...(musicForServer ? { music: musicForServer } : {}),
        mood: mood || undefined,
        creatorLanguage: vibeLanguage,
      };
      let created: { id: string } | null = null;
      if (postType === 'video' && mediaUrl) {
        // Keep the trim you chose for everyone (the #t= part of the link).
        const uploaded = await uploadDataUrl(mediaUrl, 'mp4');
        const trim = videoDuration > 0 ? `#t=${videoTrimStart},${videoTrimStart + videoTrimDuration}` : '';
        created = await createVibeReal({ ...common, vibeType: 'video', videoUrl: uploaded + trim });
      } else if (postType === 'image' && mediaUrl) {
        const ext = (mediaUrl.match(/^data:image\/(\w+)/)?.[1] || 'jpg').replace('jpeg', 'jpg');
        const imageUrl = await uploadDataUrl(mediaUrl, ext);
        newVibe.thumbnail = imageUrl;
        created = await createVibeReal({ ...common, vibeType: 'image', imageUrl });
      } else if (postType === 'text' && caption.trim()) {
        created = await createVibeReal({ ...common, vibeType: 'text', bgColor: bgColor || undefined });
      }
      if (created) {
        // The device copy uses the SERVER's id, so the feed sees one Vibe,
        // not two (it used to keep a temporary id, and your own device
        // showed every new Vibe twice).
        (newVibe as any).serverVibeId = created.id;
        newVibe.id = created.id;
        setPreferredLanguage(vibeLanguage);
      }
    } catch (apiErr: any) {
      // Don't pretend it's posted: a Vibe only exists for others once the
      // server has it. Keep the composer open so nothing is lost.
      console.warn('Saving the Vibe to the server failed.', apiErr);
      // Low round 6 (VIB-B09): a plain message, not the browser's raw error.
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `${friendlyError(apiErr, "Couldn't post your Vibe.")} Your Vibe is still here, so try again.` }));
      return;
    }

    try {
      // Low round 6 (VIB-B06): the server has it now, so no extra copy is
      // kept on this device (it used to be merged into the feeds too).
      onPost(newVibe);
      clearTextVibeDraft(draftOwner);
      reset();
      onClose();
    } catch (e) {
      console.error("Failed to save vibe post to IndexedDB:", e);
      retryToast("Couldn't post your Vibe.", () => { void handlePost(); });
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-[80] backdrop-blur-sm"
            onClick={handleClose}
          />
          <motion.div
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="sheet-panel w-full fixed bottom-0 left-0 right-0 z-[90] bg-[#0d0010] rounded-t-3xl border-t border-white/10 max-h-[90vh] flex flex-col"
          >
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/8">
              <button onClick={handleClose} className="text-white/50 text-sm">Cancel</button>
              <span className="text-white font-bold text-base">New Vibe</span>
              <button
                onClick={handlePost}
                disabled={!canPost}
                className={`text-sm font-bold px-4 py-1.5 rounded-full transition-all ${canPost ? 'bg-gradient-to-r from-neon-purple to-neon-blue text-white shadow-md' : 'bg-white/10 text-white/55'}`}
              >
                Post
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-5 no-scrollbar">
              {/* User row */}
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full overflow-hidden border border-white/10 shrink-0">
                  <img src={currentUser?.avatar || DEFAULT_AVATAR || null} alt="" className="w-full h-full object-cover" />
                </div>
                <span className="text-white font-semibold text-sm">{currentUser?.username || 'You'}</span>
              </div>

              {/* Segmented Post Type Selector (similar to Pulse style) */}
              <div className="flex bg-white/5 p-1 rounded-2xl border border-white/5">
                {(['text', 'image', 'video'] as const).map(type => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      setPostType(type);
                      if (type === 'text') {
                        setMediaUrl(null);
                        setMediaKind(null);
                      } else {
                        setBgColor(null);
                        if (mediaKind !== type) {
                          setMediaUrl(null);
                          setMediaKind(null);
                        }
                      }
                    }}
                    className={`flex-1 py-2.5 text-xs font-bold rounded-xl capitalize transition-all duration-200 flex items-center justify-center gap-1.5 ${
                      postType === type 
                        ? 'bg-gradient-to-r from-neon-purple to-neon-blue text-white shadow-lg' 
                        : 'text-white/60 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {type === 'text' && <span className="text-sm font-sans leading-none">Aa</span>}
                    {type === 'image' && <ImageIcon className="w-3.5 h-3.5" />}
                    {type === 'video' && <Video className="w-3.5 h-3.5" />}
                    {type}
                  </button>
                ))}
              </div>

              {/* Text Area (with Color Tag / Transparent support) */}
              <div className="flex flex-col gap-1.5">
                <label className="text-white/40 text-[10px] uppercase tracking-wider font-bold">
                  {postType === 'text' ? 'Vibe Text' : 'Caption'}
                </label>
                {draftRestored && postType === 'text' && caption.trim() && (
                  <div className="flex items-center justify-between text-xs text-white/60" data-testid="vibe-draft-restored">
                    <span>Your unposted text is back.</span>
                    <button type="button" onClick={discardDraft} className="min-h-11 px-2 font-semibold text-red-400 hover:underline">Discard</button>
                  </div>
                )}
                {postType === 'text' && bgColor ? (
                  <div className="rounded-2xl p-5 min-h-[120px] flex items-center justify-center transition-all" style={{ background: neonGradient(bgColor) }}>
                    <textarea
                      ref={textareaRef}
                      autoFocus
                      value={caption}
                      onChange={e => setCaption(e.target.value)}
                      placeholder="Type your vibe text..."
                      rows={3}
                      style={{ color: textOnColor(bgColor) }}
                      className={`w-full bg-transparent text-xl font-black text-center leading-relaxed resize-none outline-none min-h-[60px] ${textOnColor(bgColor) === '#FFFFFF' ? 'placeholder-white/50' : 'placeholder-black/40'}`}
                    />
                  </div>
                ) : (
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
                    <textarea
                      ref={textareaRef}
                      autoFocus={postType === 'text'}
                      value={caption}
                      onChange={e => setCaption(e.target.value)}
                      placeholder={postType === 'text' ? "What's on your mind?" : "Write a caption for your Vibe..."}
                      rows={postType === 'text' ? 3 : 2}
                      className="w-full bg-transparent text-white text-[15px] leading-relaxed placeholder-white/25 resize-none outline-none min-h-[40px]"
                    />
                  </div>
                )}
              </div>

              {/* Post Type Specific Fields: Media Upload and Color Tag Swatches */}
              {postType === 'text' ? (
                /* Color Swatch Field */
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label className="text-white/40 text-[10px] uppercase tracking-wider font-bold">Color tag theme</label>
                    {bgColor && (
                      <button
                        type="button"
                        onClick={() => setBgColor(null)}
                        className="text-[10px] text-red-400 font-bold hover:underline"
                      >
                        Default Transparent
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1.5">
                    <button aria-label="Close"
                      type="button"
                      onClick={() => setBgColor(null)}
                      className={`w-9 h-9 aspect-square rounded-full border-2 shrink-0 flex items-center justify-center transition-all ${
                        !bgColor ? 'border-white scale-110 bg-white/10' : 'border-white/10 hover:border-white/30 bg-transparent'
                      }`}
                    >
                      <X className="w-3.5 h-3.5 text-white/70" />
                    </button>
                    {POST_BG_COLORS.map(c => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Background colour ${c}`}
                        aria-pressed={bgColor === c}
                        onClick={() => setBgColor(c)}
                        className={`w-11 h-11 aspect-square rounded-full border-2 shrink-0 transition-all ${
                          bgColor === c ? 'border-white scale-110 shadow-[0_0_14px_rgba(255,255,255,0.35)]' : 'border-transparent hover:scale-105'
                        }`}
                        style={{ background: neonGradient(c) }}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                /* Media Upload Dropper */
                <div className="flex flex-col gap-1.5">
                  <label className="text-white/40 text-[10px] uppercase tracking-wider font-bold">Vibe Media Content</label>
                  {mediaUrl ? (
                    <div className="flex flex-col gap-2">
                      <div className="relative w-full aspect-[16/10] max-h-[30vh] rounded-2xl overflow-hidden bg-black border border-white/10 shadow-inner">
                        {mediaKind === 'video' ? (
                          <video ref={previewVideoRef} src={mediaUrl || null} className="w-full h-full object-cover" controls muted={!useOriginalAudio} />
                        ) : (
                          <img src={mediaUrl || null} alt="" className="w-full h-full object-cover" />
                        )}
                        <button aria-label="Close"
                          type="button"
                          onClick={() => { setMediaUrl(null); setMediaKind(null); setMediaLimitWarning(null); }}
                          className="absolute top-2.5 right-2.5 w-7 h-7 bg-black/70 hover:bg-red-600/90 rounded-full flex items-center justify-center transition-colors"
                        >
                          <X className="w-4 h-4 text-white" />
                        </button>
                      </div>
                      {mediaLimitWarning && (
                        <div className="p-2.5 rounded-xl bg-neon-purple/10 border border-neon-purple/25 flex items-center gap-2 text-xs text-white/90">
                          <Zap className="w-4 h-4 shrink-0 text-neon-purple" aria-hidden="true" />
                          <span className="font-medium">{mediaLimitWarning}</span>
                        </div>
                      )}

                      {/* Video Trimmer widget for Vibes */}
                      {mediaKind === 'video' && videoDuration > 0 && (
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
                                    className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-all ${videoTrimDuration === d ? 'bg-neon-purple text-white' : 'text-white/40 hover:text-white'}`}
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
                  ) : isReading ? (
                    <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-white/10 bg-white/5 py-12 text-white/50 text-xs">
                      <RefreshCw className="w-5 h-5 animate-spin text-neon-purple" /> Adding media asset…
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (fileInputRef.current) {
                          fileInputRef.current.accept = postType === 'image' ? 'image/*' : 'video/*';
                          fileInputRef.current.click();
                        }
                      }}
                      className="w-full aspect-[16/10] rounded-2xl border-2 border-dashed border-white/10 bg-white/5 hover:bg-white/10 hover:border-neon-purple/40 flex flex-col items-center justify-center gap-2 transition-all group py-8"
                    >
                      <div className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-white/40 group-hover:scale-110 group-hover:bg-neon-purple/10 group-hover:text-neon-purple transition-all">
                        {postType === 'image' ? <ImageIcon className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                      </div>
                      <div className="text-center">
                        <p className="text-white text-xs font-semibold">Click to select high-quality Vibe {postType}</p>
                        <p className="text-white/40 text-[10px] mt-0.5">Supports standard format images and clips</p>
                      </div>
                    </button>
                  )}
                </div>
              )}

              {/* Hashtag Quick Insertion Fields */}
              <div className="flex flex-col gap-2">
                <label className="text-white/40 text-[10px] uppercase tracking-wider font-bold">Quick Hashtags</label>
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {['#vibes', '#chill', '#aesthetic', '#mood', '#nightlife', '#groove', '#slay', '#blaze', '#trends'].map(tag => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        if (!caption.includes(tag)) {
                          setCaption(prev => {
                            const trimmed = prev.trim();
                            return trimmed ? `${trimmed} ${tag}` : tag;
                          });
                        }
                      }}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-neon-blue border border-white/5 hover:border-neon-blue/20 transition-all text-[11px] font-mono font-medium"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mood Selection Form Field */}
              <div className="flex flex-col gap-2">
                <label className="text-white/40 text-[10px] uppercase tracking-wider font-bold">Vibe Mood</label>
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {MOODS.map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMood(m.id)}
                      className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                        mood === m.id
                          ? 'border-neon-purple bg-neon-purple/15 text-white shadow-[0_0_10px_rgba(176,38,255,0.15)]'
                          : 'border-white/5 bg-white/5 text-white/50 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="text-base leading-none">{m.emoji}</span>
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Language (decides which Language Room shows this Vibe) */}
              <div className="flex flex-col gap-2">
                <label htmlFor="vibe-language" className="text-white/40 text-[10px] uppercase tracking-wider font-bold">Language</label>
                <select
                  id="vibe-language"
                  value={vibeLanguage}
                  onChange={(e) => setVibeLanguage(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-neon-purple"
                >
                  <optgroup label="Indian languages">
                    {LANGUAGE_ROOMS.filter(l => l.group === 'india').map(l => (
                      <option key={l.code} value={l.code} className="bg-[#14101c]">{l.name} · {l.nativeName}</option>
                    ))}
                  </optgroup>
                  <optgroup label="World languages">
                    {LANGUAGE_ROOMS.filter(l => l.group === 'world').map(l => (
                      <option key={l.code} value={l.code} className="bg-[#14101c]">{l.name} · {l.nativeName}</option>
                    ))}
                  </optgroup>
                </select>
              </div>

              {/* Selected Music Display */}
              {music && (
                <div className="flex flex-col gap-2 p-3.5 rounded-2xl bg-neon-blue/5 border border-neon-blue/15">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <Music className="w-4 h-4 text-neon-blue shrink-0 animate-pulse" />
                      <div className="text-left overflow-hidden">
                        <p className="text-neon-blue text-xs font-bold truncate">{music.title}</p>
                        <p className="text-white/40 text-[10px] truncate">Loop starting from {(music.start_ms / 1000).toFixed(0)}s</p>
                      </div>
                    </div>
                    <button aria-label="Close"
                      type="button"
                      onClick={() => { setMusic(null); setUseOriginalAudio(true); }}
                      className="p-1 text-white/40 hover:text-red-400 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {postType === 'video' && (
                    <div className="flex items-center gap-2 mt-1 border-t border-white/5 pt-2">
                      <button
                        type="button"
                        onClick={() => setUseOriginalAudio(!useOriginalAudio)}
                        className={`text-[10px] font-bold px-2 py-1 rounded transition-colors ${useOriginalAudio ? 'bg-neon-blue/20 text-neon-blue' : 'bg-white/5 text-white/60 hover:bg-white/10'}`}
                      >
                        {useOriginalAudio
                          ? <span className="inline-flex items-center gap-1"><Volume2 className="w-3 h-3" aria-hidden="true" />Playing Original Audio</span>
                          : <span className="inline-flex items-center gap-1"><VolumeX className="w-3 h-3" aria-hidden="true" />Muted Video (Using Custom Music)</span>}
                      </button>
                      <span className="text-[10px] text-white/55">Click to toggle</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Attach bar — featuring quick picker entries */}
            <div className="flex items-center gap-1.5 px-4 py-3 border-t border-white/8 overflow-x-auto no-scrollbar">
              <button
                onClick={insertHashtag}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 text-white/60 hover:bg-white/10 hover:text-white transition-colors text-xs font-semibold shrink-0"
              >
                <Hash className="w-4 h-4" /> Add #
              </button>
              <button
                onClick={() => setShowMoodPicker(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 text-white/60 hover:bg-white/10 hover:text-white transition-colors text-xs font-semibold shrink-0"
              >
                <span className="text-sm leading-none">{MOODS.find(m => m.id === mood)?.emoji}</span> Mood picker
              </button>
              <button
                onClick={() => setShowMusicPicker(true)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-colors text-xs font-semibold shrink-0 ${music ? 'text-neon-blue bg-neon-blue/10' : 'bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'}`}
              >
                <Music className="w-4 h-4" /> Pick Music
              </button>
            </div>
            {/* Improvements round 7 (VIB-I09): Post where your thumb is on a phone. */}
            <div className="md:hidden px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-white/8 bg-[#0d0010]">
              <button
                type="button"
                onClick={handlePost}
                disabled={!canPost}
                data-testid="vibe-post-bottom"
                className={`w-full min-h-12 rounded-full text-base font-bold transition-all ${canPost ? 'bg-gradient-to-r from-neon-purple to-neon-blue text-white shadow-[0_0_18px_rgba(176,38,255,0.45)] active:scale-[0.98]' : 'bg-white/10 text-white/55'}`}
              >
                Post Vibe
              </button>
            </div>
          </motion.div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={handleFileChange}
          />

          {/* Color picker sheet popover */}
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
                        type="button"
                        aria-label={`Background colour ${c}`}
                        aria-pressed={bgColor === c}
                        onClick={() => { setBgColor(c); setShowColorPicker(false); }}
                        className={`aspect-square rounded-full border-2 transition-all ${bgColor === c ? 'border-white scale-110' : 'border-transparent'}`}
                        style={{ background: neonGradient(c) }}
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

          {/* Mood picker sheet popover */}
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
                  <h3 className="text-white font-bold text-base mb-4">Pick a mood</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {MOODS.map(m => (
                      <button
                        key={m.id}
                        onClick={() => { setMood(m.id); setShowMoodPicker(false); }}
                        className={`flex flex-col items-center gap-1.5 py-4 rounded-2xl border transition-colors ${mood === m.id ? 'border-neon-purple bg-neon-purple/15' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                      >
                        <span className="text-2xl">{m.emoji}</span>
                        <span className="text-xs font-semibold text-white/80">{m.label}</span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>

          <MusicPicker
            isOpen={showMusicPicker}
            onClose={() => setShowMusicPicker(false)}
            onSelect={(m) => {
              setMusic(m);
              setUseOriginalAudio(false);
              if (m?.duration_s) {
                setImageDuration(m.duration_s);
              }
              setShowMusicPicker(false);
            }}
            currentMusic={music ? { ...music, duration_s: imageDuration } : null}
            context="Vibe"
          />
        </>
      )}
    </AnimatePresence>
  );
}

// ─── Main Vibes Screen ────────────────────────────────────────
export default function VibesScreen() {
  const navigate = useNavigate();
  // Improvement round 3 (VIB-I08): a shared Vibe that's gone or private gets its own card.
  const [unavailableVibeId, setUnavailableVibeId] = useState<string | null>(null);
  useEffect(() => {
    const on = (e: Event) => setUnavailableVibeId(String((e as CustomEvent).detail || '') || 'unknown');
    window.addEventListener('skrim_vibe_unavailable', on);
    return () => window.removeEventListener('skrim_vibe_unavailable', on);
  }, []);
  const closeUnavailable = () => {
    setUnavailableVibeId(null);
    const qs = new URLSearchParams(window.location.search);
    if (qs.has('id') || qs.has('v')) { qs.delete('id'); qs.delete('v'); navigate({ search: qs.toString() ? `?${qs}` : '' }, { replace: true }); }
  };
  const unavailableCard = unavailableVibeId ? (
    <div role="dialog" aria-modal="true" aria-labelledby="vibe-gone-title" className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center px-6">
      <div className="w-full max-w-sm rounded-3xl bg-[#0F0F17] border border-white/10 p-6 text-center">
        <div className="mb-3 flex justify-center" aria-hidden="true"><Clapperboard className="w-10 h-10 text-white/60" /></div>
        <h2 id="vibe-gone-title" className="text-white font-bold text-lg mb-1">This Vibe was removed or is private</h2>
        <p className="text-white/60 text-sm mb-5">The person who posted it may have deleted it, or only some people can see it.</p>
        <div className="flex flex-col gap-2">
          <button onClick={closeUnavailable} className="min-h-11 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold text-sm">Open Vibes</button>
          <button onClick={() => { setUnavailableVibeId(null); navigate(-1); }} className="min-h-11 rounded-2xl bg-white/10 text-white/85 font-semibold text-sm">Go back</button>
        </div>
      </div>
    </div>
  ) : null;
  const currentUser = useCurrentUser();
  const [vibes, setVibes]           = useState<VibePost[]>([]);
  // Improvements round 7 (VIB-I10): "Not interested" takes the Vibe out of the feed.
  useEffect(() => {
    const on = (e: Event) => {
      const id = String((e as CustomEvent).detail || '');
      if (id) setVibes(prev => prev.filter(v => v.id !== id));
    };
    window.addEventListener('skrim_vibe_not_interested', on);
    return () => window.removeEventListener('skrim_vibe_not_interested', on);
  }, []);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [muted, setMuted]           = useState(false);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeFilter, setActiveFilter] = useState('foryou');
  // Real "Following" tab — distinct, honest empty state for "follows
  // nobody yet" vs. "follows people but they haven't posted" (see the
  // initial-load effect below, which is the only place this is set).
  const [followsNobody, setFollowsNobody] = useState(false);
  const [mood] = useState(() => localStorage.getItem('skrimchat_mood') || getDefaultMood());
  // Creator round 2: /vibes?create=1 (from Promote's "post first" step)
  // opens the Vibe creator straight away; the param is then removed so a
  // reload doesn't reopen it.
  const [isCreateOpen, setIsCreateOpen] = useState(() => {
    const qs = new URLSearchParams(window.location.search);
    if (qs.get('create') !== '1') return false;
    qs.delete('create');
    const rest = qs.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : ''));
    return true;
  });
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filter → seed offset so each tab produces different content
  // Real data: every tab pages the same real vibes from offset 0. (These
  // used to be large per-tab seeds that only made sense for the synthetic
  // generator; with real content they skipped past every real vibe.)
  const filterSeedOffset: Record<string, number> = {
    foryou: 0, following: 0, trending: 0, new: 0, orbit: 0, myvibes: 0,
  };

  const containerRef = useRef<HTMLDivElement>(null);
  const isProgrammaticScroll = useRef(false);
  const programmaticScrollTimeout = useRef<any>(null);

  // Session-only user vibes uploaded in the current session so that they get immediate
  // visual feedback in the For You feed without permanently dominating index 0 on future reloads.
  const [sessionUserVibes, setSessionUserVibes] = useState<VibePost[]>([]);
  const sessionUserVibesRef = useRef<VibePost[]>([]);
  sessionUserVibesRef.current = sessionUserVibes;

  // Persistent user-uploaded vibes (ALL locally-stored vibes on this device,
  // across every account that has ever posted from it — kept unfiltered
  // here since other tabs (foryou/new/etc.) intentionally mix in every
  // local vibe as part of the synthesized feed, same as before this fix).
  const [userVibes, setUserVibes] = useState<VibePost[]>([]);

  // "My Vibes" must only ever show vibes authored by the CURRENTLY logged-in
  // account on this device — vibes saved before `authorLocalId` existed
  // (legacy records) are deliberately excluded rather than shown to
  // everyone, since there's no way to verify who actually authored them.
  const myLocalAccountId = getLocalAccountId(currentUser);
  const myVibesOnly = React.useMemo(
    () => userVibes.filter(v => v.authorLocalId === myLocalAccountId),
    [userVibes, myLocalAccountId]
  );

  useEffect(() => {
    const loadIndexedDBVibes = async () => {
      try {
        const parsed = await getAllRecords('vibes');
        let deletedVibeIds: string[] = [];
        try {
          deletedVibeIds = JSON.parse(localStorage.getItem('skrimchat_deleted_vibe_ids') || '[]');
        } catch (e) {}
        const filtered = Array.isArray(parsed) ? parsed : [];
        const result = filtered.filter((v: any) => v && v.id && !deletedVibeIds.includes(v.id));
        result.sort((a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0));
        setUserVibes(result);
      } catch (e) {
        console.error("Failed to load custom vibes from IndexedDB:", e);
      }
    };
    loadIndexedDBVibes();

    const handleUpdateEvent = () => {
      loadIndexedDBVibes();
      try {
        const deletedVibeIds = JSON.parse(localStorage.getItem('skrimchat_deleted_vibe_ids') || '[]');
        setSessionUserVibes(prev => prev.filter(v => v && v.id && !deletedVibeIds.includes(v.id)));
        setVibes(prev => prev.filter(v => v && v.id && !deletedVibeIds.includes(v.id)));
      } catch (e) {
        console.error("Failed to sync deleted vibes:", e);
      }
    };
    window.addEventListener('skrimchat_user_vibes_updated', handleUpdateEvent);
    return () => {
      window.removeEventListener('skrimchat_user_vibes_updated', handleUpdateEvent);
    };
  }, []);

  const [toastMessage, setToastMessage] = useState('');

  // Improvement round 3 (VIB-I01): no "are you sure" box. The Vibe hides at
  // once and is only deleted after 5 seconds, so Undo really brings it back.
  const handleDeleteVibe = useCallback((vibeId: string) => {
    const index = vibes.findIndex(v => v.id === vibeId);
    const target = index >= 0 ? (vibes[index] as any) : null;
    if (!target) return;
    const sessionCopy = sessionUserVibesRef.current.find(v => v.id === vibeId) || null;
    delayedAction({
      message: 'Vibe deleted',
      failMessage: "Couldn't delete the Vibe.",
      hide: () => {
        setSessionUserVibes(prev => prev.filter(v => v.id !== vibeId));
        setVibes(prev => prev.filter(v => v.id !== vibeId));
        setCurrentIdx(prev => (prev >= vibes.length - 1 ? Math.max(0, vibes.length - 2) : prev));
      },
      restore: () => {
        setVibes(prev => {
          if (prev.some(v => v.id === vibeId)) return prev;
          const next = [...prev];
          next.splice(Math.min(index, next.length), 0, target);
          return next;
        });
        if (sessionCopy) setSessionUserVibes(prev => (prev.some(v => v.id === vibeId) ? prev : [sessionCopy, ...prev]));
      },
      commit: async () => {
        // Only a Vibe the server has needs the server delete; a failure
        // throws, so delayedAction puts the Vibe back and offers Retry.
        if (target.serverVibeId) await deleteVibeReal(target.serverVibeId);
        try {
          const deletedVibeIds = JSON.parse(localStorage.getItem('skrimchat_deleted_vibe_ids') || '[]');
          if (!deletedVibeIds.includes(vibeId)) {
            deletedVibeIds.push(vibeId);
            localStorage.setItem('skrimchat_deleted_vibe_ids', JSON.stringify(deletedVibeIds));
          }
        } catch (e) {
          localStorage.setItem('skrimchat_deleted_vibe_ids', JSON.stringify([vibeId]));
        }
        try {
          await deleteRecord('vibes', vibeId);
          const parsed = await getAllRecords('vibes');
          let deletedVibeIds: string[] = [];
          try {
            deletedVibeIds = JSON.parse(localStorage.getItem('skrimchat_deleted_vibe_ids') || '[]');
          } catch (e) {}
          const filtered = Array.isArray(parsed) ? parsed : [];
          const result = filtered.filter((v: any) => v && v.id && !deletedVibeIds.includes(v.id));
          result.sort((a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0));
          setUserVibes(result);
        } catch (e) {
          console.error("Failed to delete vibe from IndexedDB:", e);
        }
        window.dispatchEvent(new Event('skrimchat_user_vibes_updated'));
      },
    });
  }, [vibes]);

  // Randomized offset on mount so returning always shows new/different vibes
  const [refreshOffsets, setRefreshOffsets] = useState<Record<string, number>>(() => {
    return {
      foryou: Math.floor(Math.random() * 50) * 10,
      following: Math.floor(Math.random() * 50) * 10,
      trending: Math.floor(Math.random() * 50) * 10,
      new: Math.floor(Math.random() * 50) * 10,
      orbit: Math.floor(Math.random() * 50) * 10,
    };
  });

  // Real "Following" tab content — no synthetic/mock interleave at all,
  // unlike every other filter tab here. Followed-nobody is resolved once
  // per fetch and surfaces as `followsNobody` for a distinct empty state,
  // not just "zero results this offset".
  // Orbit: your city from your profile (null = not set yet).
  const [orbitCity, setOrbitCity] = useState<string | null | undefined>(undefined);
  // Improvements round 7 (VIB-I06): Trending had nothing, so the newest
  // Vibes from the last 7 days are showing instead.
  const [trendingFallback, setTrendingFallback] = useState(false);
  const [locating, setLocating] = useState(false);
  // Improvements round 7 (VIB-I06): one tap fills in your city for Orbit.
  const useMyLocationForOrbit = async () => {
    if (locating) return;
    setLocating(true);
    try {
      const r = await detectArea({ force: true });
      if (r.ok === false) { flashToast(r.message || "Couldn't find your location."); return; }
      const loc = locationFromArea(r.area);
      if (!loc) { flashToast("Couldn't work out your city from your location."); return; }
      // Only fill an empty city, never overwrite one you typed.
      const me = await getMyProfile().catch(() => null);
      if (me && (me.location || '').trim()) {
        flashToast(`Your city is already set to ${(me.location || '').split(',')[0].trim()}.`);
      } else {
        await updateMyProfile({ location: loc });
        flashToast(`City set to ${loc.split(',')[0]}. You can change it in Edit profile.`);
      }
      setVibes([]);
      setLoading(true);
      setRefreshOffsets(prev => ({ ...prev, orbit: (prev.orbit || 0) + 1 }));
    } catch (err) {
      flashToast(friendlyError(err, "Couldn't save your city. Try again."));
    } finally {
      setLocating(false);
    }
  };

  const followingCacheRef = useRef<{ userId: string; ids: string[]; at: number } | null>(null);
  const fetchRealFollowingVibes = useCallback(async (offset: number, count: number): Promise<VibePost[]> => {
    const myUserId = resolveMyUserId();
    let followingIds: string[] = [];
    // Low round 6 (VIB-B11): the list of people you follow is asked for
    // once a minute at most, and shared by the first page and the next ones.
    const cached = followingCacheRef.current;
    if (cached && cached.userId === myUserId && Date.now() - cached.at < 60_000) {
      followingIds = cached.ids;
    } else {
      try {
        const followingProfiles = await getFollowing(myUserId, { limit: 200 });
        followingIds = followingProfiles.map(p => p.userId);
        followingCacheRef.current = { userId: myUserId, ids: followingIds, at: Date.now() };
      } catch (e) {
        console.warn("Failed to fetch following list for Following tab:", e);
        // Low round 6 (VIB-B09): say it failed, not "you follow nobody".
        throw e;
      }
    }
    setFollowsNobody(followingIds.length === 0);
    if (followingIds.length === 0) return [];
    // Low round 6 (VIB-B09): a failure is shown as one (with Try Again),
    // not as an empty Following tab.
    const views = await listVibes({ authorIds: followingIds, limit: count, offset });
    return views.map(v => vibeViewToLegacyShape(v, myUserId)) as VibePost[];
  }, []);

  const handlePosted = useCallback((vibe: VibePost) => {
    setUserVibes(prev => [vibe, ...prev]);
    setSessionUserVibes(prev => [vibe, ...prev]);
    setActiveFilter('foryou');
    setCurrentIdx(0);
  }, []);

  // Action to refresh vibes and load new ones
  const handleRefresh = useCallback(() => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setRefreshOffsets(prev => ({
      ...prev,
      [activeFilter]: (prev[activeFilter] ?? 0) + 12 + Math.floor(Math.random() * 15) * 5
    }));
    setCurrentIdx(0);
    setLoading(true);
    setTimeout(() => {
      setIsRefreshing(false);
    }, 700);
  }, [activeFilter, isRefreshing]);

  const lastFilterRef = useRef(activeFilter);
  const lastMoodRef = useRef(mood);
  const lastOffsetsRef = useRef(JSON.stringify(refreshOffsets));

  // Initial load
  useEffect(() => {
    const filterChanged = lastFilterRef.current !== activeFilter;
    const moodChanged = lastMoodRef.current !== mood;
    const offsetsChanged = lastOffsetsRef.current !== JSON.stringify(refreshOffsets);

    lastFilterRef.current = activeFilter;
    lastMoodRef.current = mood;
    lastOffsetsRef.current = JSON.stringify(refreshOffsets);

    // Only set loading and reset scroll if filter, mood, or offsets actually changed, or if vibes is empty
    const shouldReset = filterChanged || moodChanged || offsetsChanged || vibes.length === 0;

    if (shouldReset) {
      setLoading(true);
      setError(null);
      setCurrentIdx(0);
    }

    const timer = setTimeout(async () => {
      try {
        if (activeFilter === 'myvibes') {
          // All YOUR Vibes from the server (any device), plus anything only
          // on this device — it used to show only this device's copies, so
          // Vibes posted from another phone were missing.
          const me = resolveMyUserId();
          let serverMine: VibePost[] = [];
          try {
            serverMine = (await listVibes({ authorIds: [me], limit: 50 }))
              .filter(v => !v.resharedFromContentId)
              .map(v => vibeViewToLegacyShape(v, me) as VibePost);
          } catch { /* offline: device copies only */ }
          const sortedMyVibes = [...serverMine, ...myVibesOnly].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          setVibes(dedupeVibes(sortedMyVibes));
          if (shouldReset) {
            setLoading(false);
          }
          return;
        }

        if (activeFilter === 'following') {
          const rOffset = 0; // refresh re-reads the newest real vibes rather than skipping ahead
          const [realFollowing, reshares] = await Promise.all([fetchRealFollowingVibes(rOffset, 12), loadVibeReshares()]);
          const me = resolveMyUserId();
          const merged = [...realFollowing, ...reshares.filter((r: any) => r.resharedByUserId !== me)]
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          setVibes(oneCardPerOriginal(dedupeVibes(merged)));
          if (shouldReset) {
            setLoading(false);
          }
          return;
        }
        setFollowsNobody(false);

        const baseOffset = filterSeedOffset[activeFilter] ?? 0;
        const rOffset = 0; // refresh re-reads the newest real vibes rather than skipping ahead
        const offset = baseOffset + rOffset;

        // Each tab is its own real list (they used to all be the same list):
        //   For You  = newest from everyone + reshares by people you follow
        //   Trending = real engagement over the last week (server-ranked)
        //   Fresh    = strictly newest first
        //   Orbit    = creators in your city (from your profile)
        const me = resolveMyUserId();
        let initial: VibePost[];
        setTrendingFallback(false);
        if (activeFilter === 'trending') {
          initial = (await listVibes({ sort: 'trending', limit: 20 })).filter(v => !v.resharedFromContentId).map(v => vibeViewToLegacyShape(v, me) as VibePost);
          // Improvements round 7 (VIB-I06): nothing trending this week, so
          // show the newest Vibes from the last 7 days with a small note.
          if (initial.length === 0) {
            const newest = newestWithinDays(
              (await listVibes({ limit: 50 })).filter(v => !v.resharedFromContentId).map(v => vibeViewToLegacyShape(v, me) as VibePost),
              Date.now(),
              7,
            );
            if (newest.length > 0) { initial = newest; setTrendingFallback(true); }
          }
        } else if (activeFilter === 'orbit') {
          const myCity = await getMyCity();
          setOrbitCity(myCity);
          initial = myCity ? (await listVibes({ near: 'city', limit: 20 })).filter(v => !v.resharedFromContentId).map(v => vibeViewToLegacyShape(v, me) as VibePost) : [];
        } else {
          initial = await assembleVibesFeed(mood, offset, 12);
          // Low round 6 (VIB-B11): a short first page means there is no next
          // page, so don't ask for one straight away.
          if (initial.length < 12) vibesHasMoreRef.current = false;
        }

        // Filter out reshared vibes from userVibes and sessionUserVibes unless we are in 'myvibes'
        const nonReshareUserVibes = userVibes.filter(v => !v.isReshare);
        const nonReshareSessionUserVibes = sessionUserVibes.filter(v => !v.isReshare);

        if (activeFilter === 'trending' || activeFilter === 'orbit') {
          // keep the server's order / filter as-is
        } else if (activeFilter === 'new') {
          initial = [...nonReshareUserVibes, ...initial].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        } else if (activeFilter === 'foryou') {
          const customVibesNotSession = nonReshareUserVibes.filter(uv => !nonReshareSessionUserVibes.some(sv => sv.id === uv.id));
          const reshares = await loadVibeReshares();
          initial = oneCardPerOriginal([...nonReshareSessionUserVibes, ...customVibesNotSession, ...initial, ...reshares].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
        }

        let deletedVibeIds: string[] = [];
        try {
          deletedVibeIds = JSON.parse(localStorage.getItem('skrimchat_deleted_vibe_ids') || '[]');
        } catch (e) {}

        // One card per Vibe: a device copy and its server version count as
        // the same Vibe (older app versions saved device copies under a
        // temporary id, so your own new Vibes showed up twice).
        const uniqueInitial = dedupeVibes(initial).filter(v => !deletedVibeIds.includes(v.id));

        // A shared Vibe link (/vibes?id=<id>) opens with THAT Vibe first —
        // fetched before the list is shown and kept on top (it used to be
        // added afterwards, so your own newer Vibes could land above it).
        const pinned = activeFilter === 'foryou' ? await loadPinnedSharedVibe() : null;
        setVibes(pinned
          ? [pinned, ...uniqueInitial.filter(v => (v as any).serverVibeId !== (pinned as any).serverVibeId)]
          : uniqueInitial);
        if (pinned) setCurrentIdx(0);
        if (shouldReset) {
          setLoading(false);
        }
      } catch (err: any) {
        console.error("Error loading vibes feed:", err);
        setError(friendlyError(err, "Couldn't load Vibes."));
        setLoading(false);
      }
    }, shouldReset ? 150 : 0);

    return () => clearTimeout(timer);
  }, [mood, activeFilter, userVibes, myVibesOnly, refreshOffsets, sessionUserVibes, fetchRealFollowingVibes]);

  // Load more when near end — but only while the last page came back full.
  // A short real feed (fewer than 8 new vibes) means there is nothing more;
  // without this guard the effect re-fetched the same empty page forever
  // (loadingMore flips -> effect re-runs), tripping the rate limit.
  const vibesHasMoreRef = useRef(true);
  useEffect(() => { vibesHasMoreRef.current = true; }, [mood, activeFilter, refreshOffsets]);
  useEffect(() => {
    // Trending and Orbit are one ranked / filtered list each (no newest-first
    // pages to mix in).
    if (activeFilter === 'myvibes' || activeFilter === 'trending' || activeFilter === 'orbit') return;
    if (!vibesHasMoreRef.current) return;
    if (!loadingMore && vibes.length > 0 && currentIdx >= vibes.length - 3) {
      setLoadingMore(true);
      setTimeout(async () => {
        const rOffset = 0; // refresh re-reads the newest real vibes rather than skipping ahead
        const offset = activeFilter === 'following'
          ? rOffset + vibes.length
          : (filterSeedOffset[activeFilter] ?? 0) + rOffset + vibes.length;
        let more: VibePost[] = [];
        try {
          more = activeFilter === 'following'
            ? await fetchRealFollowingVibes(offset, 8)
            : await assembleVibesFeed(mood, offset, 8);
        } catch (e) {
          // Stop asking until the next refresh, and say why.
          vibesHasMoreRef.current = false;
          window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `${friendlyError(e, "Couldn't load more Vibes.")}` }));
        }
        if (more.length < 8) vibesHasMoreRef.current = false;

        setVibes(prev => {
          let deletedVibeIds: string[] = [];
          try {
            deletedVibeIds = JSON.parse(localStorage.getItem('skrimchat_deleted_vibe_ids') || '[]');
          } catch (e) {}

          return oneCardPerOriginal(dedupeVibes([...prev, ...more])).filter(v => !deletedVibeIds.includes(v.id));
        });
        
        setLoadingMore(false);
      }, 100);
    }
  }, [currentIdx, vibes.length, loadingMore, mood, activeFilter, refreshOffsets, fetchRealFollowingVibes]);

  const goNext = useCallback(() => {
    setCurrentIdx(i => Math.min(i + 1, vibes.length - 1));
  }, [vibes.length]);

  const goPrev = useCallback(() => {
    setCurrentIdx(i => Math.max(i - 1, 0));
  }, []);

  // Keyboard arrows for desktop
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (isCreateOpen) return;
      // Do not navigate if the user is typing in an input or textarea
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }
      if (e.key === 'ArrowDown') goNext();
      if (e.key === 'ArrowUp')   goPrev();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [goNext, goPrev, isCreateOpen]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (isCreateOpen) return;
    const container = e.currentTarget;
    const scrollPos = container.scrollTop;
    const height = container.clientHeight || 1;

    if (isProgrammaticScroll.current) {
      const targetScrollTop = currentIdx * height;
      if (Math.abs(scrollPos - targetScrollTop) < 5) {
        isProgrammaticScroll.current = false;
        if (programmaticScrollTimeout.current) {
          clearTimeout(programmaticScrollTimeout.current);
          programmaticScrollTimeout.current = null;
        }
      }
      return;
    }

    const index = Math.round(scrollPos / height);
    if (index !== currentIdx && index >= 0 && index < vibes.length) {
      setCurrentIdx(index);
    }
  };

  useEffect(() => {
    if (containerRef.current) {
      const container = containerRef.current.querySelector('.snap-scroll-container');
      if (container) {
        const height = container.clientHeight;
        const targetScrollTop = currentIdx * height;
        if (Math.abs(container.scrollTop - targetScrollTop) > 10) {
          isProgrammaticScroll.current = true;
          if (programmaticScrollTimeout.current) {
            clearTimeout(programmaticScrollTimeout.current);
          }
          programmaticScrollTimeout.current = setTimeout(() => {
            isProgrammaticScroll.current = false;
          }, 800);

          container.scrollTo({
            top: targetScrollTop,
            behavior: 'smooth'
          });
        }
      }
    }
    return () => {
      if (programmaticScrollTimeout.current) {
        clearTimeout(programmaticScrollTimeout.current);
      }
    };
  }, [currentIdx]);

  const FILTERS = [
    { id: 'foryou',   label: 'For You',   icon: Zap },
    { id: 'following',label: 'Following', icon: Heart },
    { id: 'trending', label: 'Trending',  icon: Flame },
    { id: 'new',      label: 'Fresh',     icon: Sparkles },
    { id: 'orbit',    label: 'Orbit',     icon: MapPin },
    { id: 'myvibes',  label: 'My Vibes',  icon: User },
  ];

  if (error) {
    return (
      <div className="relative w-full h-full min-h-[500px] bg-black overflow-hidden flex flex-col items-center justify-center pt-16 text-center px-6">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center shadow-2xl">
            <X className="w-8 h-8 text-red-500" />
          </div>
          <p className="text-red-400 font-semibold">{error}</p>
          <button
            onClick={() => {
              setError(null);
              setLoading(true);
              setRefreshOffsets(prev => ({
                ...prev,
                [activeFilter]: (prev[activeFilter] ?? 0) + 1
              }));
            }}
            className="px-6 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-bold transition-all border border-white/10"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div ref={containerRef} className="relative w-full h-full min-h-[500px] bg-black overflow-hidden flex flex-col">
        {unavailableCard}
      {/* Improvements round 7 (VIB-I06): say why Trending shows the newest Vibes. */}
      {activeFilter === 'trending' && trendingFallback && (
        <div role="status" className="absolute top-28 left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-full bg-black/70 border border-neon-purple/40 text-white/80 text-xs font-semibold backdrop-blur-md pointer-events-none text-center max-w-[90%]">
          Nothing trending this week yet, so here are the newest Vibes
        </div>
      )}
        {/* Filter tabs — top overlay */}
        <VibeFilterBar filters={FILTERS} active={activeFilter} onPick={(id) => { if (id === activeFilter) return; setActiveFilter(id); setVibes([]); setLoading(true); }} onSaved={() => navigate('/identity?tab=saved')} />

        {/* Header action buttons on Top Right */}
        <div className="absolute top-7 right-4 z-30 flex items-center gap-2">
          {activeFilter !== 'myvibes' && (
            <button aria-label="Refresh"
              disabled
              className="w-10 h-10 rounded-full bg-black/40 backdrop-blur flex items-center justify-center shadow-lg border border-white/10 text-white/55"
            >
              <RefreshCw className="w-4 h-4 animate-spin" />
            </button>
          )}
          <button aria-label="Create a Vibe"
            disabled
            className="w-10 h-10 rounded-full bg-gradient-to-br from-neon-purple/50 to-neon-blue/50 flex items-center justify-center shadow-lg border border-white/10 text-white/55"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        <div className="w-full h-full bg-black flex items-center justify-center pt-16">
          <motion.div
            animate={{ scale: [1, 1.15, 1], opacity: [0.7, 1, 0.7] }}
            transition={{ repeat: Infinity, duration: 1.2 }}
            className="flex flex-col items-center gap-4"
          >
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-neon-purple to-neon-blue flex items-center justify-center shadow-2xl shadow-neon-purple/40">
              <Play className="w-8 h-8 text-white fill-white ml-1" />
            </div>
            <span className="text-white/60 font-bold tracking-widest text-xs uppercase">Loading Vibes…</span>
          </motion.div>
        </div>
      </div>
    );
  }

  if (vibes.length === 0) {
    return (
      <div ref={containerRef} className="relative w-full h-full min-h-[500px] bg-black overflow-hidden flex flex-col">
        {unavailableCard}
      {/* Improvements round 7 (VIB-I06): say why Trending shows the newest Vibes. */}
      {activeFilter === 'trending' && trendingFallback && (
        <div role="status" className="absolute top-28 left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-full bg-black/70 border border-neon-purple/40 text-white/80 text-xs font-semibold backdrop-blur-md pointer-events-none text-center max-w-[90%]">
          Nothing trending this week yet, so here are the newest Vibes
        </div>
      )}
        {/* Filter tabs — top overlay */}
        <VibeFilterBar filters={FILTERS} active={activeFilter} onPick={(id) => { if (id === activeFilter) return; setActiveFilter(id); setVibes([]); setLoading(true); }} onSaved={() => navigate('/identity?tab=saved')} />

        {/* Header action buttons on Top Right */}
        <div className="absolute top-7 right-4 z-30 flex items-center gap-2">
          {activeFilter !== 'myvibes' && (
            <motion.button
              whileTap={{ scale: 0.88 }}
              onClick={handleRefresh}
              className="w-11 h-11 rounded-full bg-black/40 backdrop-blur flex items-center justify-center shadow-lg border border-white/10 text-white/80 hover:text-white"
              title="Refresh Vibes"
              aria-label="Refresh Vibes"
            >
              <motion.div
                animate={isRefreshing ? { rotate: 360 } : {}}
                transition={{ repeat: isRefreshing ? Infinity : 0, duration: 1, ease: 'linear' }}
              >
                <RefreshCw className="w-4 h-4" />
              </motion.div>
            </motion.button>
          )}
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={() => setIsCreateOpen(true)}
            aria-label="Create a Vibe"
            className="w-11 h-11 rounded-full bg-gradient-to-br from-neon-purple to-neon-blue flex items-center justify-center shadow-lg border border-white/20 text-white"
          >
            <Plus className="w-5 h-5" />
          </motion.button>
        </div>

        <div className="w-full h-full bg-black flex flex-col items-center justify-center text-center p-6 relative pt-16">
          <Play className="w-12 h-12 text-neon-purple mb-4 opacity-40 animate-pulse" />
          <h3 className="text-white font-bold text-lg mb-2">
            {activeFilter === 'following' && followsNobody ? "Nobody to Follow Yet"
              : activeFilter === 'orbit' ? (orbitCity ? `No Vibes from ${orbitCity} yet` : "Set your city to see Orbit")
              : activeFilter === 'trending' ? "Nothing trending yet"
              : "No Vibes Found"}
          </h3>
          <p className="text-white/40 text-sm max-w-xs mb-6">
            {activeFilter === 'orbit'
              ? (orbitCity
                ? `Orbit shows Vibes from people in ${orbitCity}. Be the first to post one!`
                : "Orbit shows Vibes from people in your city. Use your location once, or add your city in Edit profile.")
              : activeFilter === 'trending'
              ? "Trending shows Vibes getting real reactions and comments this week. React to Vibes you love to lift them up."
              : activeFilter === 'following' && followsNobody
              ? "Follow people to see their vibes here."
              : activeFilter === 'myvibes'
              ? "You haven't posted any vibes yet. Share your style with the world!"
              : activeFilter === 'following'
              ? "The people you follow haven't posted any vibes yet."
              : "There are no vibes posted in this category yet. Be the first to share one!"}
          </p>
          {activeFilter === 'orbit' && orbitCity === null ? (
            <div className="flex flex-col items-center gap-3" data-testid="orbit-use-location">
              <button
                onClick={useMyLocationForOrbit}
                disabled={locating}
                className="min-h-11 px-6 py-2.5 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-white font-bold text-sm shadow-lg shadow-neon-purple/30 active:scale-95 transition-transform disabled:opacity-60 inline-flex items-center gap-2"
              >
                <MapPin className="w-4 h-4" aria-hidden="true" />
                {locating ? 'Finding your city…' : 'Use my location'}
              </button>
              <p className="text-white/40 text-xs max-w-xs">Only your city is saved on your profile, never your exact spot.</p>
              <button onClick={() => navigate('/identity')} className="min-h-11 px-4 text-white/60 text-sm font-semibold hover:text-white">Type my city instead</button>
            </div>
          ) : (
          <button
            onClick={() => setIsCreateOpen(true)}
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-white font-bold text-sm shadow-lg shadow-neon-purple/30 active:scale-95 transition-transform"
          >
            Create a Vibe
          </button>
          )}
        </div>
        <VibeCreateSheet
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          currentUser={currentUser}
          onPost={handlePosted}
        />
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[500px] bg-black overflow-hidden flex flex-col">
        {unavailableCard}
      {/* Improvements round 7 (VIB-I06): say why Trending shows the newest Vibes. */}
      {activeFilter === 'trending' && trendingFallback && (
        <div role="status" className="absolute top-28 left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-full bg-black/70 border border-neon-purple/40 text-white/80 text-xs font-semibold backdrop-blur-md pointer-events-none text-center max-w-[90%]">
          Nothing trending this week yet, so here are the newest Vibes
        </div>
      )}
      {/* Toast Signal Container inside Frame */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 15, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="absolute top-20 left-1/2 -translate-x-1/2 z-[110] bg-[#0A0B10]/95 backdrop-blur-md border border-red-500/30 px-6 py-2.5 rounded-full flex items-center gap-2 shadow-2xl shadow-red-500/10 select-none"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            <span className="text-white text-xs font-bold tracking-wider">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter tabs — top overlay */}
      <VibeFilterBar filters={FILTERS} active={activeFilter} onPick={(id) => { if (id === activeFilter) return; setActiveFilter(id); setVibes([]); setLoading(true); }} onSaved={() => navigate('/identity?tab=saved')} />

      {/* Header action buttons on Top Right */}
      <div className="absolute top-7 right-4 z-30 flex items-center gap-2">
        {/* Refresh Vibe Feed Button */}
        {activeFilter !== 'myvibes' && (
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={handleRefresh}
            className="w-10 h-10 rounded-full bg-black/40 backdrop-blur flex items-center justify-center shadow-lg border border-white/10 text-white/80 hover:text-white"
            title="Refresh Vibes"
            aria-label="Refresh Vibes"
          >
            <motion.div
              animate={isRefreshing ? { rotate: 360 } : {}}
              transition={{ repeat: isRefreshing ? Infinity : 0, duration: 1, ease: 'linear' }}
            >
              <RefreshCw className="w-4 h-4" />
            </motion.div>
          </motion.button>
        )}

        {/* Create Vibe Floating Button */}
        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={() => setIsCreateOpen(true)}
          className="w-10 h-10 rounded-full bg-gradient-to-br from-neon-purple to-neon-blue flex items-center justify-center shadow-lg shadow-neon-purple/40 border border-white/20"
          title="Create a Vibe"
          aria-label="Create a Vibe"
        >
          <Plus className="w-5 h-5 text-white" />
        </motion.button>
      </div>

      {/* Vibe Cards — full-screen snap scroll */}
      <div 
        onScroll={handleScroll}
        className={`w-full h-full snap-y snap-mandatory snap-scroll-container scroll-smooth ${
          isCreateOpen ? 'overflow-hidden pointer-events-none' : 'overflow-y-auto no-scrollbar'
        }`}
      >
        {vibes.map((vibe, i) => (
          <div
            key={`${vibe.id || ""}_${i}`}
            className="w-full h-full snap-start snap-always relative overflow-hidden shrink-0"
          >
            <ContentViewTracker contentType="vibe" contentId={(vibe as any).serverVibeId} className="w-full h-full">
              <VibeCard
                vibe={vibe}
                isActive={i === currentIdx && !isCreateOpen}
                isNext={i === currentIdx + 1}
                muted={muted}
                onToggleMute={() => setMuted(m => !m)}
                onNext={goNext}
                onPrev={goPrev}
                total={vibes.length}
                current={currentIdx}
                onDelete={handleDeleteVibe}
              />
            </ContentViewTracker>
            {/* Round 11 (COI-I07): a small, labelled Sponsored card on the 4th Vibe, with "Hide this ad". Shows nothing when there's no ad. */}
            {showsVibesAd(i) && (
              <div className="absolute bottom-28 inset-x-3 z-30">
                <SponsoredCard compact placement="pulse_feed" fallback="spark_stories" />
              </div>
            )}
          </div>
        ))}

        {/* Loading more spinner */}
        {loadingMore && (
          <div className="w-full h-24 flex items-center justify-center bg-black snap-start">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
              className="w-8 h-8 rounded-full border-2 border-neon-purple border-t-transparent"
            />
          </div>
        )}
      </div>

      <VibeCreateSheet
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        currentUser={currentUser}
        onPost={handlePosted}
      />
    </div>
  );
}
