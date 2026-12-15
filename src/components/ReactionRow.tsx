import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { COLORS } from '../constants/colors';
import { SKRIM_REACTIONS, groupReactionCounts, reactionGroupOf } from '../lib/mock/mockData';
import { listReactors, resolvePulseAuthorDisplay } from '../lib/pulseContentApi';
import { useAuthStore } from '../store/authStore';
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';

export function ReactionRow({
  initialReactions,
  activeReactionId: controlledActiveId,
  onReact,
  className = "",
  contentType,
  contentId,
}: {
  initialReactions: Record<string, number>,
  /** Which reaction (if any) the current user has selected — pass this so the highlighted chip survives re-renders/reloads instead of resetting to none. */
  activeReactionId?: string | null,
  onReact?: (reactionId: string | null, reaction?: (typeof SKRIM_REACTIONS)[number]) => void,
  className?: string,
  /** Real server content this row belongs to — enables the "who reacted" list. */
  contentType?: 'pulse_post' | 'spark' | 'vibe',
  contentId?: string | null,
}) {
  const [activeReactionId, setActiveReactionId] = useState<string | null>(controlledActiveId ?? null);
  const [counts, setCounts] = useState<Record<string, number>>(initialReactions || {});
  const [showWhoReacted, setShowWhoReacted] = useState<string | null>(null);
  const [pressTimer, setPressTimer] = useState<NodeJS.Timeout | null>(null);
  const [loadingWhoReacted, setLoadingWhoReacted] = useState(false);
  const [asyncReactors, setAsyncReactors] = useState<any[]>([]);
  const [reactorsError, setReactorsError] = useState('');

  useEffect(() => {
    if (showWhoReacted) {
      let active = true;
      setLoadingWhoReacted(true);
      const load = async () => {
        setReactorsError('');
        if (!contentType || !contentId) {
          // Not saved on the server (e.g. still only on this device): there's
          // no real list to show — never show sample names instead.
          if (active) { setAsyncReactors([]); setReactorsError('Not available for this post yet.'); setLoadingWhoReacted(false); }
          return;
        }
        try {
          const rows = await listReactors(contentType, contentId, showWhoReacted);
          const myId = (useAuthStore.getState().user as any)?.id || '';
          if (active) {
            setAsyncReactors(rows.map(r => {
              const d = resolvePulseAuthorDisplay(r.userId, myId);
              return { id: r.userId, username: d.handle.replace(/^@/, ''), displayName: d.displayName, avatar: d.avatar };
            }));
            setLoadingWhoReacted(false);
          }
        } catch (err) {
          console.warn("Couldn't load who reacted:", err);
          if (active) {
            setAsyncReactors([]);
            setReactorsError("Couldn't load who reacted. Try again.");
            setLoadingWhoReacted(false);
          }
        }
      };
      load();
      return () => { active = false; };
    } else {
      setAsyncReactors([]);
    }
  }, [showWhoReacted, contentType, contentId]);

  // Re-sync when the post's persisted reaction data changes from outside
  // (e.g. loaded from storage on mount, or updated by the long-press picker
  // on the same post) instead of only ever using the very first render's data.
  useEffect(() => {
    setCounts(initialReactions || {});
  }, [initialReactions]);

  useEffect(() => {
    setActiveReactionId(controlledActiveId ?? null);
  }, [controlledActiveId]);

  // Generate an array of all SKRIM_REACTIONS with their counts, defaulting to 0
  // Feels/Mad faces are added together under their reaction.
  const grouped = groupReactionCounts(counts);
  const allReactions = SKRIM_REACTIONS.map(r => ({
    ...r,
    count: grouped[r.id] || 0
  }));

  // Sort descending by count
  allReactions.sort((a, b) => b.count - a.count);

  const formatCount = (num: number) => {
    if (num >= 1000000) return (num/1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num/1000).toFixed(1) + 'K';
    return num.toString();
  };

  const [poppingId, setPoppingId] = useState<string | null>(null);

  const handleTap = (rId: string) => {
    const isRemoving = reactionGroupOf(activeReactionId) === rId;
    const newActive = isRemoving ? null : rId;

    if (!isRemoving) {
      // Quick pop-and-float feedback right at the tapped pill, so the
      // reaction is unmistakably visible even before the bigger burst over
      // the post's media plays out.
      setPoppingId(rId);
      setTimeout(() => setPoppingId(null), 700);
    }

    // Optimistic local update for instant feedback; the parent is the real
    // source of truth and will pass back the authoritative counts via
    // initialReactions/activeReactionId on its next render.
    setCounts(prev => {
      const next = { ...prev };
      if (isRemoving) {
        next[rId] = Math.max(0, (next[rId] || 0) - 1);
      } else {
        if (activeReactionId) next[activeReactionId] = Math.max(0, (next[activeReactionId] || 0) - 1);
        next[rId] = (next[rId] || 0) + 1;
      }
      return next;
    });
    setActiveReactionId(newActive);

    // Saving is the caller's job (onReact) — each screen knows its real
    // content id and calls the reactions API itself.
    onReact?.(newActive, newActive ? SKRIM_REACTIONS.find(x => x.id === newActive) : undefined);
  };

  const startPress = (rId: string) => {
    const timer = setTimeout(() => {
      setShowWhoReacted(rId);
    }, 500); // 500ms long press
    setPressTimer(timer);
  };

  const clearPress = () => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      setPressTimer(null);
    }
  };

  const rgbaFromHex = (hex: string, alpha: number) => {
    const defaultHex = hex || COLORS.text.primary; // Fallback
    const r = parseInt(defaultHex.slice(1, 3), 16) || 255;
    const g = parseInt(defaultHex.slice(3, 5), 16) || 255;
    const b = parseInt(defaultHex.slice(5, 7), 16) || 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  return (
    <>
      <div 
        className={`flex items-center gap-[6px] overflow-x-auto overflow-y-hidden select-none shrink-0 w-full ${className}`}
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          WebkitOverflowScrolling: 'touch',
          maskImage: 'linear-gradient(to right, black 80%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to right, black 80%, transparent 100%)',
          paddingRight: '40px' // Extra space so last item can be fully seen
        }}
      >
        {allReactions.map(r => {
          const isActive = reactionGroupOf(activeReactionId) === r.id;
          
          return (
            <motion.div
              key={r.id}
              className={`flex items-center justify-center cursor-pointer shrink-0 group relative`}
              style={{
                height: '28px',
                padding: '0 10px',
                borderRadius: '20px',
                background: isActive ? rgbaFromHex(r.color, 0.2) : 'rgba(255,255,255,0.06)',
                border: `1px solid ${isActive ? rgbaFromHex(r.color, 0.6) : 'rgba(255,255,255,0.1)'}`,
                transition: 'all 0.2s ease',
              }}
              whileTap={{ scale: isActive ? 1 : 1.05 }}
              // Medium round 5 (VIB-B01): each reaction is a labelled button.
              role="button"
              tabIndex={0}
              aria-pressed={isActive}
              aria-label={`React ${(r as any).label || (r as any).name || r.id}`}
              onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleTap(r.id); } }}
              onPointerDown={() => startPress(r.id)}
              onPointerUp={() => { clearPress(); handleTap(r.id); }}
              onPointerLeave={clearPress}
              onContextMenu={(e) => { e.preventDefault(); clearPress(); setShowWhoReacted(r.id); }}
            >
              <div 
                className="absolute inset-[-1px] rounded-[20px] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" 
                style={{ 
                   border: `1px solid ${isActive ? 'transparent' : rgbaFromHex(r.color, 0.4)}`,
                   background: isActive ? 'transparent' : 'rgba(255,255,255,0.1)' 
                }} 
              />
              <AnimatePresence>
                {poppingId === r.id && (
                  <motion.span
                    initial={{ opacity: 1, y: 0, scale: 0.6 }}
                    animate={{ opacity: 0, y: -36, scale: 1.6 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                    className="absolute left-1/2 -translate-x-1/2 bottom-full pointer-events-none text-xl"
                  >
                    {r.emoji}
                  </motion.span>
                )}
              </AnimatePresence>
              <div className="flex items-center gap-[4px] relative z-10 pointer-events-none">
                <span style={{ fontSize: '14px', lineHeight: '14px' }}>{r.emoji}</span>
                <span 
                  className="font-bold tracking-tight"
                  style={{ 
                    fontSize: '12px', 
                    lineHeight: '12px', 
                    color: isActive ? r.color : 'white' 
                  }}
                >
                  {formatCount(r.count)}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      <AnimatePresence>
        {showWhoReacted && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setShowWhoReacted(null)}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-skrim-surface border border-white/10 rounded-2xl w-full max-w-sm overflow-hidden flex flex-col relative z-[101]"
              onClick={e => e.stopPropagation()}
            >
              {(() => {
                const r = SKRIM_REACTIONS.find(x => x.id === showWhoReacted);
                if (!r) return null;
                const count = counts[showWhoReacted] || 0;
                return (
                  <>
                    <div className="p-4 border-b border-white/10 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{r.emoji}</span>
                        <h3 className="font-bold text-white uppercase" style={{ color: r.color }}>{r.name} Reactions</h3>
                      </div>
                      <button onClick={() => setShowWhoReacted(null)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 text-white/50 hover:text-white transition cursor-pointer">
                        ✕
                      </button>
                    </div>
                     <div className="p-4 flex flex-col gap-3 max-h-[60vh] overflow-y-auto no-scrollbar min-h-[150px] justify-center">
                      {loadingWhoReacted ? (
                        <div className="flex flex-col items-center justify-center py-6 text-center">
                          <div className="w-5 h-5 rounded-full border-2 border-white/20 border-t-white animate-spin mb-2" />
                          <p className="text-[10px] text-white/40 font-mono tracking-wider">RETRIEVING REACTORS...</p>
                        </div>
                      ) : (
                        <>
                          {reactorsError && <p className="py-2 text-center text-xs text-white/50">{reactorsError}</p>}
                          {!reactorsError && asyncReactors.length === 0 && <p className="py-2 text-center text-xs text-white/50">No one yet.</p>}
                          {asyncReactors.map((reactor) => (
                            <div key={reactor.id} className="flex items-center gap-3">
                              <img src={reactor.avatar} alt="" className="w-8 h-8 rounded-full border border-[#222] object-cover" />
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-white truncate">{reactor.displayName}</p>
                                <p className="text-[11px] text-white/45 truncate">@{reactor.username}</p>
                              </div>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
