import { motion } from 'framer-motion';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { X, Bell, Lock, LogOut, Timer, Clock, Info, ChevronLeft, Check } from 'lucide-react';
import { useSettingsStore, ScreenTimerMode, ScreenTimerDuration } from '../store/settingsStore';
import { WellbeingOverview, BedtimeSection } from './settings/Round8Panels';

interface Props {
  onClose: () => void;
  /** Round 14 (SET-B28): go back to the settings menu. */
  onBack?: () => void;
}

const DURATIONS: { value: ScreenTimerDuration; label: string }[] = [
  { value: 30, label: '30 min' },
  { value: 60, label: '1 hour' },
  { value: 90, label: '1.5 hours' },
  { value: 120, label: '2 hours' },
  { value: 180, label: '3 hours' },
  { value: 240, label: '4 hours' },
  { value: 360, label: '6 hours' },
  { value: 480, label: '8 hours' },
  { value: 600, label: '10 hours' },
  { value: 720, label: '12 hours' },
];

const MODES: { value: ScreenTimerMode; label: string; desc: string; color: string; icon: React.ReactNode }[] = [
  {
    value: 'off',
    label: 'Off',
    desc: 'No session limit',
    color: 'text-white/40',
    icon: <Clock className="w-5 h-5" />,
  },
  {
    value: 'reminder',
    label: 'Reminder',
    desc: 'Get a signal — app stays open',
    color: 'text-[#00F0FF]',
    icon: <Bell className="w-5 h-5" />,
  },
  {
    value: 'soft_lock',
    label: 'Soft Lock',
    desc: 'Screen blurs & locks — tap to continue',
    color: 'text-[#B026FF]',
    icon: <Lock className="w-5 h-5" />,
  },
  {
    value: 'hard_logout',
    label: 'Hard Logout',
    desc: 'Automatically logs you out after timer',
    color: 'text-red-400',
    icon: <LogOut className="w-5 h-5" />,
  },
];

const modeColors: Record<ScreenTimerMode, string> = {
  off: 'border-white/10 bg-white/5',
  reminder: 'border-[#00F0FF]/40 bg-[#00F0FF]/10',
  soft_lock: 'border-[#B026FF]/40 bg-[#B026FF]/10',
  hard_logout: 'border-red-500/40 bg-red-500/10',
};

export const ScreenTimeSettingsSheet = ({ onClose, onBack }: Props) => {
  // Round 14 (IDN-B23): Esc goes back, the same as the header button.
  useEscapeKey(true, () => (onBack ?? onClose)());
  const {
    screenTimerMode,
    screenTimerDuration,
    setScreenTimerMode,
    setScreenTimerDuration,
    resetScreenTimer,
  } = useSettingsStore();

  const handleModeChange = (mode: ScreenTimerMode) => {
    setScreenTimerMode(mode);
    if (mode !== 'off') resetScreenTimer();
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 z-[300] backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        role="dialog" aria-modal="true" aria-label="Wellbeing"
            className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[90vh] bg-[#0A0A0A]/95 backdrop-blur-xl rounded-t-3xl z-[301] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10 overflow-hidden"
      >
        <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />

        {/* Header */}
        <div className="px-6 flex items-center gap-3 pb-4 shrink-0 border-b border-white/5">
          {onBack && (
            <button onClick={onBack} aria-label="Back to settings" className="w-11 h-11 -ml-2 flex items-center justify-center hover:bg-white/10 rounded-full transition-colors text-white/70">
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <h2 className="text-xl font-bold text-white flex items-center gap-2 flex-1 min-w-0">
            <Timer className="w-5 h-5 text-neon-purple" /> Wellbeing
          </h2>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 flex items-center justify-center bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white/70 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 flex flex-col gap-6 pb-10">

          {/* Improvements round 8 (SET-I19): today's ring and the last 7 days. */}
          <WellbeingOverview limitMinutes={screenTimerMode === 'off' ? null : screenTimerDuration} />

          {/* Info banner */}
          <div className="flex gap-3 bg-neon-purple/10 border border-neon-purple/20 rounded-2xl p-4">
            <Info className="w-4 h-4 text-neon-purple shrink-0 mt-0.5" />
            <p className="text-white/60 text-xs leading-relaxed">
              Set a session limit to help manage your time on Skrim. We'll check in based on the mode you choose below. 💜
            </p>
          </div>

          {/* Mode selection */}
          <div>
            <p className="text-white/40 text-xs font-bold uppercase tracking-widest mb-3">Choose Mode</p>
            <div className="flex flex-col gap-2">
              {MODES.map((m) => (
                <div key={m.value} className="flex flex-col gap-2">
                <button
                  onClick={() => handleModeChange(m.value)}
                  className={`flex items-center gap-4 p-4 rounded-2xl border transition-all ${
                    screenTimerMode === m.value
                      ? modeColors[m.value]
                      : 'border-white/5 bg-transparent hover:bg-white/5'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    screenTimerMode === m.value ? 'bg-white/10' : 'bg-white/5'
                  } ${m.color}`}>
                    {m.icon}
                  </div>
                  <div className="flex-1 text-left">
                    <p className={`font-bold text-sm ${screenTimerMode === m.value ? 'text-white' : 'text-white/60'}`}>
                      {m.label}
                    </p>
                    <p className="text-white/40 text-xs mt-0.5">{m.desc}</p>
                  </div>
                  {screenTimerMode === m.value && (
                    <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#B026FF] to-[#00F0FF] flex items-center justify-center shrink-0" aria-label="Chosen">
                      <Check className="w-4 h-4 text-white" />
                    </span>
                  )}
                </button>
                {/* Improvements round 8 (SET-I19): the time choices open under the chosen mode. */}
                {screenTimerMode === m.value && m.value !== 'off' && (
                  <div className="pl-2">
                    <p className="text-white/40 text-xs font-bold uppercase tracking-widest mb-2">Session length</p>
                    <div className="grid grid-cols-3 gap-2">
                      {DURATIONS.map((d) => (
                        <button
                          key={d.value}
                          onClick={() => { setScreenTimerDuration(d.value); resetScreenTimer(); }}
                          className={`py-3 rounded-2xl border text-sm font-bold transition-all active:scale-95 ${
                            screenTimerDuration === d.value
                              ? screenTimerMode === 'reminder'
                                ? 'bg-[#00F0FF]/20 border-[#00F0FF]/40 text-[#00F0FF]'
                                : screenTimerMode === 'soft_lock'
                                ? 'bg-[#B026FF]/20 border-[#B026FF]/40 text-[#B026FF]'
                                : 'bg-red-500/20 border-red-500/40 text-red-400'
                              : 'bg-white/5 border-white/10 text-white/50 hover:bg-white/10'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                </div>
              ))}
            </div>
          </div>

          {/* Improvements round 8 (SET-I19): Bedtime. */}
          <BedtimeSection />

          {/* Summary */}
          {screenTimerMode !== 'off' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center"
            >
              <p className="text-white/40 text-xs mb-1">Current setting</p>
              <p className="text-white font-black text-lg">
                {MODES.find(m => m.value === screenTimerMode)?.label} after{' '}
                {DURATIONS.find(d => d.value === screenTimerDuration)?.label}
              </p>
              <p className="text-white/30 text-xs mt-1">Counts the time the app is open. Starts again after a break of 30 minutes or more.</p>
            </motion.div>
          )}
        </div>
      </motion.div>
    </>
  );
};
