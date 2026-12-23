import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Zap, Target, Star, Eye, Flame, Heart, Lightbulb, Smartphone, Moon, Smile, Sparkles, Camera, MessageCircle, CheckCircle2 } from 'lucide-react';
import { PointsEarnList } from './PointsEarnList';
import { ProfileViewsChart } from './profile/ProfileRound8';

export type StatType = 'pulse' | 'blaze' | 'views' | 'vibe';

interface StatBreakdownSheetProps {
  /** Improvements round 8 (IDN-I15): your own profile shows the 7-day chart. */
  showViewsChart?: boolean;
  isOpen: boolean;
  onClose: () => void;
  type: StatType | null;
  stats: {
    pulse: number;
    blaze: number;
    views: number;
    vibe: number;
  };
}

/** Pulse Score levels. */
const PULSE_LEVELS = [
  { name: 'Spark', min: 0 },
  { name: 'Flame', min: 2000 },
  { name: 'Blaze', min: 5000 },
  { name: 'Nova', min: 10000 },
];

function pulseLevel(points: number) {
  let i = 0;
  for (let j = 0; j < PULSE_LEVELS.length; j++) if (points >= PULSE_LEVELS[j].min) i = j;
  return { current: PULSE_LEVELS[i], next: PULSE_LEVELS[i + 1] || null };
}

export function StatBreakdownSheet({ isOpen, onClose, type, stats, showViewsChart }: StatBreakdownSheetProps) {
  if (!isOpen || !type) return null;
  const level = pulseLevel(stats.pulse);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[150] flex flex-col justify-end pointer-events-none">
        {/* Backdrop */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm pointer-events-auto"
        />

        {/* Sheet Content */}
        <motion.div 
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: "spring", bounce: 0, duration: 0.5 }}
          className="relative w-full max-w-md mx-auto bg-[#0A0A0A]/90 backdrop-blur-xl border border-white/10 shadow-[0_-10px_40px_rgba(176,38,255,0.15)] rounded-t-[28px] pointer-events-auto flex flex-col max-h-[85vh] overflow-hidden"
        >
          {/* Header */}
          <div className="flex flex-col items-center pt-4 pb-2 relative shrink-0 z-20 bg-transparent">
            <div className="w-12 h-1.5 bg-white/20 rounded-full mb-4 cursor-grab active:cursor-grabbing" />
            <button aria-label="Close" onClick={onClose} className="absolute right-4 top-4 p-2 rounded-full bg-white/5 hover:bg-white/10 transition">
              <X className="w-5 h-5 text-gray-400" />
            </button>
            <h3 className="text-white font-bold text-lg flex items-center gap-2">
              {type === 'pulse' && <><Zap className="w-5 h-5 text-yellow-400 fill-yellow-400" /> Pulse Score</>}
              {type === 'blaze' && <><Flame className="w-5 h-5 text-orange-500" /> Blaze Run</>}
              {type === 'views' && <><Eye className="w-5 h-5 text-blue-400" /> Profile Views</>}
              {type === 'vibe' && <><Heart className="w-5 h-5 text-purple-400" /> Vibe Rating</>}
            </h3>
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar px-6 pb-12 pt-4">
            
            {type === 'pulse' && (
              <div className="space-y-6">
                <div className="text-center mb-6">
                  <div className="text-5xl font-black text-white drop-shadow-[0_0_15px_rgba(250,204,21,0.5)] tracking-tighter">
                    {stats.pulse.toLocaleString()}
                  </div>
                </div>

                <div className="bg-white/5 border border-white/10 p-5 rounded-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-yellow-400/10 blur-[50px] pointer-events-none rounded-full" />
                  <h4 className="text-sm font-bold text-yellow-400 mb-2 relative z-10">What is Pulse Score?</h4>
                  <p className="text-sm text-gray-300 italic relative z-10 leading-relaxed">
                    "Your influence level on SkrimChat. The higher your score, the more people discover you!"
                  </p>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-gray-400 tracking-wider">YOUR LEVEL: <span className="text-yellow-400">{level.current.name.toUpperCase()}</span></h4>
                  <div className="h-4 bg-white/10 rounded-full overflow-hidden relative">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min((stats.pulse / 10000) * 100, 100)}%` }}
                      transition={{ duration: 1, ease: 'easeOut' }}
                      className="absolute top-0 left-0 h-full bg-yellow-400 shadow-[0_0_10px_#facc15]"
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-bold text-gray-500 pt-1">
                    {PULSE_LEVELS.map(l => (
                      <span key={l.name} className={l.name === level.current.name ? 'text-yellow-400' : ''}>{l.name.toUpperCase()} ({l.min >= 1000 ? `${l.min / 1000}K` : l.min})</span>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase border-b border-white/10 pb-2">How it's calculated:</h4>
                  <div className="space-y-2 text-sm text-gray-300 bg-white/5 p-4 rounded-xl border border-white/10">
                    <PointsEarnList suffix=" pts" />
                  </div>
                </div>

                {level.next ? (
                <div className="space-y-2 pt-2">
                  <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase">To reach {level.next.name} ({(level.next.min / 1000).toLocaleString()}K):</h4>
                  <p className="text-sm text-white font-medium">Need {Math.max(level.next.min - stats.pulse, 0).toLocaleString()} more points</p>
                  <div className="h-2 bg-white/10 rounded-full overflow-hidden relative">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(((stats.pulse - level.current.min) / (level.next.min - level.current.min)) * 100, 100)}%` }}
                      transition={{ duration: 1, ease: 'easeOut', delay: 0.2 }}
                      className="absolute top-0 left-0 h-full bg-gradient-to-r from-yellow-500 to-yellow-300"
                    />
                  </div>
                  <p className="text-right text-[10px] text-gray-500 font-bold">{stats.pulse.toLocaleString()}/{level.next.min.toLocaleString()}</p>
                </div>
                ) : (
                <div className="pt-2 text-center text-sm text-yellow-400 font-bold">You've reached the top level — Nova!</div>
                )}

                <div className="bg-neon-purple/10 border border-neon-purple/30 p-4 rounded-xl">
                  <p className="text-sm font-medium text-neon-purple text-center">
                    <Lightbulb className="w-4 h-4 inline -mt-0.5 mr-1" aria-hidden="true" /><span className="font-bold">TIP:</span> Share a Vibe today for +10 points — it also completes a daily mission worth 40 coins.
                  </p>
                </div>

              </div>
            )}

            {type === 'blaze' && (
              <div className="space-y-6">
                <div className="text-center mb-6">
                  <div className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-red-500 tracking-tighter drop-shadow-md">
                    {stats.blaze} <span className="text-2xl text-gray-400 font-bold bg-none bg-clip-border text-white/50">{stats.blaze === 1 ? 'day' : 'days'}</span>
                  </div>
                </div>

                <div className="bg-white/5 border border-white/10 p-5 rounded-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-orange-500/10 blur-[50px] pointer-events-none rounded-full" />
                  <h4 className="text-sm font-bold text-orange-500 mb-2 relative z-10">What is Blaze Run?</h4>
                  <p className="text-sm text-gray-300 italic relative z-10 leading-relaxed">
                    "How many days in a row you've opened SkrimChat (days count in India time, midnight to midnight). Don't break your fire!"
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 justify-center py-4 bg-white/5 rounded-2xl border border-white/10">
                  {Array.from({ length: 14 }).map((_, i) => (
                    <motion.div 
                      key={i}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: i * 0.05, type: 'spring' }}
                      className={`w-7 h-7 flex items-center justify-center ${i < stats.blaze ? 'text-orange-500' : 'text-gray-600'}`}
                    >
                      {i < stats.blaze ? <Flame className="w-6 h-6 fill-orange-500/30" /> : <span className="text-2xl">○</span>}
                    </motion.div>
                  ))}
                </div>

                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase border-b border-white/10 pb-2">How to maintain:</h4>
                  <div className="space-y-2 text-sm text-gray-300 bg-white/5 p-4 rounded-xl border border-white/10">
                    <div className="flex items-center gap-2"><Smartphone className="w-4 h-4 shrink-0 text-orange-400" aria-hidden="true" />Open SkrimChat at least once every day — that's all it takes.</div>
                    <div className="text-xs text-gray-500">Miss a whole day and your run starts again from 1. You can turn on a daily Blaze Run reminder in Signal settings.</div>
                  </div>
                </div>

                <div className="bg-orange-500/10 border border-orange-500/30 p-4 rounded-xl flex items-start gap-3">
                  <Flame className="w-5 h-5 text-orange-400 shrink-0" aria-hidden="true" />
                  <p className="text-sm font-medium text-orange-400 flex-1 pt-0.5">
                    You're active today — come back tomorrow to keep your Blaze Run going!
                  </p>
                </div>
              </div>
            )}

            {type === 'views' && (
              <div className="space-y-6">
                <div className="text-center mb-6">
                  <div className="text-5xl font-black text-white drop-shadow-[0_0_15px_rgba(96,165,250,0.5)] tracking-tighter">
                    {stats.views.toLocaleString()}
                  </div>
                </div>
                {showViewsChart && <ProfileViewsChart />}

                <div className="bg-white/5 border border-white/10 p-5 rounded-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-blue-400/10 blur-[50px] pointer-events-none rounded-full" />
                  <h4 className="text-sm font-bold text-blue-400 mb-2 relative z-10">What is Profile Views?</h4>
                  <p className="text-sm text-gray-300 italic relative z-10 leading-relaxed">
                    "How many times other people opened your profile — all time. The same person counts once a day; your own visits never count."
                  </p>
                </div>

                <div className="bg-blue-400/10 border border-blue-400/30 p-4 rounded-xl mt-4">
                  <p className="text-sm font-medium text-blue-400 text-center">
                    <Lightbulb className="w-4 h-4 inline -mt-0.5 mr-1" aria-hidden="true" /><span className="font-bold">TIP:</span> Add a bio and a link to get more views!
                  </p>
                </div>
              </div>
            )}

            {type === 'vibe' && (
              <div className="space-y-6">
                <div className="text-center mb-6">
                  <div className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-pink-500 drop-shadow-[0_0_15px_rgba(168,85,247,0.4)] tracking-tighter">
                    {stats.vibe > 0 ? stats.vibe.toFixed(1) : <span className="text-3xl">Not yet rated</span>}
                  </div>
                </div>

                <div className="bg-white/5 border border-white/10 p-5 rounded-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 blur-[50px] pointer-events-none rounded-full" />
                  <h4 className="text-sm font-bold text-purple-400 mb-2 relative z-10">What is Vibe Rating?</h4>
                  <p className="text-sm text-gray-300 italic relative z-10 leading-relaxed">
                    "Your average star rating (1 to 5) from people who rated you on your profile. Max: 5."
                  </p>
                </div>

                <div className="text-center space-y-1 py-2">
                  <h4 className="text-xs font-bold text-gray-400 tracking-wider">YOUR RATING: {stats.vibe > 0 ? `${stats.vibe.toFixed(1)}/5` : 'Not rated yet'}</h4>
                  <div className="text-2xl tracking-[0.2em]">{Array.from({length: 5}).map((_, i) => <span key={i} className={i < Math.round(stats.vibe) ? "text-purple-500 drop-shadow-[0_0_5px_currentColor]" : "text-gray-600"}>★</span>)}</div>
                </div>

                <div className="space-y-3 pt-6">
                  <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase border-b border-white/10 pb-2">Vibe Levels:</h4>
                  <div className="space-y-2 text-[13px] text-gray-300 px-2 font-medium">
                    {[
                      { min: 1, max: 2, label: 'Sleepy Vibe', Icon: Moon },
                      { min: 2, max: 3, label: 'Good Vibe', Icon: Smile },
                      { min: 3, max: 4, label: 'Hot Vibe', Icon: Flame },
                      { min: 4, max: 4.5, label: 'Electric Vibe', Icon: Zap },
                      { min: 4.5, max: 5.01, label: 'Legendary Vibe', Icon: Sparkles },
                    ].map(l => {
                      const mine = stats.vibe > 0 && stats.vibe >= l.min && stats.vibe < l.max;
                      return (
                        <div key={l.label} className={`flex items-center justify-between ${mine ? 'text-purple-400 font-bold bg-purple-500/10 -mx-2 px-2 py-1 rounded' : ''}`}>
                          <span className="text-gray-500 font-mono w-14">{l.min}-{l.max > 5 ? 5 : l.max}★</span>
                          <span className="flex items-center gap-1.5"><l.Icon className="w-3.5 h-3.5" aria-hidden="true" />{l.label}</span>
                          <span className="text-[10px] uppercase w-16 text-right opacity-80">{mine ? '← you' : ''}</span>
                        </div>
                      );
                    })}
                    {stats.vibe <= 0 && <p className="pt-1 text-xs text-gray-500">No ratings yet — your level appears once people rate you.</p>}
                  </div>
                </div>

                <div className="space-y-3 pt-6">
                  <h4 className="text-xs font-bold text-gray-400 tracking-wider uppercase border-b border-white/10 pb-2">How to improve:</h4>
                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-300 font-medium">
                    <div className="bg-white/5 p-2.5 rounded-lg flex items-center gap-2"><Camera className="w-4 h-4 shrink-0 text-purple-400" aria-hidden="true" />Post quality content</div>
                    <div className="bg-white/5 p-2.5 rounded-lg flex items-center gap-2"><MessageCircle className="w-4 h-4 shrink-0 text-purple-400" aria-hidden="true" />Reply to comments</div>
                    <div className="bg-white/5 p-2.5 rounded-lg flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0 text-purple-400" aria-hidden="true" />Keep it respectful</div>
                    <div className="bg-white/5 p-2.5 rounded-lg flex items-center gap-2"><Star className="w-4 h-4 shrink-0 text-purple-400" aria-hidden="true" />Ask fans to rate you</div>
                  </div>
                </div>

              </div>
            )}

          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
