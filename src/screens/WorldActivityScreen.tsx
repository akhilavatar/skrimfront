import { COLORS } from '../constants/colors';
import React, { useState } from "react";
import { motion } from "motion/react";
import {
  ChevronLeft,
  Settings,
  Flame,
  Megaphone,
  Zap,
  Trophy,
  Diamond,
  Users,
  Calendar,
  MoreVertical,
  Check,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  useWorldSignalStore,
  WorldSignal,
} from "../store/worldSignalStore";
import { useWorldMembership, useWorlds } from "../hooks/useWorldMembership";
import * as worldsApi from "../lib/worldsApi";
import { actionToast } from "../lib/actionToast";
import { flashToast } from "../lib/flashToast";

export function WorldActivityScreen() {
  const navigate = useNavigate();
  const {
    signals,
    markAsRead,
    markAllAsRead,
    deleteSignal,
    addSignal,
    clearUnseen,
  } = useWorldSignalStore();
  const { communities: worlds = [] } = useWorlds();

  const [activeTab, setActiveTab] = useState<string>("All");
  const [showMenu, setShowMenu] = useState(false);
  const [swipedItem, setSwipedItem] = useState<string | null>(null);
  // Improvements round 3 (WLD-I09): a visible "⋯" on each row, so Mark read
  // and Mute World don't need a swipe.
  const [rowMenu, setRowMenu] = useState<string | null>(null);
  const muteWorld = async (worldId: string, worldName: string) => {
    setRowMenu(null);
    try {
      await worldsApi.saveWorldNotificationSettings(worldId, { enabled: false });
      actionToast({
        message: `Muted ${worldName}`,
        actionLabel: "Undo",
        onAction: () => { worldsApi.saveWorldNotificationSettings(worldId, { enabled: true }).catch(() => flashToast("Couldn't unmute. Try in the World's notification settings.")); },
      });
    } catch {
      flashToast("Couldn't mute this World. Check your connection.");
    }
  };

  const refreshSignals = useWorldSignalStore((st) => st.refresh);
  const loadError = useWorldSignalStore((st) => st.loadError);
  React.useEffect(() => {
    refreshSignals().then(() => clearUnseen());
  }, [clearUnseen, refreshSignals]);

  // Medium round 7 (WLD-B35): group by calendar day on this phone —
  // Today, Yesterday, then Earlier — instead of "the last 24 hours" being
  // called Today and everything older Yesterday.
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayStart = startOfToday.getTime();
  const yesterdayStart = todayStart - 24 * 60 * 60000;
  const todayNotifs = signals.filter((n) => n.timestamp >= todayStart);
  const yesterdayNotifs = signals.filter((n) => n.timestamp >= yesterdayStart && n.timestamp < todayStart);
  const earlierNotifs = signals.filter((n) => n.timestamp < yesterdayStart);

  // Tabs match the World by id (two Worlds can share a name).
  const filterNotifs = (list: WorldSignal[]) => {
    if (activeTab === "All") return list;
    return list.filter((n) => n.communityId === activeTab);
  };

  const filteredToday = filterNotifs(todayNotifs);
  const filteredYesterday = filterNotifs(yesterdayNotifs);
  const filteredOlder = filterNotifs(earlierNotifs);

  // Unique joined communities for tabs
  const joinedWorlds = worlds.filter((w) => w.joined);

  const getIcon = (type: string) => {
    switch (type) {
      case "voice_room":
        return <Flame size={12} className="text-white" fill="currentColor" />;
      case "announcement":
        return (
          <Megaphone size={12} className="text-white" fill="currentColor" />
        );
      case "spark_milestone":
        return <Zap size={12} className="text-black" fill="currentColor" />;
      case "achievement":
        return (
          <Trophy size={12} className="text-yellow-900" fill="currentColor" />
        );
      case "exclusive_post":
        return <Diamond size={12} className="text-white" fill="currentColor" />;
      case "new_members":
        return <Users size={12} className="text-white" fill="currentColor" />;
      case "world_event":
        return (
          <Calendar size={12} className="text-white" fill="currentColor" />
        );
      default:
        return <span className="text-[10px]">👋</span>;
    }
  };

  const getIconBg = (type: string) => {
    switch (type) {
      case "voice_room":
        return "bg-orange-500";
      case "announcement":
        return "bg-blue-500";
      case "spark_milestone":
        return "bg-yellow-400";
      case "achievement":
        return "bg-yellow-400";
      case "exclusive_post":
        return "bg-premium-gold";
      case "new_members":
        return "bg-green-500";
      case "world_event":
        return "bg-purple-500";
      default:
        return "bg-gray-500";
    }
  };

  const getAtmColor = (atm: string) => {
    switch (atm) {
      case "nebula":
        return COLORS.primary.neonPurple;
      case "solar":
        return COLORS.semantic.warning;
      case "ocean":
        return COLORS.semantic.info;
      case "crimson":
        return COLORS.semantic.error;
      default:
        return COLORS.primary.neonPurple;
    }
  };


  const handleAction = (n: WorldSignal) => {
    markAsRead(n.id);
    if (n.type === "voice_room") {
      // open voice room
      navigate(`/world/${n.communityId}`);
    } else {
      navigate(`/world/${n.communityId}`);
    }
  };

  const renderNotifRow = (n: WorldSignal) => {
    const isSwiped = swipedItem === n.id;
    const color = getAtmColor(n.atmosphere);

    return (
      <div key={n.id} className="relative overflow-hidden group">
        {/* Actions behind swipe */}
        <div className="absolute inset-y-0 right-0 flex items-center justify-end w-full px-4 bg-gray-900 border-b border-white/5">
          <button
            onClick={() => {
              markAsRead(n.id);
              setSwipedItem(null);
            }}
            className="w-16 h-full flex items-center justify-center text-white bg-blue-600 font-bold text-xs"
          >
            Read
          </button>
          <button
            onClick={() => deleteSignal(n.id)}
            className="w-16 h-full flex items-center justify-center text-white bg-red-600 font-bold text-xs"
          >
            Delete
          </button>
        </div>

        <motion.div
          drag="x"
          dragConstraints={{ left: -128, right: 0 }}
          dragElastic={0.1}
          onDragEnd={(e, { offset }) => {
            if (offset.x < -64) setSwipedItem(n.id);
            else setSwipedItem(null);
          }}
          animate={{ x: isSwiped ? -128 : 0 }}
          transition={{ type: "spring", bounce: 0, duration: 0.4 }}
          className={`relative bg-skrim-surface-6 border-b border-white/5 flex items-start gap-4 p-4 touch-pan-y ${n.read ? "opacity-70" : "bg-skrim-surface-3"}`}
        >
          {/* Read indicator / Border */}
          {!n.read && n.type !== "voice_room" && (
            <div
              className="absolute left-0 top-0 bottom-0 w-[3px]"
              style={{ backgroundColor: color }}
            />
          )}
          {!n.read && n.type === "voice_room" && (
            <div
              className="absolute left-0 top-0 bottom-0 w-[4px] animate-pulse"
              style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}` }}
            />
          )}

          {/* Avatar side */}
          <div
            className="relative shrink-0 ml-1 cursor-pointer"
            onClick={() => handleAction(n)}
          >
            <div
              className="w-14 h-14 rounded-[1.25rem] flex items-center justify-center text-white text-[18px] font-bold relative overflow-hidden"
              style={{ backgroundColor: `${color}80` }}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent" />
              {n.type === "spark_milestone"
                ? "ME"
                : n.communityName.substring(0, 2).toUpperCase()}
            </div>
            <div
              className={`absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full border-[2.5px] border-skrim-bg flex items-center justify-center shadow-lg ${getIconBg(n.type)}`}
            >
              {getIcon(n.type)}
            </div>
          </div>

          {/* Content side */}
          <div className="flex-1 min-w-0" onClick={() => handleAction(n)}>
            <div className="flex justify-between items-start mb-0.5">
              <span className="text-[12px] font-bold text-skrim-muted uppercase tracking-wider">
                {n.type === "spark_milestone"
                  ? "Your Activity"
                  : n.communityName}
              </span>
              <span className="text-[11px] text-skrim-muted whitespace-nowrap ml-2">
                {n.time}
              </span>
            </div>

            <p
              className={`text-[14px] leading-snug mb-1.5 ${n.read ? "text-skrim-muted" : "text-white"}`}
            >
              {n.content}
            </p>

            {n.detail && (
              <p
                className={`text-[14px] font-bold leading-snug mb-2 ${n.type === "voice_room" ? "text-white" : "text-skrim-muted"}`}
              >
                "{n.detail}"
              </p>
            )}

            {/* Dynamic CTA */}
            {n.type === "voice_room" && n.isLive && (
              <button className="text-[12px] font-bold px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded flex items-center gap-1 transition-colors w-max">
                Join Now →
              </button>
            )}
            {n.type === "announcement" && (
              <button className="text-[12px] font-bold text-skrim-muted hover:text-white transition-colors flex items-center gap-1 w-max">
                View →
              </button>
            )}
            {n.type === "exclusive_post" && (
              <button className="text-[12px] font-bold text-premium-gold hover:text-premium-gold-light transition-colors flex items-center gap-1 w-max">
                View Exclusive →
              </button>
            )}
            {n.type === "spark_milestone" && (
              <button className="text-[12px] font-bold text-neon-purple hover:text-white transition-colors flex items-center gap-1 w-max">
                View Post →
              </button>
            )}
          </div>

          {/* Improvements round 3 (WLD-I09): row menu, works on phones and with a mouse. */}
          <div className="relative shrink-0 self-start -mr-2 -mt-2">
            <button
              type="button"
              aria-label={`Options for ${n.communityName} activity`}
              aria-expanded={rowMenu === n.id}
              onClick={(e) => { e.stopPropagation(); setRowMenu(rowMenu === n.id ? null : n.id); }}
              className="w-11 h-11 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10"
            >
              <MoreVertical size={18} />
            </button>
            {rowMenu === n.id && (
              <div role="menu" className="absolute right-0 top-11 w-48 bg-skrim-surface-2 border border-white/10 rounded-2xl shadow-xl py-1 z-50" onClick={(e) => e.stopPropagation()}>
                {!n.read && (
                  <button role="menuitem" type="button" onClick={() => { markAsRead(n.id); setRowMenu(null); }} className="w-full text-left px-4 min-h-11 text-sm text-white hover:bg-white/5">Mark read</button>
                )}
                {n.communityId && n.type !== "spark_milestone" && (
                  <button role="menuitem" type="button" onClick={() => muteWorld(n.communityId, n.communityName)} className="w-full text-left px-4 min-h-11 text-sm text-white hover:bg-white/5">Mute {n.communityName}</button>
                )}
                <button role="menuitem" type="button" onClick={() => { deleteSignal(n.id); setRowMenu(null); }} className="w-full text-left px-4 min-h-11 text-sm text-red-400 hover:bg-white/5">Remove from list</button>
              </div>
            )}
          </div>

          {/* Medium round 7 (WLD-B35): with a mouse, swiping is awkward —
              show Read/Delete on hover instead. */}
          <div className="hidden md:group-hover:flex flex-col gap-1 shrink-0 self-center">
            {!n.read && (
              <button
                onClick={(e) => { e.stopPropagation(); markAsRead(n.id); }}
                className="text-[11px] font-bold px-2.5 py-1 rounded bg-blue-600 text-white"
              >
                Read
              </button>
            )}
            <button
              onClick={(e) => { e.stopPropagation(); deleteSignal(n.id); }}
              className="text-[11px] font-bold px-2.5 py-1 rounded bg-red-600 text-white"
            >
              Delete
            </button>
          </div>
        </motion.div>
      </div>
    );
  };

  return (
    <div className="h-full bg-skrim-surface-6 text-white flex flex-col relative">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#0A0A14]/90 backdrop-blur-xl border-b border-white/5">
        <div className="flex items-center justify-between px-4 h-14">
          <button aria-label="Back"
            onClick={() => navigate(-1)}
            className="w-11 h-11 -ml-2 rounded-full flex items-center justify-center text-white hover:bg-white/10 transition-colors"
          >
            <ChevronLeft size={24} />
          </button>
          <div className="flex flex-col items-center">
            <h1 className="text-[15px] font-bold tracking-widest text-white uppercase">
              World Activity
            </h1>
            <h2 className="text-[11px] text-skrim-muted mt-0.5 font-medium">
              What's happening in your worlds
            </h2>
          </div>
          <div className="relative">
            <button aria-label="More options"
              onClick={() => setShowMenu(!showMenu)}
              className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-white hover:bg-white/10 transition-colors"
            >
              <MoreVertical size={20} />
            </button>
            {showMenu && (
              <div className="absolute top-12 right-0 w-56 bg-skrim-surface-2 border border-white/10 rounded-2xl shadow-xl py-1 z-50">
                <button
                  onClick={() => {
                    markAllAsRead();
                    setShowMenu(false);
                  }}
                  className="w-full text-left px-4 py-3 text-sm text-white hover:bg-white/5 font-bold flex items-center gap-2 border-b border-white/5"
                >
                  <Check className="w-4 h-4" /> Mark all read
                </button>
                {/* (Removed: four "🧪 Sim …" test buttons that created made-up notifications.) */}
              </div>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="px-2 pt-2 pb-0 flex items-center gap-2 overflow-x-auto hide-scrollbar">
          <button
            onClick={() => setActiveTab("All")}
            className="flex flex-col items-center gap-1.5 px-3 min-w-[50px] group"
          >
            <div
              className={`w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-[10px] font-bold ${activeTab === "All" ? "bg-white/20 text-white" : "bg-white/5 text-skrim-muted group-hover:bg-white/10 group-hover:text-white"}`}
            >
              ALL
            </div>
            <span
              className={`text-[10px] font-bold transition-colors ${activeTab === "All" ? "text-white" : "text-skrim-muted group-hover:text-white"}`}
            >
              All
            </span>
            <div
              className={`h-0.5 w-full rounded-t-full transition-colors ${activeTab === "All" ? "bg-white" : "bg-transparent"}`}
            />
          </button>

          {joinedWorlds.map((w) => {
            const isActive = activeTab === w.id;
            const color = getAtmColor(w.atmosphere);
            return (
              <button
                key={w.id}
                onClick={() => setActiveTab(w.id)}
                className="flex flex-col items-center gap-1.5 px-2 min-w-[60px] group"
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold transition-transform ${isActive ? "scale-110 shadow-lg" : "opacity-70 group-hover:opacity-100"}`}
                  style={
                    isActive
                      ? { backgroundColor: color, color: "white" }
                      : { backgroundColor: `${color}40`, color: "white" }
                  }
                >
                  {w.initials}
                </div>
                <span
                  className={`text-[10px] font-bold truncate max-w-[60px] transition-colors ${isActive ? "text-white" : "text-skrim-muted group-hover:text-white"}`}
                >
                  {w.name}
                </span>
                <div
                  className={`h-0.5 w-full rounded-t-full transition-colors`}
                  style={{ backgroundColor: isActive ? color : "transparent" }}
                />
              </button>
            );
          })}
        </div>
      </header>

      {/* Feed Content */}
      <div className="flex-1 overflow-y-auto pb-safe-bottom" onClick={() => rowMenu && setRowMenu(null)}>
        {/* Improvements round 3 (WLD-I09): Mark all read in plain sight. */}
        {signals.some((x) => !x.read) && (
          <div className="flex justify-end px-4 pt-3">
            <button type="button" onClick={() => markAllAsRead()} className="min-h-11 px-4 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5">
              <Check className="w-4 h-4" /> Mark all read
            </button>
          </div>
        )}
        {loadError && (
          <div className="mx-4 mt-3 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-between gap-3">
            <p className="text-[12px] text-red-300">{loadError}</p>
            <button onClick={() => refreshSignals()} className="text-[12px] font-bold text-white bg-white/10 rounded-full px-3 py-1 shrink-0">
              Try again
            </button>
          </div>
        )}
        {filteredToday.length === 0 && filteredYesterday.length === 0 && filteredOlder.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-skrim-muted px-6 text-center">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
              <Settings className="w-8 h-8 opacity-50" />
            </div>
            <p className="text-sm font-bold text-white mb-1">
              No recent activity
            </p>
            <p className="text-xs">
              When things happen in{" "}
              {activeTab === "All" ? "your worlds" : joinedWorlds.find((w) => w.id === activeTab)?.name ?? "this World"}, they'll appear
              here.
            </p>
          </div>
        ) : (
          <div className="pb-8">
            {filteredToday.length > 0 && (
              <>
                <div className="px-4 py-3 bg-[#0A0A14] sticky top-[-1px] z-20 border-y border-white/5">
                  <div className="bg-skrim-surface-2 text-white/50 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest w-max mx-auto shadow-inner border border-white/5">
                    Today
                  </div>
                </div>
                {filteredToday.map(renderNotifRow)}
              </>
            )}

            {([["Yesterday", filteredYesterday], ["Earlier", filteredOlder]] as const).map(([label, list]) =>
              list.length > 0 ? (
                <React.Fragment key={label}>
                  <div className="px-4 py-3 bg-[#0A0A14] sticky top-[-1px] z-20 border-y border-white/5">
                    <div className="bg-skrim-surface-2 text-white/50 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest w-max mx-auto shadow-inner border border-white/5">
                      {label}
                    </div>
                  </div>
                  {list.map(renderNotifRow)}
                </React.Fragment>
              ) : null,
            )}

            <div className="py-8 text-center">
              <p className="text-[11px] font-bold text-skrim-muted uppercase tracking-widest">
                You're all caught up ✨
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
