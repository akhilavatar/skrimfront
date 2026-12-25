import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { Music, Play, Pause, Disc, Volume2, Heart, Flame, Globe, Users, Rocket, Sparkles, Check, ChevronRight, UserPlus, UserCheck, Trophy, Dices, Gamepad2, TrendingUp, ShoppingBag, TrainFront } from 'lucide-react';
import { getFollowStatus, followUser as followUserById, unfollowUser as unfollowUserById } from "../lib/userProfileApi";
import { flashToast } from "../lib/flashToast";
import { isNetworkError } from "../lib/friendlyError";
import { getDiscoverHome } from "../lib/discoverApi";
import { DEFAULT_AVATAR } from "../lib/defaultAvatar";
import { WelcomeCard } from "./WelcomeCard";
import { LANGUAGE_ROOMS, getLanguageRoom, getPreferredLanguage } from "../lib/languageRooms";
import { CaptionWithHashtags } from "./CaptionWithHashtags";
import { VibeCover, vibeReactionTotal } from "./VibeCover";
import { LatestVibesRow } from "./discover/DiscoverRound7";
import { OmIcon } from './jyotish/OmIcon';
import { railEntryShown } from '../lib/rail/entry';

interface PreSearchBentoGridProps {
  allVibes: any[];
  allWorlds: any[];
  loading: boolean;
  onOpenRoom: (room: any) => void;
  onStartSurprise: () => void;
  onSeeAllTrending: () => void;
}

// Format number (e.g. 12000 -> 12K)
const formatCount = (num: number) => {
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(".0", "") + "M";
  if (num >= 1000) return (num / 1000).toFixed(1).replace(".0", "") + "K";
  return num;
};

// Shimmer card placeholder
function ShimmerCard({ className }: { className: string }) {
  return (
    <div className={`relative overflow-hidden rounded-3xl bg-neutral-900/40 border border-white/5 backdrop-blur-md ${className}`}>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/5 to-transparent" />
    </div>
  );
}

export function PreSearchBentoGrid({
  allVibes,
  allWorlds,
  loading,
  onOpenRoom,
  onStartSurprise,
  onSeeAllTrending,
}: PreSearchBentoGridProps) {
  const navigate = useNavigate();

  // Music Player state
  const [activeTrackIndex, setActiveTrackIndex] = useState(0);
  const [isPlayingTrack, setIsPlayingTrack] = useState(false);
  const [trackProgress, setTrackProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Dice roll state
  const [isRolling, setIsRolling] = useState(false);

  // Follow states for Rising Creators (to force re-render locally)
  // Medium round 5 (DIS-B06): keyed by userId; "requested" for a private
  // account that only got a follow request.
  const [followToggleState, setFollowToggleState] = useState<Record<string, boolean | 'requested'>>({});
  // Improvements round 7 (DIS-I06): the creator you just followed, so their
  // 3 newest Vibes can show under the row.
  const [justFollowed, setJustFollowed] = useState<{ userId: string; name?: string } | null>(null);

  // The viewer's own Language Room (language last used in the Vibe composer).
  const myRoom = getLanguageRoom(getPreferredLanguage()) || LANGUAGE_ROOMS[0];

  // Clean username helper
  const getCleanUsername = (handle: string) => handle.replace("@", "");

  // Real songs used in Vibes (only Vibes with a real music track), most-used first.
  const tracks = React.useMemo(() => {
    if (!allVibes || allVibes.length === 0) return [];
    const byUrl = new Map<string, { id: string; title: string; artist: string; avatar: string; vibeId: string; url: string; startMs: number; uses: number }>();
    for (const v of allVibes) {
      if (!v.audioUrl) continue;
      const cur = byUrl.get(v.audioUrl);
      if (cur) { cur.uses += 1; continue; }
      byUrl.set(v.audioUrl, {
        id: v.id,
        title: v.audio || "Song",
        artist: `in ${v.user}'s Vibe`,
        avatar: v.thumbnail || v.avatar || DEFAULT_AVATAR,
        vibeId: v.id,
        url: v.audioUrl,
        startMs: Number(v.start_ms) || 0,
        uses: 1,
      });
    }
    return [...byUrl.values()].sort((a, b) => b.uses - a.uses).slice(0, 4);
  }, [allVibes]);

  // Vibes come in real trending order (then newest) from DiscoverScreen.
  const featuredVibe = allVibes && allVibes.length > 0 ? allVibes[0] : null;
  const secondaryVibe = allVibes && allVibes.length > 1 ? allVibes[1] : null;

  // Popular worlds
  const popularWorlds = React.useMemo(() => {
    if (!allWorlds || allWorlds.length === 0) return [];
    return [...allWorlds].sort((a, b) => (b.members || 0) - (a.members || 0)).slice(0, 3);
  }, [allWorlds]);

  // Rising creators loaded asynchronously
  const [asyncCreators, setAsyncCreators] = useState<any[]>([]);
  const [loadingCreators, setLoadingCreators] = useState(true);

  useEffect(() => {
    let active = true;
    setLoadingCreators(true);
    // Real suggested creators (GET /discover/suggested-creators) with their
    // real follower counts — replaces generated users with invented numbers.
    const load = async () => {
      try {
        // Improvements round 3 (DIS-I01): from the one Discover home request.
        const real = (await getDiscoverHome()).creators.slice(0, 7);
        if (!active) return;
        setAsyncCreators(real.map((u) => ({
          ...u,
          name: u.displayName || u.username || '',
          displayName: u.displayName || u.username || '',
          username: u.username || '',
          handle: `@${u.username || ''}`,
          avatar: u.avatarUrl || DEFAULT_AVATAR,
          followers: u.followerCount,
        })));
      } catch (err) {
        console.warn('Could not load suggested creators:', err);
        if (active) setAsyncCreators([]);
      } finally {
        if (active) setLoadingCreators(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  // Real playback of the selected song.
  useEffect(() => {
    const track = tracks[activeTrackIndex];
    if (!track) return;
    let audio = audioRef.current;
    if (!audio) {
      audio = new Audio();
      audioRef.current = audio;
      audio.addEventListener('timeupdate', () => {
        const a = audioRef.current;
        if (a && a.duration) setTrackProgress(Math.min(100, (a.currentTime / a.duration) * 100));
      });
      audio.addEventListener('ended', () => setIsPlayingTrack(false));
    }
    if (audio.src !== track.url) {
      audio.src = track.url;
      audio.currentTime = track.startMs / 1000;
      setTrackProgress(0);
    }
    if (isPlayingTrack) audio.play().catch(() => setIsPlayingTrack(false));
    else audio.pause();
  }, [isPlayingTrack, activeTrackIndex, tracks]);
  useEffect(() => () => { audioRef.current?.pause(); }, []);

  // Dice roll simulation
  const handleRollDice = () => {
    if (isRolling) return;
    setIsRolling(true);
    setTimeout(() => {
      setIsRolling(false);
      onStartSurprise();
    }, 800);
  };

  // Real follow state for the creators shown (isFollowing is async — it
  // used to be read without waiting, so every button looked "Following").
  useEffect(() => {
    let active = true;
    // Medium round 5 (DIS-B06): use each creator's userId directly instead
    // of looking every username up again.
    const ids = asyncCreators.map((c: any) => c.userId).filter(Boolean) as string[];
    Promise.all(ids.map(async id => [id, await getFollowStatus(id).then(s => s.isFollowing).catch(() => false)] as const)).then(pairs => {
      if (!active) return;
      setFollowToggleState(prev => {
        const next = { ...prev };
        for (const [n, v] of pairs) if (next[n] === undefined) next[n] = v;
        return next;
      });
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asyncCreators]);

  const handleFollowClick = async (e: React.MouseEvent, userId: string, name?: string) => {
    e.stopPropagation();
    if (!userId) return;
    const before = followToggleState[userId] ?? false;
    if (before === 'requested') { flashToast('Follow request already sent.'); return; }
    setFollowToggleState((prev) => ({ ...prev, [userId]: !before }));
    try {
      if (before) {
        await unfollowUserById(userId);
        setJustFollowed((cur) => (cur?.userId === userId ? null : cur));
        flashToast(`Unfollowed ${name || 'them'}.`);
      } else {
        const r = await followUserById(userId);
        if (r.status === 'pending') {
          setFollowToggleState((prev) => ({ ...prev, [userId]: 'requested' }));
          flashToast('Follow request sent. They need to accept it.');
        } else {
          // Low round 7 (DIS-B12): say what happened and how to undo it.
          flashToast(`Following ${name || 'them'}. Tap Following to undo.`);
          setJustFollowed({ userId, name });
        }
      }
      window.dispatchEvent(new Event('skrimchat_social_graph_updated'));
    } catch (err) {
      setFollowToggleState((prev) => ({ ...prev, [userId]: before }));
      flashToast(isNetworkError(err)
        ? "You're offline. Try again when you're connected."
        : before ? "Couldn't unfollow. Try again." : "Couldn't follow. Try again.");
    }
  };

  // Improvements round 7 (DIS-I02): each part of the grid loads on its own.
  // Only the Vibe cards wait for Vibes; Worlds, creators, Vyapora, Surprise
  // and your Language Room show at once.
  const vibesLoading = loading && !featuredVibe;
  const noVibes = !loading && !featuredVibe;

  const currentTrack = tracks[activeTrackIndex];

  return (
    <div className="px-4 pb-12 flex flex-col gap-4 animate-[fadeIn_0.4s_ease-out]">
      {/* Bento Grid Container */}
      <div className="grid grid-cols-2 gap-4">
        
        {/* CARD 1: FEATURED HOT VIBE (2x2) */}
        {vibesLoading ? (
          <ShimmerCard className="col-span-2 h-[340px]" />
        ) : noVibes ? (
          <div className="col-span-2">
            <WelcomeCard
              message="Discover is where the best Vibes, creators and Worlds show up. Share a Vibe to get things started!"
              actionLabel="Create a Vibe"
              onAction={() => navigate('/vibes')}
            />
          </div>
        ) : (
        <motion.div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); navigate(`/vibes?id=${featuredVibe.id}`); } }}
          whileHover={{ scale: 1.01 }}
          transition={{ duration: 0.2 }}
          onClick={() => navigate(`/vibes?id=${featuredVibe.id}`)}
          className="col-span-2 row-span-2 aspect-square md:aspect-video rounded-3xl overflow-hidden bg-neutral-900/60 border border-white/5 hover:border-neon-blue/30 relative group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:shadow-[0_0_16px_rgba(0,240,255,0.5)] shadow-[0_0_20px_rgba(0,0,0,0.5)] flex flex-col"
          id="featured-vibe-card"
        >
          {/* Background/Thumbnail */}
          <div className="absolute inset-0 z-0">
            <VibeCover vibe={featuredVibe} autoPlay className="opacity-70 group-hover:opacity-90 group-hover:scale-[1.03] transition-all duration-500" />
            {/* Glossy Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/20 via-transparent to-neon-purple/10" />
          </div>

          {/* Top Row - Status Badges */}
          <div className="absolute top-4 left-4 right-4 flex justify-between items-center z-10 pointer-events-none">
            <div className="flex items-center gap-1.5 bg-black/40 backdrop-blur-md border border-neon-blue/30 px-3 py-1 rounded-full shadow-[0_0_12px_rgba(0,240,255,0.2)]">
              <span className="text-xs animate-pulse">🔥</span>
              <span className="text-neon-blue text-xs font-black uppercase tracking-widest">
                {vibeReactionTotal(featuredVibe) > 0 ? 'HOT VIBE' : 'NEW VIBE'}
              </span>
            </div>
            <div className="flex items-center gap-1 bg-black/55 backdrop-blur-md border border-white/10 px-2.5 py-1 rounded-full">
              <span className="text-xs text-pink-500 animate-bounce">⚡</span>
              <span className="text-white text-xs font-bold">
                {formatCount(vibeReactionTotal(featuredVibe))}
              </span>
            </div>
          </div>

          {/* Bottom Card details */}
          <div className="mt-auto p-5 relative z-10 flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <img
                src={featuredVibe.avatar || DEFAULT_AVATAR}
                alt="Avatar"
                className="w-8 h-8 rounded-full border border-neon-purple/40 object-cover bg-black/50 shadow-[0_0_10px_rgba(176,38,255,0.2)]"
              />
              <div className="flex flex-col">
                <span className="text-white font-bold text-xs tracking-tight">
                  {featuredVibe.user}
                </span>
                <span className="text-white/50 text-xs">{featuredVibe.handle}</span>
              </div>
            </div>

            <CaptionWithHashtags
              caption={featuredVibe.caption}
              className="text-white text-sm md:text-base font-medium leading-snug line-clamp-2 drop-shadow-md"
            />

            {/* Play Overlay Signal */}
            <div className="flex items-center gap-1.5 text-neon-blue text-xs font-bold mt-1 uppercase tracking-wider">
              <span>View Original Vibe</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* Subtle bottom glass glow */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-neon-purple via-neon-blue to-transparent opacity-40" />
        </motion.div>
        )}

        {tracks.length > 0 && (<>
        {/* CARD 2: TRENDING AUDIO TRACKS (2x1) - FUTURISTIC MUSIC PLAYER */}
        <div
          className="col-span-2 rounded-3xl bg-neutral-900/60 border border-white/5 hover:border-neon-purple/30 p-4 relative overflow-hidden flex flex-col gap-3 shadow-[0_0_20px_rgba(0,0,0,0.4)]"
          id="trending-audio-card"
        >
          {/* Subtle Ambient Glow */}
          <div className="absolute -top-12 -right-12 w-24 h-24 bg-neon-purple/10 rounded-full blur-2xl pointer-events-none" />

          {/* Card Title Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Music className="w-4 h-4 text-neon-purple" />
              <h3 className="text-white font-bold text-xs uppercase tracking-wider">
                Songs in Vibes
              </h3>
            </div>
            <span className="text-xs font-bold text-neon-purple bg-neon-purple/10 px-2 py-0.5 rounded-full">
              {tracks.length} {tracks.length === 1 ? 'Track' : 'Tracks'}
            </span>
          </div>

          {/* Player Core View */}
          <div className="flex items-center gap-4 bg-white/5 border border-white/5 p-3 rounded-2xl relative z-10">
            {/* Spinning Album Art / Vinyl */}
            <div className="relative shrink-0">
              <motion.div
                animate={{ rotate: isPlayingTrack ? 360 : 0 }}
                transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                className="w-12 h-12 rounded-full border-2 border-black bg-black shadow-lg relative flex items-center justify-center overflow-hidden"
              >
                <img
                  src={currentTrack?.avatar}
                  alt="Track cover"
                  className="w-full h-full object-cover opacity-70"
                />
                {/* Vinyl Grooves effect */}
                <div className="absolute inset-0 bg-[radial-gradient(circle,_transparent_30%,_rgba(0,0,0,0.8)_80%)] mix-blend-overlay" />
                {/* Center hole */}
                <div className="absolute w-3 h-3 bg-skrim-bg rounded-full border border-white/20 flex items-center justify-center">
                  <div className="w-1 h-1 bg-neon-blue rounded-full" />
                </div>
              </motion.div>
              {/* Floating musical note */}
              {isPlayingTrack && (
                <span className="absolute -top-1 -right-1 text-xs animate-bounce">🎵</span>
              )}
            </div>

            {/* Title / Controls */}
            <div className="flex-1 flex flex-col min-w-0">
              <span className="text-white text-xs font-black truncate">
                {currentTrack?.title}
              </span>
              <span className="text-white/40 text-xs truncate">
                by {currentTrack?.artist}
              </span>

              {/* Real playback progress */}
              <div className="w-full bg-neutral-800 h-1 rounded-full mt-2 overflow-hidden relative">
                <div
                  className="bg-neon-blue h-full rounded-full shadow-[0_0_8px_var(--color-neon-blue)]"
                  style={{ width: `${trackProgress}%` }}
                />
              </div>
            </div>

            {/* Play Button Action */}
            <button
              onClick={() => setIsPlayingTrack(!isPlayingTrack)}
              aria-label={isPlayingTrack ? 'Pause song' : 'Play song'}
              className="w-10 h-10 rounded-full bg-white text-black hover:scale-105 active:scale-95 transition-all flex items-center justify-center shadow-lg shrink-0"
            >
              {isPlayingTrack ? <Pause className="w-4 h-4 fill-black" /> : <Play className="w-4 h-4 fill-black ml-0.5" />}
            </button>
          </div>

          {/* Tracks Selection List */}
          <div className="grid grid-cols-2 gap-2 mt-0.5">
            {tracks.map((track, idx) => {
              const isActive = idx === activeTrackIndex;
              return (
                <div
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setActiveTrackIndex(idx); setIsPlayingTrack(true); } }}
                  aria-label={`Play ${track.title}`}
                  key={track.id}
                  onClick={() => {
                    setActiveTrackIndex(idx);
                    setIsPlayingTrack(true);
                  }}
                  className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue ${
                    isActive
                      ? "bg-neon-purple/10 border-neon-purple/40 shadow-[0_0_10px_rgba(176,38,255,0.1)]"
                      : "bg-white/5 border-transparent hover:bg-white/10"
                  }`}
                >
                  <span className="text-xs font-mono font-bold text-white/30">
                    0{idx + 1}
                  </span>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-white text-xs font-bold truncate leading-tight">
                      {track.title}
                    </span>
                    <span className="text-white/40 text-xs truncate leading-none mt-0.5">
                      {track.artist}
                    </span>
                  </div>
                  {isActive && isPlayingTrack && (
                    <span className="w-1.5 h-1.5 rounded-full bg-neon-blue animate-ping shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        </>)}

        {/* VYAPORA: marketplace entry (phones reach it here, like Worlds) */}
        <button
          onClick={() => navigate("/vyapora")}
          className="col-span-2 min-h-11 rounded-3xl bg-gradient-to-r from-neon-purple/25 to-premium-gold/25 border border-premium-gold/40 text-white p-4 flex items-center gap-3 text-left shadow-[0_0_20px_rgba(0,0,0,0.4)] active:scale-[0.99] transition"
          id="vyapora-card"
        >
          <ShoppingBag className="w-7 h-7 text-premium-gold shrink-0" aria-hidden="true" />
          <span className="flex-1 min-w-0">
            <span className="block text-base font-black">Vyapora</span>
            <span className="block text-xs font-bold text-white/70 leading-tight">Buy & sell with farmers, makers and shops across India</span>
          </span>
          <ChevronRight className="w-5 h-5 shrink-0" />
        </button>

        {/* JYOTISH MITRA: astrology entry, next to Vyapora */}
        <button
          onClick={() => navigate("/jyotish")}
          className="col-span-2 min-h-11 rounded-3xl bg-gradient-to-r from-indigo-500/25 to-premium-gold/20 border border-indigo-300/30 text-white p-4 flex items-center gap-3 text-left shadow-[0_0_20px_rgba(0,0,0,0.4)] active:scale-[0.99] transition"
          id="jyotish-card"
        >
          <OmIcon className="w-8 h-8 text-premium-gold" />
          <span className="flex-1 min-w-0">
            <span className="block text-base font-black">Jyotish Mitra</span>
            <span className="block text-xs font-bold text-white/70 leading-tight">Your Kundli, explained in simple words</span>
          </span>
          <ChevronRight className="w-5 h-5 shrink-0" />
        </button>

        {/* SKRIM RAIL: train tracker entry, below Jyotish Mitra (shown once VITE_RAIL_ENABLED=true) */}
        {railEntryShown() && (
          <button
            onClick={() => navigate("/rail")}
            className="col-span-2 min-h-11 rounded-3xl bg-gradient-to-r from-neon-blue/20 to-emerald-400/15 border border-neon-blue/30 text-white p-4 flex items-center gap-3 text-left shadow-[0_0_20px_rgba(0,0,0,0.4)] active:scale-[0.99] transition"
            id="rail-card"
          >
            <TrainFront className="w-7 h-7 text-neon-blue shrink-0" aria-hidden="true" />
            <span className="flex-1 min-w-0">
              <span className="block text-base font-black">Skrim Rail</span>
              <span className="block text-xs font-bold text-white/70 leading-tight">Where's your train? Live from riders on board</span>
            </span>
            <ChevronRight className="w-5 h-5 shrink-0" />
          </button>
        )}

        {/* CARD 3: POPULAR WORLDS LIST (1x2) - ASYMMETRICAL COLUMN */}
        <div
          className="col-span-1 row-span-2 rounded-3xl bg-neutral-900/60 border border-white/5 hover:border-neon-purple/30 p-3.5 flex flex-col gap-3 shadow-[0_0_20px_rgba(0,0,0,0.4)] relative overflow-hidden min-h-[250px]"
          id="popular-worlds-card"
        >
          <div className="absolute -bottom-8 -left-8 w-20 h-20 bg-neon-blue/5 rounded-full blur-2xl pointer-events-none" />

          {/* Header */}
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-neon-blue" />
              <h3 className="text-white font-bold text-xs uppercase tracking-wider">
                Hot Worlds
              </h3>
            </div>
            <button type="button" onClick={() => navigate("/worlds")} className="self-start min-h-8 text-left text-white/60 text-xs hover:text-neon-blue hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue rounded">Top community hubs</button>
          </div>

          {/* Worlds list */}
          <div className="flex flex-col gap-2.5 flex-1 justify-center">
            {popularWorlds.map((world, idx) => (
              <button type="button"
                key={world.id}
                onClick={() => navigate(`/world/${world.id}`)}
                aria-label={`Open ${world.name}, ${world.members || 0} members`}
                className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:shadow-[0_0_14px_rgba(0,240,255,0.45)] flex items-center gap-2 p-2 rounded-xl bg-white/5 border border-white/5 hover:border-neon-blue/20 hover:bg-white/10 cursor-pointer transition-all group/worldItem"
              >
                {/* World Initials Sphere */}
                <div className="w-7 h-7 rounded-lg flex items-center justify-center text-white font-black text-xs border border-white/10 bg-gradient-to-br from-neon-purple/30 to-transparent shrink-0">
                  {world.initials || world.name?.slice(0, 2)}
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="text-white font-bold text-xs truncate leading-tight group-hover/worldItem:text-neon-blue transition-colors">
                    {world.name}
                  </span>
                  <span className="text-white/40 text-xs truncate mt-0.5">
                    {formatCount(world.members || 0)} members
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Call to action */}
          <button
            onClick={() => navigate("/worlds")}
            className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white text-xs font-bold uppercase tracking-widest transition-all mt-auto flex items-center justify-center gap-1"
          >
            Explore All <ChevronRight className="w-3 h-3" />
          </button>
        </div>

        {(loadingCreators || asyncCreators.length > 0) && (<>
        {/* CARD 4: TOP CREATOR SPOTLIGHT (1x1) */}
        {loadingCreators ? (
          <div className="col-span-1 aspect-square rounded-3xl bg-neutral-900/60 border border-white/5 p-3.5 flex flex-col justify-between overflow-hidden relative">
            <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/5 to-transparent" />
            <div className="w-12 h-3 bg-white/10 rounded" />
            <div className="flex flex-col items-center gap-2 py-1">
              <div className="w-10 h-10 rounded-full bg-white/10" />
              <div className="w-16 h-2.5 bg-white/10 rounded" />
              <div className="w-10 h-2 bg-white/10 rounded" />
            </div>
            <div className="w-12 h-2 mx-auto bg-white/10 rounded" />
          </div>
        ) : (
          <motion.div
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); navigate(`/profile/${asyncCreators[0].username}`); } }}
            whileHover={{ scale: 1.02 }}
            onClick={() => navigate(`/profile/${asyncCreators[0].username}`)}
            className="col-span-1 aspect-square rounded-3xl bg-neutral-900/60 border border-white/5 hover:border-neon-blue/30 p-3.5 flex flex-col justify-between shadow-[0_0_20px_rgba(0,0,0,0.4)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:shadow-[0_0_16px_rgba(0,240,255,0.5)] relative overflow-hidden"
            id="creator-spotlight-card"
          >
            {/* Neon Ring Background Glow */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(176,38,255,0.08)_0%,_transparent_70%)]" />

            <div className="flex items-center justify-between">
              <span className="text-xs font-black tracking-wider text-neon-blue bg-neon-blue/10 px-2 py-0.5 rounded-full uppercase">
                Spotlight
              </span>
              <Trophy className="w-3.5 h-3.5 text-yellow-500" />
            </div>

            <div className="flex flex-col items-center text-center py-1">
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-neon-purple to-neon-blue animate-spin blur-[2px] opacity-70" />
                <img
                  src={asyncCreators[0].avatar}
                  alt="Top Creator"
                  className="w-10 h-10 rounded-full border-2 border-skrim-bg relative z-10 object-cover"
                />
              </div>
              <span className="text-white font-bold text-xs mt-1.5 truncate max-w-full">
                {asyncCreators[0].displayName}
              </span>
              <span className="text-white/40 text-xs">@{asyncCreators[0].username}</span>
            </div>

            <div className="text-center text-xs font-bold text-neon-blue tracking-wider uppercase">
              {asyncCreators[0].followers >= 1000 ? `${(asyncCreators[0].followers / 1000).toFixed(1)}K` : asyncCreators[0].followers} {asyncCreators[0].followers === 1 ? 'Fan' : 'Fans'}
            </div>
          </motion.div>
        )}

        </>)}

        {vibesLoading && <ShimmerCard className="col-span-1 aspect-square" />}
        {featuredVibe && (<>
        {/* CARD 5: SECONDARY HOT VIBE (1x1) */}
        <motion.div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); navigate(`/vibes?id=${secondaryVibe?.id}`); } }}
          whileHover={{ scale: 1.02 }}
          onClick={() => navigate(`/vibes?id=${secondaryVibe?.id}`)}
          className="col-span-1 aspect-square rounded-3xl bg-neutral-900/60 border border-white/5 hover:border-neon-blue/30 overflow-hidden relative shadow-[0_0_20px_rgba(0,0,0,0.4)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:shadow-[0_0_16px_rgba(0,240,255,0.5)]"
          id="secondary-vibe-card"
        >
          {secondaryVibe ? (
            <>
              <VibeCover vibe={secondaryVibe} className="opacity-60 hover:scale-105 transition-transform duration-500" />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
              {/* Badge */}
              <div className="absolute top-2.5 left-2.5">
                <span className="text-xs font-bold text-pink-400 bg-pink-500/10 border border-pink-500/20 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                  {vibeReactionTotal(secondaryVibe) > 0 ? '🔥 Trending' : '✨ New'}
                </span>
              </div>
              {/* Stats & User bottom overlay */}
              <div className="absolute bottom-2.5 left-2.5 right-2.5 flex flex-col">
                <span className="text-white font-black text-xs truncate">
                  {secondaryVibe.handle || secondaryVibe.user}
                </span>
                <span className="text-white/60 text-xs truncate leading-tight">
                  ⚡ {formatCount(vibeReactionTotal(secondaryVibe))} {vibeReactionTotal(secondaryVibe) === 1 ? 'reaction' : 'reactions'}
                </span>
              </div>
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white/20">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
          )}
        </motion.div>
        </>)}

        {(loadingCreators || asyncCreators.length > 1) && (<>
        {/* CARD 6: RISING CREATORS ROW (2x1) */}
        <div
          className="col-span-2 rounded-3xl bg-neutral-900/60 border border-white/5 p-4 flex flex-col gap-3 shadow-[0_0_20px_rgba(0,0,0,0.4)]"
          id="rising-creators-card"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Rocket className="w-4 h-4 text-neon-blue" />
              <h3 className="text-white font-bold text-xs uppercase tracking-wider">
                Rising Creators
              </h3>
            </div>
            <button
              onClick={() => navigate("/connect")}
              className="text-neon-blue text-xs font-bold flex items-center gap-0.5 hover:underline"
            >
              Connect <ChevronRight className="w-2.5 h-2.5" />
            </button>
          </div>

          {/* Horizontal scroll of users */}
          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-1">
            {loadingCreators ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex flex-col items-center text-center bg-white/5 border border-white/5 rounded-2xl p-2.5 shrink-0 w-24 relative overflow-hidden">
                  <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/5 to-transparent" />
                  <div className="w-10 h-10 rounded-full bg-white/10" />
                  <div className="w-12 h-2 bg-white/10 rounded mt-2" />
                  <div className="w-8 h-1.5 bg-white/10 rounded mt-1" />
                  <div className="w-16 h-4 bg-white/10 rounded mt-2" />
                </div>
              ))
            ) : (
              asyncCreators.slice(1).map((creator) => {
                const username = getCleanUsername(creator.handle);
                const followState = followToggleState[(creator as any).userId];
                const isUserFollowing = followState === true;
                const isRequested = followState === 'requested';

                return (
                  <div
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); navigate(`/profile/${username}`); } }}
                    key={creator.id}
                    onClick={() => navigate(`/profile/${username}`)}
                    className="flex flex-col items-center text-center bg-white/5 hover:bg-white/10 border border-white/5 rounded-2xl p-2.5 shrink-0 w-24 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:shadow-[0_0_16px_rgba(0,240,255,0.5)] transition-all relative group"
                  >
                    <div className="relative">
                      {/* Glowing ring */}
                      <div
                        className={`absolute -inset-1 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue opacity-0 group-hover:opacity-60 blur-[1px] transition-opacity`}
                      />
                      <img
                        src={creator.avatar}
                        alt={creator.name}
                        className="w-10 h-10 rounded-full border border-neutral-800 object-cover bg-neutral-900 relative z-10"
                      />
                    </div>

                    <span className="text-white text-xs font-bold mt-2 truncate w-full">
                      {creator.displayName}
                    </span>
                    <span className="text-white/40 text-xs truncate w-full">
                      {creator.handle}
                    </span>

                    {/* Follow button */}
                    <button
                      onClick={(e) => handleFollowClick(e, (creator as any).userId, creator.displayName)}
                      aria-label={isUserFollowing ? `Unfollow ${creator.displayName}` : isRequested ? `Follow request sent to ${creator.displayName}` : `Follow ${creator.displayName}`}
                      className={`mt-2 w-full min-h-11 py-1 rounded-full text-xs font-black transition-all flex items-center justify-center gap-0.5 ${
                        isUserFollowing || isRequested
                          ? "bg-white/10 text-white/50 border border-white/10"
                          : "bg-neon-blue hover:bg-neon-blue/90 text-black shadow-[0_0_8px_rgba(0,240,255,0.3)]"
                      }`}
                    >
                      {isRequested ? (
                        <span>Requested</span>
                      ) : isUserFollowing ? (
                        <>
                          <UserCheck className="w-3 h-3" />
                          <span>Following</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3 h-3" />
                          <span>Follow</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>
          {justFollowed && <LatestVibesRow userId={justFollowed.userId} name={justFollowed.name} />}
        </div>

        </>)}

        {/* CARD 7: SURPRISE ME DICE ACTION (1x1) */}
        <motion.div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); handleRollDice(); } }}
          whileHover={{ scale: 1.02 }}
          onClick={handleRollDice}
          className="col-span-1 aspect-square rounded-3xl bg-gradient-to-br from-neon-purple/20 to-neutral-900/60 border border-neon-purple/30 p-4 flex flex-col justify-between shadow-[0_0_20px_rgba(176,38,255,0.15)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:shadow-[0_0_16px_rgba(0,240,255,0.5)] relative overflow-hidden group"
          id="surprise-dice-card"
        >
          {/* Animated colorful backing */}
          <div className="absolute inset-0 bg-gradient-to-br from-neon-purple/20 via-transparent to-pink-500/10 opacity-60 group-hover:opacity-100 transition-opacity" />

          <div className="flex items-center justify-between relative z-10">
            <span className="text-xs font-black text-neon-purple tracking-wider uppercase bg-neon-purple/10 px-2 py-0.5 rounded-full">
              Surprise
            </span>
            <Sparkles className="w-3.5 h-3.5 text-neon-purple animate-pulse" />
          </div>

          <div className="flex flex-col items-center justify-center py-2 relative z-10">
            <motion.div
              animate={isRolling ? { rotate: [0, 180, 360], scale: [1, 1.2, 1] } : {}}
              transition={{ duration: 0.6, ease: "easeInOut" }}
              className="text-4xl filter drop-shadow-[0_0_12px_rgba(176,38,255,0.5)]"
            >
              🎲
            </motion.div>
          </div>

          <div className="text-center relative z-10 flex flex-col">
            <span className="text-white font-black text-xs tracking-wide uppercase">
              ROLL DICE
            </span>
            <span className="text-white/40 text-xs leading-none mt-0.5">
              Random Vibe Roll
            </span>
          </div>
        </motion.div>

        {/* CARD 8: QUICK LANGUAGE ROOM ENTER (1x1) */}
        <motion.div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onOpenRoom(myRoom); } }}
          whileHover={{ scale: 1.02 }}
          onClick={() => onOpenRoom(myRoom)}
          className="col-span-1 aspect-square rounded-3xl bg-neutral-900/60 border border-white/5 hover:border-neon-blue/30 p-4 flex flex-col justify-between shadow-[0_0_20px_rgba(0,0,0,0.4)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:shadow-[0_0_16px_rgba(0,240,255,0.5)] relative overflow-hidden"
          id="quick-language-card"
        >
          {/* Subtle Ambient Glow */}
          <div className="absolute -bottom-10 -right-10 w-20 h-20 bg-neon-blue/5 rounded-full blur-xl" />

          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-neon-blue tracking-wider uppercase bg-neon-blue/10 px-2 py-0.5 rounded-full">
              Your Room
            </span>
            <Globe className="w-3.5 h-3.5 text-neon-blue animate-spin-slow" />
          </div>

          <div className="flex flex-col items-center py-1">
            <span className="text-2xl">{myRoom.flag}</span>
            <span className="text-white font-black text-xs mt-1.5">{myRoom.name} Room</span>
            <span className="text-white/40 text-xs mt-0.5">{myRoom.nativeName}</span>
          </div>

          <div className="text-center text-xs text-neon-blue font-black uppercase tracking-wider flex items-center justify-center gap-0.5 group">
            <span>Enter Now</span>
            <ChevronRight className="w-2.5 h-2.5 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </motion.div>

      </div>
    </div>
  );
}
