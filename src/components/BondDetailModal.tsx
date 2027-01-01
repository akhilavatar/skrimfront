import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { BondData, getTierInfo, saveBond } from '../lib/bondEngine';
import { STREAK_BADGES, nextStreakBadge } from '../lib/chat/streakBadges';
import { X, Snowflake } from 'lucide-react';

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/** 'YYYY-MM-DD' -> '12 Nov 2026' (read as a calendar date, so the device timezone can't shift it); anything else is shown as-is. */
function formatStartDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return value;
  const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  // Streak days roll over at midnight India time (server rule), so the start
  // date is an India calendar date. Say so for viewers in other time zones,
  // otherwise it can look like a date in the future (CON-B06).
  return viewerIsInIndiaTime() ? label : `${label} (India time)`;
}

function viewerIsInIndiaTime(): boolean {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta';
  } catch {
    return true;
  }
}

interface Props {
  chatId: string;
  contactName: string;
  flow: BondData;
  onClose: () => void;
  onUpdate: (f: BondData) => void;
}

export function BondDetailModal({ chatId, contactName, flow, onClose, onUpdate }: Props) {
  const tier = getTierInfo(flow.count);
  // CON-B26: the old share card (never reachable, with a made-up name) is gone.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const hasStreak = flow.count > 0;
  const doneToday = !!flow.doneToday;
  const startedLabel = hasStreak && flow.startDate ? formatStartDate(flow.startDate) : '';

  const handleFreeze = () => {
    if (flow.freezesLeft > 0 && !flow.isFrozen) {
      const newFlow = { ...flow, isFrozen: true, freezesLeft: flow.freezesLeft - 1 };
      saveBond(chatId, newFlow);
      onUpdate(newFlow);
    }
  };

  return (
    <div className="fixed inset-0 z-[9000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <motion.div 
        initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        className="w-full max-w-sm bg-skrim-surface-2 border border-white/10 shadow-2xl rounded-3xl overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-6 flex flex-col items-center relative text-center">
            <button aria-label="Close" onClick={onClose} className="hit-44 absolute top-4 right-4 text-white/50 hover:text-white"><X size={24} /></button>
            <div className="text-6xl mb-3 drop-shadow-2xl mt-4">{tier.emojis}</div>
            <h2 className="text-2xl text-white font-black">{hasStreak ? `${flow.count} Day ${tier.name} Flow` : 'No flow yet'}</h2>
            <p className="text-white/60 mb-6">with {contactName}</p>
            
            <div className="w-full text-left space-y-3 mb-8">
               {startedLabel && (
                 <div className="flex justify-between items-center text-sm">
                   <span className="text-white/50">Started:</span>
                   <span className="text-white font-medium">{startedLabel}</span>
                 </div>
               )}
               {flow.bestBond > 0 && (
                 <div className="flex justify-between items-center text-sm">
                   <span className="text-white/50">Best ever:</span>
                   <span className="text-white font-medium">{days(flow.bestBond)} 👑</span>
                 </div>
               )}
            </div>

            {/* Connect & Veil round 7: badges stay once earned (from the best-ever streak). */}
            <div className="w-full mb-6 text-left" data-testid="streak-badges">
              <div className="text-xs font-bold text-white mb-2">Badges</div>
              <div className="grid grid-cols-4 gap-2">
                {STREAK_BADGES.map((b) => {
                  const earned = flow.bestBond >= b.days;
                  return (
                    <div key={b.days} className={`flex flex-col items-center rounded-xl py-2 border ${earned ? 'border-orange-400/40 bg-orange-500/10' : 'border-white/10 bg-white/5 opacity-40'}`} aria-label={`${b.name} badge${earned ? ', earned' : ', not earned yet'}`}>
                      <span className="text-2xl" aria-hidden>{b.emoji}</span>
                      <span className="text-[10px] text-white/80 mt-1">{b.name}</span>
                    </div>
                  );
                })}
              </div>
              {(() => {
                const next = nextStreakBadge(flow.bestBond, flow.count);
                return next ? <p className="text-white/50 text-[11px] mt-2">{next.daysLeft} more {next.daysLeft === 1 ? 'day' : 'days'} in a row for the {next.badge.name} badge.</p> : null;
              })()}
            </div>

            <div className="w-full mb-6">
                <div className="flex justify-between text-xs mb-1 font-bold">
                   <span className="text-white">Progress</span>
                   {doneToday
                     ? <span className="text-green-400">Today ✓</span>
                     : <span className="text-white/50">Not yet</span>}
                 </div>
                 <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden mb-2">
                    <div className={`h-full bg-gradient-to-r from-[#00F0FF] to-[#B026FF] ${doneToday ? 'w-full' : 'w-0'}`} />
                 </div>
                 <p className="text-white/60 text-xs">
                   {doneToday
                     ? 'You both chatted today. Come back tomorrow to keep it going 🔥'
                     : hasStreak
                       ? 'Send a message today to keep the flow alive 🔥'
                       : 'A flow starts when you both send a message on the same day 🔥'}
                 </p>
            </div>
        </div>
      </motion.div>
    </div>
  );
}
import { Zap } from 'lucide-react';
