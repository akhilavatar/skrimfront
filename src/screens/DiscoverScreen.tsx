import React, { useState, useEffect, useRef } from 'react';
import { friendlyError, isNetworkError } from '../lib/friendlyError';
import { flashToast } from '../lib/flashToast';
import { useAuthStore } from '../store/authStore';
import { LANGUAGE_ROOMS, orderedLanguageRooms, getPreferredLanguage, setPreferredLanguage, getLanguageRoom } from '../lib/languageRooms';
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';
import { WelcomeCard } from '../components/WelcomeCard';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, X, Flame, Rocket, Globe, Trophy, Dices, Users, Hash, ChevronRight, Repeat, Sparkles, Share, Clock, Check, UserPlus, UserCheck, Gamepad2 } from 'lucide-react';
import { getReels } from '../lib/mock/mockServices';
import { VibeCover, vibeReactionTotal, postedAgo } from '../components/VibeCover';
import { getFollowing } from '../lib/userProfileApi';
import { SkrimGamesSection } from '../components/SkrimGamesSection';
import { CaptionWithHashtags } from '../components/CaptionWithHashtags';
import { useWorlds } from '../hooks/useWorldMembership';
import { PreSearchBentoGrid } from '../components/PreSearchBentoGrid';
import { FollowButton } from '../components/ui';
import { LatestVibesRow, CreatorChipBar } from '../components/discover/DiscoverRound7';
import { addRecentSearch, RECENT_SEARCH_MAX, tabWithCount, emptyChipText, postsLabel, type CreatorChip } from '../lib/discover/round7';
import { fillWithFresh } from '../lib/discoverFill';
import { PILL_BAR_FADE_STYLE, useActivePillInView } from '../lib/pillBar';
import { searchDiscover, suggestionReasonText, getDiscoverHome, clearDiscoverHome, getTrendingHashtags, getSuggestedCreators, type DiscoverContentResult, type SuggestedCreator } from '../lib/discoverApi';
import { resolvePulseAuthorDisplay, listPosts, listVibes, vibeViewToLegacyShape, getVibe } from '../lib/pulseContentApi';
import { resolveMyUserId } from '../lib/mock/skrimAlgorithm';
import type { UserProfile } from '../lib/userProfileApi';

/** Adapts a real UserProfile (Phase 1's users/follows backend) into the legacy mock-shaped object CreatorFollowRow renders (name/handle/avatar/followers/isVerified/creatorLanguage/creatorRegion) — same adapter pattern pulseContentApi.ts's pulsePostViewToLegacyShape already establishes. `followerCount`/`creatorLanguage`/`creatorRegion`/`isVerified` have no real backend equivalent here (real profiles carry no language/region/verified fields), so they're honestly omitted rather than fabricated — CreatorFollowRow guards their absence. */
function userProfileToCreatorRow(u: UserProfile, followerCount?: number) {
  return {
    id: u.userId,
    username: u.username || '',
    name: u.displayName || u.username || 'SkrimChat user',
    handle: u.username ? `@${u.username}` : '',
    avatar: u.avatarUrl || DEFAULT_AVATAR,
    isVerified: false,
    // Only shown when the server actually gave a count (search results don't).
    followers: followerCount,
    creatorLanguage: undefined as string | undefined,
    creatorRegion: undefined as string | undefined,
  };
}

const DISCOVER_FILTERS = [
  { id: "all", label: "All", emoji: "⚡" },
  { id: "games", label: "Games", emoji: "🎮" },
  { id: "trending", label: "Trending", emoji: "🔥" },
  { id: "hashtags", label: "Hashtags", emoji: "#" },
  { id: "rising", label: "Rising", emoji: "🚀" },
  { id: "language", label: "Language", emoji: "🌍" },
  { id: "leaderboard", label: "Top Creators", emoji: "🏆" },
  { id: "surprise", label: "Surprise Me", emoji: "🎲" },
  { id: "your_people", label: "Your People", emoji: "👥" }
];

const DISCOVER_SECTIONS = [
  { id: "games", title: "SkrimGames", icon: Gamepad2, color: "text-neon-blue" },
  { id: "trending", title: "Trending Now", icon: Flame, color: "text-orange-500" },
  { id: "hashtags", title: "Trending Hashtags", icon: Hash, color: "text-purple-400" },
  { id: "rising", title: "Rising Right Now", icon: Rocket, color: "text-blue-400" },
  { id: "language", title: "Language Rooms", icon: Globe, color: "text-green-400" },
  { id: "leaderboard", title: "Leaderboard", icon: Trophy, color: "text-yellow-400" },
  { id: "surprise", title: "Surprise Me", icon: Dices, color: "text-purple-400" },
  { id: "your_people", title: "Your People", icon: Users, color: "text-pink-400" }
];

function SkeletonCard() {
  return (
    <div className="w-[140px] h-[200px] shrink-0 rounded-2xl bg-white/5 relative overflow-hidden">
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
    </div>
  );
}

/** Real Vibes from the server, in the shape the cards render. */
function myViewerId(): string {
  return String(useAuthStore.getState().user?.sub || useAuthStore.getState().user?.username || '');
}
async function loadVibes(opts: Parameters<typeof listVibes>[0]): Promise<any[]> {
  const views = await listVibes(opts);
  const me = myViewerId();
  return views.filter(v => !v.resharedFromContentId).map(v => vibeViewToLegacyShape(v, me));
}
/** Server "trending" (real reactions + comments, fading with age, last 7 days). */
// Medium round 5 (DIS-B07): Discover's sections share one copy of each
// list for a minute instead of each fetching it again.
const discoverCache = new Map<string, { at: number; p: Promise<any[]> }>();
function cachedList(key: string, load: () => Promise<any[]>, ttlMs = 60_000): Promise<any[]> {
  const hit = discoverCache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.p;
  const p = load();
  discoverCache.set(key, { at: Date.now(), p });
  p.catch(() => { if (discoverCache.get(key)?.p === p) discoverCache.delete(key); });
  return p;
}
/** Medium round 5 (DIS-B02): forget cached lists so Try again really reloads. */
function clearDiscoverCache() { discoverCache.clear(); clearDiscoverHome(); }

// Improvements round 3 (DIS-I01): the home page's sections all read from one
// GET /discover/home reply instead of each making their own requests.
const homeVibes = (views: any[]): any[] => {
  const me = myViewerId();
  return views.filter((v: any) => !v.resharedFromContentId).map((v: any) => vibeViewToLegacyShape(v, me));
};
/** Suggested creators from the one home request (at most 20). */
async function getSuggestedCreatorsReal(options: { limit?: number } = {}): Promise<SuggestedCreator[]> {
  const home = await getDiscoverHome();
  return home.creators.slice(0, options.limit ?? 20);
}

async function loadTrendingVibes(limit: number): Promise<any[]> {
  if (limit <= 20) return getDiscoverHome().then(h => homeVibes(h.trending).slice(0, limit));
  return cachedList(`trending:${limit}`, () => loadVibes({ sort: 'trending', limit }));
}

/** Medium round 5 (DIS-B02): an honest "couldn't load" box with Try again. */
function SectionError({ onRetry, what = 'this' }: { onRetry: () => void; what?: string }) {
  return (
    <div role="alert" className="w-full flex flex-col items-center justify-center py-6 bg-white/5 rounded-2xl border border-white/10 shrink-0 gap-2">
      <p className="text-white/70 text-sm text-center">Couldn't load {what}. Check your connection.</p>
      <button type="button" onClick={() => { clearDiscoverCache(); onRetry(); }} className="min-h-11 bg-white/10 text-white text-xs font-bold px-4 py-2 rounded-full border border-white/20 hover:bg-white/20">Try again</button>
    </div>
  );
}
/** New Vibes (last 24 h) that are getting real reactions/comments fastest. */
function pickRising(vibes: any[], limit: number): any[] {
  const since = Date.now() - 24 * 60 * 60 * 1000;
  return vibes
    .filter(v => v.createdAt >= since)
    .map(v => {
      const engagement = vibeReactionTotal(v) + 2 * (Number(v.comments) || 0);
      const hours = Math.max(0.25, (Date.now() - v.createdAt) / 3_600_000);
      return { ...v, _engagement: engagement, _risingScore: engagement / (hours + 1) };
    })
    .filter(v => v._engagement > 0)
    .sort((a, b) => b._risingScore - a._risingScore)
    .slice(0, limit);
}

const getTrendingScore = (vibe: any) => {
  const ageHours = Math.max(0, (Date.now() - (vibe.createdAt || Date.now() - 3600000)) / (1000 * 60 * 60));
  const decayFactor = 1 / (1 + ageHours * 0.1);
  
  const parseNum = (val: any) => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      if (val.includes('K')) return parseFloat(val) * 1000;
      if (val.includes('M')) return parseFloat(val) * 1000000;
      return parseFloat(val) || 0;
    }
    return 0;
  };

  const pulse = vibeReactionTotal(vibe);
  const comments = parseNum(vibe.comments);
  const shares = parseNum(vibe.shares);
  const saves = parseNum(vibe.saves || 0);

  return ((pulse * 3) + (comments * 5) + (shares * 10) + (saves * 8)) * decayFactor;
};

const formatCount = (num: number) => {
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(num);
};

const HighlightText = ({ text, highlight }: { text: string, highlight: string }) => {
  if (!highlight.trim()) return <>{text}</>;
  
  // Medium round 5 (DIS-B04): treat the search text as plain text, so
  // typing "(", "[", "*" or "c++" can't break the screen.
  const escaped = highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  
  return (
    <>
      {parts.map((p, i) => 
        p.toLowerCase() === highlight.toLowerCase() 
          ? <strong key={i} className="font-extrabold text-white text-[105%]">{p}</strong> 
          : <span key={i}>{p}</span>
      )}
    </>
  );
};

// CaptionWithHashtags moved to ../components/CaptionWithHashtags for reuse across screens.

function CreatorFollowRow({ creator, onClick }: { creator: any, onClick: () => void, key?: any }) {
  // Improvements round 7 (DIS-I06): once you follow from here, their 3
  // newest Vibes show right under the row.
  const [justFollowed, setJustFollowed] = useState(false);
  return (
    <div>
    <div role="button" tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick(); } }}
      aria-label={`Open ${creator.name}'s profile`}
      className="flex items-center justify-between p-3 rounded-2xl bg-white/5 border border-white/5 hover:border-white/20 hover:bg-white/10 transition-all cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:shadow-[0_0_14px_rgba(0,240,255,0.45)]"
    >
      <div className="flex items-center gap-3">
         <img src={creator.avatar || DEFAULT_AVATAR} alt="" className="w-10 h-10 rounded-full border border-white/10 bg-skrim-surface-4 object-cover" />
         <div className="flex flex-col">
            <div className="flex items-center gap-1">
              <span className="text-white font-bold text-sm tracking-tight leading-none group-hover:text-neon-blue transition-colors">{creator.name}</span>
              {creator.isVerified && <Check className="w-3.5 h-3.5 text-neon-blue" />}
            </div>
            <span className="text-white/60 text-xs leading-tight mt-0.5">{creator.handle}</span>
            <div className="flex items-center gap-2 mt-1">
              {typeof creator.followers === 'number' && (
                <span className="text-white/40 text-[10px] font-medium">{formatCount(creator.followers)} {creator.followers === 1 ? 'follower' : 'followers'}</span>
              )}
              {(creator.creatorLanguage || creator.creatorRegion) && (
                <span className="text-white/40 text-[10px] font-medium text-ellipsis overflow-hidden whitespace-nowrap max-w-[120px]">🌍 {creator.creatorLanguage} · {creator.creatorRegion}</span>
              )}
            </div>
         </div>
      </div>
      {/*
        As of the real GET /discover/search + /discover/suggested-creators
        wiring, `creator.id` is a real userId (Phase 1's users/follows
        backend) for actual search results and suggested creators — the
        canonical FollowButton below works for real here. The "Your People"
        section and the autocomplete dropdown elsewhere in this file are
        still unwired to any real data source (still mockUsers/mock reel
        authors) and will honestly 404 ("not_found") until those get their
        own real backend — this component itself doesn't know or care which
        case it's in.
      */}
      <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} className="shrink-0">
        <FollowButton userId={creator.id} name={creator.name} onFollowChange={(f: boolean) => setJustFollowed(f)} />
      </div>
    </div>
    {justFollowed && <div className="px-3 pb-1"><LatestVibesRow userId={creator.id} name={creator.name} /></div>}
    </div>
  );
}

function WorldResultRow({ world, onClick }: { world: any, onClick: () => void, key?: any }) {
  return (
    <div role="button" tabIndex={0}
      onClick={onClick}
      className="flex items-center justify-between p-3 rounded-2xl bg-white/5 border border-white/5 hover:border-white/20 hover:bg-white/10 transition-all cursor-pointer group"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm border border-white/10 bg-gradient-to-br from-neon-purple/40 to-transparent shrink-0">
          {world.initials || world.name?.slice(0, 2)}
        </div>
        <div className="flex flex-col">
          <span className="text-white font-bold text-sm tracking-tight leading-none group-hover:text-neon-blue transition-colors">{world.name}</span>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-white/40 text-[10px] font-medium">{world.category}</span>
            <span className="text-white/40 text-[10px]">•</span>
            <span className="text-white/40 text-[10px] font-medium">{formatCount(world.members || 0)} {(world.members || 0) === 1 ? 'member' : 'members'}</span>
          </div>
        </div>
      </div>
      <ChevronRight className="w-4 h-4 text-white/55 group-hover:text-white/60 transition-colors" />
    </div>
  );
}

function SearchResultsSection({ query, onClose, onSearch }: { query: string, onClose: () => void, onSearch: (term: string) => void }) {
  const [activeTab, setActiveTab] = useState<'all' | 'people' | 'vibes' | 'worlds'>('all');
  const [allVibes, setAllVibes] = useState<any[]>([]);
  const [creatorResults, setCreatorResults] = useState<any[]>([]);
  const [realContentResults, setRealContentResults] = useState<DiscoverContentResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [vibeResults, setVibeResults] = useState<any[]>([]);
  const [worldResults, setWorldResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const { communities: allWorlds = [] } = useWorlds();
  const allWorldsRef = useRef<any[]>(allWorlds);
  allWorldsRef.current = allWorlds;
  const navigate = useNavigate();
  const myUserId = resolveMyUserId();

  // Low round 7 (DIS-B11): recent searches belong to this account only.
  const recentKey = `recentSearches:${myUserId || 'signed-out'}`;
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      localStorage.removeItem('recentSearches');
      const list = JSON.parse(localStorage.getItem(recentKey) || '[]');
      return Array.isArray(list) ? list.slice(0, RECENT_SEARCH_MAX) : [];
    }
    catch { return []; }
  });
  const clearAllRecent = () => {
    setRecentSearches([]);
    try { localStorage.removeItem(recentKey); } catch {}
  };

  // Recent real Vibes — only used for word/#tag suggestions while typing.
  useEffect(() => {
    getReels().then(setAllVibes);
  }, []);

  // Real people + content search (skrimchat-signaling's GET /discover/search
  // — src/lib/discoverApi.ts), debounced 300ms on the query. Vibes/Worlds
  // stay on their existing mock filtering (getReels()/useWorlds()) — out of
  // scope for this pass, same as Games/leaderboard/"Hot Vibe".
  useEffect(() => {
    if (!query.trim()) {
      setCreatorResults([]);
      setRealContentResults([]);
      setSearchError(null);
      setVibeResults([]);
      setWorldResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    setSearchError(null);
    // Medium round 5 (DIS-B05): a slower, older search can't overwrite a
    // newer one; the search runs once per query (not again when the Vibe or
    // World lists change); and only a search you stayed on is kept in
    // Recent searches, not every half-typed word.
    let cancelled = false;
    const timer = setTimeout(async () => {
      const q = query.toLowerCase();

      const filteredWorlds = (allWorldsRef.current || []).filter((w: any) =>
        (w.name || '').toLowerCase().includes(q) ||
        (w.description || '').toLowerCase().includes(q) ||
        (w.category || '').toLowerCase().includes(q)
      ).sort((a: any, b: any) => (b.members || 0) - (a.members || 0));

      setWorldResults(filteredWorlds);

      try {
        // Server search covers ALL Vibes and posts (not just the newest few).
        const result = await searchDiscover(query, { limit: 20 });
        if (cancelled) return;
        setCreatorResults(result.users.map(u => userProfileToCreatorRow(u)));
        setRealContentResults(result.posts.filter(p => p.contentType !== 'vibe'));
        const vibeIds = result.posts.filter(p => p.contentType === 'vibe').slice(0, 6).map(p => p.id);
        const me = myViewerId();
        const vibes = (await Promise.allSettled(vibeIds.map(id => getVibe(id))))
          .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled')
          .map(r => vibeViewToLegacyShape(r.value, me));
        if (cancelled) return;
        setVibeResults(vibes);
      } catch (e: any) {
        if (cancelled) return;
        console.warn('Real discover search failed:', e);
        setCreatorResults([]);
        setRealContentResults([]);
        setVibeResults([]);
        setSearchError(isNetworkError(e) ? "Search isn't available right now. Check your connection and try again." : friendlyError(e, 'Search failed. Try again.'));
      }

      if (cancelled) return;
      setIsSearching(false);
    }, 300);
    const recentTimer = setTimeout(() => {
      const q = query.trim().toLowerCase();
      if (!q || q.length < 2) return;
      setRecentSearches(prev => {
        // Improvements round 7 (DIS-I04): keep up to 8, newest first.
        if (prev[0] === q) return prev;
        const next = addRecentSearch(prev, q);
        try { localStorage.setItem(recentKey, JSON.stringify(next)); } catch {}
        return next;
      });
    }, 2000);
    return () => { cancelled = true; clearTimeout(timer); clearTimeout(recentTimer); };
  }, [query]);

  const autocompleteSuggestions = React.useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    const suggestions: { type: string, label: string, name?: string, image?: string, id?: string }[] = [];
    
    const allWords = new Set<string>();
    const allHashtags = new Set<string>();
    allVibes.forEach(v => {
      (v.caption || '').split(/\s+/).forEach((w: string) => {
        const clean = w.replace(/[^\w\u0900-\u097F\u0C00-\u0C7F#]/g, '');
        if (clean.startsWith('#')) {
          allHashtags.add(clean);
          allWords.add(clean.replace('#', '').toLowerCase());
        } else if (clean) {
          allWords.add(clean.toLowerCase());
        }
      });
    });
    
    // Add words
    const matchedWords = Array.from(allWords).filter(w => w.startsWith(q) && w !== q).slice(0, 3);
    matchedWords.forEach(w => suggestions.push({ type: 'text', label: w }));
    
    // Add hashtags
    const matchedHashtags = Array.from(allHashtags).filter(h => h.toLowerCase().includes(q)).slice(0, 2);
    matchedHashtags.forEach(h => suggestions.push({ type: 'hashtag', label: h }));
    
    // Add real people (from the server search)
    creatorResults.filter(c => c.username).slice(0, 2).forEach(c => suggestions.push({ type: 'creator', label: c.handle, name: c.name, image: c.avatar }));

    // Add worlds/groups/channels
    const matchedWorlds = (allWorlds || []).filter((w: any) => w.name.toLowerCase().includes(q)).slice(0, 2);
    matchedWorlds.forEach((w: any) => suggestions.push({ type: 'world', label: w.name, id: w.id }));
    
    return suggestions;
  }, [query, allVibes, creatorResults, allWorlds]);

  const clearRecent = (search: string, e: any) => {
    e.stopPropagation();
    const newRecent = recentSearches.filter(s => s !== search);
    setRecentSearches(newRecent);
    try { localStorage.setItem(recentKey, JSON.stringify(newRecent)); } catch {}
  };

  const hasResults = creatorResults.length > 0 || vibeResults.length > 0 || worldResults.length > 0 || realContentResults.length > 0;

  // Real "popular accounts you don't follow yet" (GET /discover/suggested-creators)
  // — replaces the old allCreators.slice(0,5) placeholder shown when the
  // search box is empty. Fetched once on mount; not query-dependent.
  const [suggestedCreators, setSuggestedCreators] = useState<SuggestedCreator[]>([]);
  useEffect(() => {
    getSuggestedCreatorsReal({ limit: 5 })
      .then(creators => setSuggestedCreators(creators))
      .catch(e => console.warn('Failed to fetch real suggested creators:', e));
  }, []);

  const goToHashtag = (tag: string, e?: any) => {
    if (e) e.stopPropagation();
    onClose();
    navigate(`/hashtag/${encodeURIComponent(tag)}`);
  };

  return (
    <div className="flex flex-col w-full animate-[scaleIn_0.2s_ease-out]">
      {/* Tabs */}
      <div className="flex items-center px-4 mb-4 gap-2 border-b border-white/5 pb-2 overflow-x-auto no-scrollbar">
        {(['all', 'people', 'vibes', 'worlds'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            aria-pressed={activeTab === tab}
            className={`chip whitespace-nowrap min-h-11 text-sm font-bold capitalize transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue ${
              activeTab === tab ? 'chip-selected' : 'hover:bg-white/10'
            }`}
          >
            {/* Improvements round 7 (DIS-I04): how many results each tab holds. */}
            {tab === 'all' || !query.trim() || isSearching
              ? tab
              : tabWithCount(tab, tab === 'people' ? creatorResults.length : tab === 'vibes' ? vibeResults.length : worldResults.length)}
          </button>
        ))}
      </div>

      <div className="px-4">
        {activeTab === 'all' && query.trim() && autocompleteSuggestions.length > 0 && (
          <div className="flex flex-col mb-6 bg-white/5 rounded-xl overflow-hidden border border-white/5">
             {autocompleteSuggestions.map((s, i) => (
                <div role="button" tabIndex={0}
                  key={i}
                  className="flex items-center gap-3 p-3 border-b border-white/5 hover:bg-white/10 cursor-pointer"
                  onClick={() => {
                    if (s.type === 'hashtag') { onClose(); navigate(`/hashtag/${encodeURIComponent(s.label)}`); }
                    else if (s.type === 'creator') { onClose(); navigate(`/profile/${s.label.replace('@', '')}`); }
                    else if (s.type === 'world') { onClose(); navigate(`/world/${s.id}`); }
                    else { onSearch(s.label); }
                  }}
                >
                   {s.type === 'text' && <Search className="w-4 h-4 text-white/40" />}
                   {s.type === 'hashtag' && <Hash className="w-4 h-4 text-pink-400" />}
                   {s.type === 'creator' && <img src={s.image || DEFAULT_AVATAR} alt="" className="w-5 h-5 rounded-full object-cover" />}
                   {s.type === 'world' && <Globe className="w-4 h-4 text-neon-blue" />}
                   
                   <span className="text-white text-sm font-medium">
                     {s.type === 'creator' ? s.name : s.label}
                   </span>
                   {s.type === 'creator' && <span className="text-white/40 text-xs ml-1">{s.label}</span>}
                   {s.type === 'hashtag' && <span className="text-white/40 text-[10px] ml-auto uppercase tracking-wider font-bold">Hashtag</span>}
                   {s.type === 'world' && <span className="text-white/40 text-[10px] ml-auto uppercase tracking-wider font-bold">World</span>}
                </div>
             ))}
          </div>
        )}

        {!query.trim() ? (
          // Empty State
          <div className="flex flex-col gap-6">
            {recentSearches.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3 px-1">
                  <h3 className="text-white/60 text-xs font-bold uppercase tracking-wider">Recent Searches</h3>
                  <button type="button" onClick={clearAllRecent} className="min-h-11 px-2 text-xs font-semibold text-neon-blue hover:underline">Clear all</button>
                </div>
                <div className="flex flex-col gap-1">
                  {recentSearches.map(term => (
                    <div role="button" tabIndex={0} 
                      key={term} 
                      onClick={() => onSearch(term)}
                      className="flex items-center justify-between p-3 rounded-xl hover:bg-white/5 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-3">
                        <Clock className="w-4 h-4 text-white/40" />
                        <span className="text-white/90 font-medium">{term}</span>
                      </div>
                      <button onClick={(e) => clearRecent(term, e)} aria-label={`Remove ${term} from recent searches`} className="min-h-11 p-1 rounded-full hover:bg-white/10 opacity-50 group-hover:opacity-100 transition-opacity min-w-11 inline-flex items-center justify-center">
                        <X className="w-4 h-4 text-white" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {(activeTab === 'all' || activeTab === 'people') && (
              <div>
                <h3 className="text-white/60 text-xs font-bold uppercase tracking-wider mb-3 px-1">Suggested Creators</h3>
                {suggestedCreators.length === 0 ? (
                  <div className="py-6 text-center text-white/40 text-sm">No suggestions yet.</div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {suggestedCreators.map(creator => {
                      const row = userProfileToCreatorRow(creator, creator.followerCount);
                      const why = suggestionReasonText(creator);
                      return (
                        <div key={row.id}>
                          <CreatorFollowRow
                            creator={row}
                            onClick={() => { if (row.username) { onClose(); navigate(`/profile/${row.username}`); } }}
                          />
                          {/* Improvements round 2 (IDN-I14): why this account is suggested. */}
                          {why && <p className="text-[11px] text-white/50 px-1 mt-1" data-testid="suggestion-reason">{why}</p>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {(activeTab === 'all' || activeTab === 'worlds') && (allWorlds || []).length > 0 && (
              <div>
                <h3 className="text-white/60 text-xs font-bold uppercase tracking-wider mb-3 px-1">Suggested Worlds</h3>
                <div className="flex flex-col gap-3">
                  {(allWorlds || []).slice(0, 5).map((world: any) => (
                      <WorldResultRow 
                        key={world.id} 
                        world={world} 
                        onClick={() => { onClose(); navigate(`/world/${world.id}`); }} 
                      />
                  ))}
                </div>
              </div>
            )}
            {(allWorlds || []).length === 0 && activeTab === 'worlds' && (
              <div className="py-10 text-center text-white/40 text-sm">No worlds available yet.</div>
            )}

            {activeTab === 'vibes' && (
              <div className="py-10 flex flex-col items-center text-center px-4">
                <Search className="w-8 h-8 text-white/45 mb-3" />
                <p className="text-white/40 text-sm">Type a caption, creator, or mood to find vibes</p>
              </div>
            )}
          </div>
        ) : isSearching ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <div className="w-8 h-8 rounded-full border-2 border-neon-purple/30 border-t-neon-purple animate-spin mb-4" />
            <p className="text-white/50 text-sm font-medium animate-pulse">Searching...</p>
          </div>
        ) : searchError && !hasResults ? (
          <div className="py-20 flex flex-col items-center justify-center text-center px-4">
            <p className="text-red-400 font-medium text-sm mb-3">{searchError}</p>
            <button onClick={() => onSearch(query)} className="min-h-11 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold transition-all">
              Try Again
            </button>
          </div>
        ) : hasResults ? (
          <div className="flex flex-col gap-6 pb-6">
            {/* People tab — real search via GET /discover/search (Phase 1's users/follows backend) */}
            {(activeTab === 'people') && (
              <div>
                <h3 className="text-white/60 text-xs font-bold uppercase tracking-wider mb-3 px-1">People</h3>
                {creatorResults.length === 0 ? (
                  <div className="py-10 flex flex-col items-center text-center">
                    <Users className="w-8 h-8 text-white/45 mb-3" />
                    <p className="text-white/40 text-sm">No people found for "{query}"</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {creatorResults.map(creator => (
                      <CreatorFollowRow
                        key={creator.id}
                        creator={creator}
                        onClick={() => { if (creator.username) { onClose(); navigate(`/profile/${creator.username}`); } }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'all' && creatorResults.length > 0 && (
              <div>
                <h3 className="text-white/60 text-xs font-bold uppercase tracking-wider mb-3 px-1">People</h3>
                <div className="flex flex-col gap-3">
                  {creatorResults.map(creator => (
                    <CreatorFollowRow
                      key={creator.id}
                      creator={creator}
                      onClick={() => { if (creator.username) { onClose(); navigate(`/profile/${creator.username}`); } }}
                    />
                  ))}
                </div>
              </div>
            )}

            {(activeTab === 'all') && realContentResults.length > 0 && (
              <div>
                <h3 className="text-white/60 text-xs font-bold uppercase tracking-wider mb-3 px-1 mt-2">Posts</h3>
                <div className="flex flex-col gap-3">
                  {realContentResults.map(item => {
                    const display = resolvePulseAuthorDisplay(item.authorUserId, myUserId);
                    const href = item.contentType === 'pulse_post' ? `/post/${item.id}`
                      : item.contentType === 'spark' ? `/spark/${item.id}`
                      : `/vibes?id=${item.id}`;
                    const icon = item.contentType === 'vibe' ? '🎬' : item.contentType === 'spark' ? '⚡' : '💬';
                    return (
                      <div role="button" tabIndex={0}
                        key={`${item.contentType}_${item.id}`}
                        onClick={() => { onClose(); navigate(href); }}
                        className="flex items-start gap-3 bg-white/5 hover:bg-white/10 transition-colors p-3 rounded-xl cursor-pointer border border-transparent hover:border-white/10"
                      >
                        <span className="text-lg shrink-0">{icon}</span>
                        <div className="flex flex-col flex-1 min-w-0">
                          <p className="text-white text-sm font-medium leading-snug line-clamp-2">
                            <HighlightText text={item.text || '(no caption)'} highlight={query} />
                          </p>
                          <span className="text-white/40 text-[11px] mt-1">{display.displayName}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(activeTab === 'all' || activeTab === 'worlds') && worldResults.length > 0 && (
              <div>
                {activeTab === 'all' && (
                  <h3 className="text-white/60 text-xs font-bold uppercase tracking-wider mb-3 px-1 mt-2">Worlds & Groups</h3>
                )}
                <div className="flex flex-col gap-3">
                  {worldResults.map((world: any) => (
                    <WorldResultRow 
                      key={world.id} 
                      world={world} 
                      onClick={() => { onClose(); navigate(`/world/${world.id}`); }} 
                    />
                  ))}
                </div>
              </div>
            )}
            
            {(activeTab === 'all' || activeTab === 'vibes') && vibeResults.length > 0 && (
              <div>
                {activeTab === 'all' && (
                  <h3 className="text-white/60 text-xs font-bold uppercase tracking-wider mb-3 px-1 mt-2">Vibes</h3>
                )}
                <div className="flex flex-col gap-3">
                  {vibeResults.map(vibe => {
                    const hashtags = (vibe.caption || '').match(/#[\p{L}\p{M}\p{N}_]+/gu) || [];
                    return (
                      <div role="button" tabIndex={0} 
                        key={vibe.id} 
                        onClick={() => { onClose(); navigate(`/vibes?id=${vibe.id}`); }}
                        className="flex gap-3 bg-white/5 hover:bg-white/10 transition-colors p-2 rounded-xl cursor-pointer border border-transparent hover:border-white/10"
                      >
                        <div className="w-20 h-20 shrink-0 rounded-lg overflow-hidden bg-skrim-surface-4 relative">
                          <VibeCover vibe={vibe} />
                        </div>
                        <div className="flex flex-col flex-1 py-0.5 justify-center">
                           <p className="text-white text-sm font-medium leading-snug line-clamp-2 mb-1.5 text-ellipsis">
                             <HighlightText text={vibe.caption || ''} highlight={query} />
                           </p>
                           <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                             <span className="text-white/60 text-[11px] font-medium">{vibe.handle || vibe.user}</span>
                             <span className="text-white/40 text-xs">•</span>
                             <span className="text-white/60 text-[11px] font-medium">
                               ⚡ {formatCount(vibeReactionTotal(vibe))}
                             </span>
                           </div>
                           {hashtags.length > 0 && (
                             <div className="flex items-center gap-1 flex-wrap">
                               {hashtags.slice(0,3).map((h: string, idx: number) => (
                                 <span role="button" tabIndex={0} key={idx} onClick={(e) => goToHashtag(h, e)} className="text-neon-blue text-[10px] font-bold hover:underline cursor-pointer relative z-10">{h}</span>
                               ))}
                             </div>
                           )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}


            {activeTab === 'worlds' && worldResults.length === 0 && (
               <div className="py-20 flex flex-col items-center justify-center text-center px-4">
                  <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 border border-white/10">
                     <Globe className="w-8 h-8 text-white/55" />
                  </div>
                  <p className="text-white font-bold mb-1">No worlds or groups found for "{query}"</p>
                  <div className="text-white/50 text-sm mt-4 text-left w-full max-w-[200px]">
                    <p className="font-bold mb-2">Try:</p>
                    <ul className="list-disc pl-4 mb-6 space-y-1.5">
                      <li>Different keywords</li>
                      <li>Check spelling</li>
                      <li>Browse Worlds instead</li>
                    </ul>
                  </div>
                  <button onClick={() => { onClose(); navigate('/worlds'); }} className="bg-white/10 hover:bg-white/20 text-white font-bold px-6 py-3 rounded-full border border-white/20 transition-all text-sm flex items-center gap-2">
                    Browse Worlds <ChevronRight className="w-4 h-4 text-white/60" />
                  </button>
               </div>
            )}
            
            {activeTab === 'vibes' && vibeResults.length === 0 && (
               <div className="py-20 flex flex-col items-center justify-center text-center px-4">
                  <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 border border-white/10">
                     <Search className="w-8 h-8 text-white/55" />
                  </div>
                  <p className="text-white font-bold mb-1">No vibes found for "{query}"</p>
                  <div className="text-white/50 text-sm mt-4 text-left w-full max-w-[200px]">
                    <p className="font-bold mb-2">Try:</p>
                    <ul className="list-disc pl-4 mb-6 space-y-1.5">
                      <li>Different keywords</li>
                      <li>Check spelling</li>
                      <li>Browse trending instead</li>
                    </ul>
                  </div>
                  <button onClick={() => { setActiveTab('vibes'); onClose(); }} className="bg-white/10 hover:bg-white/20 text-white font-bold px-6 py-3 rounded-full border border-white/20 transition-all text-sm flex items-center gap-2">
                    See Trending <ChevronRight className="w-4 h-4 text-white/60" />
                  </button>
               </div>
            )}
          </div>
        ) : (
          <div className="py-20 flex flex-col items-center justify-center text-center px-4">
             <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 border border-white/10">
                <Search className="w-8 h-8 text-white/55" />
             </div>
             <p className="text-white font-bold mb-1">No results found for "{query}"</p>
             <div className="text-white/50 text-sm mt-4 text-left w-full max-w-[200px]">
               <p className="font-bold mb-2">Try:</p>
               <ul className="list-disc pl-4 mb-6 space-y-1.5">
                 <li>Different keywords</li>
                 <li>Check spelling</li>
                 <li>Browse trending instead</li>
               </ul>
             </div>
             <button onClick={() => { setActiveTab('vibes'); onClose(); }} className="bg-white/10 hover:bg-white/20 text-white font-bold px-6 py-3 rounded-full border border-white/20 transition-all text-sm flex items-center gap-2">
               See Trending <ChevronRight className="w-4 h-4 text-white/60" />
             </button>
          </div>
        )}
      </div>
    </div>
  );
}

function TrendingSection({ loading, onSeeAll }: { loading: boolean, onSeeAll: () => void, key?: any }) {
  const [trendingVibes, setTrendingVibes] = useState<any[]>([]);
  const [trendingLoaded, setTrendingLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const navigate = useNavigate();

  // Real trending from the server (reactions + comments, fading with age).
  const [allFresh, setAllFresh] = useState(false);
  const fetchTrending = async () => {
    try {
      // Improvements round 3 (DIS-I03): never empty — top up with the
      // newest Vibes ("Fresh") when few have reactions yet.
      const [ranked, newest] = await Promise.all([loadTrendingVibes(20), loadRecentRealVibes().catch(() => [])]);
      const filled = fillWithFresh(ranked, newest);
      setTrendingVibes(filled.items);
      setAllFresh(filled.allFresh);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setTrendingLoaded(true);
    }
  };

  useEffect(() => {
    if (!loading) fetchTrending();
    const interval = setInterval(fetchTrending, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [loading]);

  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-4 px-4">
        <h2 className="text-white font-bold text-lg flex items-center gap-2">
          <Flame className="w-5 h-5 text-orange-500" />
          {allFresh ? 'Fresh today' : 'Trending Now'}
        </h2>
        <button onClick={onSeeAll} className="min-h-11 text-white/60 text-sm font-semibold hover:text-white transition-colors flex items-center">
          See All <ChevronRight className="w-4 h-4 ml-0.5" />
        </button>
      </div>
      
      {failed && trendingVibes.length === 0 ? (
        <div className="px-4"><SectionError what="trending Vibes" onRetry={fetchTrending} /></div>
      ) : trendingLoaded && !loading && trendingVibes.length === 0 ? (
        <div className="px-4">
          <WelcomeCard
            compact
            title="Nothing trending yet"
            message="Vibes people react to and comment on show up here. Share one to start the trend!"
            actionLabel="Create a Vibe"
            onAction={() => navigate('/vibes')}
          />
        </div>
      ) : (
      <div className="flex gap-4 overflow-x-auto no-scrollbar px-4 pb-2 snap-x">
        {loading || !trendingLoaded ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : (
          trendingVibes.map((vibe, idx) => (
            <div role="button" tabIndex={0} 
              key={vibe.id} 
              onClick={() => navigate(`/vibes?id=${vibe.id}`)}
              className="w-[140px] h-[200px] shrink-0 rounded-2xl bg-white/5 relative overflow-hidden group cursor-pointer snap-center"
            >
              <VibeCover vibe={vibe} className="group-hover:scale-105 transition-all duration-300" />
              
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
              
              {/* Rank Badge */}
              <div className="absolute top-2 left-2 z-10">
                {vibe._fresh ? (
                  <div className="bg-emerald-400 text-black text-[10px] font-black px-2 py-0.5 rounded-full shadow-md">Fresh</div>
                ) : idx === 0 ? (
                  <div className="bg-yellow-500 text-black text-[10px] font-black px-2 py-0.5 rounded-full shadow-[0_0_10px_orange]">#1 👑</div>
                ) : idx === 1 ? (
                  <div className="bg-gray-300 text-black text-[10px] font-black px-2 py-0.5 rounded-full opacity-90 shadow-md">#2</div>
                ) : idx === 2 ? (
                  <div className="bg-amber-700 text-white text-[10px] font-black px-2 py-0.5 rounded-full opacity-90 shadow-md">#3</div>
                ) : (
                  <div className="bg-black/50 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded-full border border-white/20">#{idx + 1}</div>
                )}
              </div>

              <div className="absolute bottom-3 left-3 right-3 flex flex-col gap-1">
                <CaptionWithHashtags caption={vibe.caption} className="text-white text-[11px] font-medium leading-snug line-clamp-2 drop-shadow-md" />
                <div className="flex items-center gap-1.5 mt-0.5">
                  <div className="flex items-center gap-0.5">
                    <span className="text-[10px]">⚡</span>
                    <span className="text-white font-bold text-[10px] drop-shadow-md">{formatCount(vibeReactionTotal(vibe))}</span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
      )}

      <div className="h-px bg-white/5 mt-6 mx-4" />
    </section>
  );
}

function HashtagsSection({ loading }: { loading: boolean, key?: any }) {
  const navigate = useNavigate();
  // Real trending hashtags: counted from the #tags in the most recent real
  // Pulses and Vibes (the backend has no hashtag index yet). Each entry is
  // "how many recent posts used this tag" — no invented view numbers.
  const [trendingHashtags, setTrendingHashtags] = useState<{ tag: string; views: string }[]>([]);
  const [hashtagsLoaded, setHashtagsLoaded] = useState(false);
  const [hashtagsFailed, setHashtagsFailed] = useState(false);
  const [hashtagsReload, setHashtagsReload] = useState(0);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        // Improvements round 7 (DIS-I09): the server counts #tags across
        // every public Pulse and Vibe from the last 24 hours, so this is
        // the same list for everyone (and the true count, not just the few
        // newest posts this phone happened to load).
        try {
          const list = await getTrendingHashtags({ limit: 10, force: hashtagsReload > 0 });
          if (!active) return;
          setHashtagsFailed(false);
          setTrendingHashtags(list.map(({ tag, posts }) => ({ tag, views: `${postsLabel(posts)} today` })));
          return;
        } catch {
          // Older server without the hashtags list: count from the newest posts below.
        }
        // Improvements round 3 (DIS-I01): the newest Pulses and Vibes come
        // with the one home request.
        const [postsR, vibesR] = await Promise.allSettled([
          getDiscoverHome().then(h => h.posts),
          getDiscoverHome().then(h => h.latest),
        ]);
        // Medium round 5 (DIS-B02): if both lists failed, say so.
        if (postsR.status === 'rejected' && vibesR.status === 'rejected') {
          if (active) setHashtagsFailed(true);
          return;
        }
        if (active) setHashtagsFailed(false);
        const posts = postsR.status === 'fulfilled' ? postsR.value : [];
        const vibes = vibesR.status === 'fulfilled' ? vibesR.value : [];
        const counts = new Map<string, { tag: string; n: number }>();
        for (const item of [...posts, ...vibes]) {
          const seenInThisPost = new Set<string>();
          for (const m of (item.caption || '').matchAll(/#([\p{L}\p{M}\p{N}_]{2,50})/gu)) {
            const key = m[1].toLowerCase();
            if (seenInThisPost.has(key)) continue;
            seenInThisPost.add(key);
            const cur = counts.get(key);
            if (cur) cur.n += 1; else counts.set(key, { tag: `#${m[1]}`, n: 1 });
          }
        }
        const top = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 10)
          .map(({ tag, n }) => ({ tag, views: postsLabel(n) }));
        if (active) setTrendingHashtags(top);
      } finally {
        if (active) setHashtagsLoaded(true);
      }
    })();
    return () => { active = false; };
  }, [hashtagsReload]);

  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-4 px-4">
        <h2 className="text-white font-bold text-lg flex items-center gap-2">
          <Hash className="w-5 h-5 text-purple-400" />
          Trending Hashtags
        </h2>
      </div>
      {hashtagsFailed && (
        <div className="px-4 pb-2"><SectionError what="hashtags" onRetry={() => setHashtagsReload(n => n + 1)} /></div>
      )}
      {hashtagsLoaded && !hashtagsFailed && trendingHashtags.length === 0 && (
        <div className="px-4 pb-2">
          <WelcomeCard
            compact
            title="No trending hashtags yet"
            message="Add #tags to your Pulses and Vibes to start a trend. The most-used tags will show up here."
            actionLabel="Create a Pulse"
            onAction={() => navigate('/')}
          />
        </div>
      )}
      <div className="flex flex-col gap-2 px-4 pb-2">
        {trendingHashtags.map((ht, idx) => (
          <button type="button"
            key={ht.tag}
            onClick={() => navigate(`/hashtag/${encodeURIComponent(ht.tag)}`)}
            aria-label={`${ht.tag}, ${ht.views}`}
            className="w-full text-left flex items-center justify-between bg-white/5 hover:bg-white/10 active:scale-95 transition-all rounded-xl p-4 border border-white/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:shadow-[0_0_14px_rgba(0,240,255,0.45)]"
          >
            <div className="flex items-center gap-3">
              <span className="text-white/40 font-bold text-sm w-4">{idx + 1}</span>
              <div className="flex flex-col">
                <span className="text-white font-bold text-sm tracking-tight">{ht.tag}</span>
                <span className="text-white/50 text-xs">{ht.views}</span>
              </div>
            </div>
            <span className="bg-white/10 rounded-full p-2" aria-hidden="true">
              <ChevronRight className="w-4 h-4 text-white/50" />
            </span>
          </button>
        ))}
      </div>
      <div className="h-px bg-white/5 mt-6 mx-4" />
    </section>
  );
}

function RisingCard({ vibe }: { vibe: any, key?: any }) {
  const navigate = useNavigate();
  return (
    <div role="button" tabIndex={0} 
      onClick={() => navigate(`/vibes?id=${vibe.id}`)}
      className="w-[140px] h-[200px] shrink-0 rounded-2xl bg-white/5 relative overflow-hidden group cursor-pointer snap-center border border-transparent hover:border-[#FF6B35]/50 transition-colors"
    >
      <VibeCover vibe={vibe} className="group-hover:scale-105 transition-all duration-300" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent pointer-events-none" />
      <div className="absolute top-2 left-2 z-10 flex items-center justify-center pointer-events-none">
        <div className="bg-[#FF6B35]/20 backdrop-blur-md rounded-full px-2 py-0.5 border border-[#FF6B35]/50 flex items-center gap-1">
          <span>{vibe._fresh ? '✨' : '🚀'}</span>
          <span className="text-[#FF6B35] text-[10px] font-black tracking-wider uppercase">{vibe._fresh ? 'Fresh' : 'Rising'}</span>
        </div>
      </div>
      <div className="absolute bottom-2 left-2 right-2 flex flex-col gap-1 z-10 pointer-events-none">
        <CaptionWithHashtags caption={vibe.caption} className="text-white text-[10px] whitespace-nowrap overflow-hidden text-ellipsis drop-shadow-md" />
        <p className="text-neon-blue text-[10px] font-bold">Posted {postedAgo(vibe.createdAt)}</p>
        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-white font-bold drop-shadow-md">
          <span>⚡ {formatCount(vibeReactionTotal(vibe))}</span>
          <span>💬 {formatCount(Number(vibe.comments) || 0)}</span>
        </div>
      </div>
    </div>
  );
}

function RisingSection({ loading, onSeeAll }: { loading: boolean, onSeeAll: () => void, key?: any }) {
  // Real: Vibes posted in the last 24 hours, ranked by how fast they're
  // getting real reactions and comments.
  const [risingVibes, setRisingVibes] = useState<any[]>([]);
  const [risingFresh, setRisingFresh] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (loading) return;
    let active = true;
    loadRecentRealVibes()
      // Improvements round 3 (DIS-I03): top up with the newest Vibes.
      .then((vibes) => { if (active) { const f = fillWithFresh(pickRising(vibes, 15), vibes.filter((v: any) => v.createdAt >= Date.now() - 24 * 3_600_000), { max: 15 }); setRisingVibes(f.items); setRisingFresh(f.allFresh); setFailed(false); } })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [loading, reload]);

  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-4 px-4">
        <h2 className="text-white font-bold text-lg flex items-center gap-2">
          <Rocket className="w-5 h-5 text-blue-400" />
          {risingFresh ? 'Fresh today' : 'Rising Right Now'}
        </h2>
        {risingVibes.length > 0 && !risingFresh && (
          <button onClick={onSeeAll} className="min-h-11 text-white/60 text-sm font-semibold hover:text-white transition-colors flex items-center">
            See All <ChevronRight className="w-4 h-4 ml-0.5" />
          </button>
        )}
      </div>
      
      <div className="flex gap-4 overflow-x-auto no-scrollbar px-4 pb-2 snap-x">
        {loading || !loaded ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : failed ? (
          <SectionError what="rising Vibes" onRetry={() => setReload(n => n + 1)} />
        ) : risingVibes.length === 0 ? (
          <div className="w-full flex flex-col items-center justify-center py-8 bg-white/5 rounded-2xl border border-white/10 shrink-0">
            <span className="text-3xl mb-3 opacity-60">🚀</span>
            <p className="text-white/60 text-sm font-medium text-center">Nothing rising yet. <br/>New Vibes people react to in the last 24 hours show up here.</p>
          </div>
        ) : (
          risingVibes.map((vibe) => (
             <RisingCard key={vibe.id} vibe={vibe} />
          ))
        )}
      </div>
      <div className="h-px bg-white/5 mt-6 mx-4" />
    </section>
  );
}

function TrendingAllScreen({ onClose, mode = 'trending' }: { onClose: () => void, mode?: 'trending' | 'rising' }) {
  const [trendingVibes, setTrendingVibes] = useState<any[]>([]);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const list = mode === 'rising' ? pickRising(await loadRecentRealVibes(), 100) : await loadTrendingVibes(100);
        if (active) { setTrendingVibes(list); setFailed(false); }
      } catch { if (active) setFailed(true); }
      if (active) setLoading(false);
    })();
    return () => { active = false; };
  }, [mode, reload]);

  return (
    <div className="fixed inset-0 z-[100] bg-[#0A0A12] overflow-y-auto pb-24">
       <div className="sticky top-0 z-50 bg-[#0A0A12]/80 backdrop-blur-xl border-b border-white/5 p-4 flex items-center justify-between">
          <button onClick={onClose} aria-label="Close" className="min-h-11 p-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors flex shrink-0 min-w-11">
            <X className="w-5 h-5 text-white" />
          </button>
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            {mode === 'rising' ? <><Rocket className="w-5 h-5 text-blue-400" /> Rising Right Now</> : <><Flame className="w-5 h-5 text-orange-500" /> Trending</>}
          </h1>
          <div className="w-9 shrink-0" />
       </div>

       {!loading && failed && (
         <div className="px-6 pt-16"><SectionError what="these Vibes" onRetry={() => setReload(n => n + 1)} /></div>
       )}
       {!loading && !failed && trendingVibes.length === 0 && (
         <p className="text-white/50 text-sm text-center px-6 pt-16">
           {mode === 'rising' ? 'Nothing rising in the last 24 hours yet.' : 'Nothing trending yet — Vibes people react to and comment on show up here.'}
         </p>
       )}

       <div className="p-4 grid grid-cols-2 gap-3">
         {loading ? (
             Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-[3/4] w-full bg-white/5 rounded-2xl animate-pulse" />
             ))
         ) : (
           trendingVibes.map((vibe, idx) => (
             <div role="button" tabIndex={0} 
               key={vibe.id}
               onClick={() => navigate(`/vibes?id=${vibe.id}`)}
               className="aspect-[3/4] w-full rounded-2xl bg-white/5 relative overflow-hidden group cursor-pointer"
             >
                <VibeCover vibe={vibe} className="group-hover:scale-105 transition-all duration-300" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                <div className="absolute top-2 left-2 z-10">
                  <div className={`text-[10px] font-black px-2 py-0.5 rounded-full ${idx === 0 ? 'bg-yellow-500 text-black' : idx === 1 ? 'bg-gray-300 text-black' : idx === 2 ? 'bg-amber-700 text-white' : 'bg-black/50 backdrop-blur-md text-white border border-white/20'}`}>
                    #{idx + 1}{idx === 0 ? ' 👑' : ''}
                  </div>
                </div>
                <div className="absolute bottom-3 left-3 right-3 flex flex-col gap-1">
                  <CaptionWithHashtags caption={vibe.caption} className="text-white text-[11px] font-medium leading-snug line-clamp-2 drop-shadow-md" />
                  <div className="flex items-center gap-2 mt-0.5 text-white font-bold text-[10px] drop-shadow-md">
                    <span>⚡ {formatCount(vibeReactionTotal(vibe))}</span>
                    <span>💬 {formatCount(Number(vibe.comments) || 0)}</span>
                  </div>
                </div>
             </div>
           ))
         )}
       </div>
    </div>
  );
}

/** Real recent Vibes (up to 200, newest first), shared by the rooms list and room screen. */
async function loadRecentRealVibes(): Promise<any[]> {
  return cachedList('recent', loadRecentRealVibesUncached);
}
async function loadRecentRealVibesUncached(): Promise<any[]> {
  const myUserId = String(useAuthStore.getState().user?.sub || useAuthStore.getState().user?.username || '');
  const all: any[] = [];
  // Improvements round 3 (DIS-I01): the first 50 come with the home request.
  const first = (await getDiscoverHome()).latest;
  all.push(...first.filter(v => !v.resharedFromContentId).map(v => vibeViewToLegacyShape(v, myUserId)));
  if (first.length < 50) return all;
  for (let page = 1; page < 4; page++) {
    const views = await listVibes({ limit: 50, offset: page * 50 });
    all.push(...views.filter(v => !v.resharedFromContentId).map(v => vibeViewToLegacyShape(v, myUserId)));
    if (views.length < 50) break;
  }
  return all;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const totalReactions = (v: any): number =>
  Object.values(v.reactions || {}).reduce<number>((sum, n) => sum + (Number(n) || 0), 0);

function LanguageRoomSection({ loading, onOpenRoom }: { loading: boolean, onOpenRoom: (room: any) => void, key?: any }) {
  // 50 real Language Rooms (22 Indian + 28 world languages). "Vibes today"
  // is counted from real Vibes whose creator picked that language; when a
  // room has none yet it shows its own name and a welcome line instead.
  const preferred = getPreferredLanguage();
  const [search, setSearch] = useState('');
  const [todayCounts, setTodayCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (loading) return;
    let active = true;
    loadRecentRealVibes()
      .then((vibes) => {
        const since = Date.now() - DAY_MS;
        const counts: Record<string, number> = {};
        for (const v of vibes) {
          if (v.creatorLanguage && v.createdAt >= since) counts[v.creatorLanguage] = (counts[v.creatorLanguage] || 0) + 1;
        }
        if (active) setTodayCounts(counts);
      })
      .catch((err) => console.warn('Could not load language room activity:', err));
    return () => { active = false; };
  }, [loading]);

  const q = search.trim().toLowerCase();
  const rooms = orderedLanguageRooms(preferred).filter((r) =>
    !q || r.name.toLowerCase().includes(q) || r.nativeName.toLowerCase().includes(q) || r.code === q);

  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-3 px-4">
        <h2 className="text-white font-bold text-lg flex items-center gap-2">
          <Globe className="w-5 h-5 text-green-400" />
          Language Rooms
        </h2>
        <span className="text-white/40 text-xs">{LANGUAGE_ROOMS.length} languages</span>
      </div>
      <div className="px-4 mb-4">
        <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
          <Search className="w-4 h-4 text-white/40" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search languages (e.g. Telugu, Español)"
            className="flex-1 bg-transparent text-sm text-white placeholder:text-white/55 focus:outline-none"
          />
        </div>
      </div>

      {rooms.length === 0 ? (
        <p className="px-4 text-white/50 text-sm">No language matches "{search}".</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 px-4 pb-2">
          {rooms.map((room) => {
            const count = todayCounts[room.code] || 0;
            return (
              <div role="button" tabIndex={0}
                key={room.code}
                onClick={() => onOpenRoom(room)}
                className="relative bg-white/5 hover:bg-white/10 border border-white/5 hover:border-green-400/30 transition-all rounded-2xl p-4 flex flex-col gap-2 cursor-pointer overflow-hidden"
              >
                {room.code === preferred && (
                  <div className="absolute top-0 right-0 bg-green-500/20 text-green-400 text-[10px] font-bold px-2 py-1 rounded-bl-xl border-b border-l border-green-500/30">
                    🏠 Your Language
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{room.flag}</span>
                  <div className="flex flex-col">
                    <h3 className="text-white font-bold text-base leading-tight">{room.name} Room</h3>
                    <span className="text-white/50 text-xs">{room.nativeName}</span>
                  </div>
                </div>
                <p className="text-white/60 text-xs">
                  {count > 0 ? `${count} ${count === 1 ? 'vibe' : 'vibes'} today` : `Welcome! Be the first to share a Vibe in ${room.name}.`}
                </p>
                <span className="text-green-400 text-xs font-bold flex items-center self-end">
                  Enter Room <ChevronRight className="w-3 h-3 ml-0.5" />
                </span>
              </div>
            );
          })}
        </div>
      )}
      <div className="h-px bg-white/5 mt-6 mx-4" />
    </section>
  );
}

function RoomScreen({ room, onClose }: { room: any, onClose: () => void }) {
  // A real Language Room: only real Vibes whose creator chose this language.
  // "Top Today" = last 24h ranked by real reactions; "Just Posted" = newest.
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [topVibes, setTopVibes] = useState<any[]>([]);
  const [recentVibes, setRecentVibes] = useState<any[]>([]);
  const [todayCount, setTodayCount] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadRecentRealVibes()
      .then((vibes) => {
        if (!active) return;
        const inRoom = vibes.filter((v) => v.creatorLanguage === room.code);
        const since = Date.now() - DAY_MS;
        const today = inRoom.filter((v) => v.createdAt >= since);
        setTodayCount(today.length);
        setTopVibes([...today].sort((a, b) => totalReactions(b) - totalReactions(a)).slice(0, 6));
        setRecentVibes([...inRoom].sort((a, b) => b.createdAt - a.createdAt).slice(0, 12));
      })
      .catch((err) => console.warn('Could not load room vibes:', err))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [room]);

  const postHere = () => {
    setPreferredLanguage(room.code);
    onClose();
    navigate('/vibes');
  };

  const VibeTile = ({ vibe, badge }: { vibe: any; badge?: string }) => (
    <div role="button" tabIndex={0}
      onClick={() => navigate(`/vibes?id=${vibe.id}`)}
      className="w-[140px] h-[200px] shrink-0 rounded-2xl bg-white/5 relative overflow-hidden group cursor-pointer snap-center"
    >
      {vibe.videoSrc ? (
        <video src={vibe.videoSrc} poster={vibe.thumbnail || undefined} className="w-full h-full object-cover pointer-events-none" muted playsInline preload="metadata" />
      ) : vibe.thumbnail ? (
        <img src={vibe.thumbnail} alt="Vibe" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-neon-purple/30 to-black" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
      {badge && (
        <div className="absolute top-2 left-2 z-10 bg-black/50 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded-full border border-white/20">{badge}</div>
      )}
      <div className="absolute bottom-3 left-3 right-3">
        <CaptionWithHashtags caption={vibe.caption} className="text-white text-[11px] font-medium leading-snug line-clamp-2 drop-shadow-md" />
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[100] bg-[#0A0A12] overflow-y-auto pb-24">
      <div className="sticky top-0 z-50 bg-[#0A0A12]/80 backdrop-blur-xl border-b border-white/5 p-4 flex items-center justify-between">
        <button onClick={onClose} aria-label="Close" className="min-h-11 p-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors flex shrink-0 min-w-11">
          <X className="w-5 h-5 text-white" />
        </button>
        <div className="flex flex-col items-center">
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <span>{room.flag}</span> {room.name} Room
          </h1>
          <span className="text-[11px] text-white/50">{room.nativeName}</span>
          {todayCount > 0 && (
            <span className="text-[10px] text-green-400 font-bold">{todayCount} {todayCount === 1 ? 'vibe' : 'vibes'} today</span>
          )}
        </div>
        <div className="w-9 shrink-0" />
      </div>

      {loading ? (
        <div className="p-4 flex flex-col gap-6">
          <div className="flex gap-4 overflow-hidden"><SkeletonCard /><SkeletonCard /></div>
        </div>
      ) : recentVibes.length === 0 ? (
        <div className="p-4 pt-8">
          <WelcomeCard
            title={`Welcome to the ${room.name} Room!`}
            subtitle={room.nativeName}
            message={`This is the place for Vibes in ${room.name}. Nobody has posted here yet. Share the first one and invite friends who speak ${room.name}!`}
            actionLabel={`Post a Vibe in ${room.name}`}
            onAction={postHere}
          />
        </div>
      ) : (
        <div className="pt-6 flex flex-col gap-8">
          <div className="px-4">
            <WelcomeCard
              compact
              title={`Welcome to the ${room.name} Room!`}
              subtitle={room.nativeName}
              message={`Vibes shared in ${room.name}.`}
              actionLabel={`Post a Vibe in ${room.name}`}
              onAction={postHere}
            />
          </div>
          {topVibes.length > 0 && (
            <section>
              <div className="flex items-center mb-4 px-4">
                <h2 className="text-white font-bold text-lg flex items-center gap-2"><Flame className="w-5 h-5 text-orange-500" /> Top Today</h2>
              </div>
              <div className="flex gap-4 overflow-x-auto no-scrollbar px-4 pb-2 snap-x">
                {topVibes.map((v, i) => <VibeTile key={v.id} vibe={v} badge={`#${i + 1}`} />)}
              </div>
            </section>
          )}
          <section>
            <div className="flex items-center mb-4 px-4">
              <h2 className="text-white font-bold text-lg flex items-center gap-2"><Sparkles className="w-5 h-5 text-purple-400" /> Just Posted</h2>
            </div>
            <div className="flex gap-4 overflow-x-auto no-scrollbar px-4 pb-2 snap-x">
              {recentVibes.map((v) => <VibeTile key={v.id} vibe={v} />)}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function LeaderboardSection({ loading }: { loading: boolean, key?: any }) {
  // Real "Top Creators": popular accounts ranked by their real follower
  // counts (GET /discover/suggested-creators — excludes you and people you
  // already follow). Replaces a generated "Creator 1..15" leaderboard and its
  // State/City/National tabs, which had no real data behind them.
  const navigate = useNavigate();
  const [creators, setCreators] = useState<SuggestedCreator[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  // Improvements round 7 (DIS-I08): Top, Near me, My language, New this
  // week, Following.
  const [chip, setChip] = useState<CreatorChip>('top');
  const langCode = getPreferredLanguage();
  const langName = getLanguageRoom(langCode)?.name || 'your language';

  useEffect(() => {
    if (loading) return;
    let active = true;
    setLoaded(false);
    const load = async (): Promise<SuggestedCreator[]> => {
      if (chip === 'top') {
        const list = await getSuggestedCreatorsReal({ limit: 20 });
        // Only people who actually have followers count as "top".
        return [...list].filter(c => c.followerCount > 0).sort((x, y) => y.followerCount - x.followerCount);
      }
      if (chip === 'following') {
        const me = myViewerId();
        if (!me) return [];
        const people = await getFollowing(me, { limit: 50 });
        return people.map((u: any) => ({ ...u, followerCount: Number(u.followerCount) || 0 })) as SuggestedCreator[];
      }
      return getSuggestedCreators({ limit: 20, filter: chip, lang: chip === 'language' ? langCode : undefined });
    };
    load()
      .then((list) => { if (active) { setCreators(list); setFailed(false); } })
      .catch((err) => { console.warn('Could not load top creators:', err); if (active) setFailed(true); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [loading, reload, chip, langCode]);
  const empty = emptyChipText(chip, langName);

  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-4 px-4">
        <h2 className="text-white font-bold text-lg flex items-center gap-2">
          <Trophy className="w-5 h-5 text-yellow-400" />
          Top Creators
        </h2>
      </div>
      <CreatorChipBar value={chip} onChange={setChip} />
      <div className="flex flex-col gap-2 px-4 pb-2">
        {!loaded ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-white/5 animate-pulse" />
          ))
        ) : failed ? (
          <SectionError what="top creators" onRetry={() => setReload(n => n + 1)} />
        ) : creators.length === 0 ? (
          <WelcomeCard
            compact
            title={empty.title}
            message={empty.message}
            actionLabel={chip === 'near' ? 'Add my city' : chip === 'top' ? 'Create a Pulse' : undefined}
            onAction={chip === 'near' ? () => navigate('/identity') : chip === 'top' ? () => navigate('/') : undefined}
          />
        ) : (
          creators.map((c, idx) => (
            <button type="button"
              key={c.userId}
              onClick={() => c.username && navigate(`/profile/${c.username}`)}
              aria-label={`${idx + 1}. ${c.displayName || c.username}, ${c.followerCount} ${c.followerCount === 1 ? 'follower' : 'followers'}`}
              className="w-full text-left flex items-center gap-3 bg-white/5 hover:bg-white/10 active:scale-[0.98] transition-all rounded-xl p-3 border border-white/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:shadow-[0_0_14px_rgba(0,240,255,0.45)]"
            >
              <span className="text-white/40 font-bold text-sm w-5 text-center">{idx + 1}</span>
              <img src={c.avatarUrl || DEFAULT_AVATAR} alt="" className="w-10 h-10 rounded-full object-cover" />
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-white font-bold text-sm truncate">{c.displayName || c.username}</span>
                {c.username && <span className="text-white/50 text-xs truncate">@{c.username}</span>}
              </div>
              <span className="text-white/70 text-xs font-semibold whitespace-nowrap">
                {c.followerCount} {c.followerCount === 1 ? 'follower' : 'followers'}
              </span>
            </button>
          ))
        )}
      </div>
      <div className="h-px bg-white/5 mt-6 mx-4" />
    </section>
  );
}

function SurpriseSection({ onStartSurprise }: { onStartSurprise: () => void, key?: any }) {
  const [isSpinning, setIsSpinning] = useState(false);

  const handleTap = () => {
    setIsSpinning(true);
    setTimeout(() => {
      setIsSpinning(false);
      onStartSurprise();
    }, 500);
  };

  return (
    <section className="mb-8 px-4">
      <div role="button" tabIndex={0} 
        onClick={handleTap}
        className="w-full rounded-[32px] p-[2px] cursor-pointer relative overflow-hidden group active:scale-95 transition-transform"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-purple-500 via-blue-500 to-pink-500 animate-[gradientBG_4s_ease_infinite] bg-[length:200%_200%]" />
        
        <div className="bg-[#0A0A12]/80 backdrop-blur-md rounded-[30px] p-6 flex flex-col items-center justify-center relative z-10 text-center gap-3 w-full">
          <div className={`text-5xl transition-transform duration-500 ${isSpinning ? 'rotate-[360deg] scale-110' : ''}`}>
            🎲
          </div>
          
          <div className="flex flex-col items-center gap-1">
            <h2 className="text-white font-black text-2xl tracking-wide">SURPRISE ME</h2>
            <p className="text-white/70 text-sm font-medium">"Throw me into something random ⚡"</p>
          </div>
          
          <button className="mt-2 bg-white text-black font-bold px-8 py-3 rounded-full text-sm shadow-[0_0_20px_rgba(255,255,255,0.3)] group-hover:shadow-[0_0_30px_rgba(255,255,255,0.5)] transition-shadow">
            Let's Go!
          </button>
        </div>
      </div>
    </section>
  );
}

function SurprisePlayerOverlay({ vibe, onClose }: { vibe: any, onClose: () => void }) {
  const navigate = useNavigate();
  const [showToast, setShowToast] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setShowToast(false), 3000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[200] bg-black">
      {/* The Vibe itself — video plays (with sound if you tap the video) */}
      {vibe.videoSrc ? (
        <video src={vibe.videoSrc} poster={vibe.thumbnail || undefined} className="w-full h-full object-contain bg-black" autoPlay loop playsInline controls />
      ) : (
        <VibeCover vibe={vibe} className="object-contain" />
      )}
      
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />

      <div className="absolute top-0 left-0 right-0 p-4 pt-safe flex items-center justify-between z-10">
        <button onClick={onClose} aria-label="Close" className="w-11 h-11 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center border border-white/10 active:scale-95 transition-transform">
          <X className="w-5 h-5 text-white" />
        </button>
        <button onClick={() => navigate(`/vibes?id=${vibe.id}`)} className="min-h-11 px-3 py-2 rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-white text-xs font-bold">
          Open in Vibes
        </button>
      </div>

      {showToast && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[90%] max-w-[300px] z-20 animate-[slideDown_0.3s_ease-out] pointer-events-none">
          <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-3 flex items-center gap-3 shadow-2xl">
            <span className="text-2xl">🎲</span>
            <div>
              <p className="text-white text-xs font-bold leading-tight drop-shadow-md">Random vibe from</p>
              <p className="text-neon-blue text-[11px] font-black drop-shadow-md">{vibe.user}</p>
            </div>
          </div>
        </div>
      )}

      <div className="absolute bottom-6 left-4 right-16 z-10 pointer-events-none">
        <div className="flex items-center gap-2 mb-2">
           <img src={vibe.avatar || DEFAULT_AVATAR} alt="" className="w-10 h-10 rounded-full border-2 border-white/20 object-cover" />
           <div className="flex flex-col">
             <span className="text-white font-bold text-sm">{vibe.user}</span>
             {vibe.handle && <span className="text-white/60 text-xs">{vibe.handle}</span>}
           </div>
        </div>
        <CaptionWithHashtags caption={vibe.caption} className="text-white text-sm drop-shadow-md" />
      </div>
    </div>
  );
}

function AnotherSurprisePrompt({ onHitMeAgain, onBackToDiscover }: { onHitMeAgain: () => void, onBackToDiscover: () => void }) {
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-skrim-surface-4 border border-white/10 rounded-3xl p-6 w-full max-w-[320px] flex flex-col items-center text-center animate-[scaleIn_0.2s_ease-out]">
         <div className="text-5xl mb-4">🎲</div>
         <h3 className="text-white font-bold text-xl tracking-wide mb-1">Another surprise? ⚡</h3>
         <p className="text-white/50 text-sm mb-6">The next one might blow your mind.</p>
         
         <div className="flex flex-col gap-3 w-full">
           <button onClick={onHitMeAgain} className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-400 hover:to-pink-400 text-white font-bold py-3.5 rounded-2xl transition-all shadow-[0_0_20px_rgba(219,39,119,0.3)] hover:shadow-[0_0_30px_rgba(219,39,119,0.5)] active:scale-95">
             Yes! Hit me again
           </button>
           <button onClick={onBackToDiscover} className="w-full bg-white/5 hover:bg-white/10 text-white font-bold py-3.5 rounded-2xl transition-all border border-white/5 active:scale-95">
             Back to Discover
           </button>
         </div>
      </div>
    </div>
  );
}

function YourPeopleSection({ loading, onExplore }: { loading: boolean, onExplore: () => void, key?: any }) {
  // Real: the newest Vibes from people you follow.
  const [vibes, setVibes] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [followsAnyone, setFollowsAnyone] = useState(false);
  const [reload, setReload] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    let active = true;
    (async () => {
      try {
        const me = (useAuthStore.getState().user as any)?.id;
        const following = me ? await getFollowing(me, { limit: 200 }) : [];
        const ids = following.map(u => u.userId).filter(Boolean);
        const list = ids.length ? await loadVibes({ authorIds: ids, limit: 30 }) : [];
        if (active) { setVibes(list); setFollowsAnyone(ids.length > 0); setFailed(false); }
      } catch (err) {
        console.warn('Could not load Vibes from people you follow:', err);
        if (active) setFailed(true);
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => { active = false; };
  }, [loading, reload]);

  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-4 px-4">
        <h2 className="text-white font-bold text-lg flex items-center gap-2">
          <Users className="w-5 h-5 text-pink-400" />
          From Your People
        </h2>
      </div>

      <div className="flex gap-4 overflow-x-auto no-scrollbar px-4 pb-2 snap-x">
        {loading || !loaded ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : failed ? (
          <SectionError what="Vibes from people you follow" onRetry={() => setReload(n => n + 1)} />
        ) : vibes.length === 0 ? (
          <div className="w-full flex flex-col items-center justify-center py-8 bg-white/5 rounded-2xl border border-white/10 shrink-0">
            <span className="text-3xl mb-3 opacity-60">👥</span>
            <p className="text-white/80 text-sm font-medium text-center mb-4 leading-tight">
              {followsAnyone ? <>The people you follow haven't <br/>posted a Vibe yet.</> : <>Follow creators <br/>to see their newest Vibes here.</>}
            </p>
            <button onClick={onExplore} className="min-h-11 bg-white/10 text-white text-xs font-bold px-4 py-2 rounded-full border border-white/20 hover:bg-white/20 transition-colors">
              Explore Creators →
            </button>
          </div>
        ) : (
          vibes.map((vibe) => (
            <div role="button" tabIndex={0} 
              key={vibe.id}
              onClick={() => navigate(`/vibes?id=${vibe.id}`)}
              className="w-[160px] h-[240px] shrink-0 rounded-2xl bg-white/5 relative overflow-hidden group cursor-pointer snap-center border border-transparent hover:border-pink-500/50 transition-colors flex flex-col"
            >
              <div className="flex-1 w-full relative h-[65%]">
                 <VibeCover vibe={vibe} className="group-hover:scale-105 transition-all duration-300" />
                 <div className="absolute inset-0 bg-gradient-to-t from-skrim-surface-4 via-transparent to-transparent opacity-80" />
              </div>
              <div className="absolute bottom-0 w-full p-3 bg-skrim-surface-4 flex flex-col h-[35%] justify-between border-t border-white/5">
                 <CaptionWithHashtags caption={vibe.caption} className="text-white text-[11px] font-medium leading-snug line-clamp-2" />
                 <div className="flex items-center gap-1.5 mt-auto min-w-0">
                    <img src={vibe.avatar || DEFAULT_AVATAR} alt="" className="w-4 h-4 rounded-full object-cover shrink-0" />
                    <span className="text-[10px] text-white/70 truncate">{vibe.user} · {postedAgo(vibe.createdAt)}</span>
                 </div>
              </div>
            </div>
          ))
        )}
      </div>
      <div className="h-px bg-white/5 mt-6 mx-4" />
    </section>
  );
}

export default function DiscoverScreen() {
  const [searchFocused, setSearchFocused] = useState(false);
  const [query, setQuery] = useState("");
  // The chosen filter lives in the address (?filter=games) so a game's back button returns to the Games list.
  const [discoverParams, setDiscoverParams] = useSearchParams();
  const [selectedFilter, setSelectedFilterState] = useState(() => {
    const f = discoverParams.get("filter");
    return f && DISCOVER_FILTERS.some((x) => x.id === f) ? f : "all";
  });
  const setSelectedFilter = (id: string) => {
    setSelectedFilterState(id);
    const next = new URLSearchParams(discoverParams);
    if (id === "all") next.delete("filter"); else next.set("filter", id);
    setDiscoverParams(next, { replace: true });
  };
  // Improvements round 3 (DIS-I05): the chosen pill scrolls into view.
  const filterRowRef = useRef<HTMLDivElement>(null);
  useActivePillInView(filterRowRef, selectedFilter);
  const [loading, setLoading] = useState(true);
  const [viewTrendingAll, setViewTrendingAll] = useState<false | 'trending' | 'rising'>(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedRoom, setSelectedRoom] = useState<any>(null);
  
  // Surprise Me State
  const [allVibes, setAllVibes] = useState<any[]>([]);
  const [seenSurprises, setSeenSurprises] = useState<string[]>([]);
  const [activeSurpriseVibe, setActiveSurpriseVibe] = useState<any>(null);
  const [showSurprisePrompt, setShowSurprisePrompt] = useState(false);
  const [isWiping, setIsWiping] = useState(false);

  const navigate = useNavigate();
  const { communities: allWorlds = [] } = useWorlds();
  const searchAreaRef = useRef<HTMLDivElement>(null);
  
  // Pull to refresh state
  const [pullY, setPullY] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const touchStartY = useRef<number | null>(null);

  // Real load (and real reload on pull-to-refresh): the newest Vibes; the
  // sections then load their own real data.
  const loadAll = async () => {
    setLoading(true);
    try {
      // Hot Vibe = real trending first; if nothing's trending yet, the newest.
      const [trending, latest] = await Promise.all([loadTrendingVibes(20).catch(() => []), getReels()]);
      const seen = new Set(trending.map(v => v.id));
      setAllVibes([...trending, ...latest.filter(v => !seen.has(v.id))]);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void loadAll(); }, []);

  // Close the search panel only when clicking truly outside it (input, tabs,
  // and results). Previously this was done via the input's onBlur handler,
  // which fired the instant focus moved to a tab or result row — collapsing
  // the panel before that row's own onClick could ever run, so tapping tabs
  // or suggested creators appeared to do nothing.
  useEffect(() => {
    if (!searchFocused) return;
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (searchAreaRef.current && !searchAreaRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [searchFocused]);

  const getSurpriseVibe = (vibes: any[], seen: string[]) => {
    let unseen = vibes.filter(v => !seen.includes(v.id));
    if (unseen.length === 0) {
      setSeenSurprises([]); 
      unseen = vibes;
    }
    if (unseen.length === 0) return null;

    // Random, a little more likely for Vibes people reacted to.
    const weighted = unseen.map(v => ({
      vibe: v,
      weight: 1 + vibeReactionTotal(v)
    }));

    const totalWeight = weighted.reduce((sum, w) => sum + w.weight, 0);
    let rand = Math.random() * totalWeight;

    for (const w of weighted) {
      rand -= w.weight;
      if (rand <= 0) return w.vibe;
    }
    return unseen[0];
  };

  const startSurpriseLoop = () => {
    setIsWiping(true);
    setTimeout(() => {
      const vibe = getSurpriseVibe(allVibes, seenSurprises);
      if (vibe) {
        setSeenSurprises(prev => [...prev, vibe.id]);
        setActiveSurpriseVibe(vibe);
      } else {
        // Medium round 5 (DIS-B13): tapping "Let's Go!" used to do nothing.
        flashToast(allVibes.length === 0
          ? "No Vibes to show right now. Check your connection and try again."
          : "You've seen every Vibe we have for now. Check back soon!");
      }
      setIsWiping(false);
      setShowSurprisePrompt(false);
    }, 300);
  };

  const closeSurprise = () => {
    setActiveSurpriseVibe(null);
    setShowSurprisePrompt(true);
  };

  const handlePointerDown = (e: React.PointerEvent | React.TouchEvent) => {
    const container = document.getElementById("discover-scroll-container");
    if (container && container.scrollTop <= 0) {
      touchStartY.current = 'touches' in e ? e.touches[0].clientY : e.clientY;
    } else {
      touchStartY.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent | React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const currentY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const diff = currentY - touchStartY.current;
    
    if (diff > 0) {
      setPullY(Math.min(diff, 120));
    } else {
      setPullY(0);
    }
  };

  const handlePointerUp = () => {
    if (pullY > 80 && !isRefreshing) {
      setIsRefreshing(true);
      void loadAll().finally(() => {
        setRefreshKey(k => k + 1);
        setIsRefreshing(false);
      });
    }
    setPullY(0);
    touchStartY.current = null;
  };

  return (
    <div 
      id="discover-scroll-container"
      className="w-full h-full bg-[#0A0A12] relative overflow-y-auto overflow-x-hidden pt-4 pb-[calc(var(--bottom-nav-h)+3rem)]"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onTouchStart={handlePointerDown}
      onTouchMove={handlePointerMove}
      onTouchEnd={handlePointerUp}
      onTouchCancel={handlePointerUp}
    >
      {/* Pull to refresh visual */}
      <div 
        className="absolute top-0 left-0 w-full flex items-center justify-center pointer-events-none z-[60] transition-transform duration-200" 
        style={{ transform: `translateY(${pullY / 2}px)`, opacity: pullY > 20 || isRefreshing ? 1 : 0 }}
      >
         <div className="bg-black/80 backdrop-blur-md rounded-full mt-6 min-h-[40px] px-3.5 flex items-center shadow-[0_0_15px_rgba(176,38,255,0.3)] border border-white/20">
           <Repeat className={`w-5 h-5 text-white ${isRefreshing ? 'animate-spin' : ''}`} style={{ transform: `rotate(${pullY * 3}deg)` }} />
           {pullY > 80 && !isRefreshing && <span className="ml-2 text-white text-xs font-semibold uppercase tracking-wider">Release</span>}
         </div>
      </div>

      <div className="absolute top-0 left-0 right-0 h-40 bg-gradient-to-b from-neon-purple/10 to-transparent pointer-events-none" />

      <div ref={searchAreaRef}>
        {/* Sticky Top Section */}
        <div className="sticky top-0 z-50 bg-[#0A0A12]/80 backdrop-blur-xl border-b border-white/5 pb-3">
          <div className="px-4 mb-4 pt-2">
            <div className={`relative flex items-center transition-all ${searchFocused ? 'ring-2 ring-neon-purple' : ''} rounded-2xl overflow-hidden`}>
              <div className="absolute left-3 flex items-center justify-center">
                <Search className="w-5 h-5 text-white/50" />
              </div>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                placeholder="Search vibes, creators, hashtags..."
                className="w-full bg-[rgba(20,20,30,0.8)] text-white placeholder-white/40 py-3.5 pl-11 pr-10 focus:outline-none text-[15px]"
              />
              {query && (
                <button 
                  onClick={() => { setQuery(""); setSearchFocused(false); }}
                  aria-label="Clear search"
                  className="min-h-11 absolute right-3 p-1 rounded-full bg-white/10 hover:bg-white/20 transition-colors min-w-11 inline-flex items-center justify-center"
                >
                  <X className="w-4 h-4 text-white" />
                </button>
              )}
            </div>
          </div>

          {/* Filter Pills */}
          {!searchFocused && (
            <div ref={filterRowRef} role="tablist" aria-label="Discover filters" className="flex gap-2.5 overflow-x-auto no-scrollbar px-4 pb-2 pr-8" style={PILL_BAR_FADE_STYLE}>
              {DISCOVER_FILTERS.map(filter => {
                const isSelected = selectedFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    data-pill-id={filter.id}
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedFilter(filter.id)}
                    className={`whitespace-nowrap flex items-center gap-1.5 px-4 min-h-11 rounded-full text-sm transition-all ${
                      isSelected 
                        ? 'bg-neon-purple text-white font-bold shadow-[0_0_15px_rgba(176,38,255,0.4)]' 
                        : 'bg-white/5 text-white/80 hover:bg-white/10 font-medium'
                    }`}
                  >
                    <span>{filter.emoji}</span>
                    <span>{filter.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {searchFocused ? (
          <SearchResultsSection query={query} onClose={() => {setQuery(""); setSearchFocused(false);}} onSearch={(term) => setQuery(term)} />
        ) : (
          <div className="pt-6" key={refreshKey}>
            {selectedFilter === "all" ? (
              <PreSearchBentoGrid
                allVibes={allVibes}
                allWorlds={allWorlds}
                loading={loading}
                onOpenRoom={(room) => setSelectedRoom(room)}
                onStartSurprise={startSurpriseLoop}
                onSeeAllTrending={() => setViewTrendingAll('trending')}
              />
            ) : (
              DISCOVER_SECTIONS.filter(s => s.id === selectedFilter).map((section) => 
                section.id === "games" ? (
                  <SkrimGamesSection key={section.id} />
                ) : section.id === "trending" ? (
                  <TrendingSection key={section.id} loading={loading} onSeeAll={() => setViewTrendingAll('trending')} />
                ) : section.id === "hashtags" ? (
                  <HashtagsSection key={section.id} loading={loading} />
                ) : section.id === "rising" ? (
                  <RisingSection key={section.id} loading={loading} onSeeAll={() => setViewTrendingAll('rising')} />
                ) : section.id === "language" ? (
                  <LanguageRoomSection key={section.id} loading={loading} onOpenRoom={(room) => setSelectedRoom(room)} />
                ) : section.id === "leaderboard" ? (
                  <LeaderboardSection key={section.id} loading={loading} />
                ) : section.id === "surprise" ? (
                  <SurpriseSection key={section.id} onStartSurprise={startSurpriseLoop} />
                ) : section.id === "your_people" ? (
                  <YourPeopleSection key={section.id} loading={loading} onExplore={() => setSelectedFilter('leaderboard')} />
                ) : null
              )
            )}
          </div>
        )}
      </div>

      {viewTrendingAll && <TrendingAllScreen mode={viewTrendingAll} onClose={() => setViewTrendingAll(false)} />}
      {selectedRoom && <RoomScreen room={selectedRoom} onClose={() => setSelectedRoom(null)} />}
      
      {/* Surprise Player & Popups */}
      {activeSurpriseVibe && (
        <SurprisePlayerOverlay vibe={activeSurpriseVibe} onClose={closeSurprise} />
      )}
      
      {showSurprisePrompt && (
        <AnotherSurprisePrompt 
          onHitMeAgain={startSurpriseLoop} 
          onBackToDiscover={() => setShowSurprisePrompt(false)} 
        />
      )}
      
      {/* Wipe Flash Animation */}
      {isWiping && (
        <div className="fixed inset-0 z-[300] bg-white animate-[wipeFade_0.3s_ease-out_forwards]" />
      )}
    </div>
  );
}

