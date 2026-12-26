import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Switch } from '../components/ui/Switch';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { detectArea } from '../lib/geoApi';
import { COLORS } from '../constants/colors';
import { Share, Camera, MapPin, Link as LinkIcon, Plus, X, Zap, Eye, Calendar, Smile, Bookmark, Repeat, User as UserIcon, Settings, Bell, Users, Shield, ShieldCheck, PlaySquare, Heart, MessageCircle, Check, Download, Timer, Archive, Pin, PinOff, QrCode, Briefcase, GripVertical, Pencil, Trash2, ExternalLink, ArrowUpDown, Palette, ChevronLeft, FileText, LayoutGrid, Lock, HardDrive, SlidersHorizontal } from 'lucide-react';
import { motion, AnimatePresence, Reorder } from 'motion/react';
import { getAllRecords, deleteRecord, saveRecord } from '../lib/services/mediaStorage';
import { uploadToS3 } from '../lib/services/s3Upload';
import { sortWithPinnedFirst, togglePinPost, usePinnedPosts, getProfileLinks, type ProfileLink } from '../lib/mock/mockSocialGraph';
import { useAuthStore } from '../store/authStore';
import { useSavedStore } from '../store/savedStore';
import { useSettingsStore } from '../store/settingsStore';
import { ScreenTimeSettingsSheet } from '../components/ScreenTimeSettingsSheet';
import { DataRetentionSettingsSheet } from '../components/DataRetentionSettingsSheet';
import { PrivacySettingsSheet } from '../components/PrivacySettingsSheet';
import { useDataModeStore } from '../store/dataModeStore';
import { SettingsHome } from '../components/settings/SettingsHome';
import { FeedPreferencesExtra } from '../components/settings/Round8Panels';
import { SettingsHeader } from '../components/settings/SettingsHeader';
import { DataStoragePanel } from '../components/settings/DataStoragePanel';
import { StatusEditor } from '../components/settings/StatusEditor';
import { clearsLabel } from '../lib/settings/statusPresets';
import { readProfileNumbers, writeProfileNumbers } from '../lib/settings/profileCache';
import { SettingSwitch } from '../components/ui/SettingSwitch';
import type { SettingsPageId } from '../lib/settings/settingsIndex';
import { useOfflineStore } from '../store/offlineStore';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCurrentUser, PROFILE_CHANGED_EVENT } from '../hooks/useCurrentUser';
const DEFAULT_TILE = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><rect width="4" height="4" fill="#1c1c28"/></svg>');
import { ImmersivePostViewer } from '../components/ImmersivePostViewer';
import { getPostCommentCountLocal } from '../lib/mock/pulseComments';
import { FollowButton } from '../components/ui';
import { ShareProfileSheet } from '../components/ShareProfileSheet';
import { StatBreakdownSheet } from '../components/StatBreakdownSheet';
import { BadgeRow } from '../components/BadgeComponents';
import { generateMockStatsForBadge, getRealFollowersCount } from '../lib/mock/mockBadges';
import { useUserStats, useDailyMissionsReal, claimDailyMission } from '../hooks/useUserStats';
import { CreatorToolsCard } from '../components/creator/CreatorToolsCard';
import { MISSION_LABELS } from '../lib/userStatsApi';
import { MissionClaimReward } from '../components/MissionClaimReward';
import { SparkViewer } from '../components/SparkViewer';
import ImageEditor, { EditorMode } from '../components/ImageEditor';
import { HighlightAvatar } from '../components/HighlightAvatar';
import { Tilt3D } from '../components/three/Tilt3D';
import { prefers3D, IDENTITY_3D_KEY } from '../lib/threeD';
import { getArchivedSparks, getSparks } from '../lib/mock/mockServices';
import {
  deletePost as deletePostReal, deleteSpark as deleteSparkReal, deleteVibe as deleteVibeReal,
  getPost, getSpark, getVibe, pulsePostViewToLegacyShape, sparkViewToLegacyShape, vibeViewToLegacyShape, listPosts, listVibes,
  getUserHighlights, unhighlightSpark as unhighlightSparkReal, groupHighlightCollections,
  updateHighlightCollection as updateHighlightCollectionReal, deleteHighlightCollection as deleteHighlightCollectionReal,
  type ReactionContentType,
} from '../lib/pulseContentApi';
import { listReposts, type RepostView } from '../lib/repostsApi';
import { getSuggestedCreators, suggestionReasonText, type SuggestedCreator } from '../lib/discoverApi';
import { resolveMyUserId } from '../lib/mock/skrimAlgorithm';
import { getMyProfile, updateMyProfile, UserProfileApiError, checkUsernameAvailable, followUser } from '../lib/userProfileApi';
import { QuickEditSheet, VisitorPreviewSheet, TextPostTile, FestivalHintCard, AccentFramePicker, type QuickEditField } from '../components/profile/ProfileRound8';
import { accentColor, frameBackground } from '../lib/settings/round8';
import { FollowListSheet } from '../components/FollowListSheet';
import { AccessibilitySettingsSheet } from '../components/AccessibilitySettingsSheet';
import { DeviceSessionsSettingsSheet } from '../components/DeviceSessionsSettingsSheet';
import { QRScannerSheet } from '../components/QRScannerSheet';
import { PersonalDetailsSettingsSheet } from '../components/PersonalDetailsSettingsSheet';
import { PortfolioEntryComposer } from '../components/PortfolioEntryComposer';
import { usePortfolioStore, type PortfolioEntry } from '../store/portfolioStore';
import { useBannerThemeStore } from '../store/bannerThemeStore';
import { CHAT_THEMES } from '../constants/themes';
import { ChatBackground } from '../components/ChatBackground';
import { getLocalAccountId, accountScopedKey } from '../lib/localAccountScope';
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';
import { UserAvatar } from '../components/ui/UserAvatar';
import { deletePulsePostEverywhere, editPulsePostEverywhere, isPulsePostDeleted, readDeletedPostIds } from '../lib/pulsePostActions';

const stripBase64FromSpark = (spark: any) => {
  if (!spark) return spark;
  const copy = { ...spark };
  if (typeof copy.image === 'string' && copy.image.startsWith('data:')) {
    copy.image = `__base64_ref__:${copy.id}`;
  }
  if (typeof copy.video === 'string' && copy.video.startsWith('data:')) {
    copy.video = `__base64_ref__:${copy.id}`;
  }
  if (typeof copy.audioUrl === 'string' && copy.audioUrl.startsWith('data:')) {
    copy.audioUrl = `__base64_ref__:${copy.id}`;
  }
  if (typeof copy.music_url === 'string' && copy.music_url.startsWith('data:')) {
    copy.music_url = `__base64_ref__:${copy.id}`;
  }
  if (Array.isArray(copy.images)) {
    copy.images = copy.images.map((img: any, idx: number) => {
      if (typeof img === 'string' && img.startsWith('data:')) {
        return `__base64_ref_img_${idx}__:${copy.id}`;
      }
      return img;
    });
  }
  return copy;
};

const restoreHighlights = (highlightsList: any[], allSparks: any[]): any[] => {
  if (!Array.isArray(highlightsList)) return [];
  if (!Array.isArray(allSparks)) return highlightsList;

  return highlightsList.map((hl: any) => {
    // Restore cover if it was stripped
    let cover = hl.cover;
    if (typeof cover === 'string' && cover.startsWith('__base64_cover__')) {
      const sparkId = cover.split(':')[1];
      const foundCover = allSparks.find((os: any) => os.id === sparkId);
      if (foundCover) {
        cover = foundCover.image || foundCover.videoImageHover || foundCover.videoImage || "purple";
      }
    }

    return {
      ...hl,
      cover,
      sparks: Array.isArray(hl.sparks) ? hl.sparks.map((s: any) => {
        const originalId = s.id || s.originalSparkId;
        const found = allSparks.find((os: any) => os.id === originalId);
        if (found) {
          const restored = { ...s };
          if (typeof restored.image === 'string' && restored.image.startsWith('__base64_ref__')) {
            restored.image = found.image;
          }
          if (typeof restored.video === 'string' && restored.video.startsWith('__base64_ref__')) {
            restored.video = found.video;
          }
          if (typeof restored.audioUrl === 'string' && restored.audioUrl.startsWith('__base64_ref__')) {
            restored.audioUrl = found.audioUrl;
          }
          if (typeof restored.music_url === 'string' && restored.music_url.startsWith('__base64_ref__')) {
            restored.music_url = found.music_url;
          }
          if (Array.isArray(restored.images) && Array.isArray(found.images)) {
            restored.images = found.images;
          }
          return restored;
        }
        return s;
      }) : []
    };
  });
};

/**
 * Real reposts (POST/GET /reposts, `src/lib/repostsApi.ts`) come back as
 * bare pointers — {id, originalContentType, originalContentId, quoteText,
 * createdAt}, no hydrated content (a deliberate signaling-side decision,
 * see repostsApi.ts's module doc comment). This resolves each pointer's
 * real content and wraps it in the same `{id, type:'repost', quoteText,
 * originalPost, createdAt, ...}` shape the Reposts tab's render code (and
 * RepostCard on the main Pulse feed) has always expected.
 *
 * Grouped by content type and resolved CONCURRENTLY per group
 * (Promise.allSettled), not one pointer at a time in a sequential loop —
 * a real N+1 problem this was written to avoid from the start. A pointer
 * whose original content has since been deleted or (for a Spark) expired
 * 404s via getPost/getSpark/getVibe and is simply dropped from the
 * result, rather than failing the whole tab.
 */
async function resolveReposts(reposts: RepostView[], myUserId: string): Promise<any[]> {
  const byType: Record<ReactionContentType, RepostView[]> = { pulse_post: [], spark: [], vibe: [] };
  for (const r of reposts) {
    if (byType[r.originalContentType]) byType[r.originalContentType].push(r);
  }

  const [postResults, sparkResults, vibeResults] = await Promise.all([
    Promise.allSettled(byType.pulse_post.map((r) => getPost(r.originalContentId))),
    Promise.allSettled(byType.spark.map((r) => getSpark(r.originalContentId))),
    Promise.allSettled(byType.vibe.map((r) => getVibe(r.originalContentId))),
  ]);

  const postById = new Map<string, any>();
  postResults.forEach((res, i) => {
    if (res.status === 'fulfilled') postById.set(byType.pulse_post[i].originalContentId, pulsePostViewToLegacyShape(res.value, myUserId));
  });
  const sparkById = new Map<string, any>();
  sparkResults.forEach((res, i) => {
    if (res.status === 'fulfilled') sparkById.set(byType.spark[i].originalContentId, sparkViewToLegacyShape(res.value, myUserId));
  });
  const vibeById = new Map<string, any>();
  vibeResults.forEach((res, i) => {
    if (res.status === 'fulfilled') vibeById.set(byType.vibe[i].originalContentId, vibeViewToLegacyShape(res.value, myUserId));
  });

  const byTypeMap: Record<ReactionContentType, Map<string, any>> = { pulse_post: postById, spark: sparkById, vibe: vibeById };

  return reposts
    .map((r) => {
      const originalPost = byTypeMap[r.originalContentType]?.get(r.originalContentId);
      if (!originalPost) return null;
      return {
        id: r.id,
        type: 'repost',
        repostedBy: { user: 'You', handle: '@you', avatar: '' },
        quoteText: r.quoteText,
        originalPost,
        time: 'now',
        createdAt: new Date(r.createdAt).getTime(),
        likes: 0, comments: 0, shares: 0,
        isLiked: false, isSaved: false,
        mood: originalPost.mood || 'vibes',
      };
    })
    .filter(Boolean);
}

const CountUp = ({ end, decimals = 0, suffix = "", prefix = "" }: { end: number, decimals?: number, suffix?: string, prefix?: string }) => {
  const [count, setCount] = useState(0);
  useEffect(() => {
     let start = 0;
     const duration = 1500;
     const increment = end / (duration / 16);
     const timer = setInterval(() => {
        start += increment;
        if (start >= end) {
           clearInterval(timer);
           setCount(end);
        } else {
           setCount(start);
        }
     }, 16);
     return () => clearInterval(timer);
  }, [end]);
  return <span>{prefix}{count.toFixed(decimals)}{suffix}</span>;
}

function DailyMissionsCard() {
  const { missions, loading, error, refresh } = useDailyMissionsReal();
  const [claimingKey, setClaimingKey] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [rewardCoins, setRewardCoins] = useState<number | null>(null);
  // 3D round C2: claiming the last of today's missions opens a bigger chest.
  const [rewardBig, setRewardBig] = useState(false);

  const allClaimed = missions.length > 0 && missions.every(m => m.claimed);

  const handleClaim = async (missionKey: string) => {
    setClaimingKey(missionKey);
    setClaimError(null);
    const result = await claimDailyMission(missionKey);
    setClaimingKey(null);
    if (result.ok === false) {
      setClaimError(result.message);
      setTimeout(() => setClaimError(null), 4000);
      return;
    }
    setRewardBig(missions.length > 0 && missions.every((m) => m.claimed || m.missionKey === missionKey));
    setRewardCoins(result.coinsCredited);
    refresh();
  };

  return (
    <div className="px-6 mb-8">
       <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-5 shadow-lg relative overflow-hidden">
          <div className="flex justify-between items-start mb-4">
             <div>
                <h3 className="text-sm font-bold text-white tracking-widest uppercase flex items-center gap-2">
                   🎯 Daily Missions
                </h3>
                <p className="text-xs text-white/60 font-medium">Resets every day at midnight</p>
             </div>
             {allClaimed && (
                <span className="text-xs font-bold text-yellow-400 bg-yellow-400/10 px-2 py-0.5 rounded uppercase tracking-wider">
                   DONE
                </span>
             )}
          </div>

          {loading && missions.length === 0 && (
             <p className="text-xs text-gray-500">Loading today's missions...</p>
          )}
          {error && missions.length === 0 && (
             <p className="text-xs text-red-400">{error}</p>
          )}

          <div className="space-y-3">
             {missions.map(m => (
                <div key={m.missionKey} className="relative">
                   <div className="flex justify-between items-center mb-1">
                      {/* Low round 4 (IDN-B37): progress as numbers, and a clear done state (no strike-through). */}
                      <p className={`text-xs font-bold flex items-center gap-2 ${m.claimed ? 'text-white/60' : 'text-gray-200'}`}>
                        {m.claimed && <Check className="w-3.5 h-3.5 text-[#00F0FF]" aria-hidden />}
                        {MISSION_LABELS[m.missionKey] || m.missionKey}
                        <span className="text-white/50 font-semibold">{Math.min(m.progress, m.target)}/{m.target}</span>
                      </p>
                      {m.completed && !m.claimed ? (
                         <button
                            onClick={() => handleClaim(m.missionKey)}
                            disabled={claimingKey === m.missionKey}
                            className="min-h-8 text-xs font-black text-black bg-yellow-400 hover:bg-yellow-300 px-3 py-1 rounded-full uppercase tracking-wider disabled:opacity-60 transition"
                         >
                            {claimingKey === m.missionKey ? '...' : `Claim +${m.rewardCoins}`}
                         </button>
                      ) : (
                         <p className={`text-xs font-black ${m.claimed ? 'text-[#00F0FF]' : 'text-yellow-400'}`}>{m.claimed ? `Claimed +${m.rewardCoins}` : `+${m.rewardCoins}`} 🪙</p>
                      )}
                   </div>
                   <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                      <motion.div
                         initial={{ width: 0 }}
                         animate={{ width: `${Math.min((m.progress/m.target)*100, 100)}%` }}
                         className={`h-full ${m.claimed ? 'bg-neon-blue' : 'bg-yellow-400'}`}
                      />
                   </div>
                </div>
             ))}
          </div>

          {claimError && (
             <p className="text-xs text-red-400 font-bold mt-3">{claimError}</p>
          )}
       </div>
       <MissionClaimReward coins={rewardCoins} big={rewardBig} onClose={() => setRewardCoins(null)} />
    </div>
  );
}


export default function IdentityScreen() {
  const { signOut } = useAuthStore();
  const navigate = useNavigate();
  const user = useCurrentUser();
  const [posts, setPosts] = useState<any[]>([]);
  const [sortedPosts, setSortedPosts] = useState<any[]>([]);
  const [userVibes, setUserVibes] = useState<any[]>([]);
  const [savedItems, setSavedItems] = useState<any[]>([]);
  const [repostItems, setRepostItems] = useState<any[]>([]);
  // Real, server-side Highlighted Sparks (GET /users/:userId/highlights) —
  // SEPARATE from the local named-highlight-COLLECTION ring row above
  // (SECTION 3.5, `restoredHighlights`/`skrimchat_highlights`), which has
  // no server equivalent (the real backend is a flat "highlighted or not"
  // per spark, no named collections). This shows that real flat list —
  // persists (and stays visible) past a spark's normal 24h expiry, unlike
  // any other spark.
  const [realHighlightSparks, setRealHighlightSparks] = useState<any[]>([]);
  const { savedPosts, repostedPosts, savedFullPosts, hydrate, unsavePost, collections: savedCollections } = useSavedStore();
  // Round 6 (PUL-I09): saved posts can sit in folders; '' shows every saved post.
  const [savedFolder, setSavedFolder] = useState('');
  const shownSaved = savedFolder ? savedItems.filter((it: any) => savedCollections?.[it.id] === savedFolder) : savedItems;
  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState('posts');
  const [activeSavedTab, setActiveSavedTab] = useState<'bookmarks' | 'offline'>('bookmarks');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Portfolio (Phase 13): standalone project/case-study entries, curated and
  // reorderable, per-user keyed so the same store also backs the read-only
  // view on OtherUserProfileScreen.tsx.
  const { entriesByUser, hydrate: hydratePortfolio, removeEntry: removePortfolioEntry, reorderEntries: reorderPortfolioEntries } = usePortfolioStore();
  const portfolioEntries = entriesByUser[(user?.username || '').replace(/^@/, '').toLowerCase()] || [];
  const [showPortfolioComposer, setShowPortfolioComposer] = useState(false);
  const [editingPortfolioEntry, setEditingPortfolioEntry] = useState<PortfolioEntry | null>(null);
  const [isReorderingPortfolio, setIsReorderingPortfolio] = useState(false);
  const [reorderDraft, setReorderDraft] = useState<PortfolioEntry[]>([]);

  useEffect(() => {
    if (!user?.username) return;
    hydratePortfolio(user.username);
    const onChanged = () => hydratePortfolio(user.username);
    window.addEventListener('skrimchat_portfolio_changed', onChanged);
    return () => window.removeEventListener('skrimchat_portfolio_changed', onChanged);
  }, [user?.username]);

  // Profile banner theme (Phase 13 item 5): extends the CHAT_THEMES/
  // ChatBackground pattern to the profile banner. Own per-user store —
  // see bannerThemeStore.ts's doc comment for why.
  const { themeByUser, hydrate: hydrateBannerTheme, setBannerTheme } = useBannerThemeStore();
  const bannerThemeId = themeByUser[(user?.username || '').replace(/^@/, '').toLowerCase()] || '';
  const [showBannerThemePicker, setShowBannerThemePicker] = useState(false);
  const [previewBannerThemeId, setPreviewBannerThemeId] = useState('');
  // Improvements round 8 (IDN-I03, IDN-I08, IDN-I11).
  const [quickEdit, setQuickEdit] = useState<{ field: QuickEditField; initial: string } | null>(null);
  const [showVisitorPreview, setShowVisitorPreview] = useState(false);
  const [profileAccent, setProfileAccent] = useState('');
  const [avatarFrame, setAvatarFrame] = useState('');
  const [previewAccent, setPreviewAccent] = useState('');
  const [previewFrame, setPreviewFrame] = useState('');
  useEffect(() => {
    let alive = true;
    getMyProfile().then((p) => { if (alive) { setProfileAccent(p.profileAccent || ''); setAvatarFrame(p.avatarFrame || ''); } }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const openThemeSheet = (themeId: string) => {
    setPreviewBannerThemeId(themeId);
    setPreviewAccent(profileAccent);
    setPreviewFrame(avatarFrame);
    setShowBannerThemePicker(true);
  };

  useEffect(() => {
    if (!user?.username) return;
    hydrateBannerTheme(user.username);
    const onChanged = () => hydrateBannerTheme(user.username);
    window.addEventListener('skrimchat_banner_theme_changed', onChanged);
    return () => window.removeEventListener('skrimchat_banner_theme_changed', onChanged);
  }, [user?.username]);

  useEffect(() => {
    let active = true;
    const loadIdentity = async () => {
      setLoading(true);
      setError(null);
      try {
        await new Promise((resolve) => setTimeout(resolve, 300));
        // We can check if user is loaded, otherwise throw an error
        if (!active) return;
        if (!user) {
          throw new Error("Unable to establish handshake with identity core.");
        }
      } catch (err: any) {
        if (active) {
          setError(err.message || "Identity synchronization failed.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    loadIdentity();
    return () => {
      active = false;
    };
    // Depend on identity, not the object: re-running on every new `user`
    // object restarted this loader endlessly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const { offlineVibes, loadVibes, deleteVibe } = useOfflineStore();
  const [selectedMedia, setSelectedMedia] = useState<{index: number, type: 'post'|'vibe'|'saved'|'repost'|'tagged'|string, urls: string[], users?: any[], isSavedTab?: boolean} | null>(null);
  const pinnedPostIds = usePinnedPosts(user?.username || '');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    let active = true;
    const sortPosts = async () => {
      const sorted = await sortWithPinnedFirst(posts, user?.username || '');
      if (active) {
        setSortedPosts(sorted);
      }
    };
    sortPosts();
    return () => {
      active = false;
    };
  }, [posts, pinnedPostIds, user?.username]);

  useEffect(() => {
    loadVibes();
  }, []);
  
  // Edit Profile States
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  // Medium round 10 (IDN-B46): same username rules as Settings → Personal
  // Details: 3-30 letters, numbers or _, and checked against the server.
  const [usernameHint, setUsernameHint] = useState<{ ok: boolean; text: string }>({ ok: true, text: '3-30 letters, numbers or _' });
  useEffect(() => {
    if (!isEditing) return;
    const wanted = editUsername.trim();
    const current = (user?.username || '').replace(/^@/, '');
    if (!wanted || wanted.toLowerCase() === current.toLowerCase()) {
      setUsernameHint({ ok: true, text: '3-30 letters, numbers or _' });
      return;
    }
    if (!/^[a-zA-Z0-9_]{3,30}$/.test(wanted)) {
      setUsernameHint({ ok: false, text: 'Use 3-30 letters, numbers or _' });
      return;
    }
    let cancelled = false;
    setUsernameHint({ ok: true, text: 'Checking…' });
    const t = setTimeout(() => {
      checkUsernameAvailable(wanted)
        .then((r) => { if (!cancelled) setUsernameHint(r.available ? { ok: true, text: 'Available' } : { ok: false, text: r.reason || "That username isn't available" }); })
        .catch(() => { if (!cancelled) setUsernameHint({ ok: true, text: "Couldn't check right now; we'll check when you save" }); });
    }, 400);
    return () => { cancelled = true; clearTimeout(t); };
  }, [editUsername, isEditing, user?.username]);
  const [editBio, setEditBio] = useState('');
  const [editLinks, setEditLinks] = useState<ProfileLink[]>([]);
  const [editLocation, setEditLocation] = useState('');
  const [locatingEdit, setLocatingEdit] = useState(false);
  const [locateNote, setLocateNote] = useState<string | null>(null);
  // Automatic location for the edit-profile form ("Nellore, India").
  const detectEditLocation = async (force: boolean) => {
    setLocatingEdit(true);
    setLocateNote(null);
    const r = await detectArea({ force });
    setLocatingEdit(false);
    if (r.ok === true) setEditLocation(`${r.area.district || r.area.village || r.area.state}, India`);
    else if (r.ok === false && force) setLocateNote(r.message.replace(/Type your PIN code instead\.|You can type your PIN code instead\./, 'Please type it below.'));
  };
  const [editAvatar, setEditAvatar] = useState('');
  const [editCover, setEditCover] = useState('');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  // Round 14 (IDN-B23): Esc closes the cover theme picker and Edit profile.
  useEscapeKey(showBannerThemePicker, () => setShowBannerThemePicker(false));
  useEscapeKey(isEditing, () => setIsEditing(false));
  // TRM-B40: Esc closes the log out question.
  useEscapeKey(showLogoutConfirm, () => setShowLogoutConfirm(false));
  const [toastMessage, setToastMessage] = useState('');
  const [showShareSheet, setShowShareSheet] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState<string | null>(null);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const settingsSheetRef = useRef<HTMLDivElement>(null);
  const closeSettingsMenu = React.useCallback(() => setShowSettingsMenu(false), []);
  useFocusTrap(settingsSheetRef, showSettingsMenu, closeSettingsMenu);
  const [searchParams, setSearchParams] = useSearchParams();
  // Improvement round 3 (VIB-I05): /identity?tab=saved opens Saved (from Vibes' More menu).
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && ['posts', 'vibes', 'saved', 'reposts', 'tagged', 'portfolio'].includes(tab)) setActiveTab(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);
  useEffect(() => {
    const which = searchParams.get('openSettings');
    if (which === '1' || which === 'personal') {
      // Low round 11 (JRN-B26): Love mode's date-of-birth prompt opens
      // Personal details straight away.
      if (which === 'personal') setShowPersonalDetailsSettings(true); else setShowSettingsMenu(true);
      const next = new URLSearchParams(searchParams);
      next.delete('openSettings');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [showDataSettings, setShowDataSettings] = useState(false);
  const [showFeedSettings, setShowFeedSettings] = useState(false);
  const [showScreenTimeSettings, setShowScreenTimeSettings] = useState(false);
  const [showDataRetentionSettings, setShowDataRetentionSettings] = useState(false);
  const [showPrivacySettings, setShowPrivacySettings] = useState(false);
  const [showAccessibilitySettings, setShowAccessibilitySettings] = useState(false);
  const [showDeviceSessions, setShowDeviceSessions] = useState(false);
  const [showPersonalDetailsSettings, setShowPersonalDetailsSettings] = useState(false);
  // Round 14 (IDN-B23): Esc in a settings page goes back to the settings menu.
  useEscapeKey(showDataSettings, () => { setShowDataSettings(false); setShowSettingsMenu(true); });
  useEscapeKey(showFeedSettings, () => { setShowFeedSettings(false); setShowSettingsMenu(true); });
  const [showQRScanner, setShowQRScanner] = useState(false);
  
  const { regionalBoostEnabled, setRegionalBoost } = useSettingsStore();
  // Tagged tab — real Pulse posts that tagged you (server: tagged_user_ids).
  const [taggedPosts, setTaggedPosts] = useState<any[]>([]);
  useEffect(() => {
    const myId = (user as any)?.id;
    if (!myId || activeTab !== 'tagged') return;
    let alive = true;
    listPosts({ taggedUserId: myId, limit: 50 })
      .then(views => { if (alive) setTaggedPosts(views.map(v => pulsePostViewToLegacyShape(v, myId))); })
      .catch(err => console.warn("Couldn't load tagged posts", err));
    return () => { alive = false; };
  }, [(user as any)?.id, activeTab, refreshTrigger]);

  // People you may know — real suggestions (GET /discover/suggested-creators).
  const [suggestedPeople, setSuggestedPeople] = useState<SuggestedCreator[]>([]);
  const dismissedKey = `skrimchat_dismissed_suggestions_${(user as any)?.id || ''}`;
  // Improvements round 2 (IDN-I14): new accounts can follow every suggestion at once.
  const [followingAll, setFollowingAll] = useState(false);
  const followAllSuggestions = async () => {
    if (followingAll) return;
    setFollowingAll(true);
    const list = [...suggestedPeople];
    let done = 0;
    let requested = 0;
    for (const p of list) {
      try {
        const r = await followUser(p.userId);
        if (r.status === 'pending') requested++; else done++;
        setSuggestedPeople(prev => prev.filter(x => x.userId !== p.userId));
      } catch { /* leave it in the list so they can try again */ }
    }
    setFollowingAll(false);
    setRefreshTrigger((n) => n + 1);
    const parts = [done ? `Following ${done}` : '', requested ? `${requested} request${requested === 1 ? '' : 's'} sent` : ''].filter(Boolean);
    setToastMessage(parts.length ? parts.join(' · ') : "Couldn't follow them. Please try again.");
    setTimeout(() => setToastMessage(''), 3000);
  };
  const dismissSuggestion = (userId: string) => {
    setSuggestedPeople(prev => prev.filter(p => p.userId !== userId));
    try {
      const list: string[] = JSON.parse(localStorage.getItem(dismissedKey) || '[]');
      localStorage.setItem(dismissedKey, JSON.stringify([...new Set([...list, userId])].slice(-200)));
    } catch {}
  };
  useEffect(() => {
    if (!(user as any)?.id) return;
    let alive = true;
    getSuggestedCreators({ limit: 10 })
      .then(list => {
        if (!alive) return;
        let dismissed: string[] = [];
        try { dismissed = JSON.parse(localStorage.getItem(dismissedKey) || '[]'); } catch {}
        setSuggestedPeople(list.filter(p => p.username && !dismissed.includes(p.userId)).slice(0, 8));
      })
      .catch(err => console.warn("Couldn't load suggestions", err));
    return () => { alive = false; };
  }, [(user as any)?.id]);

  // Status: saved on the server (users.status_message) so visitors see it.
  const statusMessage: string = user?.statusMessage || '';
  const statusExpiresAt: string | null = (user as any)?.statusExpiresAt ?? null;
  const [showStatusSheet, setShowStatusSheet] = useState(false);
  const [phoneView, setPhoneView] = useState<'profile' | 'dashboard'>('profile');
  useEscapeKey(showStatusSheet, () => setShowStatusSheet(false));
  // Improvements round 2 (SET-I07, IDN-I05): saves on leaving the box, with
  // quick statuses and an optional time it clears. Resolves true when saved.
  const saveStatus = async (value: string, expiresAt: string | null = null): Promise<boolean> => {
    const next = value.trim().slice(0, 60);
    try {
      await updateMyProfile({ statusMessage: next, statusExpiresAt: next ? expiresAt : null });
      window.dispatchEvent(new Event(PROFILE_CHANGED_EVENT));
      return true;
    } catch {
      return false;
    }
  };

  // Improvements round 2 (SET-I11): every row of the Settings home opens here.
  const openSettingsPage = (id: SettingsPageId) => {
    setShowSettingsMenu(false);
    switch (id) {
      case 'personal': setShowPersonalDetailsSettings(true); break;
      case 'status': setShowStatusSheet(true); break;
      case 'wallet': navigate('/wallet'); break;
      case 'creator': navigate('/creator'); break;
      case 'feed': setShowFeedSettings(true); break;
      case 'privacy': setShowPrivacySettings(true); break;
      case 'retention': setShowDataRetentionSettings(true); break;
      case 'notifications': navigate('/signal?settings=1'); break;
      case 'accessibility': setShowAccessibilitySettings(true); break;
      case 'data': setShowDataSettings(true); break;
      case 'screen_time': setShowScreenTimeSettings(true); break;
      case 'devices': setShowDeviceSessions(true); break;
      case 'terms': window.dispatchEvent(new Event('skrimchat_show_legal')); break;
      case 'logout': setShowLogoutConfirm(true); break;
    }
  };
  const { dataMode, setDataMode } = useDataModeStore();
  // Real Pulse Score / Blaze Run / isAtRisk / badges / profile views /
  // average creator rating (userStatsApi.ts's GET /user-stats/me — the
  // profile-view-tracking and creator-rating backends both now exist for
  // real, see the sync effect below). followers has no real per-account
  // count endpoint and stays local, out of this task's scope.
  const { stats: realStats, error: statsError, refresh: refreshStats } = useUserStats();
  // Medium round 10 (IDN-B19): numbers not loaded yet show "—", and a
  // failed load says so with a retry, instead of zeros that look real.
  const [countsFailed, setCountsFailed] = useState(false);
  const [followListKind, setFollowListKind] = useState<'followers' | 'following' | null>(null);
  // Real values only — every stat starts at 0 until the server answers.
  const [statsData, setStatsData] = useState({ pulse: 0, blaze: 0, views: 0, vibe: 0, followers: 0 });
  // Real follower/following counts from GET /users/me.
  const [followCounts, setFollowCounts] = useState<{ followers: number; following: number } | null>(null);
  // Improvements round 2 (IDN-I12): last time's numbers, shown at once while fresh ones load.
  const cachedNumbers = useMemo(
    () => readProfileNumbers(typeof localStorage !== 'undefined' ? localStorage : null, (user as any)?.id),
    [(user as any)?.id],
  );
  const showingCached = !realStats && !!cachedNumbers;
  useEffect(() => {
    if (!cachedNumbers || realStats) return;
    setStatsData({ pulse: cachedNumbers.pulse, blaze: cachedNumbers.blaze, views: cachedNumbers.views, vibe: cachedNumbers.vibe, followers: cachedNumbers.followers });
  }, [cachedNumbers]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!realStats || !followCounts) return;
    writeProfileNumbers(typeof localStorage !== 'undefined' ? localStorage : null, (user as any)?.id, {
      pulse: realStats.pulseScore, blaze: realStats.blazeRunDays, views: realStats.profileViews,
      vibe: realStats.averageRating ?? 0, hasRating: realStats.totalRatings > 0,
      followers: followCounts.followers, following: followCounts.following,
    });
  }, [realStats, followCounts, (user as any)?.id]);
  const hasRealRating = realStats ? realStats.totalRatings > 0 : !!cachedNumbers?.hasRating;
  const shownFollowCounts = followCounts ?? (cachedNumbers ? { followers: cachedNumbers.followers, following: cachedNumbers.following } : null);
  const [activeStatType, setActiveStatType] = useState<'pulse' | 'blaze' | 'views' | 'vibe' | null>(null);
  const [highlights, setHighlights] = useState<any[]>([]);
  const [archivedSparks, setArchivedSparks] = useState<any[]>([]);
  const [activeSparks, setActiveSparks] = useState<any[]>([]);
  const restoredHighlights = useMemo(() => {
    const allSparks = [...activeSparks, ...archivedSparks];
    return restoreHighlights(highlights, allSparks);
  }, [highlights, activeSparks, archivedSparks]);
  const [showArchiveSheet, setShowArchiveSheet] = useState(false);
  const [activeHighlightGroup, setActiveHighlightGroup] = useState<any[]>([]);
  const [activeHighlightName, setActiveHighlightName] = useState<string>('');
  const [isHighlightViewer, setIsHighlightViewer] = useState<boolean>(true);
  const [activeHighlightOptions, setActiveHighlightOptions] = useState<any | null>(null);
  const [activeHighlightRename, setActiveHighlightRename] = useState<any | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<any | null>(null);
  // Round 14 (IDN-B23): Esc closes whichever profile sheet or pop-up is on top.
  useEscapeKey(!!activeHighlightOptions, () => setActiveHighlightOptions(null));
  useEscapeKey(!!activeHighlightRename, () => setActiveHighlightRename(null));
  useEscapeKey(!!confirmDialog, () => setConfirmDialog(null));
  const [renameInput, setRenameInput] = useState('');
  const pressTimer = useRef<NodeJS.Timeout | null>(null);
  const [pressingId, setPressingId] = useState<string | null>(null);



  // Your Highlight collections come from the server (they used to live only
  // on this phone, so nobody else saw them and a new phone lost them).
  useEffect(() => {
    let alive = true;
    const fetchHighlights = () => {
      const me = resolveMyUserId();
      getUserHighlights(me)
        .then(({ highlights: views }) => { if (alive) setHighlights(groupHighlightCollections(views, me)); })
        .catch((e) => console.warn("Couldn't load highlights", e));
    };
    fetchHighlights();
    window.addEventListener('highlightSaved', fetchHighlights);
    return () => {
      alive = false;
      window.removeEventListener('highlightSaved', fetchHighlights);
    };
  }, [refreshTrigger]);

  // Expired Sparks land here automatically — no save action needed, unlike
  // Highlights which are opt-in. Polled on the same cadence as Highlights so
  // a Spark that just expired while the user is sitting on their own profile
  // shows up in the Archive without needing a refresh.
  useEffect(() => {
    const fetchArchived = () => {
      getArchivedSparks().then(setArchivedSparks).catch((err) => console.warn('Could not refresh your Spark archive:', err));
    };
    fetchArchived();
    const intv = setInterval(fetchArchived, 60000);
    return () => clearInterval(intv);
  }, []);

  // Fetch active Sparks for profile avatar viewing and highlighting
  useEffect(() => {
    const fetchActiveSparks = () => {
      // Medium round 10 (IDN-B45): ask the server for your own Sparks only,
      // not everyone's. A failed load keeps what's on screen.
      getSparks(undefined, user?.id ? [user.id] : undefined).then((all) => {
        const now = Date.now();
        const userActive = Array.isArray(all) ? all.filter((s: any) => {
          if (!s || !s.expiresAt || s.expiresAt <= now) return false;
          const belongsToMe = s.isOwn || (s.user?.username === user?.username);
          const partneredWithMe = s.isCollab && s.status === 'accepted' && (s.collabPartner?.username === user?.username);
          return belongsToMe || partneredWithMe;
        }) : [];
        setActiveSparks(userActive);
      }).catch((err) => console.warn('Could not refresh your Sparks:', err));
    };
    fetchActiveSparks();
    const handleSparkSaved = () => fetchActiveSparks();
    window.addEventListener('skrimchat_custom_posts_updated', handleSparkSaved);
    window.addEventListener('highlightSaved', handleSparkSaved);
    const intv = setInterval(fetchActiveSparks, 30000);
    return () => {
      clearInterval(intv);
      window.removeEventListener('skrimchat_custom_posts_updated', handleSparkSaved);
      window.removeEventListener('highlightSaved', handleSparkSaved);
    };
  }, []);

  useEffect(() => {
    // Pulse Score/Blaze Run/Profile Views/Vibe Rating are all synced in
    // from the real useUserStats() hook below now — nothing left to
    // locally fake here except followers (no real per-account follower
    // COUNT endpoint exists — best-effort local count only, unchanged).
    // skrimchat_followers stores a JSON array of follower usernames (see
    // mockSocialGraph.ts), not a numeric count — parseInt on it always
    // yielded NaN. getRealFollowersCount() reads the same key correctly.
    const followers = getRealFollowersCount();
    setStatsData((prev) => ({ ...prev, followers: followCounts?.followers ?? followers }));
  }, [user]);

  // Syncs the real Pulse Score/Blaze Run/Profile Views/average creator
  // rating (userStatsApi.ts's GET /user-stats/me, via useUserStats() above)
  // into statsData once loaded — this is what makes the stats grid,
  // BadgeRow, and the Blaze Run "at risk" state below reflect genuine
  // activity instead of a local mock. averageRating is null until this
  // account has at least one real rating — rendered as "Not yet rated" via
  // hasRealRating above, never as a fabricated number.
  useEffect(() => {
    if (!realStats) return;
    setStatsData((prev) => ({
      ...prev,
      pulse: realStats.pulseScore,
      blaze: realStats.blazeRunDays,
      views: realStats.profileViews,
      vibe: realStats.averageRating ?? 0,
    }));
  }, [realStats]);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [editorSrc, setEditorSrc] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<EditorMode>('avatar');
  
  const modalAvatarInputRef = useRef<HTMLInputElement>(null);
  const modalCoverInputRef = useRef<HTMLInputElement>(null);



  useEffect(() => {
    if (user) {
      setEditName(user.fullName || user.displayName || '');
      setEditUsername(user.username?.replace('@', '') || '');
      setEditBio(user.bio || '');
      setEditLinks(getProfileLinks(user).length > 0 ? getProfileLinks(user) : []);
      setEditLocation(user.location || '');
      if (isEditing && !(user.location || '').trim()) void detectEditLocation(false);
      setEditAvatar(user.avatar || '');
      setEditCover(user.cover || '');
    }
  }, [user, isEditing]);

  // Hydrate from the real profile backend (GET /users/me) once per mount,
  // merged into the existing localStorage-cached user object for migration
  // safety — a field the real profile has never saved (still null,
  // hasProfile still true after a partial save) keeps its existing local
  // value rather than being blanked out; a caller who has NEVER called
  // PATCH /users/me (hasProfile: false) is left entirely alone, so a
  // brand-new account doesn't get its local display fields wiped by an
  // empty real profile.
  const hydratedRealProfileRef = useRef(false);
  useEffect(() => {
    if (!user || hydratedRealProfileRef.current) return;
    hydratedRealProfileRef.current = true;
    (async () => {
      try {
        const profile = await getMyProfile();
        if (!profile.hasProfile) return;
        const currentStr = localStorage.getItem('skrimchat_user');
        const current = currentStr ? JSON.parse(currentStr) : {};
        const merged = {
          ...current,
          displayName: profile.displayName ?? current.displayName,
          fullName: profile.displayName ?? current.fullName,
          username: profile.username ? '@' + profile.username : current.username,
          bio: profile.bio ?? current.bio,
          links: profile.links.length > 0 ? profile.links : current.links,
          location: profile.location ?? current.location,
          avatar: profile.avatarUrl ?? current.avatar,
          cover: profile.coverUrl ?? current.cover,
        };
        localStorage.setItem('skrimchat_user', JSON.stringify(merged));
        if (merged.avatar) localStorage.setItem('skrimchat_avatar', merged.avatar);
        window.dispatchEvent(new Event('skrimchat_user_updated'));
      } catch (err) {
        console.warn('Failed to hydrate real profile from GET /users/me:', err);
      }
    })();
  }, [user]);

  useEffect(() => {
    // Load user's mocked posts along with custom posts
    const loadUserPosts = async () => {
      let customPosts: any[] = [];
      try {
        customPosts = await getAllRecords('pulses');
      } catch (e) {
        console.error("Failed to load user custom posts:", e);
      }
      
      let deletedIds: string[] = [];
      try {
        deletedIds = JSON.parse(localStorage.getItem('skrimchat_deleted_post_ids') || '[]');
      } catch (e) {}

      let editedTexts: Record<string, string> = {};
      try {
        editedTexts = JSON.parse(localStorage.getItem('skrimchat_edited_post_texts') || '{}');
      } catch (e) {}

      let commentCounts: Record<string, number> = {};
      try {
        commentCounts = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_comment_counts', getLocalAccountId(user))) || '{}');
      } catch (e) {}

      const deletedSet = readDeletedPostIds();
      const updatedCustom = customPosts
        .filter(p => p && p.id && !isPulsePostDeleted(p, deletedSet))
        .map((p: any) => {
          const editedText = editedTexts[p.id];
          return {
            ...p,
            user: user?.fullName || user?.displayName || 'You',
            handle: user?.username ? `@${user.username.replace('@', '')}` : p.handle || '@you',
            avatar: user?.avatar || p.avatar || '',
            text: editedText !== undefined ? editedText : p.text,
            caption: editedText !== undefined ? editedText : p.caption,
            comments: getPostCommentCountLocal(p.id, p.comments),
          };
        });

      // Your real posts from the server (same on every device). Local-only
      // drafts are kept only if they never reached the server.
      let realPosts: any[] = [];
      let realLoaded = false;
      const myId = (user as any)?.id;
      if (myId) {
        try {
          const views = await listPosts({ authorIds: [myId], limit: 50 });
          realPosts = views
            .map(v => ({ ...pulsePostViewToLegacyShape(v, myId), comments: getPostCommentCountLocal(v.id, v.commentCount ?? 0) }))
            .filter(p => !isPulsePostDeleted(p, deletedSet));
          realLoaded = true;
        } catch (e) {
          console.warn('Could not load your posts from the server:', e);
        }
      }
      const realIds = new Set(realPosts.map(p => p.id));
      const localOnly = updatedCustom.filter((p: any) => !realIds.has(p.id) && !realIds.has(p.serverPostId) && !(realLoaded && p.serverPostId));
      const combined = [...realPosts, ...localOnly];
      combined.sort((a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0));
      setPosts(combined);
    };

    const loadUserVibes = async () => {
      let customVibes: any[] = [];
      try {
        customVibes = await getAllRecords('vibes');
      } catch (e) {
        console.error("Failed to load user custom vibes:", e);
      }

      let deletedVibeIds: string[] = [];
      try {
        deletedVibeIds = JSON.parse(localStorage.getItem('skrimchat_deleted_vibe_ids') || '[]');
      } catch (e) {}

      // Only this account's own vibes belong on its profile — vibes saved
      // before `authorLocalId` existed (legacy records) are excluded rather
      // than shown to everyone, since who authored them can't be verified.
      const myLocalAccountId = getLocalAccountId(user);
      const updatedCustom = customVibes
        .filter(v => v && v.id && !deletedVibeIds.includes(v.id) && v.authorLocalId === myLocalAccountId)
        .map((v: any) => ({
          ...v,
          user: user?.fullName || user?.displayName || 'You',
          handle: user?.username ? `@${user.username.replace('@', '')}` : v.handle || '@you',
          avatar: user?.avatar || v.avatar || '',
          text: v.caption || v.text,
          image: v.thumbnail || v.image || '',
        }));

      // Your real Vibes from the server (same on every phone). Local copies
      // are kept only if they never reached the server.
      let realVibes: any[] = [];
      const myId = (user as any)?.id;
      if (myId) {
        try {
          const views = await listVibes({ authorIds: [myId], limit: 50 });
          realVibes = views
            .filter(v => !deletedVibeIds.includes(v.id))
            .map(v => {
              const shaped = vibeViewToLegacyShape(v, myId);
              return { ...shaped, text: shaped.caption || shaped.text, image: shaped.thumbnail || shaped.image || '' };
            });
        } catch (e) {
          console.warn('Could not load your Vibes from the server:', e);
        }
      }
      const realVibeIds = new Set(realVibes.map(v => v.id));
      const localOnlyVibes = updatedCustom.filter((v: any) => !realVibeIds.has(v.id) && !(v.serverVibeId && realVibeIds.has(v.serverVibeId)));
      const sortedCustomVibes = [...realVibes, ...localOnlyVibes].sort((a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0));
      setUserVibes(sortedCustomVibes);
    };

    loadUserPosts();
    loadUserVibes();
    
    // Always call hydrate on mount to sync with localStorage in case it changed externally
    hydrate();

    // Re-hydrate whenever a post is saved from Pulse
    const onSaved = () => {
      hydrate();
      setRefreshTrigger(prev => prev + 1);
    };
    window.addEventListener('skrimchat_post_saved', onSaved);

    // Refresh reposts tab whenever a new repost is made — real reposts now
    // live server-side (see the dedicated [user, refreshTrigger] effect
    // below that calls loadReposts()), this just bumps refreshTrigger to
    // re-fetch rather than reading a local cache.
    const onReposted = () => {
      setRefreshTrigger(prev => prev + 1);
    };
    window.addEventListener('skrimchat_post_reposted', onReposted);

    // Refresh custom posts, saved, and reposts when updated
    const onPostsUpdated = () => {
      loadUserPosts();
      setRefreshTrigger(prev => prev + 1);
    };
    window.addEventListener('skrimchat_custom_posts_updated', onPostsUpdated);
    window.addEventListener('skrimchat_comment_added', onPostsUpdated);

    const onVibesUpdated = () => {
      loadUserVibes();
      setRefreshTrigger(prev => prev + 1);
    };
    window.addEventListener('skrimchat_user_vibes_updated', onVibesUpdated);

    return () => {
      window.removeEventListener('skrimchat_post_saved', onSaved);
      window.removeEventListener('skrimchat_post_reposted', onReposted);
      window.removeEventListener('skrimchat_custom_posts_updated', onPostsUpdated);
      window.removeEventListener('skrimchat_comment_added', onPostsUpdated);
      window.removeEventListener('skrimchat_user_vibes_updated', onVibesUpdated);
    };
  }, [user?.username]);

  useEffect(() => {
    let editedTexts: Record<string, string> = {};
    try {
      editedTexts = JSON.parse(localStorage.getItem('skrimchat_edited_post_texts') || '{}');
    } catch (e) {}

    let commentCounts: Record<string, number> = {};
    try {
      commentCounts = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_comment_counts', getLocalAccountId(user))) || '{}');
    } catch (e) {}

    const fullById = new Map(savedFullPosts.map((p: any) => [p.id, p]));
    const saved = savedPosts.map(id => {
      const p = fullById.get(id);
      if (!p) return null;
      return {
        ...p,
        text: editedTexts[p.id] !== undefined ? editedTexts[p.id] : p.text,
        caption: editedTexts[p.id] !== undefined ? editedTexts[p.id] : p.caption,
        comments: getPostCommentCountLocal(p.id, p.comments),
      };
    }).filter(Boolean);
    setSavedItems(saved as any[]);
  }, [savedPosts, repostedPosts, savedFullPosts, refreshTrigger]);

  // Real reposts (POST/GET /reposts — see repostsApi.ts/resolveReposts's
  // doc comment above) replace the old skrimchat_reposts-localStorage
  // read this effect used to do. Re-fetches on refreshTrigger so the
  // same live-patch (editedTexts/getPostCommentCount) convention every
  // other tab here uses stays intact for resolved repost content too.
  useEffect(() => {
    if (!user) { setRepostItems([]); return; }
    let cancelled = false;

    (async () => {
      let editedTexts: Record<string, string> = {};
      try {
        editedTexts = JSON.parse(localStorage.getItem('skrimchat_edited_post_texts') || '{}');
      } catch (e) {}

      const myUserId = (user as any)?.id || (user as any)?.username || 'me';
      try {
        const reposts = await listReposts({ limit: 30 });
        const resolved = await resolveReposts(reposts, myUserId);
        if (cancelled) return;
        const patched = resolved.map((item: any) => {
          const p = item.originalPost;
          // Sparks' legacy shape names this field `replies`, not
          // `comments` (sparkViewToLegacyShape) — only pulse_post/vibe
          // reposts exist in practice today (see this fix's own report),
          // but resolveReposts is generic across all 3 content types, so
          // this stays defensive for whichever field is actually present.
          const baseCommentCount = p.comments ?? p.replies ?? 0;
          const liveCommentCount = getPostCommentCountLocal(p.id, baseCommentCount);
          return {
            ...item,
            originalPost: {
              ...p,
              text: editedTexts[p.id] !== undefined ? editedTexts[p.id] : p.text,
              caption: editedTexts[p.id] !== undefined ? editedTexts[p.id] : p.caption,
              comments: liveCommentCount,
              ...(p.replies !== undefined ? { replies: liveCommentCount } : {}),
            },
          };
        });
        setRepostItems(patched);
      } catch (err) {
        console.error("Failed to load real reposts:", err);
        if (!cancelled) setRepostItems([]);
      }
    })();

    return () => { cancelled = true; };
  }, [user, refreshTrigger]);


  // Real follower/following counts (the old code added fake followers on a timer).
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getMyProfile()
      .then((p: any) => {
        if (cancelled) return;
        const followers = Number(p?.followerCount ?? 0);
        const following = Number(p?.followingCount ?? 0);
        setFollowCounts({ followers, following });
        setCountsFailed(false);
        setStatsData(prev => ({ ...prev, followers }));
      })
      .catch(err => {
        console.warn('Could not load follower counts:', err);
        if (!cancelled) setCountsFailed(true);
      });
    return () => { cancelled = true; };
  }, [user?.id, refreshTrigger]);


  const handleLogout = () => {
    // Uses the real authStore signOut (clears Cognito tokens/user AND the
    // legacy skrimchat_user/skrimchat_mock_user fallback keys — see
    // authStore.ts) instead of only flipping isAuthenticated, which
    // previously left the outgoing account's `user`/tokens sitting in the
    // store in memory until the next real sign-in overwrote them.
    // Fix round 4 (TRM-B01): the sign-out now also ends this login on the
    // server. `stay` lets the toast show; the page then reloads to the
    // sign-in screen so nothing from this account stays in memory.
    void signOut({ stay: true }).finally(() => {
      setToastMessage('Logged out successfully');
      setTimeout(() => {
        setToastMessage('');
        try {
          window.location.replace('/');
        } catch {
          navigate('/login');
        }
      }, 1500);
    });
  };

  const handleDeletePost = async (post: any) => {
    if (!post || !post.id) return;
    try {
      // Removes the server copy AND this device's copy (by both ids), so the
      // post can't reappear on the Pulse screen.
      await deletePulsePostEverywhere(post);
      setToastMessage('Post deleted successfully');
      setSelectedMedia(null);
    } catch (err) {
      console.warn('Pulse post delete failed:', err);
      setToastMessage("Couldn't delete the post. Check your connection and try again.");
    }
  };

  const handleDeleteVibe = async (vibe: any) => {
    if (!vibe || !vibe.id) return;
    
    try {
      const deletedVibeIds = JSON.parse(localStorage.getItem('skrimchat_deleted_vibe_ids') || '[]');
      if (!deletedVibeIds.includes(vibe.id)) {
        deletedVibeIds.push(vibe.id);
        localStorage.setItem('skrimchat_deleted_vibe_ids', JSON.stringify(deletedVibeIds));
      }
    } catch (e) {
      localStorage.setItem('skrimchat_deleted_vibe_ids', JSON.stringify([vibe.id]));
    }

    try {
      await deleteRecord('vibes', vibe.id);
    } catch (e) {
      console.error("Failed to delete vibe from IndexedDB:", e);
    }

    // Real backend delete — only if this vibe was actually persisted
    // server-side at publish time (see VibesScreen.tsx's composer, which
    // sets serverVibeId on success).
    if (vibe.serverVibeId) {
      try {
        await deleteVibeReal(vibe.serverVibeId);
      } catch (apiErr) {
        console.warn('Real backend Vibe delete failed:', apiErr);
      }
    }

    window.dispatchEvent(new Event('skrimchat_user_vibes_updated'));

    setToastMessage('Vibe deleted successfully');
    setSelectedMedia(null);
  };

  const handleDeleteSaved = async (item: any) => {
    if (!item || !item.id) return;
    if (!(await unsavePost(item.id))) return;
    setToastMessage('Removed from Saved');
    setSelectedMedia(null);
  };

  const handleEditPost = async (post: any, newText: string) => {
    if (!post || !post.id) return;
    try {
      await editPulsePostEverywhere(post, newText);
      setToastMessage('Post updated successfully');
    } catch (err) {
      console.warn('Pulse post edit failed:', err);
      setToastMessage("Couldn't save your edit. Check your connection and try again.");
    }
  };

  const dataURLtoBlob = (dataurl: string) => {
    try {
      const arr = dataurl.split(',');
      const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/png';
      const bstr = atob(arr[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      return new Blob([u8arr], { type: mime });
    } catch (e) {
      console.error("Failed to parse data URL to Blob", e);
      return null;
    }
  };

  const handleSaveProfile = async () => {
    if (!user || savingProfile) return;
    setProfileSaveError(null);

    let finalAvatar = editAvatar;
    let finalCover = editCover;

    // Real presigned-url upload (skrimchat-signaling's POST
    // /media/presigned-url, see s3Upload.ts). A failed upload now surfaces
    // a real, visible error and aborts the save — it deliberately does NOT
    // fall through to sending the raw Base64 data: URL as avatarUrl/coverUrl:
    // the real profile schema caps both fields at 2048 chars
    // (userProfileSchemas.ts), which any real photo's Base64 encoding blows
    // past by orders of magnitude, so that "fallback" would have almost
    // always failed anyway with a confusing generic error instead of this
    // clear one.
    if (!usernameHint.ok) {
      setProfileSaveError(usernameHint.text);
      return;
    }

    if (editAvatar && editAvatar.startsWith('data:')) {
      const blob = dataURLtoBlob(editAvatar);
      if (blob) {
        try {
          const result = await uploadToS3(blob, 'profile-pictures', user.username || 'current_user', 'avatar.png');
          finalAvatar = result.url;
        } catch (err) {
          console.warn("S3 avatar upload failed", err);
          setProfileSaveError('Failed to upload avatar image. Please try again.');
          return;
        }
      }
    }

    if (editCover && editCover.startsWith('data:')) {
      const blob = dataURLtoBlob(editCover);
      if (blob) {
        try {
          const result = await uploadToS3(blob, 'profile-pictures', user.username || 'current_user', 'cover.png');
          finalCover = result.url;
        } catch (err) {
          console.warn("S3 cover upload failed", err);
          setProfileSaveError('Failed to upload cover image. Please try again.');
          return;
        }
      }
    }

    const cleanUsername = editUsername.trim().replace(/^@/, '');
    const cleanLinks = editLinks
      .filter(l => l.url.trim().length > 0)
      .map(l => ({ label: l.label && l.label.trim() ? l.label.trim().slice(0, 60) : 'Link', url: l.url.trim().slice(0, 500) }));

    setSavingProfile(true);
    try {
      // The real profile save — replaces the old always-succeeds
      // localStorage.setItem('skrimchat_user', ...) write. A username
      // already taken by someone else, or any other real failure, is
      // surfaced inline instead of silently "succeeding" client-side.
      const profile = await updateMyProfile({
        displayName: editName,
        username: cleanUsername || undefined,
        bio: editBio,
        // Medium round 10 (IDN-B46): only send a photo that changed, and ""
        // when it was removed, so a photo can really be taken off.
        avatarUrl: finalAvatar === (user.avatar || '') ? undefined : (finalAvatar || ''),
        coverUrl: (finalCover === 'none' ? '' : finalCover) === (user.cover || '') ? undefined : (finalCover === 'none' ? '' : (finalCover || '')),
        location: editLocation,
        links: cleanLinks,
      });
      // Let every screen using useCurrentUser re-read the saved profile.
      window.dispatchEvent(new Event(PROFILE_CHANGED_EVENT));

      const updatedUser = {
        ...user,
        fullName: profile.displayName ?? editName,
        displayName: profile.displayName ?? editName,
        username: '@' + (profile.username ?? cleanUsername),
        bio: profile.bio ?? editBio,
        links: profile.links,
        website: profile.links.find(l => l.url.trim().length > 0)?.url || '', // keep legacy field in sync for any older code paths
        location: profile.location ?? editLocation,
        avatar: profile.avatarUrl ?? finalAvatar,
        cover: profile.coverUrl ?? finalCover,
      };
      localStorage.setItem('skrimchat_user', JSON.stringify(updatedUser));
      localStorage.setItem('skrimchat_avatar', updatedUser.avatar);
      window.dispatchEvent(new Event('skrimchat_user_updated'));
      setIsEditing(false);
    } catch (err) {
      const message = err instanceof UserProfileApiError
        ? (err.code === 'conflict' ? `Username '${cleanUsername}' is already taken.` : err.message)
        : 'Failed to save profile. Please try again.';
      setProfileSaveError(message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleQuickFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: 'avatar' | 'cover') => {
    const file = e.target.files?.[0];
    // Low round 4 (IDN-B08): only pictures open the photo editor.
    if (file && !/^image\/(png|jpe?g|webp|gif|heic|heif|avif)$/i.test(file.type)) {
      setToastMessage('Pick a photo (JPG, PNG, WebP or GIF).');
      e.target.value = '';
      return;
    }
    if (file && user) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditorSrc(reader.result as string);
        setEditorMode(type);
      };
      reader.readAsDataURL(file);
    }
    // Reset input so same file can be re-selected
    e.target.value = '';
  };

  const handleEditorSave = async (dataUrl: string) => {
    if (!user) return;

    // Quick photo/cover change: upload, then save it to your real profile
    // (it used to stay only on this phone and nobody else saw it).
    let finalUrl = dataUrl;
    try {
      if (dataUrl && dataUrl.startsWith('data:')) {
        const blob = dataURLtoBlob(dataUrl);
        if (!blob) throw new Error('bad image');
        const result = await uploadToS3(blob, 'profile-pictures', user.id || user.username || 'current_user', `${editorMode}.png`);
        finalUrl = result.url;
      }
      const profile = await updateMyProfile(editorMode === 'avatar' ? { avatarUrl: finalUrl } : { coverUrl: finalUrl });
      if (editorMode === 'cover' && bannerThemeId) {
        // A theme is drawn over the cover photo — clear it so the new photo shows.
        await setBannerTheme(user.username, null).catch(() => {});
      }
      const updatedUser = { ...user, avatar: profile.avatarUrl ?? user.avatar, cover: profile.coverUrl ?? user.cover };
      localStorage.setItem('skrimchat_user', JSON.stringify(updatedUser));
      if (profile.avatarUrl) localStorage.setItem('skrimchat_avatar', profile.avatarUrl);
      window.dispatchEvent(new Event(PROFILE_CHANGED_EVENT));
      window.dispatchEvent(new Event('skrimchat_user_updated'));
      setEditorSrc(null);
      setToastMessage(editorMode === 'avatar' ? 'Profile photo updated' : 'Cover updated');
      setTimeout(() => setToastMessage(''), 2500);
    } catch (err) {
      console.warn(`Saving ${editorMode} failed`, err);
      setToastMessage(editorMode === 'avatar' ? "Couldn't save your photo. Please try again." : "Couldn't save your cover. Please try again.");
      setTimeout(() => setToastMessage(''), 4000);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, setter: (val: string) => void) => {
    const file = e.target.files?.[0];
    if (file && !/^image\/(png|jpe?g|webp|gif|heic|heif|avif)$/i.test(file.type)) {
      setToastMessage('Pick a photo (JPG, PNG, WebP or GIF).');
      e.target.value = '';
      return;
    }
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setter(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };



  const handleHighlightClick = (h: any) => {
    if (!h.id) return;
    setActiveHighlightName(h.title);
    setIsHighlightViewer(true);
    setActiveHighlightGroup([{
      userId: 'highlight',
      id: h.id, // Store original highlight id
      emoji: h.emoji,
      user: { id: 'highlight', displayName: h.title, username: '', avatar: h.cover || h.sparks?.[0]?.image || h.sparks?.[0]?.backgroundTheme || h.sparks?.[0]?.background },
      sparks: h.sparks || [],
      hasViewed: true,
      isOwn: true
    }]);
  };

  // Archive groups by calendar day (the createdAt date), same mental model as
  // Instagram's Story archive — each day becomes its own tile you tap into,
  // rather than one giant scroll of every expired Spark ever posted.
  const archivedByDay = React.useMemo(() => {
    const groups: Record<string, any[]> = {};
    // Today's live Sparks + your real archived ones, so "New" works for both.
    const seen = new Set<string>();
    [...activeSparks, ...archivedSparks].forEach(s => {
      if (!s?.id || seen.has(s.id)) return;
      seen.add(s.id);
      const day = new Date(s.createdAt || s.expiresAt - 86400000).toDateString();
      if (!groups[day]) groups[day] = [];
      groups[day].push(s);
    });
    return Object.entries(groups)
      .sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime())
      .map(([day, sparks]) => ({ day, sparks: sparks.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)) }));
  }, [archivedSparks, activeSparks]);

  const handleOpenArchiveDay = (day: string, daySparks: any[]) => {
    setActiveHighlightName(new Date(day).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' }));
    setIsHighlightViewer(true);
    setActiveHighlightGroup([{
      userId: 'archive',
      id: `archive_${day}`,
      user: { id: 'archive', displayName: user?.username || 'You', username: user?.handle || '', avatar: user?.avatar },
      sparks: daySparks,
      hasViewed: true,
      isOwn: true,
    }]);
  };

  const handleOpenRealHighlights = (startIndex: number) => {
    if (realHighlightSparks.length === 0) return;
    setActiveHighlightName('Highlighted');
    setIsHighlightViewer(true);
    // `userId: 'real_highlights'` is how the shared SparkViewer's onDelete
    // callback (below) tells this group apart from a local named-highlight
    // collection or the "My Sparks" active-sparks group, and routes a
    // delete to the real unhighlightSpark() call instead of local
    // highlight-array bookkeeping.
    setActiveHighlightGroup([{
      userId: 'real_highlights',
      id: 'real_highlights',
      user: { id: 'real_highlights', displayName: 'Highlighted', username: '', avatar: realHighlightSparks[0]?.user?.avatar },
      sparks: (() => {
        // Reorder so the tapped spark plays first, keeping the rest in
        // their existing order after it.
        const rest = realHighlightSparks.filter((_, i) => i !== startIndex);
        return [realHighlightSparks[startIndex], ...rest];
      })(),
      hasViewed: true,
      isOwn: true,
    }]);
  };

  const handleOpenActiveSparks = () => {
    setActiveHighlightName('My Sparks');
    setIsHighlightViewer(false);
    setActiveHighlightGroup([{
      userId: user?.id || 'me',
      id: user?.id || 'me',
      user: { id: user?.id || 'me', displayName: user?.fullName || 'You', username: user?.username || '', avatar: user?.avatar },
      isOwn: true,
      sparks: activeSparks,
      hasViewed: true,
    }]);
  };

  if (loading) {
    return (
      <div className="w-full h-full bg-skrim-bg flex flex-col items-center justify-center p-6 text-center">
        <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-neon-blue animate-spin mb-4" />
        <p className="text-sm text-gray-400">Loading identity cache...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full h-full bg-skrim-bg flex flex-col items-center justify-center p-6 text-center">
        <p className="text-red-400 font-bold mb-2">Sync Protocol Failed</p>
        <p className="text-white/60 text-xs mb-4">{error}</p>
        <button onClick={() => window.location.reload()} className="px-4 py-2 bg-neon-purple hover:bg-neon-purple/80 text-white font-bold rounded-xl text-xs">Retry</button>
      </div>
    );
  }

  const currentCover = user.cover || "none"; // Using none to show gradient

  return (
    <div className="identity-page w-full h-full overflow-y-auto no-scrollbar bg-skrim-bg relative pb-20">
      <AnimatePresence>
        {editorSrc && (
          <ImageEditor
            imageSrc={editorSrc}
            mode={editorMode}
            onSave={handleEditorSave}
            onClose={() => setEditorSrc(null)}
          />
        )}
      </AnimatePresence>
      <input type="file" ref={avatarInputRef} className="hidden" accept="image/*" onChange={(e) => handleQuickFileChange(e, 'avatar')} />
      <input type="file" ref={coverInputRef} className="hidden" accept="image/*" onChange={(e) => handleQuickFileChange(e, 'cover')} />
      
      {/* SECTION 1 - Profile Hero */}
      <div className="relative w-full h-[160px] md:h-[200px] cursor-pointer group" onClick={() => coverInputRef.current?.click()}>
        {bannerThemeId ? (
          <ChatBackground themeId={bannerThemeId} energyOn energyLevel={40} />
        ) : currentCover === 'none' ? (
          <div className="w-full h-full bg-gradient-to-br from-neon-purple to-neon-blue opacity-80 animate-pulse" />
        ) : (
          <img src={currentCover || null} alt="Cover" className="w-full h-full object-cover" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-skrim-bg to-transparent opacity-80" />

        {/* Center Camera Overlay */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition bg-black/30 backdrop-blur-sm">
          <div className="flex flex-col items-center text-white/90">
             <Camera className="w-8 h-8 mb-2 drop-shadow-md" />
             <span className="text-sm font-bold drop-shadow-md">Add Cover Photo</span>
          </div>
        </div>

        {/* Edit Cover / Theme Actions */}
        <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
          <button
            className="bg-black/60 backdrop-blur-md px-3 min-h-11 rounded-full text-xs font-semibold text-white border border-white/20 flex items-center gap-2 hover:bg-black/70 transition"
            onClick={(e) => { e.stopPropagation(); openThemeSheet(bannerThemeId); }}
          >
            <Palette className="w-3.5 h-3.5" /> Theme
          </button>
          <button
            className="bg-black/60 backdrop-blur-md px-3 min-h-11 rounded-full text-xs font-semibold text-white border border-white/20 flex items-center gap-2 hover:bg-black/70 transition"
            onClick={(e) => { e.stopPropagation(); coverInputRef.current?.click(); }}
          >
            <Camera className="w-3.5 h-3.5" /> Edit cover
          </button>
        </div>

        {/* Vibe Aura + Avatar */}
        <div className="absolute -bottom-[45px] left-6 z-20" onClick={e => e.stopPropagation()}>
          {/* 3D round I1: the avatar leans a little with the phone or a finger (flat on reduced motion). */}
          <Tilt3D maxDeg={14} shine={false} askButton={false} radius="9999px" still={!prefers3D(IDENTITY_3D_KEY)}>
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-r from-neon-purple to-neon-blue rounded-full blur-[20px] opacity-60 animate-pulse" />
            <div className="relative w-[90px] h-[90px] rounded-full p-[3px] bg-gradient-to-br from-neon-purple to-neon-blue" style={frameBackground(avatarFrame) ? { background: frameBackground(avatarFrame)! } : undefined}>
              <button type="button" aria-label="Change profile photo" onClick={() => avatarInputRef.current?.click()} className="w-full h-full rounded-full">
                {/* Low round 4 (IDN-B01): no photo shows the first letter, like the rest of the app. */}
                <UserAvatar src={user.avatar} name={user.displayName || user.username || '?'} size={84} className="w-full h-full border-4 border-skrim-bg" />
              </button>
              <div className="absolute top-1 right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-skrim-bg shadow-[0_0_8px_rgba(34,197,94,0.6)] pointer-events-none" />
              <button type="button" aria-label="Change profile photo" className="hit-44 absolute bottom-1 right-1 w-7 h-7 bg-neon-purple rounded-full border-2 border-skrim-bg flex items-center justify-center shadow-[0_0_10px_var(--color-neon-purple)]" onClick={() => avatarInputRef.current?.click()}>
                <Plus className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>
          </Tilt3D>
        </div>
      </div>

      {/* On a computer (lg and up) the page has two columns under the cover:
          your profile on the left, your dashboard on the right; your posts
          run full width below. Phones and tablets keep one column. This
          wrapper is the page's direct child, so it gets the centred
          960px column from index.css and everything inside keeps its own
          side spacing (the "Complete your profile" box used to lose its
          centring to its own margins and stick to the left). */}
      <div className="lg:grid lg:grid-cols-2 lg:gap-2 lg:items-start" data-testid="profile-columns">
      <div className="min-w-0" data-testid="profile-column-left">
      {/* SECTION 2 - Identity Info */}
      <div className="px-6 pt-14 pb-4 relative z-10">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-1">
              {/* Improvements round 8 (IDN-I08): tap your name, bio, city or link to change just that. */}
              <button type="button" className="group flex items-center gap-1.5 text-left min-h-9" aria-label="Edit your name"
                onClick={() => setQuickEdit({ field: 'name', initial: user.fullName || user.displayName || '' })}>
                <h1 className="text-xl font-bold text-white">{user.fullName || user.displayName || user.username?.replace('@', '') || 'No Name'}</h1>
                <Pencil className="w-3.5 h-3.5 text-white/30 group-hover:text-white/70" aria-hidden="true" />
              </button>
            </div>
            <p className="text-sm font-medium text-neon-purple mb-2.5" style={accentColor(profileAccent) ? { color: accentColor(profileAccent)! } : undefined}>
              {user.username?.startsWith('@') ? user.username : `@${user.username}`}
            </p>
            <div className="mb-4">
              <BadgeRow stats={{
                pulseScore: statsData.pulse,
                blazeRun: statsData.blaze,
                vibeRating: statsData.vibe,
                profileViews: statsData.views,
                followers: statsData.followers
              }} realBadgeIds={realStats?.badges ?? []} />
            </div>
            {user.bio ? (
              <button type="button" className="group block text-left text-sm text-gray-300 leading-relaxed mb-3 max-w-[90%]" aria-label="Edit your bio"
                onClick={() => setQuickEdit({ field: 'bio', initial: user.bio || '' })}>
                {user.bio}
                <Pencil className="inline w-3 h-3 ml-1.5 text-white/30 group-hover:text-white/70 align-baseline" aria-hidden="true" />
              </button>
            ) : (
              <button type="button" className="block text-left text-sm text-gray-500 mb-3 min-h-11 hover:text-gray-400" onClick={() => setQuickEdit({ field: 'bio', initial: '' })}>
                ✨ Add a bio to tell your story
              </button>
            )}

            {/* Status. Improvements round 2 (IDN-I05): tap to pick a quick status or set when it clears. */}
            {statusMessage ? (
              <button
                onClick={() => setShowStatusSheet(true)}
                aria-label={`Your status: ${statusMessage}. Change status`}
                className="flex items-start gap-1.5 mb-3 min-h-11 text-sm text-neon-blue hover:text-white transition-colors text-left"
              >
                <span className="w-2 h-2 mt-1.5 rounded-full bg-neon-blue animate-pulse shrink-0" />
                {/* Round 14 (IDN-B31): wraps onto two lines instead of cutting Hindi or Telugu words. */}
                <span className="flex flex-col">
                  <span className="line-clamp-2 break-words leading-relaxed">{statusMessage}</span>
                  {clearsLabel(statusExpiresAt) && <span className="text-[11px] text-white/40">{clearsLabel(statusExpiresAt)}</span>}
                </span>
              </button>
            ) : (
              <button
                onClick={() => setShowStatusSheet(true)}
                className="flex items-center gap-1.5 mb-3 min-h-11 text-sm text-white/50 hover:text-white transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" /> Set a status
              </button>
            )}
            
            <div className="flex flex-wrap gap-4 text-xs text-gray-400 mb-4">
              <button type="button" className="group flex items-center gap-1 min-h-9" aria-label={user.location ? 'Edit your city' : 'Add your city'}
                onClick={() => setQuickEdit({ field: 'location', initial: user.location || '' })}>
                <MapPin className="w-3.5 h-3.5" />
                <span>{user.location || 'Add your city'}</span>
                <Pencil className="w-3 h-3 text-white/30 group-hover:text-white/70" aria-hidden="true" />
              </button>
              <button type="button" className="group flex items-center gap-1 min-h-9" aria-label={getProfileLinks(user).length ? 'Edit your first link' : 'Add a link'}
                onClick={() => setQuickEdit({ field: 'link', initial: getProfileLinks(user)[0]?.url || '' })}>
                <LinkIcon className="w-3.5 h-3.5" />
                <span>{getProfileLinks(user).length ? 'Edit link' : 'Add a link'}</span>
              </button>
            </div>
            {getProfileLinks(user).length > 0 && (
              <div className="flex flex-col gap-1.5 mb-4">
                {getProfileLinks(user).map((link, i) => (
                  <a
                    key={`bio-link-${link.id || i}_${i}`}
                    href={link.url.startsWith('http') ? link.url : `https://${link.url}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-neon-blue hover:text-neon-purple transition w-fit"
                  >
                    <LinkIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-[220px]">{link.label ? `${link.label} · ` : ''}{link.url.replace(/^https?:\/\//, '')}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* STATS ROW */}
        <div className="flex gap-8 mb-6">
          <div className="flex flex-col">
            <span className="text-lg font-bold text-white leading-none">{posts.length}</span>
            <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Posts</span>
          </div>
          <button type="button" onClick={() => user?.id && setFollowListKind('followers')} className="flex flex-col text-left cursor-pointer hover:opacity-80 transition min-h-[44px] justify-center" aria-label="See your followers">
            <span className="text-lg font-bold text-white leading-none">{shownFollowCounts ? shownFollowCounts.followers : '—'}</span>
            <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Followers</span>
          </button>
          <button type="button" onClick={() => user?.id && setFollowListKind('following')} className="flex flex-col text-left cursor-pointer hover:opacity-80 transition min-h-[44px] justify-center" aria-label="See who you follow">
            <span className="text-lg font-bold text-white leading-none">{shownFollowCounts ? shownFollowCounts.following : '—'}</span>
            <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Following</span>
          </button>
        </div>

        {/* SECTION 3 - Action Buttons */}
        <div className="flex gap-2 mb-8">
          <button 
            className="flex-1 min-w-0 py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 transition-colors rounded-xl text-sm font-semibold text-white backdrop-blur-md flex items-center justify-center gap-2 whitespace-nowrap"
            onClick={() => setIsEditing(true)}
          >
            <Pencil className="w-4 h-4" /> Edit Profile
          </button>
          {/* Improvements round 8 (IDN-I03): see your profile as someone new or a follower. */}
          <button
            className="w-11 h-11 bg-white/5 border border-white/10 hover:bg-white/10 transition-colors rounded-xl flex items-center justify-center shrink-0"
            onClick={() => setShowVisitorPreview(true)}
            title="View as visitor"
            aria-label="View as visitor"
          >
            <Eye className="w-4 h-4 text-white" />
          </button>
          <button 
            className="flex-1 py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 transition-colors rounded-xl text-sm font-semibold text-white backdrop-blur-md flex items-center justify-center gap-2"
            onClick={() => setShowShareSheet(true)}
          >
            <Share className="w-4 h-4" /> Share
          </button>
          <button 
            className="w-11 h-11 bg-white/5 border border-white/10 hover:bg-white/10 transition-colors rounded-xl flex items-center justify-center shrink-0"
            onClick={() => setShowQRScanner(true)}
            title="QR code"
            aria-label="QR code"
          >
            <QrCode className="w-4 h-4 text-white" />
          </button>
          <button 
            className="min-w-11 h-11 px-3 gap-1.5 bg-white/5 border border-white/10 hover:bg-white/10 transition-colors rounded-xl flex items-center justify-center shrink-0"
            onClick={() => setShowSettingsMenu(true)}
            aria-label="Settings"
            data-testid="profile-settings-button"
          >
            {/* Improvements round 2 (SET-I13): the button says "Settings" where there's room. */}
            <Settings className="w-4 h-4 text-white" />
            <span className="hidden min-[400px]:inline text-sm font-semibold text-white">Settings</span>
          </button>
        </div>
      </div>



      <FestivalHintCard onTry={(themeId) => openThemeSheet(themeId)} />

      {/* Improvements round 2 (IDN-I09): Profile | Dashboard on phones, so your posts are near the top. */}
      <div className="md:hidden px-6 mb-5">
        <div role="tablist" aria-label="Profile or dashboard" className="grid grid-cols-2 p-1 rounded-2xl bg-white/5 border border-white/10" data-testid="profile-segments">
          {([['profile', 'Profile'], ['dashboard', 'Dashboard']] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={phoneView === id}
              onClick={() => setPhoneView(id)}
              className={`min-h-11 rounded-xl text-sm font-bold transition ${phoneView === id ? 'bg-white/15 text-white' : 'text-white/50 hover:text-white'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Profile Completion Banner — round 14 (IDN-B32): shown near the top, under your profile buttons, so it's seen first. */}
      {(() => {
        const tasks = [
          { id: 'avatar', label: 'Add a profile photo', done: !!user?.avatar, action: () => { avatarInputRef.current?.click(); } },
          { id: 'bio', label: 'Write your bio', done: !!(user?.bio && user.bio.trim().length > 0), action: () => setIsEditing(true) },
          { id: 'website', label: 'Add a link', done: getProfileLinks(user).length > 0, action: () => setIsEditing(true) },
          { id: 'location', label: 'Add your location', done: !!(user?.location && user.location.trim().length > 0), action: () => setIsEditing(true) },
        ];
        const done = tasks.filter(t => t.done).length;
        const pct = Math.round((done / tasks.length) * 100);
        if (pct === 100) return null;
        const nextTask = tasks.find(t => !t.done);
        return (
          <div className="mx-6 mb-6 bg-neon-purple/10 border border-neon-purple/20 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-white font-bold text-sm">Complete your profile</p>
              <span className="text-neon-purple-text text-xs font-black">{pct}%</span>
            </div>
            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mb-3">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                className="h-full bg-gradient-to-r from-neon-purple to-neon-blue rounded-full"
              />
            </div>
            <div className="flex items-center justify-between">
              <p className="text-white/70 text-sm">{nextTask?.label}</p>
              <button
                onClick={nextTask?.action}
                className="min-h-11 text-sm font-bold text-neon-purple-text hover:text-white transition px-4 rounded-xl bg-neon-purple/20 active:scale-95"
              >
                Add
              </button>
            </div>
          </div>
        );
      })()}

      {/* SECTION 3.5 - Spark Highlights */}
      <div className="px-6 mb-8">
         <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 items-start">
            {/* Create New Highlight / Archive access button */}
            <button
              onClick={() => {
                setShowArchiveSheet(true);
              }}
              className="flex flex-col items-center gap-2 shrink-0 group text-left cursor-pointer"
            >
              <div className="w-16 h-16 rounded-full border-2 border-dashed border-white/20 flex items-center justify-center bg-white/5 hover:bg-white/10 hover:border-white/40 active:scale-95 transition-all">
                <Plus className="w-6 h-6 text-gray-400 group-hover:text-white" />
              </div>
              <span className="text-[11px] font-semibold text-gray-400 group-hover:text-white mt-1">New</span>
            </button>

            {activeSparks.length > 0 && (
              <button
                onClick={handleOpenActiveSparks}
                className="flex flex-col items-center gap-2 shrink-0 group text-left cursor-pointer"
              >
                <div className="w-16 h-16 rounded-full p-[3px] bg-gradient-to-br from-neon-purple via-[#FF00D6] to-neon-blue flex items-center justify-center relative active:scale-95 transition-all shadow-[0_0_12px_rgba(176,38,255,0.4)] animate-pulse">
                  <div className="w-full h-full rounded-full border-2 border-skrim-bg overflow-hidden bg-black flex items-center justify-center">
                    <span className="text-xl">⚡</span>
                  </div>
                  <div className="absolute -bottom-1 -right-1 bg-neon-purple text-[8px] font-bold text-white px-1.5 py-0.5 rounded-full border border-skrim-bg">
                    LIVE
                  </div>
                </div>
                <span className="text-[11px] font-bold text-neon-purple group-hover:text-white mt-1">My Sparks</span>
              </button>
            )}

            {restoredHighlights.map((h, i) => {
              const cover = h.cover;
              const isImage = cover?.startsWith('http') || cover?.startsWith('data:');
              const bgs: Record<string, string> = {
                'purple': `linear-gradient(to bottom right, ${COLORS.primary.neonPurple}, ${COLORS.primary.neonBlue})`,
                'rose': 'linear-gradient(to bottom, #FF416C, #FF4B2B)',
                'dark': '#121212',
                'orange-red': 'linear-gradient(to bottom right, #FF8A00, #FF0000)',
                'cyan-blue': 'linear-gradient(to bottom right, #00FFFF, #0000FF)',
                'green-teal': 'linear-gradient(to bottom right, #00FF00, #008080)',
                'pink-purple': 'linear-gradient(to bottom right, #FF00FF, #800080)',
                'gold-orange': `linear-gradient(to bottom right, ${COLORS.gold}, #FFA500)`,
              };
              const bgStyle = isImage ? {} : { background: cover?.includes('gradient') || cover?.startsWith('#') ? cover : (bgs[cover] || bgs['purple']) };

              return (
                <motion.div 
                  key={`${h.id || ""}_${i}`} 
                  animate={{ scale: pressingId === h.id ? 0.9 : 1 }}
                  onMouseDown={() => {
                    setPressingId(h.id);
                    pressTimer.current = setTimeout(() => {
                      setPressingId(null);
                      setActiveHighlightOptions(h);
                    }, 600);
                  }}
                  onMouseUp={() => {
                    if (pressTimer.current) clearTimeout(pressTimer.current);
                    if (pressingId === h.id) {
                      setPressingId(null);
                      handleHighlightClick(h);
                    }
                  }}
                  onMouseLeave={() => {
                    if (pressTimer.current) clearTimeout(pressTimer.current);
                    setPressingId(null);
                  }}
                  onTouchStart={() => {
                    setPressingId(h.id);
                    pressTimer.current = setTimeout(() => {
                      setPressingId(null);
                      setActiveHighlightOptions(h);
                    }, 600);
                  }}
                  onTouchEnd={() => {
                    if (pressTimer.current) clearTimeout(pressTimer.current);
                    if (pressingId === h.id) {
                      setPressingId(null);
                      handleHighlightClick(h);
                    }
                  }}
                  onContextMenu={(e) => {
                    // Improvements round 2 (IDN-I01): right-click opens Rename/Delete too.
                    e.preventDefault();
                    if (pressTimer.current) clearTimeout(pressTimer.current);
                    setPressingId(null);
                    setActiveHighlightOptions(h);
                  }}
                  className="flex flex-col items-center gap-2 shrink-0 cursor-pointer group relative"
                >
                  <HighlightAvatar emoji={h.emoji || "✨"} theme={bgStyle.background as string} size={64} />
                  {/* Improvements round 2 (IDN-I01): a visible "⋯" opens Rename/Delete. Press-and-hold still works. */}
                  <button
                    type="button"
                    aria-label={`Options for highlight ${h.title}`}
                    data-testid="highlight-options-button"
                    onMouseDown={(e) => e.stopPropagation()}
                    onMouseUp={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    onTouchEnd={(e) => e.stopPropagation()}
                    onClick={(e) => { e.stopPropagation(); setActiveHighlightOptions(h); }}
                    className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-black/80 border border-white/20 text-white text-sm leading-none flex items-center justify-center hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-blue after:absolute after:-inset-2 after:content-['']"
                  >
                    ⋯
                  </button>
                  <span className="w-20 text-center text-xs font-semibold text-gray-300 pointer-events-none mt-1 leading-snug line-clamp-2 break-words">{h.title}</span>
                </motion.div>
              );
            })}
         </div>
      </div>
      </div>

      <div className="min-w-0 lg:pt-6" data-testid="profile-column-right">
      <div className={phoneView === 'profile' ? 'hidden md:block' : ''} data-testid="profile-view-dashboard">
      {/* SECTION 4 - Quick Stats Cards */}
      {(statsError || countsFailed) && (
        <div className="mx-6 mb-3 flex items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2" role="status">
          <span className="text-xs text-amber-200">Some of your numbers couldn't load.</span>
          <button
            type="button"
            className="text-xs font-semibold text-amber-200 underline min-h-[44px] px-2"
            onClick={() => { void refreshStats(); setRefreshTrigger((n) => n + 1); }}
          >
            Try again
          </button>
        </div>
      )}
      {showingCached && !statsError && (
        <p className="px-6 -mt-1 mb-2 text-[11px] text-white/40" role="status" data-testid="profile-numbers-updating">Showing your last numbers · updating…</p>
      )}
      <div className="flex overflow-x-auto no-scrollbar gap-3 px-6 mb-8 snap-x md:grid md:grid-cols-4 lg:grid-cols-2 md:overflow-visible">
        {[
          { icon: Zap, color: 'text-yellow-400', glow: 'group-hover:border-yellow-400/50 group-hover:shadow-[0_0_15px_rgba(250,204,21,0.2)]', label: 'Pulse Score', type: 'pulse', val: statsData.pulse, suffix: '', decimals: 0, atRisk: false, unrated: false },
          { icon: Calendar, color: realStats?.isAtRisk ? 'text-red-500' : 'text-orange-500', glow: 'group-hover:border-orange-500/50 group-hover:shadow-[0_0_15px_rgba(249,115,22,0.2)]', label: realStats?.isAtRisk ? '⚠️ At Risk' : 'Blaze Run', type: 'blaze', val: statsData.blaze, suffix: statsData.blaze === 1 ? ' day' : ' days', decimals: 0, atRisk: !!realStats?.isAtRisk, unrated: false },
          { icon: Eye, color: 'text-blue-400', glow: 'group-hover:border-blue-400/50 group-hover:shadow-[0_0_15px_rgba(96,165,250,0.2)]', label: 'Profile Views', type: 'views', val: statsData.views, suffix: '', decimals: 0, atRisk: false, unrated: false },
          { icon: Smile, color: 'text-pink-500', glow: 'group-hover:border-pink-500/50 group-hover:shadow-[0_0_15px_rgba(236,72,153,0.2)]', label: 'Vibe Rating', type: 'vibe', val: statsData.vibe, suffix: '', decimals: 1, atRisk: false, unrated: !hasRealRating },
        ].map((stat, i) => (
          <button
            key={stat.label}
            onClick={() => setActiveStatType(stat.type as any)}
            className={`shrink-0 w-[140px] md:w-auto text-left snap-center bg-white/5 backdrop-blur-md border rounded-2xl p-4 flex flex-col justify-between transition-all duration-300 hover:scale-[1.03] cursor-pointer group relative overflow-hidden ${stat.atRisk ? 'border-red-500/40' : 'border-white/10'} ${stat.glow}`}
          >
            <div className="absolute inset-0 w-[200%] h-full bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-[150%] group-hover:animate-[shimmer_1.5s_infinite]" />

            <stat.icon className={`w-5 h-5 mb-3 ${stat.color} drop-shadow-[0_0_8px_currentColor] relative z-10 ${stat.atRisk ? 'animate-pulse' : ''}`} />
            <div className="relative z-10">
              <p className={`text-[10px] uppercase tracking-wider font-bold mb-1 ${stat.atRisk ? 'text-red-400' : 'text-gray-400'}`}>{stat.label}</p>
              <p className={`text-xl font-bold whitespace-nowrap ${stat.atRisk ? 'text-red-400' : 'text-white'}`}>
                {!realStats && !cachedNumbers ? (
                  <span className="text-gray-500" aria-label="Not loaded yet">—</span>
                ) : stat.unrated ? (
                  <span className="text-sm font-bold text-gray-500">Not yet rated</span>
                ) : (
                  <CountUp end={stat.val} decimals={stat.decimals} suffix={stat.suffix} />
                )}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* SECTION 4.5 - Daily Missions. On a computer (lg and up) the left
          sidebar already shows them, so the page doesn't repeat them. */}
      <div className="lg:hidden">
        <DailyMissionsCard />
      </div>

      {/* Creator round 1: every account is a creator — the tools live here. */}
      <CreatorToolsCard pulseScore={realStats ? realStats.pulseScore : null} />

      {/* Log out lives only in Settings (at the bottom), like other apps:
          it's rarely used and easy to tap by mistake here. Settings opens
          the same confirm dialog below ('logout' in the settings handler). */}

      {/* SECTION 5 - People you may know: real suggestions from the server
          (popular accounts you don't follow yet). Hidden when there are none. */}
      {suggestedPeople.length > 0 && (
      <div className="mb-8">
        <div className="px-6 flex justify-between items-center mb-4">
          <h3 className="text-sm font-bold text-white">People you may know</h3>
          <div className="flex items-center gap-1">
            {shownFollowCounts?.following === 0 && suggestedPeople.length > 1 && (
              <button
                type="button"
                onClick={() => void followAllSuggestions()}
                disabled={followingAll}
                data-testid="follow-all-suggestions"
                className="min-h-11 px-3 rounded-full bg-neon-purple/20 border border-neon-purple/40 text-xs font-bold text-white disabled:opacity-50"
              >
                {followingAll ? 'Following…' : `Follow all ${suggestedPeople.length}`}
              </button>
            )}
            <button type="button" onClick={() => navigate('/discover')} className="min-h-11 px-2 text-xs text-neon-purple-text hover:underline font-semibold">See all</button>
          </div>
        </div>
        <div className="flex overflow-x-auto no-scrollbar gap-4 px-6 snap-x">
          {suggestedPeople.map((mu, i) => (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.1 }}
              key={mu.userId} 
              onClick={() => mu.username && navigate(`/profile/${mu.username}`)}
              className="shrink-0 w-[140px] snap-center bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-4 flex flex-col items-center relative cursor-pointer hover:bg-white/10 transition"
            >
              <button
                aria-label={`Hide ${mu.displayName || mu.username}`}
                className="absolute top-1 right-1 w-11 h-11 rounded-full flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/10"
                onClick={(e) => { e.stopPropagation(); dismissSuggestion(mu.userId); }}
              >
                <X className="w-4 h-4" />
              </button>
              <div className="w-16 h-16 rounded-full p-0.5 bg-gradient-to-br from-neon-purple to-neon-blue mb-3">
                <img src={mu.avatarUrl || DEFAULT_AVATAR} alt={mu.username || ''} className="w-full h-full rounded-full border-2 border-skrim-bg object-cover" />
              </div>
              <div className="flex items-center gap-1 w-full justify-center">
                 <p className="text-sm font-bold text-white text-center truncate">{mu.displayName || mu.username}</p>
              </div>
              {/* Low round 4 (IDN-B34): 12 px, readable contrast. */}
              <p className="text-xs text-white/70 mb-1 truncate max-w-full">@{mu.username}</p>
              <p className="text-xs text-white/60 mb-1">{mu.followerCount.toLocaleString()} {mu.followerCount === 1 ? 'follower' : 'followers'}</p>
              {/* Improvements round 2 (IDN-I14): why we suggest them. */}
              <p className="text-[11px] text-neon-blue/90 mb-3 text-center line-clamp-2 min-h-[2.2em]" data-testid="suggestion-reason">{suggestionReasonText(mu)}</p>
              <div onClick={(e) => e.stopPropagation()} className="w-full">
                <FollowButton userId={mu.userId} className="w-full justify-center min-h-11 text-xs" />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
      )}

      </div>
      </div>
      </div>

      {/* Improvements round 2 (IDN-I09): on phones the Profile view shows your posts; Dashboard shows the rest. */}
      <div className={phoneView === 'dashboard' ? 'hidden md:block' : ''} data-testid="profile-view-posts">
      {/* SECTION 6 - Content Tabs */}
      <div className="sticky top-0 z-30 bg-skrim-bg/90 backdrop-blur-xl border-b border-white/10">
        <div role="tablist" aria-label="Profile sections" className="flex overflow-x-auto no-scrollbar px-2">
          {[
            // Low round 4 (IDN-B33): the same icons as on other people's profiles.
            { id: 'posts', icon: <LayoutGrid className="w-4 h-4" />, label: 'Posts' },
            { id: 'vibes', icon: <PlaySquare className="w-4 h-4" />, label: 'Vibes' },
            { id: 'saved', icon: <Bookmark className="w-4 h-4" />, label: 'Saved' },
            { id: 'reposts', icon: <Repeat className="w-4 h-4" />, label: 'Reposts' },
            { id: 'tagged', icon: <UserIcon className="w-4 h-4" />, label: 'Tagged' },
            { id: 'portfolio', icon: <Briefcase className="w-4 h-4" />, label: 'Portfolio' },
          ].map(tab => (
            <button 
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-3 min-h-12 flex flex-col items-center gap-1 min-w-[72px] relative transition-colors ${activeTab === tab.id ? 'text-neon-purple-text' : 'text-gray-400 hover:text-gray-200'}`}
            >
              {tab.icon}
              {/* Round 14 (IDN-B25): each tab shows its name, not just an icon. */}
              <span className="text-[11px] font-semibold leading-none whitespace-nowrap">{tab.label}</span>
              {activeTab === tab.id && (
                <motion.div layoutId="tab-indicator" className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-neon-purple to-neon-blue shadow-[0_-2px_10px_rgba(176,38,255,0.8)]" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="min-h-[400px]">
        {/* Low round 4 (IDN-B06): the Posts tab says when there's nothing yet, like the other tabs. */}
        {activeTab === 'posts' && sortedPosts.length === 0 && (
          <div className="text-center py-20 text-gray-500 text-sm flex flex-col items-center justify-center gap-3 px-4">
            <LayoutGrid className="w-10 h-10 text-gray-600 mb-1 opacity-50" />
            <p className="font-medium text-white/50 text-base">No posts yet</p>
            <p className="text-xs text-gray-500 max-w-xs leading-relaxed">Posts you share on Pulse show up here.</p>
          </div>
        )}
        {activeTab === 'posts' && sortedPosts.length > 0 && (
          <div className="grid grid-cols-3 gap-0.5 pt-0.5">
            {(() => {
              const sortedUrls = sortedPosts.map((post, idx) => {
                if (post.type === 'video_thumb' || post.videoSrc) {
                  return post.thumbnail || post.image || post.videoSrc || '';
                }
                if (post.image) return post.image;
                if (post.images && post.images.length > 0) return post.images[0];
                if (post.text) {
                  const bg = post.bgColor || '#110022';
                  const textContent = post.text.length > 80 ? post.text.substring(0, 80) + '...' : post.text;
                  const escapedText = textContent.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
                  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
                    <rect width="100%" height="100%" fill="${bg}" />
                    <foreignObject x="40" y="40" width="320" height="320">
                      <div xmlns="http://www.w3.org/2000/svg" style="color: white; font-family: sans-serif; font-size: 20px; font-weight: bold; text-align: center; height: 100%; display: flex; align-items: center; justify-content: center; word-break: break-word; overflow: hidden; padding: 10px; box-sizing: border-box;">
                        ${escapedText}
                      </div>
                    </foreignObject>
                  </svg>`;
                  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
                }
                return DEFAULT_TILE; // no random stock photo for posts without media
              });
              return sortedPosts.map((post, i) => {
                const url = sortedUrls[i];
                const isPinned = pinnedPostIds.includes(post.id);
                const isTextOnly = !post.image && (!post.images || post.images.length === 0) && !post.videoSrc && !post.type?.includes('video') && post.text;
                return (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: (i % 9) * 0.05 }}
                  key={`${post.id || ""}_${i}`} 
                  className="aspect-square bg-white/5 relative group cursor-pointer overflow-hidden"
                  onClick={() => setSelectedMedia({ 
                    index: i, 
                    type: 'post', 
                    urls: sortedUrls,
                    users: sortedPosts
                  })}
                >
                  {(post as any).sealed ? (
                    // Low round 6 (PUL-B42): a sealed Time Capsule shows a lock, not an empty picture.
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#1a0030] to-[#00101a] text-center p-2" aria-label="Sealed Time Capsule">
                      <Lock className="w-6 h-6 text-neon-purple" />
                      <span className="text-[10px] sm:text-xs font-semibold text-white/80 leading-tight">
                        {(post as any).unlockAt ? `Opens ${new Date((post as any).unlockAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : 'Sealed'}
                      </span>
                    </div>
                  ) : isTextOnly ? (
                    // Improvements round 8 (IDN-I10): a mood colour, the post type and its reactions.
                    <TextPostTile post={post} />
                  ) : (post.videoSrc || post.type === 'video_thumb' || post.type?.includes('video') || url?.startsWith('data:video/')) ? (
                    <div className="w-full h-full relative overflow-hidden group/vid">
                      {url?.startsWith('data:video/') || (!post.thumbnail && !post.image && post.videoSrc) ? (
                        <video 
                          src={post.videoSrc || url || null} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                          muted 
                          playsInline
                          preload="metadata"
                        />
                      ) : (
                        <img 
                          src={url || post.image || post.thumbnail || null} 
                          alt="post" 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                        />
                      )}
                      <div className="absolute top-2 right-2 bg-black/60 p-1.5 rounded-lg backdrop-blur-md z-10 flex items-center justify-center">
                        <PlaySquare className="w-4 h-4 text-neon-blue" />
                      </div>
                    </div>
                  ) : (
                    url ? (
                      <img src={url} alt="post" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                      <div className="w-full h-full bg-white/5" aria-hidden="true" />
                    )
                  )}
                  {isPinned && (
                    <div className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center pointer-events-none">
                      <Pin className="w-3 h-3 text-neon-blue fill-neon-blue" />
                    </div>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePinPost(user?.username || '', (post as any).serverPostId || post.id).catch((err: any) => window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `⚠️ ${err?.message || "Couldn't pin that post"}` })));
                    }}
                    // Medium round 4 (PUL-B41): always visible and big enough to tap on a phone.
                    className="absolute top-1 right-1 w-10 h-10 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 transition active:scale-90"
                    title={isPinned ? 'Unpin post' : 'Pin to top of profile'}
                    aria-label={isPinned ? 'Unpin post' : 'Pin to top of profile'}
                  >
                    {isPinned ? <PinOff className="w-3.5 h-3.5 text-white" /> : <Pin className="w-3.5 h-3.5 text-white" />}
                  </button>
                </motion.div>
              )});
            })()}
          </div>
        )}
        
        {activeTab === 'vibes' && (
          <div className="grid grid-cols-3 gap-0.5 pt-0.5">
            {userVibes.length === 0 ? (
              <div className="col-span-3 text-center py-20 text-gray-500 text-sm flex flex-col items-center justify-center gap-3 px-4">
                <PlaySquare className="w-10 h-10 text-gray-600 mb-1 opacity-50" />
                <p className="font-medium text-white/50 text-base">No vibes posted yet</p>
                <p className="text-xs text-gray-500 max-w-xs leading-relaxed">
                  Share your thoughts, photos, or videos in the Vibes section to see them here on your profile.
                </p>
              </div>
            ) : (
              userVibes.map((vibe, i) => {
                const isVideo = !!vibe.videoSrc;
                const isTextOnly = !vibe.thumbnail && !vibe.videoSrc;
                const url = vibe.thumbnail || vibe.videoSrc || '';
                
                return (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: (i % 6) * 0.05 }}
                    key={`${vibe.id || ""}_${i}`} 
                    className="aspect-[9/16] bg-white/5 relative group cursor-pointer overflow-hidden"
                    onClick={() => setSelectedMedia({ 
                      index: i, 
                      type: 'vibe', 
                      urls: userVibes.map(v => v.thumbnail || v.videoSrc || ''),
                      users: userVibes
                    })}
                  >
                    {isTextOnly ? (
                      <div 
                        className="w-full h-full flex items-center justify-center p-4 text-center select-none"
                        style={{ 
                          backgroundColor: vibe.bgColor || undefined,
                          backgroundImage: !vibe.bgColor ? 'linear-gradient(to bottom right, #1b0a2a, #0D0D14, #0d0010)' : undefined
                        }}
                      >
                        <span className="text-white font-bold text-[10px] sm:text-xs line-clamp-6 break-words leading-snug">
                          {vibe.caption}
                        </span>
                      </div>
                    ) : isVideo ? (
                      <video 
                        src={vibe.videoSrc || null} 
                        muted 
                        playsInline 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                      />
                    ) : (
                      <img 
                        src={vibe.thumbnail || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80' || null} 
                        alt="vibe thumbnail" 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                      />
                    )}
                    
                    <div className="absolute top-2 right-2">
                       <PlaySquare className="w-4 h-4 text-white drop-shadow-md" />
                    </div>
                    
                    {vibe.isReshare && (
                      <div className="absolute top-2 left-2 bg-neon-blue/85 backdrop-blur-md px-1.5 py-0.5 rounded-md z-10 flex items-center gap-1 border border-neon-blue/30 shadow-md">
                        <Repeat className="w-3 h-3 text-black" />
                        <span className="text-[8px] font-black text-black">RESHARE</span>
                      </div>
                    )}
                    
                    {isVideo && !vibe.isReshare && (
                      <div className="absolute top-2 left-2 bg-black/60 p-1 rounded text-[8px] text-neon-blue font-bold tracking-wider">
                        VIDEO
                      </div>
                    )}
                    
                    <div className="absolute bottom-2 left-2 flex items-center gap-1 text-white text-[10px] font-bold drop-shadow-md">
                       <PlaySquare className="w-3 h-3 fill-white/80" /> {vibe.pulseCount || 0}
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'saved' && (
          <div className="flex flex-col">
            <div className="flex px-4 py-0 gap-6 border-b border-white/5">
              <span className="text-sm font-semibold py-3 px-1 text-white border-b-2 border-white">
                Bookmarks
              </span>
            </div>

            {(() => {
              const folders = Array.from(new Set(Object.values(savedCollections || {}).filter(Boolean))).sort();
              if (folders.length === 0) return null;
              return (
                <div className="flex gap-2 overflow-x-auto px-4 py-2" data-testid="saved-folder-chips">
                  {['', ...folders].map((f) => (
                    <button key={f || 'all'} type="button" onClick={() => setSavedFolder(f)} aria-pressed={savedFolder === f}
                      className={`shrink-0 min-h-11 px-3 rounded-full text-xs font-semibold border ${savedFolder === f ? 'bg-neon-purple/20 border-neon-purple/40 text-white' : 'border-white/10 text-white/60'}`}>
                      {f || 'All'}
                    </button>
                  ))}
                </div>
              );
            })()}
            <div className="grid grid-cols-3 gap-0.5 pt-0.5">
              {shownSaved.length === 0 ? (
                 <div className="col-span-3 text-center py-20 text-gray-500 text-sm">{savedFolder ? 'Nothing in this folder yet.' : 'No saved posts yet.'}</div>
              ) : shownSaved.map((item, i) => {
                const isVideo = !!(item.videoSrc || item.type === 'video' || (item.id?.startsWith('reel') || (item.id?.startsWith('vibe') && item.type !== 'image' && item.type !== 'text' && !item.bgColor)));
                const url = item.image || item.videoImageHover || item.videoImage || item.thumbnail;
                return (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: (i % 6) * 0.05 }}
                  key={`saved-${item.id || ""}_${i}`} className="aspect-square bg-white/5 relative group cursor-pointer overflow-hidden"
                  onClick={() => setSelectedMedia({ 
                    index: i, 
                    type: (item.id?.startsWith('vibe') || item.id?.startsWith('reel') || isVideo) ? 'vibe' : 'saved', 
                    isSavedTab: true,
                    urls: shownSaved.map(it => it.videoSrc || it.image || it.videoImageHover || it.videoImage || it.thumbnail || ''),
                    users: shownSaved.map((it: any) => ({ ...it, username: it.handle || it.userName || it.user?.username || '@someone', avatar: it.avatar || it.userAvatar || it.user?.avatar || DEFAULT_AVATAR }))
                  })}
                >
                  {url ? (
                    <img src={url || null} alt="saved" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : item.videoSrc ? (
                    <video 
                      src={item.videoSrc || null} 
                      muted 
                      playsInline 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                    />
                  ) : (
                    <div 
                      className="w-full h-full flex flex-col items-center justify-center p-3 text-center text-[10px] font-bold overflow-hidden select-none"
                      style={{ backgroundColor: item.bgColor || item.colorTag || '#3B0066' }}
                    >
                      <span className="text-white/80 line-clamp-4 leading-normal">{item.caption || item.text}</span>
                    </div>
                  )}
                  {isVideo && <div className="absolute top-2 left-2"><PlaySquare className="w-4 h-4 text-white drop-shadow-md" /></div>}
                  <div className="absolute top-2 right-2"><Bookmark className="w-4 h-4 fill-neon-blue text-neon-blue drop-shadow-md" /></div>
                </motion.div>
              )})}
            </div>
          </div>
        )}

        {activeTab === 'reposts' && (
          <div className="grid grid-cols-3 gap-0.5 pt-0.5">
            {repostItems.length === 0 ? (
               <div className="col-span-3 text-center py-20 text-gray-500 text-sm">No reposts yet.</div>
            ) : repostItems.map((item, i) => {
              // repost objects: { originalPost, id, ... }
              const post = item.originalPost || item;
              const url = post.image || post.images?.[0] || post.videoImageHover || post.videoImage || post.thumbnail || post.videoSrc || `https://picsum.photos/400/400?random=rp${i}`;
              const isVideo = post.id?.startsWith('reel') || post.type === 'video' || !!post.videoSrc;
              const isTextOnly = !post.image && !post.images?.[0] && !post.videoImageHover && !post.videoImage && !post.thumbnail && !post.videoSrc;
              const originalUser = post.user || post.userName || post.handle || '@someone';
              const originalHandle = typeof originalUser === 'object' ? originalUser.username : originalUser;
              return (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: (i % 6) * 0.05 }}
                key={`repost-${item.id || ""}_${i}`}
                className="aspect-square bg-white/5 relative group cursor-pointer overflow-hidden"
                onClick={() => setSelectedMedia({
                  index: i,
                  type: 'repost',
                  urls: repostItems.map(it => { const p = it.originalPost || it; return p.image || p.images?.[0] || p.videoImageHover || p.videoImage || p.thumbnail || p.videoSrc || `https://picsum.photos/400/400?random=rp${i}`; }),
                  users: repostItems.map(it => { const p = it.originalPost || it; const u = p.user || {}; return { ...p, username: (typeof u === 'object' ? u.username : u) || p.handle || '@someone', avatar: (typeof u === 'object' ? u.avatar : '') || p.avatar || '' }; })
                })}
              >
                {isTextOnly ? (
                  <div 
                    className="w-full h-full flex items-center justify-center p-4 text-center select-none"
                    style={{ 
                      backgroundColor: post.bgColor || undefined,
                      backgroundImage: !post.bgColor ? 'linear-gradient(to bottom right, #1b0a2a, #0D0D14, #0d0010)' : undefined
                    }}
                  >
                    <span className="text-white font-bold text-[10px] line-clamp-4 leading-snug">
                      {post.caption || post.text}
                    </span>
                  </div>
                ) : (post.videoSrc && !post.thumbnail && !post.image) ? (
                  <video 
                    src={post.videoSrc || null} 
                    muted 
                    playsInline 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                  />
                ) : (
                  <img src={url || null} alt="repost" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    onError={(e) => { e.currentTarget.style.display='none'; }}
                  />
                )}
                {/* Repost badge */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-2 py-1.5 flex items-center gap-1">
                  <Repeat className="w-3 h-3 text-green-400 shrink-0" />
                  <span className="text-[10px] text-green-400 font-bold truncate">{originalHandle}</span>
                </div>
                {isVideo && <div className="absolute top-2 left-2"><PlaySquare className="w-4 h-4 text-white drop-shadow-md" /></div>}
              </motion.div>
            )})}
          </div>
        )}

        {activeTab === 'tagged' && (
          taggedPosts.length === 0 ? (
            <div className="py-16 flex flex-col items-center justify-center text-center px-8 text-gray-500 gap-2">
              <UserIcon className="w-8 h-8 opacity-50" />
              <p className="font-medium text-white/60">No tagged posts yet</p>
              <p className="text-xs">When someone tags you in a Pulse post, it shows up here.</p>
            </div>
          ) : (
          <div className="grid grid-cols-3 gap-0.5 pt-0.5">
            {taggedPosts.map((post, i) => {
              const media = post.image || post.images?.[0] || post.thumbnail || '';
              return (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: (i % 6) * 0.05 }}
                key={`tagged-${post.id || ""}_${i}`} 
                className="aspect-square bg-white/5 relative group cursor-pointer overflow-hidden"
                onClick={() => setSelectedMedia({ 
                  index: i, 
                  type: 'tagged', 
                  urls: taggedPosts.map((p: any) => p.image || p.images?.[0] || p.thumbnail || DEFAULT_TILE),
                  users: taggedPosts,
                })}
              >
                {media ? (
                  <img src={media} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-3 text-center" style={{ background: post.bgColor || 'linear-gradient(to bottom right, #1a0030, #0d001a)' }}>
                    <span className="text-white font-bold text-[10px] sm:text-xs line-clamp-4 break-words leading-tight">{post.text || post.caption}</span>
                  </div>
                )}
                <div className="absolute bottom-2 left-2 flex items-center gap-1 text-[10px] text-white font-semibold drop-shadow-md">
                  <UserIcon className="w-3.5 h-3.5 fill-white text-white" />
                  <span className="truncate max-w-[80px]">{post.user}</span>
                </div>
              </motion.div>
            )})}
          </div>
          )
        )}

        {activeTab === 'portfolio' && (
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs text-gray-400 max-w-[70%] leading-relaxed">
                Showcase your work — projects, case studies, or anything you want visitors to see.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                {portfolioEntries.length > 1 && (
                  <button
                    onClick={() => {
                      if (!isReorderingPortfolio) setReorderDraft(portfolioEntries);
                      setIsReorderingPortfolio(v => !v);
                    }}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition active:scale-90 ${isReorderingPortfolio ? 'bg-neon-blue text-black' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
                    title={isReorderingPortfolio ? 'Done reordering' : 'Reorder entries'}
                  >
                    {isReorderingPortfolio ? <Check className="w-4 h-4" /> : <ArrowUpDown className="w-4 h-4" />}
                  </button>
                )}
                <button aria-label="Add portfolio entry"
                  onClick={() => { setEditingPortfolioEntry(null); setShowPortfolioComposer(true); }}
                  className="w-9 h-9 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-black flex items-center justify-center active:scale-90 transition"
                  title="Add portfolio entry"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </div>

            {portfolioEntries.length === 0 ? (
              <div className="text-center py-16 text-gray-500 text-sm flex flex-col items-center justify-center gap-3 px-4">
                <Briefcase className="w-10 h-10 text-gray-600 mb-1 opacity-50" />
                <p className="font-medium text-white/50 text-base">Your portfolio is empty</p>
                <p className="text-xs text-gray-500 max-w-xs leading-relaxed">
                  Add project cards with a title, description, cover image, and an optional link — visible to anyone who views your profile.
                </p>
              </div>
            ) : isReorderingPortfolio ? (
              <Reorder.Group
                axis="y"
                values={reorderDraft}
                onReorder={(next) => {
                  setReorderDraft(next);
                  reorderPortfolioEntries(user?.username || '', next.map(e => e.id)).catch(() => { setToastMessage("Couldn't save the new order."); setTimeout(() => setToastMessage(''), 3000); });
                }}
                className="flex flex-col gap-3"
              >
                {reorderDraft.map(entry => (
                  <Reorder.Item
                    key={entry.id}
                    value={entry}
                    className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-2xl p-3 cursor-grab active:cursor-grabbing"
                  >
                    <GripVertical className="w-4 h-4 text-white/30 shrink-0" />
                    {entry.mediaUrl ? (
                      <img src={entry.mediaUrl} alt={entry.title} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                        <Briefcase className="w-5 h-5 text-white/30" />
                      </div>
                    )}
                    <span className="text-sm font-semibold text-white truncate">{entry.title}</span>
                  </Reorder.Item>
                ))}
              </Reorder.Group>
            ) : (
              <div className="flex flex-col gap-4">
                {portfolioEntries.map(entry => (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden group"
                  >
                    {entry.mediaUrl && (
                      <div className="w-full aspect-video bg-black/30">
                        <img src={entry.mediaUrl} alt={entry.title} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <h3 className="text-white font-bold text-base leading-tight">{entry.title}</h3>
                        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition">
                          <button aria-label="Edit"
                            onClick={() => { setEditingPortfolioEntry(entry); setShowPortfolioComposer(true); }}
                            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5 text-white/70" />
                          </button>
                          <button aria-label="Delete"
                            onClick={() => removePortfolioEntry(user?.username || '', entry.id).catch(() => { setToastMessage("Couldn't delete it. Please try again."); setTimeout(() => setToastMessage(''), 3000); })}
                            className="w-7 h-7 rounded-full bg-white/10 hover:bg-red-500/20 flex items-center justify-center transition"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-white/70 hover:text-red-400" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap">{entry.description}</p>
                      {entry.externalLink && (
                        <a
                          href={entry.externalLink.startsWith('http') ? entry.externalLink : `https://${entry.externalLink}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs text-neon-blue hover:text-neon-purple transition mt-3"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate max-w-[260px]">{entry.externalLink.replace(/^https?:\/\//, '')}</span>
                        </a>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      </div>

      <PortfolioEntryComposer
        isOpen={showPortfolioComposer}
        onClose={() => { setShowPortfolioComposer(false); setEditingPortfolioEntry(null); }}
        username={user?.username || ''}
        editingEntry={editingPortfolioEntry}
      />

      {/* Banner Theme Picker — mirrors ChatThreadScreen.tsx's inline chat-theme-selector sheet */}
      {showBannerThemePicker && (
        <div className="fixed inset-0 z-[9999] flex flex-col justify-end">
          <div className="absolute inset-0 z-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowBannerThemePicker(false)} />
          <motion.div
            role="dialog" aria-modal="true" aria-label="Banner theme"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="sheet-panel w-full relative z-10 bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl p-6 flex flex-col max-h-[85vh] shadow-[0_-20px_50px_rgba(0,0,0,0.5)]"
          >
            <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto mb-6" />
            <div className="flex justify-between items-center mb-6">
              <span className="font-bold text-lg text-white flex items-center gap-2">
                <Palette className="w-5 h-5 text-neon-blue" /> Theme
              </span>
              <button onClick={() => setShowBannerThemePicker(false)} aria-label="Close" className="w-11 h-11 -mr-2 flex items-center justify-center text-white hover:text-white/70">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-2 no-scrollbar">
              <div className="w-full h-24 rounded-2xl mb-6 relative overflow-hidden border border-white/10">
                {previewBannerThemeId ? (
                  <ChatBackground themeId={previewBannerThemeId} energyOn energyLevel={40} />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white/40 text-xs font-medium">
                    Cover photo / default gradient
                  </div>
                )}
              </div>

              <AccentFramePicker accent={previewAccent} frame={previewFrame} onAccent={setPreviewAccent} onFrame={setPreviewFrame} />

              <div className="text-white/50 text-xs font-bold uppercase tracking-wider mb-3">Choose Theme</div>
              <div className="grid grid-cols-4 gap-3 mb-6">
                <button
                  onClick={() => setPreviewBannerThemeId('')}
                  className={`flex flex-col items-center gap-2 p-2 rounded-xl border transition-all ${!previewBannerThemeId ? 'border-neon-purple bg-white/10' : 'border-transparent hover:bg-white/5'}`}
                >
                  <div className="w-12 h-12 rounded-full relative overflow-hidden border border-white/10 shadow-lg flex items-center justify-center font-bold text-lg bg-gradient-to-br from-neon-purple to-neon-blue">
                    <X className="w-5 h-5 text-white/80" />
                  </div>
                  <span className="text-[10px] text-center font-medium leading-tight text-white/80">None</span>
                </button>
                {CHAT_THEMES.map(t => (
                  <button
                    key={t.id}
                    onClick={() => setPreviewBannerThemeId(t.id)}
                    className={`flex flex-col items-center gap-2 p-2 rounded-xl border transition-all ${previewBannerThemeId === t.id ? 'border-neon-purple bg-white/10' : 'border-transparent hover:bg-white/5'}`}
                  >
                    <div className="w-12 h-12 rounded-full relative overflow-hidden border border-white/10 shadow-lg flex items-center justify-center font-bold text-lg" style={{ backgroundColor: t.preview }}>
                      <div className="absolute top-0 right-0 w-8 h-8 rounded-full filter blur-md" style={{ backgroundColor: t.orbs[0] }} />
                      <div className="absolute bottom-0 left-0 w-8 h-8 rounded-full filter blur-md" style={{ backgroundColor: t.orbs[1] }} />
                      <span className="relative z-10 drop-shadow-md">{t.emoji}</span>
                    </div>
                    <span className="text-[10px] text-center font-medium leading-tight text-white/80">{t.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                const styleChanged = previewAccent !== profileAccent || previewFrame !== avatarFrame;
                Promise.all([
                  setBannerTheme(user?.username || '', previewBannerThemeId || null),
                  styleChanged ? updateMyProfile({ profileAccent: previewAccent, avatarFrame: previewFrame }) : Promise.resolve(null),
                ]).then(() => {
                  if (styleChanged) { setProfileAccent(previewAccent); setAvatarFrame(previewFrame); }
                  setShowBannerThemePicker(false);
                }).catch((err: any) => { setToastMessage(err?.message || "Couldn't save the theme. Please try again."); setTimeout(() => setToastMessage(''), 3500); });
              }}
              className="w-full mt-2 min-h-12 py-3 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#00F0FF] text-white font-bold flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition"
            >
              ✓ Apply
            </button>
          </motion.div>
        </div>
      )}

      {/* Selected Media Fullscreen Modal */}
      {selectedMedia && (
        <ImmersivePostViewer
          initialIndex={selectedMedia.index}
          type={selectedMedia.type}
          urls={selectedMedia.urls}
          user={user}
          users={selectedMedia.users}
          onClose={() => setSelectedMedia(null)}
          onDeletePost={
            selectedMedia.isSavedTab 
              ? handleDeleteSaved 
              : selectedMedia.type === 'post' 
                ? handleDeletePost 
                : selectedMedia.type === 'vibe' 
                  ? handleDeleteVibe 
                  : undefined
          }
          onEditPost={selectedMedia.type === 'post' ? handleEditPost : undefined}
        />
      )}

      {/* Log Out Confirm Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowLogoutConfirm(false)}>
          <motion.div 
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-title"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-skrim-surface-7/95 backdrop-blur-xl border border-neon-purple/30 shadow-[0_0_30px_rgba(176,38,255,0.2)] rounded-2xl w-full max-w-[320px] p-6 text-center select-none"
          >
            <h3 id="logout-confirm-title" className="text-lg font-bold text-white mb-2">Log out?</h3>
            <p className="text-sm text-gray-400 mb-6 px-2">Are you sure you want to log out of SkrimChat?</p>
            <div className="flex gap-3">
              <button autoFocus onClick={() => setShowLogoutConfirm(false)} className="flex-1 min-h-11 py-2.5 rounded-xl border border-white/10 text-white font-semibold text-sm hover:bg-white/5 transition active:scale-95">Cancel</button>
              <button onClick={() => {
                setShowLogoutConfirm(false);
                handleLogout();
              }} className="flex-1 min-h-11 py-2.5 rounded-xl bg-red-500/20 text-red-400 border border-red-500/50 font-semibold text-sm hover:bg-red-500/30 transition active:scale-95">Log out</button>
            </div>
          </motion.div>
        </div>
      )}
      
      {/* Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -20, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -20, x: "-50%" }}
            className="fixed top-8 left-1/2 z-[150] bg-black/80 backdrop-blur-md px-4 py-2 flex items-center gap-2 rounded-full border border-white/20 select-none"
          >
            <span className="text-white text-xs font-bold">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {followListKind && user?.id && (
        <FollowListSheet userId={user.id} kind={followListKind} onClose={() => setFollowListKind(null)} />
      )}

      {/* Edit Profile Modal */}
      {isEditing && (
        <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
          <motion.div 
            role="dialog" aria-modal="true" aria-labelledby="edit-profile-title"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-skrim-bg w-full max-w-md border border-white/10 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-white/10 flex justify-between items-center bg-black/40">
              <button onClick={() => setIsEditing(false)} className="min-h-11 min-w-11 px-2 -ml-2 text-gray-300 hover:text-white transition font-medium">Cancel</button>
              <h3 id="edit-profile-title" className="text-lg font-bold">Edit profile</h3>
              <button onClick={handleSaveProfile} disabled={savingProfile} className="min-h-11 min-w-11 px-2 -mr-2 text-neon-purple-text hover:text-neon-blue transition font-bold disabled:opacity-50">{savingProfile ? 'Saving…' : 'Save'}</button>
            </div>

            {/* Modal Content - Scrollable */}
            <div className="p-6 overflow-y-auto no-scrollbar space-y-5">
              {profileSaveError && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium rounded-xl px-3 py-2.5">
                  {profileSaveError}
                </div>
              )}

              {/* Improvements round 2 (IDN-I04): a live preview of how your profile looks, plus Theme and Status here too. */}
              <div className="rounded-2xl border border-white/10 overflow-hidden bg-white/[0.03]" data-testid="edit-profile-preview" aria-label="Preview of your profile">
                <div className="h-16 relative">
                  {editCover && editCover !== 'none'
                    ? <img src={editCover} alt="" className="w-full h-full object-cover" />
                    : <div className="w-full h-full bg-gradient-to-br from-neon-purple to-neon-blue opacity-70" />}
                  <span className="absolute top-2 left-2 text-[10px] font-bold uppercase tracking-wider bg-black/60 text-white/80 rounded-full px-2 py-0.5">Preview</span>
                </div>
                <div className="px-4 pb-3 -mt-7 flex items-end gap-3">
                  <UserAvatar src={editAvatar} name={editName || user?.username || '?'} size={56} className="border-2 border-skrim-bg shrink-0" />
                  <div className="min-w-0 pb-1">
                    <p className="font-bold text-white truncate">{editName.trim() || 'Your name'}</p>
                    <p className="text-xs text-gray-400 truncate">@{editUsername.trim() || 'username'}</p>
                  </div>
                </div>
                <p className="px-4 pb-3 text-sm text-gray-300 line-clamp-2 break-words">{editBio.trim() || <span className="text-gray-500">Your bio shows here</span>}</p>
                {statusMessage && <p className="px-4 pb-3 -mt-1 text-xs text-neon-blue truncate">● {statusMessage}</p>}
                <div className="flex gap-2 px-4 pb-4">
                  <button
                    type="button"
                    onClick={() => openThemeSheet(bannerThemeId)}
                    className="min-h-11 px-3 rounded-full bg-white/5 border border-white/10 text-sm font-semibold text-white flex items-center gap-1.5 hover:bg-white/10"
                  >
                    <Palette className="w-4 h-4" aria-hidden="true" /> Theme
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowStatusSheet(true)}
                    className="min-h-11 px-3 rounded-full bg-white/5 border border-white/10 text-sm font-semibold text-white flex items-center gap-1.5 hover:bg-white/10"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" /> Status
                  </button>
                </div>
              </div>

              {/* Photo Edit Areas */}
              <div className="flex flex-col gap-6 py-2">
                 <div className="flex flex-col items-center gap-3">
                   {/* Round 14 (IDN-B26): the photo and cover show a "Change" label all the time, not only on mouse hover. */}
                   <button type="button" aria-label="Change profile photo" className="relative group rounded-full" onClick={() => modalAvatarInputRef.current?.click()}>
                      <UserAvatar src={editAvatar} name={editName || user?.displayName || user?.username || '?'} size={96} className="border-2 border-white/20 group-hover:opacity-70 transition" />
                      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/80 border border-white/20 text-[11px] font-semibold text-white whitespace-nowrap">
                         <Camera className="w-3.5 h-3.5" /> Change
                      </span>
                   </button>
                   <input type="file" ref={modalAvatarInputRef} className="hidden" accept="image/*" onChange={(e) => handleFileChange(e, setEditAvatar)} />
                   {editAvatar && (
                     <button type="button" className="text-xs text-red-300 underline min-h-[44px] px-2" onClick={() => setEditAvatar('')}>Remove photo</button>
                   )}
                 </div>

                 <div className="flex flex-col items-center gap-2 w-full mt-2">
                   <button 
                     type="button"
                     aria-label="Change cover photo"
                     className="w-full h-28 rounded-xl border-2 border-white/10 overflow-hidden relative group"
                     onClick={() => modalCoverInputRef.current?.click()}
                   >
                     {editCover && editCover !== 'none' ? (
                       <img src={editCover || null} alt="Cover" className="w-full h-full object-cover group-hover:opacity-50 transition" />
                     ) : (
                       <div className="w-full h-full bg-gradient-to-br from-neon-purple to-neon-blue opacity-80 group-hover:opacity-50 transition" />
                     )}
                     <span className="absolute bottom-2 right-2 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/80 border border-white/20 text-xs font-semibold text-white">
                       <Camera className="w-4 h-4" /> Change cover
                     </span>
                   </button>
                   <input type="file" ref={modalCoverInputRef} className="hidden" accept="image/*" onChange={(e) => handleFileChange(e, setEditCover)} />
                   {editCover && editCover !== 'none' && (
                     <button type="button" className="text-xs text-red-300 underline min-h-[44px] px-2" onClick={() => setEditCover('')}>Remove cover</button>
                   )}
                 </div>
              </div>

              {/* Form Fields */}
              <div className="space-y-4">
                <div>
                  <label htmlFor="edit-profile-name" className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-1.5 block">Full name</label>
                  <input id="edit-profile-name" type="text" value={editName} onChange={e => setEditName(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-neon-purple transition-colors" />
                </div>
                
                <div>
                  <label htmlFor="edit-profile-username" className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-1.5 block">Username</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">@</span>
                    <input id="edit-profile-username" type="text" maxLength={30} value={editUsername} onChange={e => setEditUsername(e.target.value.replace(/@/g, ''))} className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-4 py-3 text-white focus:outline-none focus:border-neon-purple transition-colors" aria-describedby="edit-username-hint" />
                  </div>
                  <p id="edit-username-hint" className={`text-xs mt-1 ${usernameHint.ok ? 'text-gray-500' : 'text-red-400'}`}>{usernameHint.text}</p>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label htmlFor="edit-profile-bio" className="text-xs font-bold text-gray-300 uppercase tracking-wider block">Bio</label>
                    <span className="text-xs text-gray-500 font-semibold">{editBio.length}/500</span>
                  </div>
                  <textarea id="edit-profile-bio" maxLength={500} value={editBio} onChange={e => setEditBio(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-neon-purple transition-colors min-h-[100px] resize-none" placeholder="Write something cool... ✨" />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block">Links</label>
                    {editLinks.length < 5 && (
                      <button
                        type="button"
                        onClick={() => setEditLinks(prev => [...prev, { id: `link_${Date.now()}`, label: '', url: '' }])}
                        className="min-h-11 px-2 -mr-2 text-sm font-bold text-neon-purple-text hover:text-white transition flex items-center gap-1"
                      >
                        <Plus className="w-4 h-4" /> Add link
                      </button>
                    )}
                  </div>
                  {editLinks.length === 0 && (
                    <p className="text-xs text-gray-500 mb-2">Add up to 5 links to your bio ✨</p>
                  )}
                  <div className="flex flex-col gap-2">
                    {editLinks.map((link, i) => (
                      <div key={`edit-link-${link.id || i}_${i}`} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={link.label}
                          onChange={e => setEditLinks(prev => prev.map((l, idx) => idx === i ? { ...l, label: e.target.value } : l))}
                          placeholder="Label"
                          aria-label={`Link ${i + 1} label (optional)`}
                          className="w-20 sm:w-28 shrink-0 min-w-0 bg-white/5 border border-white/10 rounded-xl px-3 py-3 text-white text-sm focus:outline-none focus:border-neon-purple transition-colors"
                        />
                        <input
                          type="text"
                          value={link.url}
                          onChange={e => setEditLinks(prev => prev.map((l, idx) => idx === i ? { ...l, url: e.target.value } : l))}
                          placeholder="https://"
                          aria-label={`Link ${i + 1} address`}
                          inputMode="url"
                          className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-neon-purple transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setEditLinks(prev => prev.filter((_, idx) => idx !== i))}
                          aria-label={`Remove link ${i + 1}`}
                          className="w-11 h-11 shrink-0 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-red-400 hover:border-red-400/40 transition"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="edit-profile-location" className="text-xs font-bold text-gray-300 uppercase tracking-wider block">Location</label>
                    <button type="button" disabled={locatingEdit} onClick={() => void detectEditLocation(true)} className="min-h-11 px-2 -mr-2 text-sm font-bold text-neon-blue disabled:opacity-50 flex items-center gap-1">
                      <MapPin className="w-4 h-4" />{locatingEdit ? 'Detecting…' : 'Use my location'}
                    </button>
                  </div>
                  {locateNote && <p className="text-[11px] text-yellow-300 mb-1">{locateNote}</p>}
                  <input id="edit-profile-location" type="text" value={editLocation} onChange={e => setEditLocation(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-neon-purple transition-colors" placeholder="e.g. Mumbai, India" />
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {user && (
        <ShareProfileSheet
          isOpen={showShareSheet}
          onClose={() => setShowShareSheet(false)}
          user={{
            username: user.username || user.displayName || '',
            displayName: user.fullName || user.displayName || 'You',
            avatar: user.avatar || '',
            bio: user.bio,
            followers: followCounts?.followers ?? 0,
            score: statsData.pulse,
            posts: posts.length
          }}
        />
      )}

      {quickEdit && <QuickEditSheet field={quickEdit.field} initial={quickEdit.initial} onClose={() => setQuickEdit(null)} />}
      {showVisitorPreview && user && <VisitorPreviewSheet user={user} postsCount={posts.length} onClose={() => setShowVisitorPreview(false)} />}

      <StatBreakdownSheet
        isOpen={activeStatType !== null}
        onClose={() => setActiveStatType(null)}
        type={activeStatType}
        stats={statsData}
        showViewsChart
      />

      {activeHighlightGroup.length > 0 && (
        <SparkViewer
          groupedSparks={activeHighlightGroup}
          initialUserIndex={0}
          onClose={() => {
            setActiveHighlightGroup([]);
            setActiveHighlightName('');
            setIsHighlightViewer(true);
          }}
          currentUser={user}
          isHighlightMode={isHighlightViewer}
          highlightName={activeHighlightName}
          onDelete={async (sparkId) => {
             // Medium round 5 (SPK-B19): a real Spark is deleted on the
             // server first; if that fails, it stays and the viewer says so.
             if (!(activeHighlightGroup[0]?.userId === 'real_highlights') && !(isHighlightViewer && activeHighlightGroup[0]?.userId === 'highlight')) {
               const t = activeSparks.find(s => s.id === sparkId);
               if (t?.serverSparkId) {
                 try { await deleteSparkReal(t.serverSparkId); }
                 catch (apiErr) { console.warn('Real backend Spark delete failed:', apiErr); return false; }
               }
             }
             if (activeHighlightGroup[0]?.userId === 'real_highlights') {
               // Real, server-side unhighlight (DELETE /sparks/:id/highlight)
               // — this group is fed directly from getUserHighlights(), so
               // sparkId here is already a real serverSparkId, unlike the
               // local highlight-collection branches below.
               unhighlightSparkReal(sparkId).catch((e) => console.warn('Real unhighlight failed:', e));
               setRealHighlightSparks(prev => prev.filter(s => s.id !== sparkId));
             } else if (isHighlightViewer && activeHighlightGroup[0]?.userId === 'highlight') {
               // Remove this Spark from the highlight (on the server).
               const target = (activeHighlightGroup[0]?.sparks || []).find((s: any) => s.id === sparkId);
               const serverId = target?.serverSparkId || sparkId;
               unhighlightSparkReal(serverId)
                 .then(() => window.dispatchEvent(new Event('highlightSaved')))
                 .catch((e) => {
                   console.warn('Unhighlight failed:', e);
                   setToastMessage("⚠️ Couldn't remove it from the highlight — please try again.");
                   setTimeout(() => setToastMessage(""), 2500);
                 });
             } else {
               // Active sparks deleting logic
               const target = activeSparks.find(s => s.id === sparkId);
               setActiveSparks(prev => prev.filter(s => s.id !== sparkId));
               deleteRecord('sparks', sparkId).then(() => {
                 window.dispatchEvent(new Event('skrimchat_custom_posts_updated'));
                 setToastMessage("🗑️ Spark deleted");
                 setTimeout(() => setToastMessage(""), 3000);
               }).catch(e => console.error("Failed to delete active spark:", e));
               void target; // the server delete already happened above
             }
             // Let's remove it from activeHighlightGroup if there
             setActiveHighlightGroup(prev => {
                if (prev.length === 0 || !prev[0]) return prev;
                const newSparks = (prev[0].sparks || []).filter((s: any) => s && s.id !== sparkId);
                if (newSparks.length === 0) {
                  setTimeout(() => setActiveHighlightGroup([]), 100);
                  return [];
                }
                return [{ ...prev[0], sparks: newSparks }];
             });
          }}
        />
      )}



      {/* Highlight Options Sheet */}
      <AnimatePresence>
        {activeHighlightOptions && (
          <div className="fixed inset-0 z-[1000] flex flex-col justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setActiveHighlightOptions(null)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="sheet-panel w-full relative bg-skrim-surface-7/90 backdrop-blur-xl border-t border-white/10 rounded-t-3xl pb-safe pointer-events-auto"
            >
              <div className="w-12 h-1.5 bg-neon-purple rounded-full mx-auto my-4 opacity-80" />
              
              <div className="px-4 pb-6 space-y-2">
                <button
                  onClick={() => {
                    setRenameInput(activeHighlightOptions.title);
                    setActiveHighlightRename(activeHighlightOptions);
                    setActiveHighlightOptions(null);
                  }}
                  className="w-full h-[52px] flex items-center px-4 bg-white/5 hover:bg-white/10 active:scale-95 transition-all rounded-2xl text-left"
                >
                  <Pencil className="w-5 h-5 mr-3 text-[#00F0FF]" aria-hidden />
                  <span className="font-semibold text-white">Rename Highlight</span>
                </button>

                <div className="h-px w-full bg-white/10 my-1" />

                <button
                  onClick={() => {
                    const highlightToDelete = activeHighlightOptions;
                    setActiveHighlightOptions(null);
                    setConfirmDialog({
                      visible: true,
                      title: "Delete Highlight?",
                      message: "This cannot be undone.",
                      onConfirm: async () => {
                        setConfirmDialog(null);
                        try {
                          await deleteHighlightCollectionReal(highlightToDelete.id);
                          setHighlights((prev) => prev.filter((h) => h.id !== highlightToDelete.id));
                          setToastMessage("🗑️ Highlight deleted");
                        } catch (e) {
                          setToastMessage("⚠️ Couldn't delete the highlight — please try again.");
                        }
                        setTimeout(() => setToastMessage(""), 2500);
                      }
                    });
                  }}
                  className="w-full h-[52px] flex items-center px-4 bg-white/5 hover:bg-red-500/10 active:scale-95 transition-all rounded-2xl text-left"
                >
                  <Trash2 className="w-5 h-5 mr-3 text-red-400" aria-hidden />
                  <span className="font-semibold text-red-500">Delete Highlight</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Rename Highlight Modal */}
      <AnimatePresence>
        {activeHighlightRename && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setActiveHighlightRename(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-sm bg-skrim-surface-7 border border-white/10 rounded-3xl p-6 shadow-2xl"
            >
              <h3 className="text-xl font-bold text-white mb-4">Rename Highlight</h3>
              <input
                autoFocus
                type="text"
                value={renameInput}
                onChange={(e) => setRenameInput(e.target.value)}
                className="w-full bg-black/50 border border-white/20 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-neon-purple transition-colors mb-6"
                placeholder="Highlight Name"
              />
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setActiveHighlightRename(null)}
                  className="px-5 py-2.5 rounded-xl font-semibold text-white/70 hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button
                  disabled={!renameInput.trim()}
                  onClick={async () => {
                    const target = activeHighlightRename;
                    const title = renameInput.trim().slice(0, 40);
                    setActiveHighlightRename(null);
                    try {
                      await updateHighlightCollectionReal(target.id, { title });
                      setHighlights((prev) => prev.map((h) => (h.id === target.id ? { ...h, title } : h)));
                      setToastMessage("Highlight renamed");
                    } catch (e) {
                      setToastMessage("⚠️ Couldn't rename the highlight — please try again.");
                    }
                    setTimeout(() => setToastMessage(""), 2500);
                  }}
                  className="px-5 py-2.5 rounded-xl font-bold text-white bg-gradient-to-r from-neon-purple to-neon-blue disabled:opacity-50 transition-opacity"
                >
                  Save
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm Dialog */}
      <AnimatePresence>
        {confirmDialog && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setConfirmDialog(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-sm bg-skrim-surface-7 border border-white/10 rounded-3xl p-6 shadow-2xl"
            >
              <h3 className="text-xl font-bold text-white mb-2">{confirmDialog.title}</h3>
              <p className="text-gray-400 mb-6">{confirmDialog.message}</p>
              
              <div className="flex flex-col gap-3">
                <button
                  onClick={confirmDialog.onConfirm}
                  className="w-full py-3.5 rounded-xl font-bold text-white bg-red-500 hover:bg-red-600 active:scale-95 transition-all"
                >
                  Delete
                </button>
                <button
                  onClick={() => setConfirmDialog(null)}
                  className="w-full py-3.5 rounded-xl font-bold text-white/70 bg-white/5 hover:bg-white/10 active:scale-95 transition-all"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SETTINGS MENU */}
      <AnimatePresence>
        {showSettingsMenu && (
           <>
             <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               className="fixed inset-0 bg-black/60 z-[200] backdrop-blur-sm"
               onClick={() => setShowSettingsMenu(false)}
             />
             <motion.div 
               ref={settingsSheetRef}
               role="dialog"
               aria-modal="true"
               aria-label="Settings"
               data-focus-ring="sheet"
               initial={{ y: "100%", opacity: 0 }}
               animate={{ y: 0, opacity: 1 }}
               exit={{ y: "100%", opacity: 0 }}
               transition={{ type: "spring", damping: 25, stiffness: 300 }}
               className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[85vh] bg-[#0A0A0A]/95 backdrop-blur-xl rounded-t-3xl z-[201] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10 overflow-hidden md:mx-auto md:max-w-[900px] md:border-x"
             >
               <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />
               <div className="px-6 flex justify-between items-center pb-4 shrink-0 border-b border-white/5">
                 <h2 className="text-xl font-bold text-white flex items-center gap-2"><Settings className="w-5 h-5 text-gray-400" /> Settings</h2>
                 <button onClick={() => setShowSettingsMenu(false)} aria-label="Close settings" className="w-11 h-11 flex items-center justify-center bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white/70 hover:text-white">
                   <X className="w-5 h-5" />
                 </button>
               </div>
               
               <div className="p-4 overflow-y-auto pb-8">
                 {/* Improvements round 2 (SET-I11, SET-I22): grouped settings with search. */}
                 <SettingsHome onOpen={openSettingsPage} statusMessage={statusMessage} />

               </div>
             </motion.div>
           </>
        )}
      </AnimatePresence>

      {/* STATUS (Improvements round 2: SET-I07, IDN-I05) */}
      <AnimatePresence>
        {showStatusSheet && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/60 z-[200] backdrop-blur-sm" onClick={() => setShowStatusSheet(false)} />
            <motion.div
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              role="dialog" aria-modal="true" aria-label="Status"
              data-testid="status-sheet"
              className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[85vh] bg-[#0A0A0A]/95 backdrop-blur-xl rounded-t-3xl z-[201] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10 md:mx-auto md:max-w-[560px] md:border-x"
            >
              <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />
              <SettingsHeader
                title="Status"
                icon={<MessageCircle className="w-5 h-5 text-neon-blue" />}
                onBack={() => { setShowStatusSheet(false); setShowSettingsMenu(true); }}
                onDone={() => setShowStatusSheet(false)}
              />
              <div className="p-4 overflow-y-auto pb-8">
                <p className="text-white/50 text-sm mb-3">A short line people see on your profile.</p>
                <StatusEditor current={statusMessage} expiresAt={statusExpiresAt} onSave={saveStatus} autoFocus />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* DATA SETTINGS */}
      <AnimatePresence>
        {showDataSettings && (
           <>
             <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               className="fixed inset-0 bg-black/60 z-[200] backdrop-blur-sm"
               onClick={() => setShowDataSettings(false)}
             />
             <motion.div 
               initial={{ y: "100%", opacity: 0 }}
               animate={{ y: 0, opacity: 1 }}
               exit={{ y: "100%", opacity: 0 }}
               transition={{ type: "spring", damping: 25, stiffness: 300 }}
               role="dialog" aria-modal="true" aria-label="Data and storage"
               className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[85vh] bg-[#0A0A0A]/95 backdrop-blur-xl rounded-t-3xl z-[201] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10 md:mx-auto md:max-w-[640px] md:border-x"
             >
               <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />
               <SettingsHeader
                 title="Data & Storage"
                 icon={<HardDrive className="w-5 h-5 text-[#1DB954]" />}
                 onBack={() => { setShowDataSettings(false); setShowSettingsMenu(true); }}
                 onDone={() => setShowDataSettings(false)}
               />
               <div className="p-4 overflow-y-auto pb-8">
                 <DataStoragePanel onToast={(m) => { setToastMessage(m); setTimeout(() => setToastMessage(''), 2500); }} />
               </div>
             </motion.div>
           </>
        )}
      </AnimatePresence>

      {/* FEED SETTINGS */}
      <AnimatePresence>
        {showFeedSettings && (
           <>
             <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               className="fixed inset-0 bg-black/60 z-[200] backdrop-blur-sm"
               onClick={() => setShowFeedSettings(false)}
             />
             <motion.div 
               initial={{ y: "100%", opacity: 0 }}
               animate={{ y: 0, opacity: 1 }}
               exit={{ y: "100%", opacity: 0 }}
               transition={{ type: "spring", damping: 25, stiffness: 300 }}
               role="dialog" aria-modal="true" aria-label="Feed preferences"
               className="sheet-panel sheet-panel-wide w-full fixed bottom-0 left-0 right-0 max-h-[85vh] bg-[#0A0A0A]/95 backdrop-blur-xl rounded-t-3xl z-[201] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10"
             >
               <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />
               <SettingsHeader
                 title="Feed Preferences"
                 icon={<SlidersHorizontal className="w-5 h-5 text-neon-purple" />}
                 onBack={() => { setShowFeedSettings(false); setShowSettingsMenu(true); }}
                 onDone={() => setShowFeedSettings(false)}
               />
               
               <div className="p-4 flex flex-col gap-3 overflow-y-auto pb-8">
                 <SettingSwitch
                   title="Regional content boost"
                   description="Show recent posts from creators in your city first in For You. Uses the city on your profile."
                   icon={<MapPin className="w-5 h-5 text-neon-purple" />}
                   checked={regionalBoostEnabled}
                   onChange={(v) => setRegionalBoost(v)}
                   testId="feed-regional-boost"
                 />
                 {/* Improvements round 8 (SET-I18) */}
                 <FeedPreferencesExtra />
               </div>
             </motion.div>
           </>
        )}
      </AnimatePresence>

      {/* Round 15 (SET-B04): the Screen Timer Guard is mounted once in App.tsx. */}

      {/* Screen Time Settings Sheet */}
      <AnimatePresence>
        {showScreenTimeSettings && (
          <ScreenTimeSettingsSheet onClose={() => setShowScreenTimeSettings(false)} onBack={() => { setShowScreenTimeSettings(false); setShowSettingsMenu(true); }} />
        )}
      </AnimatePresence>

      {/* Data Retention Settings Sheet */}
      <AnimatePresence>
        {showDataRetentionSettings && (
          <DataRetentionSettingsSheet onClose={() => setShowDataRetentionSettings(false)} onBack={() => { setShowDataRetentionSettings(false); setShowSettingsMenu(true); }} />
        )}
      </AnimatePresence>

      {/* Privacy Settings Sheet */}
      <AnimatePresence>
        {showPrivacySettings && (
          <PrivacySettingsSheet onClose={() => setShowPrivacySettings(false)} onBack={() => { setShowPrivacySettings(false); setShowSettingsMenu(true); }} />
        )}
      </AnimatePresence>

      {/* Accessibility Settings Sheet */}
      <AccessibilitySettingsSheet
        isOpen={showAccessibilitySettings}
        onClose={() => setShowAccessibilitySettings(false)}
        onBack={() => { setShowAccessibilitySettings(false); setShowSettingsMenu(true); }}
      />

      {/* Devices & Sessions Settings Sheet */}
      <DeviceSessionsSettingsSheet
        isOpen={showDeviceSessions}
        onClose={() => setShowDeviceSessions(false)}
        onBack={() => { setShowDeviceSessions(false); setShowSettingsMenu(true); }}
      />

      {/* Personal Details Settings Sheet */}
      <PersonalDetailsSettingsSheet
        isOpen={showPersonalDetailsSettings}
        onClose={() => setShowPersonalDetailsSettings(false)}
        onBack={() => { setShowPersonalDetailsSettings(false); setShowSettingsMenu(true); }}
      />

      {/* QR Scanner / My QR Sheet */}
      <QRScannerSheet
        isOpen={showQRScanner}
        onClose={() => setShowQRScanner(false)}
        myUsername={user?.username}
      />

      {/* Spark Archive Sheet — expired Sparks grouped by day, private to the owner */}
      <AnimatePresence>
        {showArchiveSheet && (
          <SparkArchiveSheet
            archivedByDay={archivedByDay}
            onClose={() => setShowArchiveSheet(false)}
            onOpenDay={handleOpenArchiveDay}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── CREATE HIGHLIGHT SHEET ────────────────────────────────────
// One tile per day of past Sparks — tapping a day drops you into
// SparkViewer (in highlight mode, so expiry never blocks viewing)
// showing just that day's Sparks in order, ready to save as a Highlight.
function SparkArchiveSheet({ archivedByDay, onClose, onOpenDay }: {
  archivedByDay: { day: string; sparks: any[] }[];
  onClose: () => void;
  onOpenDay: (day: string, sparks: any[]) => void;
}) {
  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/70 z-[200] backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ y: '100%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[85vh] bg-[#0A0A0A]/95 backdrop-blur-xl rounded-t-3xl z-[201] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10 overflow-hidden"
      >
        <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />
        <div className="px-6 flex justify-between items-center pb-4 shrink-0 border-b border-white/5">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Plus className="w-5 h-5 text-neon-purple" /> Create Highlight
          </h2>
          <button aria-label="Close" onClick={onClose} className="p-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white/70 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto pb-8">
          {archivedByDay.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-2">
              <Plus className="w-10 h-10 text-white/15" />
              <p className="text-white/40 text-sm text-center max-w-[220px]">Post some Sparks first, then come back here to turn them into a Highlight.</p>
            </div>
          ) : (
            <>
            <h3 className="text-white font-semibold text-sm mb-1">Choose Sparks</h3>
            <p className="text-white/60 text-xs mb-3">Open a day to see its Sparks, then highlight the ones you want to keep.</p>
            <div className="grid grid-cols-3 gap-3">
              {archivedByDay.map(({ day, sparks }) => {
                const cover = sparks[sparks.length - 1];
                const coverImg = cover?.image || cover?.backgroundTheme;
                const isImg = typeof coverImg === 'string' && (coverImg.startsWith('http') || coverImg.startsWith('data:'));
                return (
                  <button
                    key={day}
                    onClick={() => onOpenDay(day, sparks)}
                    className="flex flex-col gap-1.5 text-left"
                  >
                    <div
                      className="aspect-[3/4] rounded-xl overflow-hidden border border-white/10 flex items-center justify-center"
                      style={!isImg ? { background: typeof coverImg === 'string' ? coverImg : `linear-gradient(to bottom right, ${COLORS.primary.neonPurple}, ${COLORS.primary.neonBlue})` } : undefined}
                    >
                      {isImg ? (
                        <img src={coverImg || null} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-white/70 text-xs font-semibold">{sparks.length} Spark{sparks.length !== 1 ? 's' : ''}</span>
                      )}
                    </div>
                    <span className="text-white/70 text-xs font-semibold truncate">
                      {new Date(day).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </span>
                  </button>
                );
              })}
            </div>
            </>
          )}
        </div>
      </motion.div>
    </>
  );
}
