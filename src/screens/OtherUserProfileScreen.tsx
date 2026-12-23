import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MoreVertical, MapPin, Link as LinkIcon, Zap, PlaySquare, Bookmark, Repeat, MessageCircle, Eye, Calendar, Sparkles, Bell, BellOff, VolumeX, Volume2, UserX, Flag, Pin, QrCode, Star, Users, BookOpen, Briefcase, ExternalLink, Lock, Ban, Send, Flame, Heart, WifiOff, LayoutGrid, User as UserIcon, ChevronLeft } from 'lucide-react';
import { ReportUserSheet } from '../components/ReportUserSheet';
import { motion, AnimatePresence } from 'motion/react';
import { mockPosts } from '../lib/mock/mockData';
import { AvatarWithRing, FollowButton } from '../components/ui';
import { ImmersivePostViewer } from '../components/ImmersivePostViewer';
import { sendRequest, hasSentRequest, sortWithPinnedFirst, usePinnedPosts, getProfileLinks, getMutualFollowers, getPeopleAlsoFollow } from '../lib/mock/mockSocialGraph';
import { getProfileByUsername, getFollowStatus, getFollowers, getFollowing, UserProfileApiError, type UserProfile } from '../lib/userProfileApi';
import { FollowListSheet } from '../components/FollowListSheet';
// Real Privacy & Safety backend (skrimchat-signaling's blocked_users/
// muted_users/restricted_users/close_friends — see privacyApi.ts's own doc
// comment for exact semantics), keyed by real userId — replaces the old
// mockSocialGraph.ts block/mute/close-friend username-keyed local
// simulation.
import { blockUser, unblockUser, muteUser, unmuteUser, restrictUser, unrestrictUser, getBlockedUsers, getMutedUsers, getRestrictedUsers, addCloseFriend, removeCloseFriend, getCloseFriends, PrivacyApiError } from '../lib/privacyApi';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { useSignalStore, simulateCreatorPost } from '../store/signalStore';
import { apiClient } from '../lib/apiClient';
import { MessageRequestSheet } from '../components/MessageRequestSheet';
import { ShareProfileSheet } from '../components/ShareProfileSheet';
import { StatBreakdownSheet } from '../components/StatBreakdownSheet';
import { CreatorRatingWidget } from '../components/CreatorRatingWidget';
import { BadgeRow } from '../components/BadgeComponents';
import { QRScannerSheet } from '../components/QRScannerSheet';
import { usePortfolioStore } from '../store/portfolioStore';
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';
import { getCreatorStats } from '../lib/creatorApi';
import { listPosts, listVibes, pulsePostViewToLegacyShape, vibeViewToLegacyShape, getUserHighlights, groupHighlightCollections, type HighlightCollection } from '../lib/pulseContentApi';
import { ChatBackground } from '../components/ChatBackground';
import { SparkViewer } from '../components/SparkViewer';
import { HighlightAvatar } from '../components/HighlightAvatar';
import { resolveMyUserId } from '../lib/mock/skrimAlgorithm';
import { useAuthStore } from '../store/authStore';
import { openOrRequestDirectChat } from '../lib/directChat';
import { VisitorIntroStrip } from '../components/profile/ProfileRound8';
import { accentColor, frameBackground, BLOCK_EXPLANATION } from '../lib/settings/round8';

// Low round 4 (IDN-B47): no made-up numbers. Until the real creator stats
// load, every figure is 0.
const emptyStats = (user: any) => ({ pulseScore: 0, blazeRun: 0, vibeRating: 0, profileViews: 0, followers: user.followers });

export default function OtherUserProfileScreen() {
  const { username } = useParams<{ username: string }>();
  const navigate = useNavigate();
  
  // Real profile lookup (GET /users/:username, userProfileApi.ts) —
  // replaces the old mockUsers.find lookup entirely. A username no one has
  // ever saved a real profile for (not_found) is a real, honest outcome —
  // surfaced via profileError below, not silently faked into a fresh mock
  // identity the way this screen used to.
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileErrorKind, setProfileErrorKind] = useState<'not_found' | 'failed' | null>(null);
  const [profileReloadTick, setProfileReloadTick] = useState(0);
  // Improvements round 8 (SET-I02): the old username someone opened, shown once on the new profile.
  const [movedFrom, setMovedFrom] = useState<string | null>(null);
  const [followCounts, setFollowCounts] = useState({ followers: 0, following: 0 });
  const [followStatus, setFollowStatus] = useState({ following: false, followedBy: false });
  // Their Highlight collections (saved on the server, so everyone allowed to
  // see their Sparks can see them).
  const [highlightCollections, setHighlightCollections] = useState<HighlightCollection[]>([]);
  const [openHighlight, setOpenHighlight] = useState<HighlightCollection | null>(null);
  useEffect(() => {
    if (!profile?.userId) { setHighlightCollections([]); return; }
    let alive = true;
    getUserHighlights(profile.userId)
      .then(({ highlights }) => { if (alive) setHighlightCollections(groupHighlightCollections(highlights, resolveMyUserId())); })
      .catch(() => { if (alive) setHighlightCollections([]); });
    return () => { alive = false; };
  }, [profile?.userId]);

  useEffect(() => {
    let active = true;
    setProfileLoading(true);
    setProfileError(null);
    if (!username) {
      setProfileLoading(false);
      return;
    }
    getProfileByUsername(username, { countView: true })
      .then((p) => {
        if (active) setProfile(p);
      })
      .catch((err) => {
        if (!active) return;
        // Low round 4 (IDN-B20): "doesn't exist" and "couldn't load" are different screens.
        // Improvements round 8 (SET-I02): an old username sends you to the new one.
        if (err instanceof UserProfileApiError && err.movedTo) {
          setMovedFrom(username);
          navigate(`/profile/${err.movedTo}`, { replace: true });
          return;
        }
        if (err instanceof UserProfileApiError && err.code === 'not_found') {
          setProfileErrorKind('not_found');
          setProfileError(`There's no profile at @${username}.`);
        } else {
          setProfileErrorKind('failed');
          setProfileError("We couldn't load this profile. Check your connection and try again.");
        }
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [username, profileReloadTick]);

  // Best-effort follower/following counts — the real backend has no
  // dedicated count endpoint, only paginated lists (userProfileService.ts's
  // listFollowers/listFollowing), so this is capped at 50 and just uses the
  // returned array length; genuinely inaccurate above that cap, but no
  // worse than not showing a count at all.
  //
  // For a locked private profile, skip the list fetch entirely and use the
  // server's own real counts from the locked GET /users/:username response
  // instead (getProfileByUsername's lockedFollowerCount/lockedFollowingCount)
  // — a conservative choice: the followers/following LIST routes aren't
  // themselves gated by isPrivate server-side, so fetching the full list
  // here would work, but doing so for a private account a non-follower
  // can't otherwise see content from would run against the feature's own
  // intent even though it's not strictly enforced.
  useEffect(() => {
    if (!profile) return;
    // Medium round 10 (IDN-B04): the server now sends real counts for every
    // profile, so use them and only fall back to the capped lists if missing.
    if (profile.isPrivateAndLocked || typeof profile.lockedFollowerCount === 'number') {
      setFollowCounts({ followers: profile.lockedFollowerCount ?? 0, following: profile.lockedFollowingCount ?? 0 });
      return;
    }
    let active = true;
    Promise.all([
      getFollowers(profile.userId, { limit: 50 }).catch(() => []),
      getFollowing(profile.userId, { limit: 50 }).catch(() => []),
    ]).then(([followers, following]) => {
      if (active) setFollowCounts({ followers: followers.length, following: following.length });
    });
    return () => {
      active = false;
    };
  }, [profile]);

  const currentUser = useCurrentUser();
  const myRealUserId = (currentUser as any)?.id || (currentUser as any)?.username || '';

  // Medium round 5 (VIB-B14): tapping your own @name (a mention, a comment)
  // opens your own profile page instead of a stranger-style page with Follow.
  useEffect(() => {
    const myId = resolveMyUserId();
    const myName = String((currentUser as any)?.username || '').replace(/^@/, '').toLowerCase();
    const isMe = (profile && myId && profile.userId === myId)
      || (!!myName && String(username || '').replace(/^@/, '').toLowerCase() === myName);
    if (isMe) navigate('/identity', { replace: true });
  }, [profile, username, currentUser, navigate]);

  // Real follow-status (GET /users/:userId/follow-status) — replaces the
  // old username-keyed mock useFollowStatus hook. FollowButton keeps this
  // in sync going forward via its onFollowChange callback rather than a
  // re-fetch on every toggle.
  useEffect(() => {
    if (!profile || !myRealUserId || profile.userId === myRealUserId) return;
    let active = true;
    getFollowStatus(profile.userId)
      .then((status) => {
        if (active) setFollowStatus({ following: status.isFollowing, followedBy: status.isFollowedBy });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [profile, myRealUserId]);

  const user = React.useMemo(() => {
    if (profile) {
      return {
        id: profile.userId,
        username: '@' + (profile.username || username || ''),
        displayName: profile.displayName || username?.replace(/_/g, ' ') || 'User',
        avatar: profile.avatarUrl || DEFAULT_AVATAR,
        followers: followCounts.followers,
        following: followCounts.following,
        bio: profile.bio || '',
        // Fix round 1 (IDN-B15): a private account you don't follow comes
        // back without `links`, which used to crash this screen before the
        // "This account is private" card could show.
        links: profile.links ?? [],
        website: (profile.links ?? []).find(l => l.url)?.url || '',
        cover: profile.coverUrl || '',
        bannerTheme: profile.bannerTheme || '',
        statusMessage: profile.statusMessage || '',
      };
    }
    return {
      id: `u_${username}`,
      username: `@${username}`,
      displayName: username?.replace(/_/g, ' ') || 'User',
      avatar: DEFAULT_AVATAR,
      followers: followCounts.followers,
      following: followCounts.following,
      bio: '',
      cover: '',
      bannerTheme: '',
      statusMessage: '',
    };
  }, [profile, username, followCounts]);

  const [activeTab, setActiveTab] = useState<'posts'|'vibes'|'tagged'|'portfolio'>('posts');
  const { entriesByUser, hydrate: hydratePortfolio } = usePortfolioStore();
  const portfolioEntries = entriesByUser[(user.username || '').replace(/^@/, '').toLowerCase()] || [];

  // Fix round 1 (IDN-B41): wait for the profile, and don't download a
  // private account's portfolio when you aren't an approved follower.
  const portfolioLocked = !profile || !!profile.isPrivateAndLocked;
  useEffect(() => {
    if (!user.username || portfolioLocked) return;
    hydratePortfolio(user.username);
    const onChanged = () => hydratePortfolio(user.username);
    window.addEventListener('skrimchat_portfolio_changed', onChanged);
    return () => window.removeEventListener('skrimchat_portfolio_changed', onChanged);
  }, [user.username, portfolioLocked]);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<{index: number, type: 'post'|'vibe'|'saved'|'repost'|'tagged'|string, urls: string[], users?: any[]} | null>(null);

  const updatedUserWithCounts = user;
  const mockStats = React.useMemo(() => emptyStats(updatedUserWithCounts), [updatedUserWithCounts.followers]);
  const [creatorStats, setCreatorStats] = useState<any>(null);
  const [isStatsUnavailable, setIsStatsUnavailable] = useState(false);
  const stats = creatorStats || mockStats;
  const [requestSent, setRequestSent] = useState(false);
  const [showRequestSheet, setShowRequestSheet] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeStatType, setActiveStatType] = useState<'pulse' | 'blaze' | 'views' | 'vibe' | null>(null);

  const { creatorSignalPrefs, toggleCreatorSignals, globalVibeSignalsEnabled } = useSignalStore();
  const isCreatorNotifEnabled = creatorSignalPrefs[user.username] !== false; // default true
  const showBell = followStatus.following && globalVibeSignalsEnabled;

  const [showShareSheet, setShowShareSheet] = useState(false);
  const [showReportSheet, setShowReportSheet] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [isUserBlocked, setIsUserBlocked] = useState(false);
  // Medium round 10 (IDN-B04, IDN-B13): follower lists and a confirm step
  // before blocking.
  const [followListKind, setFollowListKind] = useState<'followers' | 'following' | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const runBlockToggle = (wantBlocked: boolean) => {
    if (!profile?.userId) return;
    const action = wantBlocked ? blockUser(profile.userId) : unblockUser(profile.userId);
    action.then(() => {
      setIsUserBlocked(wantBlocked);
      handleShowToast(wantBlocked ? `${user.username} blocked` : `${user.username} unblocked`);
    }).catch((e) => handleShowToast(e instanceof PrivacyApiError ? e.message : 'Failed to update block status'));
  };
  const [isUserMuted, setIsUserMuted] = useState(false);
  const [isUserRestricted, setIsUserRestricted] = useState(false);
  const [isUserCloseFriend, setIsUserCloseFriend] = useState(false);
  const pinnedPostIds = usePinnedPosts(user.username || '');
  const [mutualFollowers, setMutualFollowers] = useState<any[]>([]);
  const [peopleAlsoFollow, setPeopleAlsoFollow] = useState<any[]>([]);
  const [postsGrid, setPostsGrid] = useState<any[]>([]);
  // Their real Vibes and the real posts they were tagged in.
  const [vibesGrid, setVibesGrid] = useState<any[]>([]);
  const [taggedGrid, setTaggedGrid] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Low round 7 (DIS-B14): open on Vibes when they have Vibes but no posts.
  const switchedToVibesRef = useRef(false);
  useEffect(() => {
    if (loading || switchedToVibesRef.current) return;
    if (activeTab === 'posts' && postsGrid.length === 0 && vibesGrid.length > 0) {
      switchedToVibesRef.current = true;
      setActiveTab('vibes');
    }
  }, [loading, postsGrid.length, vibesGrid.length, activeTab]);

  useEffect(() => {
    let active = true;
    const loadProfileSettings = async () => {
      setLoading(true);
      setError(null);
      const uname = user.username?.replace('@', '') || '';
      try {
        await new Promise((resolve) => setTimeout(resolve, 300));
        if (!active) return;

        // Real Privacy & Safety backend — membership check against the
        // caller's own block/mute/restrict/close-friends lists, keyed by
        // real userId (not the old username-keyed mock). Only meaningful
        // once the real profile has loaded (profile.userId) — a
        // not-yet-resolved/mock profile has no real backend id to check
        // against.
        if (profile?.userId) {
          const [blockedList, mutedList, restrictedList, closeFriendsList] = await Promise.all([
            getBlockedUsers().catch(() => []),
            getMutedUsers().catch(() => []),
            getRestrictedUsers().catch(() => []),
            getCloseFriends().catch(() => []),
          ]);
          if (!active) return;
          setIsUserBlocked(blockedList.some(u => u.userId === profile.userId));
          setIsUserMuted(mutedList.some(u => u.userId === profile.userId));
          setIsUserRestricted(restrictedList.some(u => u.userId === profile.userId));
          setIsUserCloseFriend(closeFriendsList.some(u => u.userId === profile.userId));
        } else {
          setIsUserCloseFriend(false);
          setIsUserBlocked(false);
          setIsUserMuted(false);
          setIsUserRestricted(false);
        }

        if (currentUser?.username) {
          const sent = await hasSentRequest(currentUser.username, user.username);
          setRequestSent(sent);
        }

        // Fix round 1 (IDN-B40): a private account's followers aren't yours
        // to see until they approve you, so skip "Followed by…" there.
        if (profile?.isPrivateAndLocked) {
          setMutualFollowers([]);
          setPeopleAlsoFollow([]);
        } else {
          const mfs = await getMutualFollowers(user.username || '', currentUser?.username);
          setMutualFollowers(mfs);

          const recs = await getPeopleAlsoFollow(user.username || '', currentUser?.username);
          setPeopleAlsoFollow(recs);
        }

        // Try fetching real creator stats from API
        try {
          const unameClean = user.username?.replace('@', '') || '';
          // Real stats from the SkrimChat server (the old apiClient call went to an unconfigured backend).
          const res = await getCreatorStats(unameClean);
          if (res && typeof res === 'object') {
            setCreatorStats(res);
            setIsStatsUnavailable(false);
          } else {
            setIsStatsUnavailable(true);
          }
        } catch (err) {
          console.warn("Real creator stats endpoint not available, setting unavailable state", err);
          setIsStatsUnavailable(true);
        }

        // Grid posts — real Private Account gating: a locked profile
        // (private, not-yet-followed by the caller) shows NO grid content
        // at all, real or mock. This screen's underlying grid content is
        // still the pre-existing mock/local system (rebuilding it onto the
        // real posts/sparks/vibes content backend is a separate, unrelated,
        // unscoped gap — see CLAUDE.md) — what's real here is gating it on
        // the server's own isPrivateAndLocked signal rather than always
        // populating something.
        if (profile?.isPrivateAndLocked) {
          setPostsGrid([]);
          setVibesGrid([]);
          setTaggedGrid([]);
        } else {
          // Their REAL posts (was sample posts padded with random stock photos).
          let userPosts: any[] = [];
          const authorId = (profile as any)?.userId;
          if (authorId) {
            try {
              const views = await listPosts({ authorIds: [authorId], limit: 30 });
              const me = (useAuthStore.getState().user as any)?.id || '';
              userPosts = views.map(v => pulsePostViewToLegacyShape(v, me));
            } catch { userPosts = []; }
          }
          const sortedGrid = await sortWithPinnedFirst(userPosts, user.username || '');
          setPostsGrid(sortedGrid);
          if (authorId) {
            const me = (useAuthStore.getState().user as any)?.id || '';
            listVibes({ authorIds: [authorId], limit: 30 })
              .then(vs => active && setVibesGrid(vs.filter(v => !v.resharedFromContentId).map(v => ({ ...vibeViewToLegacyShape(v, me), type: 'vibe' }))))
              .catch(() => active && setVibesGrid([]));
            listPosts({ taggedUserId: authorId, limit: 30 })
              .then(vs => active && setTaggedGrid(vs.map(v => pulsePostViewToLegacyShape(v, me))))
              .catch(() => active && setTaggedGrid([]));
          }
        }
      } catch (e: any) {
        console.error("Failed to load profile social parameters:", e);
        if (active) {
          setError(e.message || "Failed to load profile data");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    loadProfileSettings();
    return () => {
      active = false;
    };
  }, [user.username, currentUser?.username, followCounts.followers, pinnedPostIds, profile]);

  const [openingChat, setOpeningChat] = useState(false);

  const handleMessageClick = async () => {
    if (followStatus.following && followStatus.followedBy) {
      // Open the same real dm- conversation Connect → New Chat opens
      // (never /chat/<username>, which has no real peer id and can't send).
      if (openingChat) return;
      if (!profile?.userId) {
        handleShowToast("Couldn't start a chat — this profile isn't loaded yet.");
        return;
      }
      setOpeningChat(true);
      try {
        const outcome = await openOrRequestDirectChat(profile.userId);
        if (outcome.kind === 'conversation') {
          navigate(`/chat/${outcome.conversation.conversationId}`);
          return;
        }
        if (outcome.kind === 'request_sent') {
          setRequestSent(true);
          getFollowStatus(profile.userId)
            .then((s) => setFollowStatus({ following: s.isFollowing, followedBy: s.isFollowedBy }))
            .catch(() => {});
          handleShowToast("Request sent — you don't follow each other yet.");
          return;
        }
        handleShowToast(outcome.message);
      } catch (err: any) {
        handleShowToast(err?.message || "Couldn't start a chat. Please try again.");
      } finally {
        setOpeningChat(false);
      }
    } else if (followStatus.following || followStatus.followedBy) {
      if (!requestSent) {
         setShowRequestSheet(true);
      }
    }
  };

  const handleShowToast = (msg: string) => {
      setToastMessage(msg);
      setTimeout(() => setToastMessage(null), 3000);
  };
  
  const gridItems = activeTab === 'vibes' ? vibesGrid : activeTab === 'tagged' ? taggedGrid : postsGrid;
  const selectedMediaUrls = gridItems.map((p: any) => p.thumbnail || p.image || p.videoSrc || p.urls?.[0] || '');
  /** Real reaction total for a tile (all reaction kinds). */
  const reactionTotal = (p: any): number => {
    const r = p?.reactions;
    if (r && typeof r === 'object') return (Object.values(r) as any[]).reduce((n: number, v: any) => n + (Number(v) || 0), 0 as number);
    return Number(p?.likes) || 0;
  };
  const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : String(n));

  if (profileLoading || loading) {
    return (
      <div className="w-full h-full bg-skrim-bg flex flex-col items-center justify-center p-6 text-center">
        <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-neon-blue animate-spin mb-4" />
        <p className="text-sm text-gray-400">Synchronizing orbital social matrix...</p>
      </div>
    );
  }

  if (profile?.blockedByMe) {
    const blockedName = profile.displayName || profile.username || username || '';
    return (
      <div className="w-full h-full bg-skrim-bg flex flex-col">
        <div className="flex items-center px-3 pt-3">
          <button onClick={() => navigate(-1)} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/80 hover:bg-white/10">
            <ChevronLeft className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-full bg-white/5 border border-red-400/30 flex items-center justify-center mb-4">
            <UserX className="w-7 h-7 text-red-300" />
          </div>
          <p className="text-white font-bold text-lg mb-1">{blockedName}</p>
          <p className="text-white/50 text-sm mb-1">@{profile.username || username}</p>
          <p className="text-white/60 text-sm mb-5 max-w-xs">You blocked this person. Unblock them to see their profile again.</p>
          <button
            type="button"
            className="min-h-[44px] px-6 rounded-xl bg-white/10 border border-white/15 text-white font-semibold"
            onClick={() => {
              unblockUser(profile.userId)
                .then(() => setProfileReloadTick((t) => t + 1))
                .catch((e) => handleShowToast(e instanceof PrivacyApiError ? e.message : "Couldn't unblock. Try again."));
            }}
          >
            Unblock
          </button>
          {toastMessage && <p className="mt-4 text-xs text-red-200" role="status">{toastMessage}</p>}
        </div>
      </div>
    );
  }

  if (profileError) {
    // Low round 4 (IDN-B20, IDN-B35): a top bar with Back, an icon, palette
    // colours, and Retry when it was only a loading failure.
    const notFound = profileErrorKind === 'not_found';
    return (
      <div className="w-full h-full bg-skrim-bg flex flex-col">
        <div className="flex items-center px-3 pt-3">
          <button onClick={() => navigate(-1)} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/80 hover:bg-white/10">
            <ChevronLeft className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-full bg-white/5 border border-[#00F0FF]/30 flex items-center justify-center mb-4">
            {notFound ? <UserX className="w-7 h-7 text-[#00F0FF]" /> : <WifiOff className="w-7 h-7 text-[#00F0FF]" />}
          </div>
          <p className="text-white font-bold text-lg mb-1">{notFound ? 'Profile not found' : "Couldn't load profile"}</p>
          <p className="text-white/60 text-sm mb-5 max-w-xs">{profileError}</p>
          {notFound ? (
            <button onClick={() => navigate(-1)} className="min-h-11 px-6 rounded-xl bg-white/10 text-white font-bold text-sm">Go back</button>
          ) : (
            <button onClick={() => setProfileReloadTick(t => t + 1)} className="min-h-11 px-6 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#00F0FF] text-white font-bold text-sm">Try again</button>
          )}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full h-full bg-skrim-bg flex flex-col items-center justify-center p-6 text-center">
        <p className="text-red-400 font-bold mb-2">Sync Protocol Failed</p>
        <p className="text-white/60 text-xs mb-4">{error}</p>
        <button onClick={() => window.location.reload()} className="px-4 py-2 bg-neon-purple hover:bg-neon-purple/80 text-white font-bold rounded-xl text-xs">Retry Uplink</button>
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-skrim-bg overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h)+5rem)] relative">
      {/* On a tablet or computer the page sits in a centred 960px column,
          like your own Identity page, instead of stretching edge to edge. */}
      <div className="md:max-w-[960px] md:mx-auto" data-testid="other-profile-column">
      {movedFrom && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-2" role="status">
          <span className="text-xs text-gray-200">@{movedFrom} changed their username to {user.username}.</span>
          <button type="button" className="text-xs text-gray-400 min-h-[44px] px-2" onClick={() => setMovedFrom(null)}>OK</button>
        </div>
      )}
      {isUserBlocked && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-3 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2" role="status">
          <span className="text-xs text-red-200">You blocked {user.username}. They can't see your profile or message you.</span>
          <button type="button" className="text-xs font-semibold text-red-200 underline min-h-[44px] px-2" onClick={() => runBlockToggle(false)}>Unblock</button>
        </div>
      )}
      {confirmBlock && (
        <div className="fixed inset-0 z-[120] bg-black/70 flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-labelledby="block-confirm-title">
          <div className="w-full max-w-sm rounded-2xl bg-skrim-bg border border-white/10 p-5">
            <h2 id="block-confirm-title" className="text-white font-bold text-lg mb-2">Block {user.username}?</h2>
            <p className="text-sm text-gray-300 mb-5">{BLOCK_EXPLANATION} You can unblock them later.</p>
            <div className="flex gap-3">
              <button type="button" className="flex-1 min-h-[44px] rounded-xl bg-white/10 text-white font-semibold" onClick={() => setConfirmBlock(false)}>Cancel</button>
              <button type="button" className="flex-1 min-h-[44px] rounded-xl bg-red-500 text-white font-semibold" onClick={() => { setConfirmBlock(false); runBlockToggle(true); }}>Block</button>
            </div>
          </div>
        </div>
      )}
      {followListKind && profile?.userId && (
        <FollowListSheet userId={profile.userId} kind={followListKind} onClose={() => setFollowListKind(null)} />
      )}
      {/* Header */}
      <div className="sticky top-0 z-40 bg-skrim-bg/80 backdrop-blur-xl border-b border-white/5 py-4 px-4 flex items-center justify-between">
        <button aria-label="Back" onClick={() => navigate(-1)} className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10 transition active:scale-95">
          <ChevronLeft className="w-6 h-6 text-white" />
        </button>
        <div className="flex items-center gap-1">
          <span className="font-bold text-white text-lg tracking-tight">{user.username.startsWith('@') ? user.username : `@${user.username}`}</span>
        </div>
        <div className="flex items-center gap-1">
          {showBell && (
            <button 
              onClick={() => {
                 toggleCreatorSignals(user.username);
                 handleShowToast(isCreatorNotifEnabled ? `Signals muted for ${user.displayName}` : `Signals enabled for ${user.displayName}`);
              }} 
              aria-label={isCreatorNotifEnabled ? "Turn off post alerts" : "Turn on post alerts"}
              aria-pressed={isCreatorNotifEnabled}
              className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10 transition active:scale-95"
            >
              {isCreatorNotifEnabled ? <Bell className="w-5 h-5 text-neon-purple shadow-neon-purple drop-shadow" /> : <BellOff className="w-5 h-5 text-gray-500" />}
            </button>
          )}
          <button aria-label="Show QR code" onClick={() => setShowQRScanner(true)} className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10 transition active:scale-95">
            <QrCode className="w-5 h-5 text-white" />
          </button>
          <button aria-label="More options" onClick={() => setShowMoreMenu(true)} className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10 transition active:scale-95">
            <MoreVertical className="w-6 h-6 text-white" />
          </button>
        </div>
      </div>

      {/* Cover Profile layout similar to IdentityScreen */}
      <div className="relative w-full h-[160px] md:h-[200px] group overflow-hidden">
        {/* Their real banner theme, else their real cover photo, else a plain gradient. */}
        {user.bannerTheme ? (
          <ChatBackground themeId={user.bannerTheme} energyOn energyLevel={40} />
        ) : user.cover ? (
          <img src={user.cover} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-neon-purple to-neon-blue opacity-80" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-skrim-bg to-transparent opacity-80" />
      </div>

      {/* On a computer (lg and up): the person on the left (photo, buttons,
          name, badge, bio, counts), their stats, rating, highlights and
          "people also follow" on the right. Phones keep one column in the
          same order. */}
      <div className="lg:grid lg:grid-cols-2 lg:gap-2 lg:items-start" data-testid="other-profile-columns">
      <div className="px-6 -mt-12 relative min-w-0">
         {/* Avatar row */}
         <div className="flex justify-between items-end mb-4">
            <div className="relative">
               {frameBackground(profile?.avatarFrame) ? (
                 <div className="rounded-full p-[3px]" style={{ background: frameBackground(profile?.avatarFrame) || undefined }}>
                   <AvatarWithRing src={user.avatar} size="xl" className="border-4 border-skrim-bg shrink-0 bg-skrim-surface shadow-[0_0_15px_rgba(0,0,0,0.5)]" showOnlineDot username={user.username} />
                 </div>
               ) : (
                 <AvatarWithRing src={user.avatar} size="xl" className="border-4 border-skrim-bg shrink-0 bg-skrim-surface shadow-[0_0_15px_rgba(0,0,0,0.5)]" showOnlineDot username={user.username} />
               )}
            </div>
            
            <div className="flex flex-col items-end gap-2 flex-1 min-w-0 ml-3">
               <div className="flex flex-wrap justify-end gap-2">
                  <FollowButton userId={user.id} variant="profile" onFollowChange={(isFollowing) => {
                    // Low round 4 (IDN-B05): the follower count moves straight away.
                    if (followStatus.following !== isFollowing) setFollowCounts(c => ({ ...c, followers: Math.max(0, c.followers + (isFollowing ? 1 : -1)) }));
                    setFollowStatus(prev => ({ ...prev, following: isFollowing }));
                  }} />
                  <button 
                    onClick={() => navigate(`/books/${user.username.replace('@', '')}`)}
                    aria-label="Books"
                    className="min-w-11 px-3 sm:px-4 h-11 rounded-xl bg-neon-purple/10 border border-neon-purple/30 text-neon-blue flex items-center justify-center hover:bg-neon-purple/20 transition active:scale-95 gap-2 font-bold text-sm whitespace-nowrap shadow-[0_0_15px_rgba(176,38,255,0.1)]"
                  >
                    <BookOpen className="w-4 h-4" /> <span className="hidden sm:inline">Books</span>
                  </button>
                  {(followStatus.following || followStatus.followedBy) ? (
                    <button
                      onClick={handleMessageClick}
                      disabled={openingChat}
                      aria-busy={openingChat}
                      className="px-4 h-11 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center hover:bg-white/20 transition active:scale-95 gap-2 font-bold text-sm whitespace-nowrap disabled:opacity-60 disabled:cursor-wait"
                    >
                      {followStatus.following && followStatus.followedBy ? (
                         <><MessageCircle className="w-5 h-5 text-white" /> {openingChat ? 'Opening…' : 'Message'}</>
                      ) : (
                         requestSent ? "Request sent" : <><Send className="w-4 h-4" aria-hidden="true" /> Send request</>
                      )}
                    </button>
                  ) : (
                    // Nobody follows the other yet, so a chat can't start. The
                    // button stays visible and says how to unlock it (who can
                    // message whom doesn't change).
                    <button
                      type="button"
                      onClick={() => handleShowToast('Follow each other to chat')}
                      aria-label="Message (follow each other to chat)"
                      className="flex items-center justify-center gap-2 min-h-11 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-gray-400 text-sm font-semibold hover:text-white hover:border-white/30 transition active:scale-95"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" /> Message
                    </button>
                  )}
               </div>
               {!followStatus.following && !followStatus.followedBy && (
                  <span className="text-xs text-gray-400">Follow each other to chat</span>
               )}
            </div>
         </div>

         {/* User Info */}
         <div className="mb-6">
            <div className="flex items-center gap-2 mb-1">
               <h2 className="text-xl font-black text-white tracking-tight">{user.displayName || user.username?.replace('@','')}</h2>
            </div>
            <p className="text-sm font-medium text-neon-purple/90 mb-3" style={accentColor(profile?.profileAccent) ? { color: accentColor(profile?.profileAccent) || undefined } : undefined}>{user.username.startsWith('@') ? user.username : `@${user.username}`}</p>
            
            <div className="mb-4">
               {isStatsUnavailable ? (
                 <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-neon-purple/20 bg-neon-purple/5 text-[11px] text-gray-400 font-bold uppercase tracking-wider">
                   <span>✨</span> Creator Level: Coming Soon
                 </div>
               ) : (
                 <BadgeRow stats={creatorStats || stats} align="start" />
               )}
            </div>

            {user.statusMessage && (
              <div className="inline-flex items-start gap-1.5 px-3 py-1.5 mb-3 rounded-2xl bg-white/5 border border-white/10 text-sm text-gray-200 max-w-[90%]">
                <span className="w-1.5 h-1.5 mt-2 rounded-full bg-neon-blue shrink-0" />
                {/* Round 14 (IDN-B31): wraps like on your own profile instead of cutting the text. */}
                <span className="line-clamp-2 break-words leading-relaxed">{user.statusMessage}</span>
              </div>
            )}
            {user.bio && <p className="text-sm text-gray-300 leading-relaxed max-w-[90%] mb-3">{user.bio}</p>}
            {profile?.userId && profile.userId !== resolveMyUserId() && <VisitorIntroStrip userId={profile.userId} />}

            {getProfileLinks(user).length > 0 && (
              <div className="flex flex-col gap-1.5 mb-3">
                {getProfileLinks(user).map((link, i) => (
                  <a
                    key={link.id || i}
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

            {mutualFollowers.length > 0 && (
              <div className="flex items-center gap-2 mb-4">
                <div className="flex -space-x-2">
                  {mutualFollowers.slice(0, 3).map(mf => (
                    <img
                      key={mf.username}
                      src={mf.avatar || null}
                      alt={mf.displayName}
                      className="w-5 h-5 rounded-full border-2 border-skrim-bg object-cover"
                    />
                  ))}
                </div>
                <span className="text-xs text-gray-400">
                  Followed by{' '}
                  <span className="text-gray-300 font-medium">{mutualFollowers[0].displayName}</span>
                  {mutualFollowers.length === 2 && (
                    <> and <span className="text-gray-300 font-medium">{mutualFollowers[1].displayName}</span></>
                  )}
                  {mutualFollowers.length > 2 && (
                    <> and <span className="text-gray-300 font-medium">{mutualFollowers.length - 1} others</span></>
                  )}
                </span>
              </div>
            )}
            
            {/* Extended stats container */}
            <div className="flex items-center gap-6 mt-2 mb-6">
               <div className="flex flex-col">
                  {/* Low round 7 (DIS-B14): Vibes count too, so someone with only Vibes doesn't read as "0 posts". */}
                  <span className="text-white font-bold text-sm">{loading ? '–' : postsGrid.length + vibesGrid.length}</span>
                  <span className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Posts</span>
               </div>
               <button type="button" disabled={!profile?.userId || !!profile?.isPrivateAndLocked} onClick={() => setFollowListKind('followers')} className="flex flex-col text-left min-h-[44px] justify-center disabled:cursor-default" aria-label="See followers">
                  <span className="text-white font-bold text-sm">{updatedUserWithCounts.followers >= 1000 ? (updatedUserWithCounts.followers/1000).toFixed(1) + 'K' : updatedUserWithCounts.followers}</span>
                  <span className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Followers</span>
               </button>
               <button type="button" disabled={!profile?.userId || !!profile?.isPrivateAndLocked} onClick={() => setFollowListKind('following')} className="flex flex-col text-left min-h-[44px] justify-center disabled:cursor-default" aria-label="See who they follow">
                  <span className="text-white font-bold text-sm">{followCounts.following}</span>
                  <span className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Following</span>
               </button>
            </div>

         </div>
      </div>

      <div className="min-w-0 lg:pt-6" data-testid="other-profile-right">
         <div className="px-6">
            {/* Micro Stats Grid */}
            {isStatsUnavailable ? (
               <div className="bg-skrim-surface/40 border border-neon-purple/10 rounded-xl p-4 text-center mb-6 shadow-inner">
                  <p className="text-[10px] text-neon-purple font-bold tracking-wider uppercase">⚡ Creator Stats & Milestones</p>
                  <p className="text-[11px] text-gray-500 mt-1">Real-time creator milestone ledger is currently offline</p>
               </div>
            ) : (
               <div className="grid grid-cols-3 gap-2 mb-6">
                  <button onClick={() => setActiveStatType('pulse')} className="bg-skrim-surface border border-white/5 rounded-xl p-3 flex flex-col items-center justify-center gap-1 group w-full">
                    <Zap className="w-5 h-5 text-yellow-400 group-hover:drop-shadow-[0_0_8px_rgba(250,204,21,0.8)] transition-all" />
                    <span className="text-[11px] text-gray-300">Score</span>
                    <span className="text-xs font-bold text-white">{(stats.pulseScore >= 1000 ? (stats.pulseScore / 1000).toFixed(1) + 'K' : stats.pulseScore)}</span>
                  </button>
                  <button onClick={() => setActiveStatType('blaze')} className="bg-skrim-surface border border-white/5 rounded-xl p-3 flex flex-col items-center justify-center gap-1 group w-full">
                    <Flame className="w-5 h-5 text-orange-400 group-hover:drop-shadow-[0_0_8px_rgba(251,146,60,0.8)] transition-all" />
                    <span className="text-[11px] text-gray-300">Blaze Run</span>
                    <span className="text-xs font-bold text-white">{stats.blazeRun}</span>
                  </button>
                  <button onClick={() => setActiveStatType('views')} className="bg-skrim-surface border border-white/5 rounded-xl p-3 flex flex-col items-center justify-center gap-1 group w-full">
                    <Eye className="w-5 h-5 text-blue-400 group-hover:drop-shadow-[0_0_8px_rgba(96,165,250,0.8)] transition-all" />
                    <span className="text-[11px] text-gray-300">Views</span>
                    <span className="text-xs font-bold text-white">{(stats.profileViews >= 1000 ? (stats.profileViews / 1000).toFixed(1) + 'K' : stats.profileViews)}</span>
                  </button>
                  {/* Low round 4 (IDN-B10): the old 0-10 "Rating" tile is gone; the real 1-5 creator rating is just below. */}
               </div>
            )}

            {/* Real 1-5 creator rating (creator-ratings backend) — a distinct,
                real system from the mock 0-10 "Rating" micro-stat above (that
                one is tied to the unverified /creator/stats endpoint and is
                unchanged, out of this widget's scope). Never shown on your
                own profile — you can't rate yourself. */}
            {profile && profile.userId !== myRealUserId && (
              <CreatorRatingWidget userId={profile.userId} />
            )}
         </div>

      {/* Highlights */}
      {highlightCollections.length > 0 && (
        <div className="px-4 mb-5" data-testid="profile-highlights">
          <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-1">
            {highlightCollections.map((h) => {
              const isImg = /^https?:\/\//.test(h.cover || '');
              const theme = isImg ? undefined : (h.cover?.includes('gradient') || h.cover?.startsWith('#') ? h.cover : 'linear-gradient(to bottom right, #B026FF, #00F0FF)');
              return (
                <button key={h.id} onClick={() => setOpenHighlight(h)} className="flex flex-col items-center gap-1.5 shrink-0">
                  <HighlightAvatar emoji={h.emoji || '✨'} theme={theme as string} size={60} />
                  <span className="text-[11px] font-semibold text-gray-300 max-w-[72px] truncate">{h.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {openHighlight && (
        <SparkViewer
          groupedSparks={[{
            userId: 'highlight',
            id: openHighlight.id,
            user: { id: 'highlight', displayName: openHighlight.title, username: '', avatar: openHighlight.sparks[0]?.user?.avatar },
            sparks: openHighlight.sparks,
            hasViewed: true,
            isOwn: false,
          }]}
          initialUserIndex={0}
          onClose={() => setOpenHighlight(null)}
          currentUser={currentUser}
          isHighlightMode
          highlightName={openHighlight.title}
        />
      )}

      {/* People also follow */}
      {peopleAlsoFollow.length > 0 && (
        <div className="px-4 mb-5">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-neon-purple" />
            <span className="text-[12px] font-bold text-gray-400 uppercase tracking-wider">People also follow</span>
          </div>
          <div className="flex gap-3 overflow-x-auto hide-scrollbar pb-1">
            {peopleAlsoFollow.map((rec) => (
              <motion.div
                key={rec.username}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center gap-2 shrink-0 w-[80px] cursor-pointer group"
                onClick={() => navigate(`/profile/${rec.username}`)}
              >
                <div className="relative">
                  <img
                    src={rec.avatar || null}
                    alt={rec.displayName}
                    className="w-14 h-14 rounded-full border-2 border-white/10 group-hover:border-neon-purple/60 transition object-cover"
                  />
                  {rec.mutualCount > 1 && (
                    <div className="absolute -bottom-1 -right-1 bg-neon-purple text-white text-[9px] font-black rounded-full w-4 h-4 flex items-center justify-center shadow-lg">
                      {rec.mutualCount}
                    </div>
                  )}
                </div>
                <span className="text-[11px] text-gray-300 font-medium text-center leading-tight line-clamp-2 w-full">{rec.displayName}</span>
                <button
                  onClick={e => { e.stopPropagation(); navigate(`/profile/${rec.username}`); }}
                  className="px-3 py-1 rounded-full text-[10px] font-bold bg-white/8 border border-white/15 text-white/70 hover:bg-neon-purple/20 hover:border-neon-purple/50 hover:text-white transition-all"
                >
                  View
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      )}
      </div>
      </div>

      {/* Tabs */}
      <div className="flex px-4 border-b border-white/10 mb-4 bg-skrim-bg sticky top-[72px] z-30">
        {[
          // Low round 4 (IDN-B33): same icons and names as on your own profile.
          { id: 'posts', label: 'Posts', icon: LayoutGrid },
          { id: 'vibes', label: 'Vibes', icon: PlaySquare },
          { id: 'tagged', label: 'Tagged', icon: UserIcon },
          { id: 'portfolio', label: 'Portfolio', icon: Briefcase }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex-1 py-4 flex flex-col items-center gap-1.5 transition relative ${activeTab === tab.id ? 'text-white' : 'text-gray-500 hover:text-gray-300'}`}
          >
            <tab.icon className={`w-5 h-5 ${activeTab === tab.id ? 'text-neon-purple drop-shadow-[0_0_8px_rgba(176,38,255,0.8)]' : ''}`} />
            <span className="text-[11px] font-semibold leading-none">{tab.label}</span>
            {activeTab === tab.id && (
              <motion.div layoutId="activeProfileTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-neon-purple shadow-[0_0_8px_rgba(176,38,255,0.8)]" />
            )}
          </button>
        ))}
      </div>

      {/* Real Private Account gating — a locked profile (private, not
          followed by the caller) shows this instead of any grid/portfolio
          content, real or mock. */}
      {profile?.isPrivateAndLocked && (
        <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
          <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-4">
            <Lock className="w-7 h-7 text-white/40" />
          </div>
          <p className="text-white font-bold text-base mb-1">This account is private</p>
          <p className="text-white/40 text-sm max-w-[280px]">Follow {user.displayName || user.username} to see their posts, vibes, and other content.</p>
        </div>
      )}

      {/* Portfolio Content (read-only showcase) */}
      {!profile?.isPrivateAndLocked && activeTab === 'portfolio' && (
        <div className="px-4 pb-8 flex flex-col gap-4">
          {portfolioEntries.length === 0 ? (
            <div className="text-center py-16 text-gray-500 text-sm flex flex-col items-center justify-center gap-3 px-4">
              <Briefcase className="w-10 h-10 text-gray-600 mb-1 opacity-50" />
              <p className="font-medium text-white/50 text-base">No portfolio entries yet</p>
            </div>
          ) : (
            portfolioEntries.map(entry => (
              <div key={entry.id} className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                {entry.mediaUrl && (
                  <div className="w-full aspect-video bg-black/30">
                    <img src={entry.mediaUrl} alt={entry.title} className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="p-4">
                  <h3 className="text-white font-bold text-base leading-tight mb-1.5">{entry.title}</h3>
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
              </div>
            ))
          )}
        </div>
      )}

      {/* Grid Content */}
      {!profile?.isPrivateAndLocked && activeTab !== 'portfolio' && (
      <div className="grid grid-cols-3 gap-0.5 pb-8">
        {gridItems.map((p, i) => {
          const post: any = p;
          const isPinned = post.id && pinnedPostIds.includes(post.id);
          const isTextOnly = !post.image && (!post.images || post.images.length === 0) && !post.videoSrc && !post.type?.includes('video') && post.text;
          return (
          <div 
             key={post.id || i} 
             className="aspect-square bg-gray-900 border border-white/5 relative cursor-pointer group"
             onClick={() => setSelectedMedia({ index: i, type: post.type || 'post', urls: selectedMediaUrls, users: gridItems })}
          >
            {isTextOnly ? (
              <div 
                className="w-full h-full flex items-center justify-center p-3 text-center"
                style={{ 
                  backgroundColor: post.bgColor || undefined,
                  backgroundImage: !post.bgColor ? (() => {
                    const gradients = [
                      'linear-gradient(to bottom right, #1a0030, #0d001a)',
                      'linear-gradient(to bottom right, #001a30, #00060d)',
                      'linear-gradient(to bottom right, #1a1a00, #0d0d00)',
                      'linear-gradient(to bottom right, #001a0d, #000d06)',
                      'linear-gradient(to bottom right, #1a000d, #0d0006)',
                    ];
                    return gradients[post.id.charCodeAt(post.id.length - 1) % gradients.length] || gradients[0];
                  })() : undefined
                }}
              >
                <span className="text-white font-bold text-[10px] sm:text-xs md:text-sm line-clamp-4 break-words leading-tight">
                  {post.text}
                </span>
              </div>
            ) : (post.videoSrc || post.type === 'video_thumb' || post.type?.includes('video') || (post.image || selectedMediaUrls[i])?.startsWith('data:video/')) ? (
              <div className="w-full h-full relative overflow-hidden group/vid">
                {((post.image || selectedMediaUrls[i])?.startsWith('data:video/') || (!post.thumbnail && !post.image && post.videoSrc)) ? (
                  <video 
                    src={post.videoSrc || post.image || selectedMediaUrls[i] || null} 
                    className="w-full h-full object-cover transition-opacity group-hover:opacity-80" 
                    muted 
                    playsInline
                    preload="metadata"
                  />
                ) : (
                  <img 
                    src={post.thumbnail || post.image || selectedMediaUrls[i] || null} 
                    alt="post" 
                    className="w-full h-full object-cover transition-opacity group-hover:opacity-80" 
                  />
                )}
                <div className="absolute top-2 right-2 bg-black/60 p-1.5 rounded-lg backdrop-blur-md z-10 flex items-center justify-center">
                  <PlaySquare className="w-4 h-4 text-neon-blue" />
                </div>
              </div>
            ) : (
              <img src={post.image || selectedMediaUrls[i] || null} alt="post" className="w-full h-full object-cover transition-opacity group-hover:opacity-80" />
            )}
            {isPinned && (
              <div className="absolute top-2 left-2 w-6 h-6 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center">
                 <Pin className="w-3 h-3 text-neon-blue fill-neon-blue" />
              </div>
            )}
            {(post.type === 'vibe' || post.type === 'reel') && (
              <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center">
                 <PlaySquare className="w-3 h-3 text-white" />
              </div>
            )}
            {/* Hover overlay with minimal stats */}
            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-4 text-white">
               <div className="flex items-center gap-1"><Zap className="w-4 h-4 fill-white" /><span className="text-xs font-bold font-mono">{compact(reactionTotal(post))}</span></div>
               <div className="flex items-center gap-1"><MessageCircle className="w-4 h-4 fill-white" /><span className="text-xs font-bold font-mono">{compact(Number(post.comments) || 0)}</span></div>
            </div>
          </div>
        )})}
        {gridItems.length === 0 && (
          <div className="col-span-3 py-10 flex flex-col items-center justify-center text-gray-500 gap-2">
             <Sparkles className="w-8 h-8 opacity-50" />
             <p className="text-sm">{activeTab === 'vibes' ? 'No Vibes yet' : activeTab === 'tagged' ? 'No tagged posts yet' : 'No posts yet'}</p>
          </div>
        )}
      </div>
      )}

      {/* Selected Media Immersive Viewer */}
      {selectedMedia && (
        <ImmersivePostViewer
          initialIndex={selectedMedia.index}
          type={selectedMedia.type as any}
          urls={selectedMedia.urls}
          user={user}
          users={selectedMedia.users}
          onClose={() => setSelectedMedia(null)}
        />
      )}

      {/* Bottom Sheet for More Options */}
      <AnimatePresence>
        {showMoreMenu && (
          <>
            <motion.div 
               initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
               className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[110]"
               onClick={() => setShowMoreMenu(false)}
            />
            <motion.div 
               initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
               transition={{ type: 'spring', damping: 25, stiffness: 300 }}
               className="sheet-panel w-full fixed bottom-0 inset-x-0 bg-skrim-surface border-t border-white/10 rounded-t-3xl z-[120] pb-10 px-4 pt-4"
            >
               <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-6" />
               <div className="flex flex-col gap-2">
                 <button onClick={() => {
                   setShowMoreMenu(false);
                   setShowShareSheet(true);
                 }} className="flex items-center gap-3 w-full p-4 rounded-xl hover:bg-white/5 transition text-left text-white font-medium">
                   <LinkIcon className="w-5 h-5 text-gray-400" /> Share Profile
                 </button>
                 <button onClick={() => {
                   if (!profile?.userId) { handleShowToast('This profile has no real account to mute yet.'); setShowMoreMenu(false); return; }
                   const targetId = profile.userId;
                   const action = isUserMuted ? unmuteUser(targetId) : muteUser(targetId);
                   action.then(() => {
                     setIsUserMuted(!isUserMuted);
                     handleShowToast(isUserMuted ? `${user.username} unmuted` : `${user.username} muted — posts hidden from your feed`);
                   }).catch((e) => handleShowToast(e instanceof PrivacyApiError ? e.message : 'Failed to update mute status'));
                   setShowMoreMenu(false);
                 }} className="flex items-center gap-3 w-full p-4 rounded-xl hover:bg-white/5 transition text-left text-orange-400 font-medium">
                   {isUserMuted ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                   {isUserMuted ? `Unmute ${user.username}` : `Mute ${user.username}`}
                 </button>
                 <button onClick={() => {
                   if (!profile?.userId) { handleShowToast('This profile has no real account to restrict yet.'); setShowMoreMenu(false); return; }
                   const targetId = profile.userId;
                   const action = isUserRestricted ? unrestrictUser(targetId) : restrictUser(targetId);
                   action.then(() => {
                     setIsUserRestricted(!isUserRestricted);
                     handleShowToast(isUserRestricted ? `${user.username} unrestricted` : `${user.username} restricted — their comments on your posts stay visible only to you`);
                   }).catch((e) => handleShowToast(e instanceof PrivacyApiError ? e.message : 'Failed to update restrict status'));
                   setShowMoreMenu(false);
                 }} className={`flex items-center gap-3 w-full p-4 rounded-xl hover:bg-white/5 transition text-left font-medium ${isUserRestricted ? 'text-yellow-400' : 'text-white'}`}>
                   <Ban className="w-5 h-5" />
                   {isUserRestricted ? `Unrestrict ${user.username}` : `Restrict ${user.username}`}
                 </button>
                 <button onClick={() => {
                   if (!profile?.userId) { handleShowToast('This profile has no real account to add yet.'); setShowMoreMenu(false); return; }
                   const targetId = profile.userId;
                   const uname = user.username?.replace('@', '') || 'User';
                   const action = isUserCloseFriend ? removeCloseFriend(targetId) : addCloseFriend(targetId);
                   action.then(() => {
                     setIsUserCloseFriend(!isUserCloseFriend);
                     handleShowToast(isUserCloseFriend ? `@${uname} removed from Close Friends` : `@${uname} added to Close Friends ⭐`);
                   }).catch((e) => handleShowToast(e instanceof PrivacyApiError ? e.message : 'Failed to update Close Friends'));
                   setShowMoreMenu(false);
                 }} className={`flex items-center gap-3 w-full p-4 rounded-xl hover:bg-white/5 transition text-left font-medium ${isUserCloseFriend ? 'text-green-400' : 'text-white'}`}>
                   <Star className={`w-5 h-5 ${isUserCloseFriend ? 'fill-green-400' : ''}`} />
                   {isUserCloseFriend ? `Remove from Close Friends` : `Add to Close Friends`}
                 </button>
                 <button onClick={() => {
                   if (!profile?.userId) { handleShowToast('This profile has no real account to block yet.'); setShowMoreMenu(false); return; }
                   if (isUserBlocked) runBlockToggle(false);
                   else setConfirmBlock(true);
                   setShowMoreMenu(false);
                 }} className="flex items-center gap-3 w-full p-4 rounded-xl hover:bg-white/5 transition text-left text-red-500 font-medium">
                   <UserX className="w-5 h-5" /> {isUserBlocked ? `Unblock ${user.username}` : `Block ${user.username}`}
                 </button>
                 <button onClick={() => {
                   setShowMoreMenu(false);
                   setShowReportSheet(true);
                 }} className="flex items-center gap-3 w-full p-4 rounded-xl hover:bg-white/5 transition text-left text-orange-400 font-medium">
                   <Flag className="w-5 h-5" /> Report {user.username}
                 </button>
               </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <MessageRequestSheet
        isOpen={showRequestSheet}
        onClose={() => setShowRequestSheet(false)}
        targetUser={{ username: user.username, displayName: user.displayName, avatar: user.avatar }}
        currentUser={{ username: currentUser?.username || '', avatar: currentUser?.avatar || '' }}
        onRequestSent={() => {
           setRequestSent(true);
           handleShowToast(`⚡ Request sent to ${user.displayName}!`);
        }}
      />

      <ShareProfileSheet
        isOpen={showShareSheet}
        onClose={() => setShowShareSheet(false)}
        user={{
          username: user.username,
          displayName: user.displayName,
          avatar: user.avatar,
          bio: user.bio,
          followers: user.followers,
          score: stats.pulseScore,
          posts: postsGrid.length
        }}
      />
      
      <StatBreakdownSheet
        isOpen={activeStatType !== null}
        onClose={() => setActiveStatType(null)}
        type={activeStatType}
        stats={{pulse: stats.pulseScore, blaze: stats.blazeRun, views: stats.profileViews, vibe: stats.vibeRating}}
      />

      <ReportUserSheet
        isOpen={showReportSheet}
        onClose={() => setShowReportSheet(false)}
        reportedUserId={user.id}
        displayName={user.displayName || user.username || ''}
        mode="profile"
      />

      <QRScannerSheet
        isOpen={showQRScanner}
        onClose={() => setShowQRScanner(false)}
        myUsername={user.username}
      />

      {/* Basic Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-white text-black px-6 py-3 rounded-full font-bold text-sm shadow-[0_10px_40px_rgba(176,38,255,0.4)] z-[200] whitespace-nowrap flex items-center gap-2"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      </div>
    </div>
  );
}
