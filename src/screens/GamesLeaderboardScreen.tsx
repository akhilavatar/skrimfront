import { DEFAULT_AVATAR } from '../lib/defaultAvatar';
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trophy, ChevronLeft, ArrowUp, Crown, Zap, Flame, Clock } from 'lucide-react';
import { GameScore, initializeDummyScores } from '../lib/gamesStorage';
import { getCoins } from '../lib/coinsWallet';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { motion, AnimatePresence } from 'motion/react';
import { getLeaderboard, getOverallLeaderboard, getMyBest, CLIENT_GAME_ID_TO_REAL_TYPE, LeaderboardEntry } from '../lib/gamesApi';
import { friendlyError } from '../lib/friendlyError';
import { getFollowing } from '../lib/userProfileApi';
import { useAuthStore } from '../store/authStore';

/** Adapts a real LeaderboardEntry into the same shape the (mock) GameScore rows already render against, so the podium/list JSX below doesn't need two parallel renderers. No `userId -> display name` resolution exists for a stranger's real account anywhere in this app (same honest gap groupChatMembership.ts/orbitReveal.ts already document elsewhere) — falls back to a deterministic placeholder, never an invented name. */
function realEntryToDisplayRow(entry: LeaderboardEntry): GameScore {
  const placeholderName = 'SkrimChat player';
  return {
    playerName: entry.displayName || entry.username || placeholderName,
    avatar: entry.avatarUrl || DEFAULT_AVATAR,
    score: entry.score,
    timestamp: new Date(entry.achievedAt).getTime(),
    username: entry.username,
    isMe: entry.isMe,
  };
}

const GAMES_INFO: Record<string, { title: string, icon: string }> = {
    "overall": { title: "Overall", icon: "🏆" },
    "gilli": { title: "Gilli Danda", icon: "🏏" },
    "lagori": { title: "Lagori", icon: "🥏" },
    "kancha": { title: "Kancha Strike", icon: "🔵" },
    "snake": { title: "Snake", icon: "🐍" },
    "tictactoe": { title: "Tic Tac Toe", icon: "⭕" },
    "ludo": { title: "Ludo", icon: "🎲" },
    "snakesladders": { title: "Snakes & Ladders", icon: "🪜" },
    "truthdare": { title: "Truth or Dare", icon: "🔥" },
    "quiz": { title: "Quiz Battle", icon: "🧠" },
    "emoji": { title: "Emoji Guess", icon: "😂" },
    "wordchain": { title: "Word Chain", icon: "🔤" },
    "bluffquiz": { title: "Bluff Quiz", icon: "🃏" },
    "bubbleshooter": { title: "Bubble Shooter", icon: "🫧" },
    "awaaz": { title: "Awaaz Uchhal · touch", icon: "🐔" },
    "awaazvoice": { title: "Awaaz Uchhal · voice", icon: "🎤" },
    "vanara": { title: "Vanara Veer", icon: "🐒" },
    "mitti": { title: "Mitti", icon: "🌱" },
    "teer": { title: "Swayamvar Teer", icon: "🏹" },
    "betaaldaily": { title: "Vikram aur Betaal · streaks", icon: "🌙" },
    "betaalweekly": { title: "Vikram aur Betaal · weekly riddle", icon: "📅" },
    "betaal": { title: "Vikram aur Betaal · puzzles", icon: "🧩" },
    "vanik": { title: "Vanik", icon: "🐂" },
    "scambuster": { title: "UPI Scam Buster", icon: "🛡️" },
    "gully": { title: "Gully Cricket Super Over", icon: "🏏" },
    "dharmakshetra": { title: "Dharmakshetra", icon: "🪷" },
    "dharmachakra": { title: "Dharmakshetra · Chakravyuha", icon: "🌀" },
    "sanjeevani": { title: "Sanjeevani · people rescued", icon: "🌿" },
    "unbound": { title: "India Unbound · cases", icon: "🕵️" },
    "platestack": { title: "Shaadi Plate Stack · plates", icon: "🍛" },
    "localtrain": { title: "Local Train Rush · stations", icon: "🚆" },
    "bullettrain": { title: "Bullet Train Sprint · stations", icon: "🚄" },
    "ghatroad": { title: "Ghat Road Rider · rides", icon: "🏍️" },
    "autowala": { title: "Auto Wala · shifts", icon: "🛺" },
    "gaadipark": { title: "Gaadi Park Karo · spots", icon: "🚗" },
    "chaitapri": { title: "Chai Tapri Tycoon · rush hours", icon: "☕" },
    "indusseal": { title: "Indus Seal Decoder · puzzles", icon: "🏺" },
    "gaganyaan": { title: "Gaganyaan Docking · dockings", icon: "🛰️" },
    "chandrayaan": { title: "Chandrayaan Rover Run · drives", icon: "🌕" },
    "bharat2047": { title: "Bharat 2047 City Builder · cities", icon: "🏙️" }
};

type TimeFilter = 'today' | 'week' | 'all';

export default function GamesLeaderboardScreen() {
    const navigate = useNavigate();
    const currentUser = useCurrentUser();
    const [activeTab, setActiveTab] = useState("overall");
    const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
    const [coins, setCoins] = useState(0);
    // Improvements round 11 (GAM-I08): "Friends" shows only you and people you follow.
    const [friendsOnly, setFriendsOnly] = useState(false);
    const [friendNames, setFriendNames] = useState<Set<string> | null>(null);
    useEffect(() => {
        if (!friendsOnly || friendNames) return;
        const me = (useAuthStore.getState().user as any)?.id as string | undefined;
        if (!me) { setFriendNames(new Set()); return; }
        let cancelled = false;
        getFollowing(me, { limit: 500 })
            .then((list) => { if (!cancelled) setFriendNames(new Set(list.map((u) => (u.username || '').toLowerCase()).filter(Boolean))); })
            .catch(() => { if (!cancelled) setFriendNames(new Set()); });
        return () => { cancelled = true; };
    }, [friendsOnly, friendNames]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Real leaderboard/my-best (gamesApi.ts) for the two games that
    // actually have one — snake/emoji_guess. Kept separate from the mock
    // `scores`/`loading`/`error` state above so switching between a real
    // and mock tab doesn't clobber either fetch's own status.
    const realGameType = CLIENT_GAME_ID_TO_REAL_TYPE[activeTab];
    const [realEntries, setRealEntries] = useState<LeaderboardEntry[]>([]);
    const [realMyBest, setRealMyBest] = useState<number | null>(null);
    const [realLoading, setRealLoading] = useState(false);
    const [realError, setRealError] = useState<string | null>(null);

    const fetchRealLeaderboard = async () => {
        if (!realGameType) return;
        setRealLoading(true);
        setRealError(null);
        try {
            const [entries, best] = await Promise.all([getLeaderboard(realGameType, { limit: 50 }), getMyBest(realGameType)]);
            setRealEntries(entries);
            setRealMyBest(best);
        } catch (err: any) {
            setRealError(friendlyError(err, "Couldn't load this leaderboard."));
        } finally {
            setRealLoading(false);
        }
    };

    useEffect(() => {
        if (!realGameType) return;
        fetchRealLeaderboard();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [realGameType]);

    // Low round 9 (GAM-B25): the Overall board is one request now, and only
    // when the Overall tab is open (it used to load all 13 game boards).
    const [overallEntries, setOverallEntries] = useState<LeaderboardEntry[]>([]);
    const fetchScores = async () => {
        setLoading(true);
        setError(null);
        try {
            initializeDummyScores();
            setOverallEntries(await getOverallLeaderboard(timeFilter));
        } catch (err: any) {
            setError(friendlyError(err, "Couldn't load the leaderboard."));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const refresh = async () => {
            const bal = await getCoins();
            setCoins(bal);
        };
        refresh();
        window.addEventListener('skrimchat_coins_updated', refresh);
        return () => window.removeEventListener('skrimchat_coins_updated', refresh);
    }, []);

    useEffect(() => {
        if (activeTab !== 'overall') return;
        fetchScores();
    }, [activeTab, timeFilter]);

    const filteredScores = useMemo(() => {
        // Real games: the server's leaderboard is always each player's
        // all-time best (gamesRegistry.ts has no time-window param) — the
        // today/week/all pills below are hidden for a real tab rather
        // than silently no-op'ing.
        const rows = realGameType ? realEntries : overallEntries;
        const shown = friendsOnly && friendNames
            ? rows.filter((e) => e.isMe || (e.username && friendNames.has(e.username.toLowerCase())))
            : rows;
        return shown.map(realEntryToDisplayRow);
    }, [overallEntries, realGameType, realEntries, friendsOnly, friendNames]);

    // Tapping a real player opens their profile (not your own row, and not
    // players who haven't set up a profile yet).
    const tapPlayer = (s: GameScore | undefined) => {
        if (!s?.username || s.isMe) return {};
        const open = () => navigate(`/profile/${s.username}`);
        return {
            role: 'button' as const,
            tabIndex: 0,
            'aria-label': `Open ${s.playerName}'s profile`,
            onClick: open,
            onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } },
            style: { cursor: 'pointer' },
        };
    };

    // The podium needs 3 players; with fewer, everyone goes in the list instead.
    const hasPodium = filteredScores.length >= 3;
    const topThree = hasPodium ? filteredScores.slice(0, 3) : [];
    const listStart = hasPodium ? 3 : 0;
    const restOfList = filteredScores.slice(listStart, 10);

    const currentUserRank = useMemo(() => {
         if (realGameType) {
             // Real rank — the server marks your own row (isMe) within the top 50,
             // not by display name (a real leaderboard can have duplicate/
             // placeholder display names). If this account isn't in the
             // top 50, its real personal best is still shown honestly
             // (rank: -1) rather than fabricating a position.
             const index = realEntries.findIndex(e => e.isMe);
             if (index === -1) {
                 return { rank: -1, score: realMyBest ?? 0, ptsAway: 0 };
             }
             const ptsAway = index > 0 ? realEntries[index - 1].score - realEntries[index].score : 0;
             return { rank: index + 1, score: realEntries[index].score, ptsAway, avatar: realEntries[index].avatarUrl || undefined };
         }
         const index = filteredScores.findIndex(s => s.isMe);
         if (index === -1) {
             return { rank: -1, score: 0, ptsAway: 0 };
         }
         const ptsAway = index > 0 ? filteredScores[index - 1].score - filteredScores[index].score : 0;
         return { rank: index + 1, score: filteredScores[index].score, ptsAway, avatar: filteredScores[index].avatar };
    }, [filteredScores, currentUser, realGameType, realEntries, realMyBest]);

    return (
        <div className="flex flex-col h-full bg-[#080810] text-white">
            <div className="sticky top-0 z-50 bg-[#080810]/80 backdrop-blur-xl border-b border-white/10 p-4">
                <div className="flex items-center gap-4 mb-4">
                    <button onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/discover'))} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors">
                        <ChevronLeft className="w-6 h-6" />
                    </button>
                    <div className="flex-1">
                        <h1 className="text-xl font-black italic text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-500 flex items-center gap-2">
                           <Trophy className="w-5 h-5 text-amber-400" /> Leaderboard
                        </h1>
                    </div>
                    <button
                        onClick={() => navigate('/wallet')}
                        aria-label={`Coin wallet, ${coins.toLocaleString()} coins`}
                        className="flex items-center gap-1.5 min-h-11 bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-500/30 px-3 py-1.5 rounded-xl hover:border-yellow-500/50 transition-colors shrink-0"
                        title="Open your coin wallet"
                    >
                        <span className="text-sm leading-none">🪙</span>
                        <span className="text-yellow-400 font-bold text-sm tracking-tight">{coins.toLocaleString()}</span>
                    </button>
                </div>

                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
                    {Object.entries(GAMES_INFO).map(([id, info]) => (
                        <button
                            key={id}
                            onClick={() => setActiveTab(id)}
                            aria-pressed={activeTab === id}
                            className={`flex-shrink-0 px-4 py-2 min-h-11 rounded-full font-bold text-sm transition-all flex items-center gap-1.5 ${
                                activeTab === id
                                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-[0_0_15px_rgba(245,158,11,0.4)] scale-105'
                                  : 'bg-white/5 text-white/50 hover:bg-white/10'
                            }`}
                        >
                            <span>{info.icon}</span> {info.title}
                        </button>
                    ))}
                </div>

                <div className="flex justify-center gap-4 mt-2">
                    <button
                        onClick={() => setFriendsOnly((v) => !v)}
                        aria-pressed={friendsOnly}
                        className={`text-xs uppercase font-bold tracking-widest px-3 py-1.5 min-h-11 rounded-lg transition-colors ${friendsOnly ? 'bg-amber-500/30 text-white' : 'text-white/60 hover:text-white/80'}`}
                    >
                        Friends
                    </button>
                    {realGameType ? (
                        <span className="text-[11px] uppercase font-bold tracking-widest px-3 py-1.5 rounded-lg bg-white/10 text-white/60">
                            All Time · Real Scores
                        </span>
                    ) : (
                        (['today', 'week', 'all'] as TimeFilter[]).map(tf => (
                             <button
                                key={tf}
                                onClick={() => setTimeFilter(tf)}
                                aria-pressed={timeFilter === tf}
                                className={`text-xs uppercase font-bold tracking-widest px-3 py-1.5 min-h-11 rounded-lg transition-colors ${
                                    timeFilter === tf ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white/80'
                                }`}
                             >
                                 {tf === 'today' ? 'Today' : tf === 'week' ? 'This Week' : 'All Time'}
                             </button>
                        ))
                    )}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto pb-[calc(var(--bottom-nav-h)+3rem)] p-4 no-scrollbar">
                {(realGameType ? realLoading : loading) ? (
                    <div className="flex flex-col items-center justify-center py-24 text-center">
                        <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-amber-400 animate-spin mb-4" />
                        <p className="text-white/60 text-sm">{realGameType ? 'Loading the real leaderboard…' : 'Loading the leaderboard…'}</p>
                    </div>
                ) : (realGameType ? realError : error) ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center px-6">
                        <p className="text-red-400 font-medium mb-3">{realGameType ? realError : error}</p>
                        <button onClick={() => realGameType ? fetchRealLeaderboard() : fetchScores()} className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white font-bold rounded-full text-xs">Try Again</button>
                    </div>
                ) : (
                    <>
                        {/* Podium */}
                        {topThree.length >= 3 && (
                    <div className="flex items-end justify-center gap-3 md:gap-6 mb-12 mt-8">
                        {/* 2nd Place */}
                        <div className="flex flex-col items-center" {...tapPlayer(topThree[1])}>
                            <div className="relative mb-2">
                                <span className="absolute -top-3 -left-3 text-2xl z-10">🥈</span>
                                <img src={topThree[1].avatar || null} alt="" className="w-16 h-16 rounded-full border-4 border-slate-300 shadow-[0_0_20px_rgba(203,213,225,0.4)]" />
                            </div>
                            <span className="font-bold text-sm text-white/90 truncate w-20 text-center">{topThree[1].playerName}</span>
                            <span className="text-slate-300 font-mono font-bold text-xs">{topThree[1].score.toLocaleString()} pts</span>
                            <div className="w-20 h-24 bg-gradient-to-t from-slate-400/20 to-slate-400/5 mt-2 rounded-t-xl border-t-2 border-slate-400 border-x-2 border-x-slate-400/20"></div>
                        </div>

                        {/* 1st Place */}
                        <div className="flex flex-col items-center -mt-8" {...tapPlayer(topThree[0])}>
                            <div className="relative mb-2">
                                <span className="absolute -top-6 -left-4 text-4xl z-10 drop-shadow-[0_0_15px_rgba(251,191,36,0.8)] filter">👑</span>
                                <img src={topThree[0].avatar || null} alt="" className="w-20 h-20 rounded-full border-4 border-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.6)]" />
                            </div>
                            <span className="font-black text-amber-400 text-lg truncate w-24 text-center">{topThree[0].playerName}</span>
                            <span className="text-amber-400 font-mono font-black text-sm">{topThree[0].score.toLocaleString()} pts</span>
                            <div className="w-24 h-32 bg-gradient-to-t from-amber-500/30 to-amber-500/10 mt-2 rounded-t-xl border-t-2 border-amber-400 border-x-2 border-x-amber-400/30 shadow-[0_-10px_20px_rgba(251,191,36,0.2)]"></div>
                        </div>

                        {/* 3rd Place */}
                        <div className="flex flex-col items-center" {...tapPlayer(topThree[2])}>
                            <div className="relative mb-2">
                                <span className="absolute -top-3 -left-1 text-2xl z-10">🥉</span>
                                <img src={topThree[2].avatar || null} alt="" className="w-14 h-14 rounded-full border-4 border-orange-700 shadow-[0_0_20px_rgba(194,65,12,0.4)]" />
                            </div>
                            <span className="font-bold text-xs text-white/80 truncate w-16 text-center">{topThree[2].playerName}</span>
                            <span className="text-orange-400 font-mono font-bold text-[10px]">{topThree[2].score.toLocaleString()} pts</span>
                            <div className="w-16 h-20 bg-gradient-to-t from-orange-700/20 to-orange-700/5 mt-2 rounded-t-xl border-t-2 border-orange-700 border-x-2 border-x-orange-700/20"></div>
                        </div>
                    </div>
                )}

                {/* List #4-10 */}
                <div className="space-y-2">
                    {restOfList.map((score, idx) => (
                        <div key={idx} {...tapPlayer(score)} className="flex items-center gap-4 bg-white/5 hover:bg-white/10 p-3 rounded-2xl border border-white/5 transition-colors">
                            <div className="w-8 text-center text-white/40 font-black text-lg">#{idx + listStart + 1}</div>
                            <img src={score.avatar || null} alt="" className="w-10 h-10 rounded-full border border-white/10" />
                            <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-white truncate">{score.playerName}{score.isMe ? ' (you)' : ''}</h4>
                            </div>
                            <div className="text-right">
                                <span className="block font-mono font-black text-[#00F0FF]">{score.score.toLocaleString()} <span className="text-[10px] text-white/50">pts</span></span>
                            </div>
                        </div>
                    ))}
                    {filteredScores.length === 0 && (
                        <div className="text-center py-10 flex flex-col items-center gap-3">
                            <p className="text-white/60 font-medium">
                                {friendsOnly ? 'None of the people you follow are on this board yet.' : realGameType ? 'No scores yet. Play a round to be first on this board.' : 'No scores found for this filter.'}
                            </p>
                            <button
                                onClick={() => navigate('/games/tictactoe?friends=1')}
                                className="min-h-11 px-5 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 text-white text-xs font-bold"
                            >
                                Be the first: challenge a friend
                            </button>
                        </div>
                    )}
                </div>
                    </>
                )}
            </div>

            {/* Your Rank Card */}
            <div className="absolute inset-x-0 bottom-0 bg-[#080810]/95 backdrop-blur-xl border-t border-white/10 p-4 pb-safe border-t-amber-500/30">
                <div className="max-w-md mx-auto">
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-lg font-black text-xl text-black">
                                #{currentUserRank.rank > 0 ? currentUserRank.rank : '-'}
                            </div>
                            <div>
                                <h4 className="text-white/60 text-xs font-bold uppercase tracking-wider mb-0.5 flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> Your rank in {GAMES_INFO[activeTab as keyof typeof GAMES_INFO]?.title ?? 'this game'}
                                </h4>
                                <div className="flex items-center gap-2">
                                     <span className="font-bold text-lg">{currentUser?.name || "You"}</span>
                                     <span className="font-mono text-amber-400 font-black">{currentUserRank.score.toLocaleString()} pts</span>
                                </div>
                                {realGameType && currentUserRank.rank <= 0 && (
                                    <p className="text-white/40 text-[11px] mt-0.5">
                                        {realMyBest !== null ? 'Not in the Top 50 yet' : 'Play a real round to get ranked'}
                                    </p>
                                )}
                            </div>
                        </div>
                        {currentUserRank.rank > 1 && (
                            <div className="bg-emerald-500/20 text-emerald-400 px-3 py-1.5 rounded-lg text-xs font-bold border border-emerald-500/30 flex items-center gap-1">
                                {currentUserRank.ptsAway.toLocaleString()} pts to #{currentUserRank.rank - 1} <ArrowUp className="w-3 h-3" />
                            </div>
                        )}
                        {currentUserRank.rank === 1 && (
                            <div className="bg-amber-500/20 text-amber-400 px-3 py-1.5 rounded-lg text-xs font-bold border border-amber-500/30 flex items-center gap-1">
                                YOU ARE #1 <Crown className="w-3 h-3" />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
