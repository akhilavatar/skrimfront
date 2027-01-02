import { formatClock } from '../lib/timeFormat';
import { COLORS } from '../constants/colors';
import React, { useEffect, useState, useRef } from 'react';
import { X, Zap, Crown, Flame, Target, AlertTriangle, Coins, Home, Compass, PlaySquare, MessageCircle, User, Users, Bell, Lock, Settings, LogOut, Orbit, CalendarHeart, Shield, Store, TrainFront } from 'lucide-react';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { useAchievements } from '../lib/mock/achievementEngine';
import { useUserStats, useDailyMissionsReal, claimDailyMission } from '../hooks/useUserStats';
import { MISSION_LABELS, BadgeKey } from '../lib/userStatsApi';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { BADGE_DEFINITIONS } from '../lib/mock/mockBadges';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useAuthStore } from '../store/authStore';
import { useIsOnline } from '../hooks/useOnlineStatus';
import { MissionClaimReward } from './MissionClaimReward';
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';
import { OmIcon } from './jyotish/OmIcon';
import { railEntryShown } from '../lib/rail/entry';
import { PointsEarnList } from './PointsEarnList';
import { shouldShowNew, useNewBadgesSeen } from '../lib/newBadges';

function SidebarNavItem({ icon: Icon, label, path, badge, isVeil = false, chip: chipProp, newBadge, seenBadges = [], delay = 0 }: any) {
  const { pathname } = useLocation();
  // NEW shows until this person opens the section, at most 30 days (src/lib/newBadges.ts).
  const chip = chipProp ?? (newBadge && shouldShowNew(newBadge, seenBadges) ? 'NEW' : undefined);
  const isActive = pathname === path;
  
  if (isVeil) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay }}>
        <Link to={path} title="Veil — Encrypted" className={`flex items-center justify-between px-3 h-[44px] rounded-xl transition-all duration-200 cursor-pointer group ${isActive ? 'bg-veil-green/10 border-l-[3px] border-veil-green' : 'bg-[rgba(0,255,100,0.03)] hover:bg-veil-green/10 hover:border-l-[2px] hover:border-veil-green/50 border-l-[0px] border-transparent'}`}>
          <div className="flex items-center gap-3">
            <Lock className={`w-5 h-5 transition-all duration-500 group-hover:rotate-12 ${isActive ? 'text-veil-green drop-shadow-[0_0_6px_var(--color-veil-green)]' : 'text-green-500/80 group-hover:text-veil-green'}`} />
            <span className={`text-[14px] ${isActive ? 'text-white font-bold' : 'text-white group-hover:text-white'}`}>{label}</span>
          </div>
          {chip && (
            <div className="bg-veil-green px-1.5 py-0.5 rounded text-xs font-black text-black">
              {chip}
            </div>
          )}
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay }}>
      <Link to={path} className={`flex items-center justify-between px-3 h-[44px] rounded-xl transition-all duration-200 cursor-pointer group ${isActive ? 'bg-neon-purple/15 border-l-[3px] border-neon-purple' : 'hover:bg-neon-purple/[0.08] hover:border-l-[2px] hover:border-neon-purple/50 border-l-[0px] border-transparent'}`}>
         <div className="flex items-center gap-3">
           <Icon className={`w-5 h-5 transition-colors ${isActive ? 'text-neon-purple drop-shadow-[0_0_6px_var(--color-neon-purple)]' : 'text-[#666] group-hover:text-white'}`} />
           <span className={`text-[14px] ${isActive ? 'text-white font-bold' : 'text-[#888] group-hover:text-white'}`}>{label}</span>
         </div>
         {badge && (
           <div className="bg-neon-purple px-1.5 py-0.5 rounded-full text-xs font-bold text-white min-w-[20px] text-center animate-[pulse_3s_infinite]">
             {badge}
           </div>
         )}
         {chip && (
            <div className="bg-neon-purple-text px-1.5 py-0.5 rounded text-xs font-black text-black uppercase flex items-center justify-center">
              {chip}
            </div>
         )}
      </Link>
    </motion.div>
  );
}

/** Most-prestigious-first priority among the real backend's 5 badge keys — used to pick which one to show as the identity strip's single "top badge" label. */
const BADGE_PRIORITY: BadgeKey[] = ['blaze_creator', 'flame_creator', 'week_warrior', 'loved', '10k_squad'];
function pickTopBadge(badges: BadgeKey[]): BadgeKey | null {
  return BADGE_PRIORITY.find(b => badges.includes(b)) || null;
}

export function DashboardSidebar() {
  const currentUser = useCurrentUser();
  const seenBadges = useNewBadgesSeen(currentUser?.id);
  const { stats: realStats } = useUserStats();
  const achievements = useAchievements();
  const { missions } = useDailyMissionsReal();
  const navigate = useNavigate();
  const isCurrentUserOnline = useIsOnline(currentUser?.username);

  // Live Signal (signal) badge count
  const [signalUnread, setSignalUnread] = useState<number>(() => {
    const stored = localStorage.getItem('skrimchat_signal_unread');
    return stored ? parseInt(stored, 10) || 0 : 0; // real count arrives from SignalScreen / the badge event
  });
  useEffect(() => {
    let t: NodeJS.Timeout;
    const handler = (e: any) => {
      t = setTimeout(() => setSignalUnread(e.detail || 0), 0);
    };
    window.addEventListener('skrimchat_signal_badge', handler);
    return () => {
      window.removeEventListener('skrimchat_signal_badge', handler);
      clearTimeout(t);
    };
  }, []);

  // Stats — real (userStatsApi.ts's GET /user-stats/me), no longer local mock.
  const pulseScore = realStats?.pulseScore ?? 0;
  const blazeRun = realStats?.blazeRunDays ?? 0;
  const rank = String(realStats?.rank ?? '—');
  // TRM-B18: no rank until there is some Pulse, and never "#—".
  const rankLabel = realStats && pulseScore > 0 && realStats.rank ? `#${realStats.rank}` : '—';

  // Mission Calculation — real (userStatsApi.ts's GET /daily-missions); a
  // mission is only "complete" here once actually claimed, matching the
  // real completed-vs-claimed distinction the server enforces (see
  // MissionsSheet below for the actual claim action).
  const totalMissions = missions.length;
  // The counter shows missions you've FINISHED (claimed or not); the
  // message says how many rewards are waiting. (It used to count only
  // claimed ones, so "Mission complete — tap to claim!" sat next to 0/4.)
  const completedMissions = missions.filter(m => m.completed || m.claimed).length;
  const claimedMissions = missions.filter(m => m.claimed).length;
  const readyToClaim = missions.filter(m => m.completed && !m.claimed).length;
  const missionProgress = totalMissions > 0 ? (completedMissions / totalMissions) * 100 : 0;

  let missionText = "Start your missions!";
  if (claimedMissions === totalMissions && totalMissions > 0) missionText = "ALL MISSIONS CLAIMED!";
  else if (readyToClaim > 0) missionText = readyToClaim === 1 ? "1 reward ready — tap to claim!" : `${readyToClaim} rewards ready — tap to claim!`;
  else if (completedMissions === totalMissions - 1) missionText = "SO CLOSE! 1 mission left!";
  else if (completedMissions > 0) missionText = completedMissions >= totalMissions / 2 ? "Halfway there! You got this!" : "Great start! Keep going!";

  // Challenge calculation
  // The "7-Day Challenge" (made-up tasks and rewards kept on the phone) was removed.
  const activeChallenge: any = null;
  let challengeDay = 1;
  let challengeText = "";
  let challengeProgress = 0;
  if (activeChallenge) {
    const start = activeChallenge.startDate;
    const now = Date.now();
    const diffDays = Math.floor((now - start) / (1000 * 60 * 60 * 24)) + 1;
    challengeDay = Math.min(Math.max(diffDays, 1), 7);
    challengeProgress = (challengeDay / 7) * 100;
    
    if (challengeDay === 1) challengeText = "Challenge started!";
    else if (challengeDay === 7) challengeText = "FINAL DAY! Finish strong!";
    else if (challengeDay === 6) challengeText = "Almost there! 1 day left!";
    else if (challengeDay >= 3) challengeText = "Halfway! Don't stop now!";
    else challengeText = "Keep up the momentum!";
  }

  // Real (userStatsApi.ts's isAtRisk — computed server-side purely from
  // blaze_run_last_active_date vs. today/yesterday), no longer a coin flip.
  const blazeWarning = !!realStats?.isAtRisk;

  const fireConfetti = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (rect.left + rect.width / 2) / window.innerWidth;
    const y = (rect.top + rect.height / 2) / window.innerHeight;
    confetti({
      particleCount: 40,
      spread: 60,
      origin: { x, y },
      colors: [COLORS.primary.neonPurple, COLORS.primary.neonBlue, COLORS.gold]
    });
  };

  // Real (userStatsApi.ts's badges array), no longer the local ~20-badge mock roster.
  const topBadgeKey = currentUser ? pickTopBadge(realStats?.badges ?? []) : null;
  // Only a real, earned badge is shown — no default "CREATOR" label.
  const badgeName = topBadgeKey ? BADGE_DEFINITIONS[topBadgeKey]?.name || null : null;

  // Avatar frame — from your REAL creator badges (server), not a phone-only reward.
  const realBadgeList = realStats?.badges ?? [];
  let frameClasses = "";
  if (realBadgeList.includes('blaze_creator')) frameClasses = "p-[2px] bg-gradient-to-tr from-neon-purple to-neon-blue shadow-[0_0_10px_var(--color-neon-purple)]";
  else if (realBadgeList.includes('flame_creator')) frameClasses = "p-[2px] bg-gradient-to-tr from-orange-500 to-red-500 shadow-[0_0_8px_rgba(249,115,22,0.5)]";

  return (
    <div className="flex flex-col flex-1 h-full px-4 py-4 relative z-50 overflow-hidden">
       
       {/* SECTION 1: LOGO. Tapping it goes home (Pulse), like most apps. */}
       <button
         type="button"
         onClick={() => navigate('/')}
         aria-label="SkrimChat home"
         className="flex flex-col items-start pb-4 hover:bg-white/5 transition rounded-xl p-2 cursor-pointer active:scale-95 text-left"
       >
          <div className="flex items-center gap-2">
             <Zap className="w-6 h-6 text-neon-purple animate-pulse" style={{ filter: `drop-shadow(0 0 6px ${COLORS.primary.neonPurple})` }} />
             <span className="block text-xl font-black tracking-tight italic" style={{ background: `linear-gradient(90deg, ${COLORS.text.primary} 0%, ${COLORS.primary.neonPurple} 60%, #7C3AED 100%)`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', filter: 'drop-shadow(0 0 10px rgba(176,38,255,0.5))' }}>SkrimChat</span>
          </div>
          <span className="block text-[9.5px] text-white font-black uppercase mt-1 whitespace-nowrap" style={{ letterSpacing: '0.08em' }}>Create. Connect. Converse.</span>
       </button>
       <div className="h-[1px] w-full bg-white/5 mt-1 mb-3" />

       {/* SECTION 2: USER IDENTITY STRIP */}
       <div role="button" tabIndex={0} 
         onClick={() => navigate('/identity')}
         className="flex items-center gap-3 p-2 hover:bg-white/5 rounded-xl cursor-pointer transition active:scale-95 group mb-1"
       >
          <div className="relative">
             <div className={`w-9 h-9 rounded-full ${frameClasses}`}>
                <img src={currentUser?.avatar || DEFAULT_AVATAR || null} alt="avatar" className="w-full h-full object-cover rounded-full border border-skrim-surface" />
             </div>
             {isCurrentUserOnline && <div className="absolute bottom-0 right-0 w-[10px] h-[10px] bg-veil-green rounded-full border-[2px] border-skrim-bg z-10" />}
          </div>
          <div className="flex-1 min-w-0">
             <p className="text-[13px] font-bold text-white truncate group-hover:text-neon-purple transition-colors">{currentUser?.fullName || currentUser?.displayName || currentUser?.username?.replace('@', '') || 'No Name'}</p>
             {badgeName && <p className="text-[9px] font-black tracking-wider text-orange-400 truncate flex items-center gap-1"><Flame className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />{badgeName}</p>}
             <p className="text-[10px] text-gray-500 truncate">{currentUser?.username?.startsWith('@') ? currentUser?.username : `@${currentUser?.username}`}</p>
          </div>
       </div>
       <div className="h-[1px] w-full bg-white/5 mt-2 mb-3" />

       {/* SECTION 3: LIVE STATS ROW */}
       <div className="flex gap-2 mb-1 justify-between">
          {/* Pulse */}
          <div role="button" tabIndex={0} className="flex-1 bg-white/5 backdrop-blur-md rounded-xl p-2 flex flex-col items-center justify-center border border-white/5 hover:bg-white/10 cursor-pointer active:scale-95 transition group" onClick={() => window.dispatchEvent(new CustomEvent('skrimchat_show_stat', { detail: 'pulse' }))}>
             <div className="flex items-center gap-1 mb-0.5">
                <Zap className="w-3.5 h-3.5 text-neon-purple group-hover:scale-110 transition-transform" />
                <span className="text-[13px] font-black text-white">{realStats ? pulseScore.toLocaleString() : '—'}</span>
             </div>
             <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">Pulse</span>
          </div>

          {/* Rank */}
          <div role="button" tabIndex={0} className="flex-1 bg-white/5 backdrop-blur-md rounded-xl p-2 flex flex-col items-center justify-center border border-white/5 hover:bg-white/10 cursor-pointer active:scale-95 transition group" onClick={() => window.dispatchEvent(new CustomEvent('skrimchat_show_stat', { detail: 'rank' }))}>
             <div className="flex items-center gap-1 mb-0.5">
                <Crown className={`w-3.5 h-3.5 group-hover:scale-110 transition-transform ${parseInt(rank) <= 10 ? 'text-gold' : parseInt(rank) <= 100 ? 'text-neon-blue' : 'text-gray-400'}`} />
                <span className="text-[13px] font-black text-white">{rankLabel}</span>
             </div>
             <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">Rank</span>
          </div>

          {/* Blaze Run */}
          <div role="button" tabIndex={0} className={`flex-1 backdrop-blur-md rounded-xl p-2 flex flex-col items-center justify-center border hover:bg-white/10 cursor-pointer active:scale-95 transition group ${blazeWarning ? 'bg-red-500/10 border-red-500/30' : 'bg-white/5 border-white/5'}`} onClick={() => window.dispatchEvent(new CustomEvent('skrimchat_show_stat', { detail: 'blaze' }))}>
             <div className="flex items-center gap-1 mb-0.5 relative">
                <Flame className={`w-3.5 h-3.5 group-hover:scale-110 transition-transform ${blazeWarning ? 'text-red-500 animate-pulse' : 'text-[#FF6B00]'}`} />
                <span className={`text-[13px] font-black text-white ${blazeWarning ? 'text-red-400 animate-pulse' : ''}`}>{realStats ? `${blazeRun}d` : '—'}</span>
             </div>
             <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider whitespace-nowrap">
                {blazeWarning ? <span className="inline-flex items-center gap-0.5"><AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />At Risk</span> : 'Blaze Run'}
             </span>
          </div>
       </div>
       <div className="h-[1px] w-full bg-white/5 mt-3 mb-3" />

       {/* SECTION 4: DAILY MISSIONS STRIP */}
       <div role="button" tabIndex={0} className="bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl p-3 cursor-pointer transition active:scale-95 mb-1" onClick={(e) => {
         if (completedMissions === totalMissions) fireConfetti(e);
         window.dispatchEvent(new CustomEvent('skrimchat_show_missions'));
       }}>
          <div className="flex justify-between items-end mb-1">
             <div className="flex items-center gap-1">
                <Target className="w-3.5 h-3.5 text-yellow-400" />
                <span className="text-[10px] font-black uppercase text-white tracking-widest">Daily Missions</span>
             </div>
             <span className="text-[10px] font-bold text-gray-400">{totalMissions > 0 ? `${completedMissions}/${totalMissions}` : '—'}</span>
          </div>
          
          <div className="h-1.5 w-full bg-black/50 rounded-full mt-2 overflow-hidden border border-white/5 relative">
             <motion.div 
               initial={{ width: 0 }}
               animate={{ width: `${missionProgress}%` }}
               transition={{ duration: 0.5, ease: "easeOut" }}
               className={`absolute top-0 left-0 h-full ${completedMissions === totalMissions ? 'bg-gradient-to-r from-yellow-400 to-yellow-200' : 'bg-gradient-to-r from-neon-purple to-neon-blue'}`}
             />
          </div>
          <p className="text-[9px] text-gray-400 font-bold mt-1.5 truncate">{missionText}</p>
       </div>

       {/* SECTION 5: CHALLENGES STRIP */}
       {activeChallenge && (
         <>
           <div className="h-[1px] w-full bg-white/5 mt-2 mb-3" />
           <div role="button" tabIndex={0} className="bg-gradient-to-br from-[#1A0B2E] to-[#140024] hover:brightness-110 border border-neon-purple/30 rounded-xl p-3 cursor-pointer transition active:scale-95 shadow-[0_0_15px_rgba(176,38,255,0.1)] mb-1" onClick={() => window.dispatchEvent(new CustomEvent('skrimchat_show_challenge'))}>
              <div className="flex justify-between items-end mb-1">
                 <div className="flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-neon-blue" />
                    <span className="text-[10px] font-black uppercase text-white tracking-widest">{activeChallenge.badgeId.split('_')[0]} WEEK</span>
                 </div>
                 <span className="text-[10px] font-bold text-neon-blue">Day {challengeDay}/7</span>
              </div>
              
              <div className="h-1.5 w-full bg-black/50 rounded-full mt-2 overflow-hidden border border-white/10 relative">
                 <motion.div 
                   initial={{ width: 0 }}
                   animate={{ width: `${challengeProgress}%` }}
                   transition={{ duration: 0.5, ease: "easeOut" }}
                   className="absolute top-0 left-0 h-full bg-gradient-to-r from-neon-pink to-neon-blue"
                 />
              </div>
              <p className="text-[9px] text-neon-blue/80 font-bold mt-1.5 truncate">{challengeText}</p>
           </div>
         </>
       )}

       {/* ═══ MAIN NAVIGATION ══════════ */}
       <div className="mt-3 overflow-y-auto no-scrollbar pb-6 flex-1 flex flex-col">
         <div className="flex flex-col gap-[4px]">
           <SidebarNavItem icon={Home} label="Pulse" path="/" delay={0.05} />
           <SidebarNavItem icon={Compass} label="Discover" path="/discover" delay={0.1} />
           <SidebarNavItem icon={Orbit} label="Orbit" path="/orbit" newBadge="orbit" seenBadges={seenBadges} delay={0.12} />
           <SidebarNavItem icon={PlaySquare} label="Vibes" path="/vibes" newBadge="vibes" seenBadges={seenBadges} delay={0.15} />
           <SidebarNavItem icon={MessageCircle} label="Connect" path="/connect" delay={0.2} />
           <SidebarNavItem icon={User} label="Identity" path="/identity" delay={0.25} />
           <SidebarNavItem icon={Users} label="Worlds" path="/worlds" delay={0.3} />
           <SidebarNavItem icon={Store} label="Vyapora" path="/vyapora" newBadge="vyapora" seenBadges={seenBadges} delay={0.32} />
           <SidebarNavItem icon={OmIcon} label="Jyotish Mitra" path="/jyotish" newBadge="jyotish" seenBadges={seenBadges} delay={0.33} />
           {railEntryShown() && <SidebarNavItem icon={TrainFront} label="Skrim Rail" path="/rail" newBadge="rail" seenBadges={seenBadges} delay={0.34} />}
           
           {/* TRM-B31: higher up, so it isn't cut off on short screens. */}
           <button
             onClick={() => window.dispatchEvent(new Event('skrimchat_show_legal'))}
             className="w-full flex items-center gap-3 px-3 h-[44px] rounded-xl text-gray-400 hover:text-white hover:bg-neon-purple/[0.08] transition-all text-left text-[14px] cursor-pointer"
           >
             <Shield className="w-5 h-5 text-gray-500" />
             <span>Terms & Privacy</span>
           </button>
           <div className="pt-3 pb-1 px-3">
             <span className="text-xs uppercase text-gray-400 tracking-[1.5px]">Private</span>
           </div>
           
           <SidebarNavItem icon={Bell} label="Signal" path="/signal" badge={signalUnread > 0 ? signalUnread : undefined} delay={0.35} />
           <SidebarNavItem icon={CalendarHeart} label="Calendar" path="/calendar" newBadge="calendar" seenBadges={seenBadges} delay={0.37} />
           <SidebarNavItem icon={Lock} label="Veil" path="/veil" isVeil={true} chip="E2E" delay={0.4} />
            
         </div>
       </div>
    </div>
  );
}

// Medium round 10 (IDN-B21): missions reset at midnight India time for
// everyone; say so, with the time it happens where this phone is.
function missionsResetLabel(): string {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const istNow = Date.now() + IST_OFFSET_MS;
  const nextReset = new Date(Math.floor(istNow / DAY_MS) * DAY_MS + DAY_MS - IST_OFFSET_MS);
  const local = formatClock(nextReset);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta') return 'Resets at midnight';
  return `Resets at midnight India time (${local} your time)`;
}

// Medium round 4 (PUL-B02): until the real numbers arrive (or when they
// can't be loaded) the strip shows "—", not zeros that look real.
export function MobileStatsDashboard() {
  const { stats: realStats } = useUserStats();
  const { missions } = useDailyMissionsReal();
  const pulseScore = realStats?.pulseScore ?? 0;
  const blazeRun = realStats?.blazeRunDays ?? 0;
  const rank = String(realStats?.rank ?? '—');
  // TRM-B18: no rank until there is some Pulse, and never "#—".
  const rankLabel = realStats && pulseScore > 0 && realStats.rank ? `#${realStats.rank}` : '—';

  const totalMissions = missions.length;
  const completedMissions = missions.filter(m => m.completed || m.claimed).length;
  const missionProgress = totalMissions > 0 ? (completedMissions / totalMissions) * 100 : 0;

  // Signal on phones: a bell with the real unread count (Signal has no
  // bottom tab, so this is how you open it on a phone).
  const navigateTo = useNavigate();
  const [signalUnread, setSignalUnread] = useState<number>(() => parseInt(localStorage.getItem('skrimchat_signal_unread') || '0', 10) || 0);
  useEffect(() => {
    const h = (e: any) => setSignalUnread(Number(e.detail) || 0);
    window.addEventListener('skrimchat_signal_badge', h);
    return () => window.removeEventListener('skrimchat_signal_badge', h);
  }, []);

  return (
    <div className="w-full bg-[#0D0D0D] border-b border-neon-purple/20 px-3 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar z-50 shrink-0">
      <button
        onClick={() => navigateTo('/signal')}
        aria-label={signalUnread > 0 ? `Signal, ${signalUnread} unread` : 'Signal'}
        className="relative bg-white/5 border border-white/10 rounded-lg px-3 min-h-11 flex items-center whitespace-nowrap active:scale-95 transition shrink-0"
      >
        <Bell className="w-4 h-4 text-white/80" />
        {signalUnread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-neon-purple text-white text-xs font-bold flex items-center justify-center">
            {signalUnread > 99 ? '99+' : signalUnread}
          </span>
        )}
      </button>
      
      {/* Pulse */}
      <button type="button" aria-label="Pulse Score" className="bg-white/5 border border-white/10 rounded-lg px-3 min-h-11 flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition shrink-0" onClick={() => window.dispatchEvent(new CustomEvent('skrimchat_show_stat', { detail: 'pulse' }))}>
         <Zap className="w-4 h-4 text-neon-purple" />
         <span className="text-xs font-black text-white">{!realStats ? '—' : pulseScore >= 1000 ? (pulseScore/1000).toFixed(1) + 'K' : pulseScore}</span>
      </button>

      {/* Rank */}
      <button type="button" aria-label="Your rank" className="bg-white/5 border border-white/10 rounded-lg px-3 min-h-11 flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition shrink-0" onClick={() => window.dispatchEvent(new CustomEvent('skrimchat_show_stat', { detail: 'rank' }))}>
         <Crown className={`w-4 h-4 ${parseInt(rank) <= 10 ? 'text-gold' : 'text-neon-blue'}`} />
         <span className="text-xs font-black text-white">{rankLabel}</span>
      </button>

      {/* Blaze */}
      <button type="button" aria-label="Blaze Run" className="bg-white/5 border border-white/10 rounded-lg px-3 min-h-11 flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition shrink-0" onClick={() => window.dispatchEvent(new CustomEvent('skrimchat_show_stat', { detail: 'blaze' }))}>
         <Flame className="w-4 h-4 text-[#FF6B00]" />
         <span className="text-xs font-black text-white">{realStats ? `${blazeRun}d` : '—'}</span>
      </button>

      {/* Missions */}
      <button type="button" aria-label="Today's missions" className="bg-white/5 border border-white/10 rounded-lg px-3 min-h-11 flex items-center gap-2 whitespace-nowrap active:scale-95 transition shrink-0" onClick={() => window.dispatchEvent(new CustomEvent('skrimchat_show_missions'))}>
         <div className="flex items-center gap-1">
            <span className="text-xs font-black text-white">{totalMissions > 0 ? `${completedMissions}/${totalMissions}` : '—'}</span>
         </div>
         <div className="h-1 w-12 bg-black/50 rounded-full overflow-hidden">
             <div className="h-full bg-gradient-to-r from-neon-purple to-neon-blue" style={{ width: `${missionProgress}%` }} />
         </div>
      </button>

    </div>
  );
}

// Global Sheets to inject in AppContent or MainAppLayout
export function DashboardSheets() {
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  
  useEffect(() => {
    let t1: NodeJS.Timeout;
    let t2: NodeJS.Timeout;
    let t3: NodeJS.Timeout;
    const handleStat = (e: any) => {
      t1 = setTimeout(() => setActiveSheet(e.detail), 0);
    };
    const handleMissions = () => {
      t2 = setTimeout(() => setActiveSheet('missions'), 0);
    };
    const handleChallenge = () => {
      t3 = setTimeout(() => setActiveSheet('challenge'), 0);
    };
    
    window.addEventListener('skrimchat_show_stat', handleStat);
    window.addEventListener('skrimchat_show_missions', handleMissions);
    window.addEventListener('skrimchat_show_challenge', handleChallenge);
    
    return () => {
      window.removeEventListener('skrimchat_show_stat', handleStat);
      window.removeEventListener('skrimchat_show_missions', handleMissions);
      window.removeEventListener('skrimchat_show_challenge', handleChallenge);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  // Low round 10 (MIS-B02): Escape closes the open sheet.
  useEffect(() => {
    if (!activeSheet) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setActiveSheet(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeSheet]);

  return (
    <AnimatePresence>
      {activeSheet && (
        <div className="fixed inset-0 z-[9999] flex flex-col justify-end pointer-events-auto" role="dialog" aria-modal="true">
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setActiveSheet(null)} />
          <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} transition={{type: 'spring', bounce: 0, duration: 0.4}} className="relative z-10 w-full max-w-md mx-auto bg-skrim-surface border border-white/10 rounded-t-3xl pt-2 pb-8 px-6 max-h-[85vh] overflow-y-auto hidden-scrollbar shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
             <div className="flex items-center justify-between mb-2">
               <div className="w-11" />
               <div className="w-12 h-1.5 bg-white/20 rounded-full" />
               <button aria-label="Close" onClick={() => setActiveSheet(null)} className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition">
                 <X className="w-5 h-5" />
               </button>
             </div>
             
             {activeSheet === 'pulse' && <StatDetailSheet title="Pulse Score" icon={<Zap className="w-6 h-6 text-neon-purple" />} color={COLORS.primary.neonPurple} desc="Your overall prestige within the app based on engagement." />}
             {activeSheet === 'rank' && <StatDetailSheet title="Your Rank" icon={<Crown className="w-6 h-6 text-neon-blue" />} color={COLORS.primary.neonBlue} desc="Your place among everyone on SkrimChat by total Pulse Score (all time). #1 is the highest score." />}
             {activeSheet === 'blaze' && <StatDetailSheet title="Blaze Run" icon={<Flame className="w-6 h-6 text-[#FF6B00]" />} color="#FF6B00" desc="How many days in a row you have opened SkrimChat (India time, midnight to midnight). Miss a day and it starts again." />}
             {activeSheet === 'missions' && <MissionsSheet />}
             {activeSheet === 'challenge' && <ChallengeDetailSheet />}
             
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function StatDetailSheet({ title, icon, color, desc }: any) {
  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
         <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
            {icon}
         </div>
         <h2 className="text-2xl font-black text-white" style={{color}}>{title}</h2>
      </div>
      <p className="text-sm text-gray-400 mb-6">{desc}</p>
      <div className="bg-white/5 border border-white/10 rounded-xl p-4">
         <p className="text-xs text-gray-500 font-bold mb-2 uppercase tracking-widest">How you earn points</p>
         <div className="space-y-2 text-sm text-gray-300">
           <PointsEarnList />
         </div>
      </div>
    </div>
  );
}

function MissionsSheet() {
  const { missions, loading, error, refresh } = useDailyMissionsReal();
  const [claimingKey, setClaimingKey] = useState<string | null>(null);
  // Low round 10 (MIS-B01): a second tap before the button re-renders as
  // disabled must not send a second claim.
  const claimingRef = useRef(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [rewardCoins, setRewardCoins] = useState<number | null>(null);
  // 3D round C2: claiming the last of today's missions opens a bigger chest.
  const [rewardBig, setRewardBig] = useState(false);

  const handleClaim = async (missionKey: string) => {
    if (claimingRef.current) return;
    claimingRef.current = true;
    setClaimingKey(missionKey);
    setClaimError(null);
    const result = await claimDailyMission(missionKey).finally(() => { claimingRef.current = false; });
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
    <div>
      <div className="flex items-center gap-3 mb-6">
         <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-neon-purple to-neon-blue p-[2px]">
            <div className="w-full h-full bg-skrim-surface rounded-xl flex items-center justify-center">
               <Zap className="w-6 h-6 text-white" />
            </div>
         </div>
         <div>
            <h2 className="text-2xl font-black text-white">Today's Missions</h2>
            <p className="text-xs text-gray-300 font-bold">{missionsResetLabel()}</p>
         </div>
      </div>

      {loading && missions.length === 0 && (
         <p className="text-sm text-white/70 mb-4">Loading today's missions…</p>
      )}
      {!loading && error && missions.length === 0 && (
         <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-red-400">Couldn't load today's missions.</p>
            <button onClick={() => refresh()} className="min-h-11 px-4 rounded-full bg-white/10 text-white text-xs font-bold">Try again</button>
         </div>
      )}
      <div className="space-y-3 mb-6">
         {missions.map(m => (
           <div key={m.missionKey} className={`flex items-center justify-between p-3 rounded-xl border ${m.claimed ? 'bg-white/5 border-green-500/30' : 'bg-black/40 border-white/5'}`}>
              <div className="flex items-center gap-3">
                 <div className={`w-5 h-5 rounded-full flex items-center justify-center border-2 ${m.claimed ? 'border-green-500 bg-green-500/20' : 'border-gray-600'}`}>
                    {m.claimed && <span className="text-green-500 text-xs">✓</span>}
                 </div>
                 <div className="flex flex-col">
                   <span className={`text-sm font-semibold ${m.claimed ? 'text-gray-400 line-through' : 'text-white'}`}>{MISSION_LABELS[m.missionKey] || m.missionKey}</span>
                   {!m.claimed && <span className="text-xs text-white/60">{Math.min(m.progress, m.target)}/{m.target}</span>}
                 </div>
              </div>
              {m.completed && !m.claimed ? (
                 <button
                    onClick={() => handleClaim(m.missionKey)}
                    disabled={claimingKey !== null}
                    className="text-xs font-black text-black bg-yellow-500 hover:bg-yellow-400 px-4 min-h-11 rounded-full disabled:opacity-60 transition"
                 >
                    {claimingKey === m.missionKey ? '...' : `Claim +${m.rewardCoins}`}
                 </button>
              ) : (
                 <span className="text-xs font-black text-yellow-500 inline-flex items-center gap-1">+{m.rewardCoins} <Coins className="w-3.5 h-3.5" aria-hidden="true" /></span>
              )}
           </div>
         ))}
      </div>

      {claimError && (
         <p className="text-xs text-red-400 font-bold mb-4 text-center">{claimError}</p>
      )}

      <MissionClaimReward coins={rewardCoins} big={rewardBig} onClose={() => setRewardCoins(null)} />
    </div>
  );
}

function ChallengeDetailSheet() {
  const achievements = useAchievements();
  const ch = achievements.activeChallenges[0];
  if (!ch) return null;
  const badgeDef = BADGE_DEFINITIONS[ch.badgeId];
  const start = ch.startDate;
  const now = Date.now();
  const diffDays = Math.floor((now - start) / (1000 * 60 * 60 * 24)) + 1;
  const challengeDay = Math.min(Math.max(diffDays, 1), 7);
  const remainingDays = 7 - challengeDay;

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
         <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-neon-pink to-neon-blue p-[2px]">
            <div className="w-full h-full bg-skrim-surface rounded-xl flex items-center justify-center">
               <Flame className="w-6 h-6 text-white" />
            </div>
         </div>
         <div>
            <h2 className="text-2xl font-black text-white uppercase">{badgeDef?.name || 'Challenge'} WEEK</h2>
            <p className="text-xs text-neon-blue font-bold tracking-widest">Day {challengeDay} of 7 • {remainingDays} days remaining</p>
         </div>
      </div>
      
      <div className="space-y-3 mb-6 max-h-[40vh] overflow-y-auto no-scrollbar pr-2">
         {ch.tasks.map((t, i) => {
           // We mimic "daily" tasks by index 
           const expectedDay = i + 1;
           const isPast = challengeDay >= expectedDay;
           const status = t.done ? 'done' : isPast ? 'active' : 'locked';
           return (
             <div key={t.id} className={`flex items-center justify-between p-3 rounded-xl border ${status === 'done' ? 'bg-white/5 border-green-500/30' : status === 'active' ? 'bg-neon-blue/10 border-neon-blue/30' : 'bg-black/40 border-white/5 opacity-50'}`}>
                <div className="flex items-center gap-3">
                   <div className={`w-5 h-5 rounded-full flex items-center justify-center border-2 ${status === 'done' ? 'border-green-500 bg-green-500/20' : status === 'active' ? 'border-neon-blue' : 'border-gray-600'}`}>
                      {status === 'done' && <span className="text-green-500 text-[10px]">✓</span>}
                      {status === 'active' && <span className="w-2 h-2 bg-neon-blue rounded-full" />}
                   </div>
                   <div>
                     <span className="text-[10px] text-gray-500 font-bold uppercase block -mb-1">Day {expectedDay}</span>
                     <span className={`text-sm font-semibold ${status === 'done' ? 'text-gray-400 line-through' : 'text-white'}`}>{t.desc}</span>
                   </div>
                </div>
             </div>
           );
         })}
      </div>
      
      <div className="bg-white/5 border border-white/10 rounded-xl p-4">
         <p className="text-xs text-gray-400 font-bold mb-3 uppercase tracking-widest">Rewards Focus</p>
         <div className="flex items-center gap-3">
             {badgeDef?.id === 'flame_creator' && <div className="w-10 h-10 rounded-full border-2 border-orange-500 p-0.5 bg-gradient-to-tr from-orange-500 to-red-500" />}
             {badgeDef?.id !== 'flame_creator' && <div className="text-3xl">{badgeDef?.icon}</div>}
             <div className="flex-1">
                <p className="text-sm font-bold text-white uppercase">{badgeDef?.name || 'Exclusive'} FRAME</p>
                <p className="text-xs text-neon-blue">+ Score Bonus</p>
             </div>
         </div>
      </div>
    </div>
  );
}
