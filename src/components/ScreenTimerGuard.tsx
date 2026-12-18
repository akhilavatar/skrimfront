import { COLORS } from '../constants/colors';
import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, Bell, Lock, LogOut, X, Coffee, Timer } from 'lucide-react';
import { useSettingsStore } from '../store/settingsStore';
import { addUsageMs, isBedtimeNow, useRound8Prefs } from '../lib/settings/round8';

const BEDTIME_SHOWN_KEY = 'skrimchat_bedtime_shown';

interface ScreenTimerGuardProps {
  onLogout: () => void;
}

/**
 * Medium round 11 (SET-B05): the timer counts the time the app is actually
 * open on screen (not clock time since some start), and starts again after
 * a break of 30 minutes or more away from the app. "Snooze 30 min" really
 * waits 30 more minutes; "Dismiss" waits another full limit.
 */
const USAGE_KEY = 'skrimchat_screen_timer_usage';
const TICK_MS = 15_000;
const BREAK_RESET_MS = 30 * 60_000;
const SNOOZE_MS = 30 * 60_000;

interface Usage { usedMs: number; lastActiveAt: number; nextAlertMs: number | null }

function loadUsage(): Usage {
  try {
    const u = JSON.parse(localStorage.getItem(USAGE_KEY) || 'null');
    if (u && typeof u.usedMs === 'number' && typeof u.lastActiveAt === 'number') {
      if (Date.now() - u.lastActiveAt >= BREAK_RESET_MS) return { usedMs: 0, lastActiveAt: Date.now(), nextAlertMs: null };
      return { usedMs: u.usedMs, lastActiveAt: u.lastActiveAt, nextAlertMs: typeof u.nextAlertMs === 'number' ? u.nextAlertMs : null };
    }
  } catch { /* start fresh */ }
  return { usedMs: 0, lastActiveAt: Date.now(), nextAlertMs: null };
}

function saveUsage(u: Usage) {
  try { localStorage.setItem(USAGE_KEY, JSON.stringify(u)); } catch { /* ignore */ }
}

export const ScreenTimerGuard = ({ onLogout }: ScreenTimerGuardProps) => {
  const { screenTimerMode, screenTimerDuration } = useSettingsStore();

  const [showReminder, setShowReminder] = useState(false);
  const [showSoftLock, setShowSoftLock] = useState(false);
  const [showHardLogout, setShowHardLogout] = useState(false);
  const [countdown, setCountdown] = useState(30); // countdown for hard logout
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const usageRef = useRef<Usage>(loadUsage());
  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;

  const limitMs = screenTimerDuration * 60_000;

  // Improvements round 8 (SET-I19): Wellbeing's ring and 7-day bars count the
  // time Skrim is on screen on this phone, whatever the timer mode.
  useEffect(() => {
    let last = Date.now();
    const tick = () => {
      const now = Date.now();
      if (typeof document === 'undefined' || !document.hidden) addUsageMs(Math.min(now - last, TICK_MS * 2));
      last = now;
    };
    const onVisibility = () => { last = Date.now(); };
    document.addEventListener('visibilitychange', onVisibility);
    const id = setInterval(tick, TICK_MS);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisibility); };
  }, []);

  // Bedtime: one gentle note a night when Skrim is open during your hours.
  const r8 = useRound8Prefs();
  const [showBedtime, setShowBedtime] = useState(false);
  useEffect(() => {
    const check = () => {
      if (!isBedtimeNow(r8.bedtime)) return;
      const night = new Date(Date.now() - 12 * 3_600_000).toDateString();
      try {
        if (localStorage.getItem(BEDTIME_SHOWN_KEY) === night) return;
        localStorage.setItem(BEDTIME_SHOWN_KEY, night);
      } catch { /* storage unavailable */ }
      setShowBedtime(true);
    };
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [r8.bedtime?.enabled, r8.bedtime?.start, r8.bedtime?.end]);

  // Counts on-screen time and shows the right step when the limit is reached.
  useEffect(() => {
    if (screenTimerMode === 'off') return;
    let lastTick = Date.now();
    const tick = () => {
      const now = Date.now();
      const u = usageRef.current;
      if (now - u.lastActiveAt >= BREAK_RESET_MS) {
        u.usedMs = 0;
        u.nextAlertMs = null;
      }
      if (typeof document === 'undefined' || !document.hidden) {
        // A tick can't count more than twice its length (a sleeping phone
        // doesn't add hours of "use").
        u.usedMs += Math.min(now - lastTick, TICK_MS * 2);
        u.lastActiveAt = now;
      }
      lastTick = now;
      saveUsage(u);
      const due = u.nextAlertMs ?? limitMs;
      if (u.usedMs < due) return;
      if (screenTimerMode === 'reminder') setShowReminder(true);
      else if (screenTimerMode === 'soft_lock') setShowSoftLock(true);
      else if (screenTimerMode === 'hard_logout') setShowHardLogout((shown) => {
        if (!shown && !countdownRef.current) {
          setCountdown(30);
          countdownRef.current = setInterval(() => {
            setCountdown((prev) => {
              if (prev <= 1) {
                if (countdownRef.current) clearInterval(countdownRef.current);
                countdownRef.current = null;
                onLogoutRef.current();
                return 0;
              }
              return prev - 1;
            });
          }, 1000);
        }
        return true;
      });
    };
    // Low round 4 (SET-B07): check straight away on open and whenever the
    // app comes back on screen, not only on the next 15-second tick, so a
    // reload or tab switch can't hide a lock that is already due.
    const onVisibility = () => {
      lastTick = Date.now();
      if (!document.hidden) tick();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onVisibility);
    tick();
    const interval = setInterval(tick, TICK_MS);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onVisibility);
    };
  }, [screenTimerMode, limitMs]);

  // The logout countdown never outlives this screen.
  useEffect(() => () => {
    if (countdownRef.current) clearInterval(countdownRef.current);
    countdownRef.current = null;
  }, []);

  const waitFor = (ms: number) => {
    const u = usageRef.current;
    u.nextAlertMs = u.usedMs + ms;
    saveUsage(u);
  };

  const handleSnooze = () => {
    setShowReminder(false);
    waitFor(SNOOZE_MS);
  };

  const handleDismiss = () => {
    setShowReminder(false);
    waitFor(limitMs);
  };

  const handleContinue = () => {
    setShowSoftLock(false);
    waitFor(limitMs);
  };

  const formatDuration = (mins: number) => {
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  };

  return (
    <AnimatePresence>
      {/* ── TIER 1: REMINDER ── */}
      {showReminder && (
        <motion.div
          key="reminder"
          initial={{ opacity: 0, y: 80 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 80 }}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[9999] w-[90vw] max-w-sm"
        >
          <div className="bg-skrim-surface-7 border border-[#00F0FF]/40 rounded-2xl p-4 shadow-[0_0_30px_rgba(0,240,255,0.2)]">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#00F0FF]/20 flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5 text-[#00F0FF]" />
              </div>
              <div className="flex-1">
                <p className="font-bold text-white text-sm">Time Check 🕐</p>
                <p className="text-white/60 text-xs mt-0.5">
                  You've been on Skrim for <span className="text-[#00F0FF] font-semibold">{formatDuration(screenTimerDuration)}</span>. Time for a break?
                </p>
                <div className="flex gap-2 mt-3">
                  <button
                    onClick={handleSnooze}
                    className="flex-1 py-2 rounded-xl bg-[#00F0FF]/20 text-[#00F0FF] text-xs font-bold border border-[#00F0FF]/30 hover:bg-[#00F0FF]/30 transition"
                  >
                    Snooze 30 min
                  </button>
                  <button
                    onClick={handleDismiss}
                    className="flex-1 py-2 rounded-xl bg-white/5 text-white/60 text-xs font-bold border border-white/10 hover:bg-white/10 transition"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
              <button onClick={handleDismiss} aria-label="Dismiss reminder" className="w-11 h-11 -mt-2 -mr-2 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10 shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* ── TIER 2: SOFT LOCK ── */}
      {showSoftLock && (
        <motion.div
          key="softlock"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[9998] flex items-center justify-center"
        >
          {/* Blurred backdrop */}
          <div className="absolute inset-0 bg-black/70 backdrop-blur-md" />
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="relative bg-skrim-surface-7 border border-[#B026FF]/30 rounded-3xl p-8 mx-6 max-w-sm w-full shadow-[0_0_60px_rgba(176,38,255,0.2)] text-center"
          >
            <div className="w-16 h-16 rounded-full bg-[#B026FF]/20 flex items-center justify-center mx-auto mb-4">
              <Lock className="w-8 h-8 text-[#B026FF]" />
            </div>
            <h2 className="text-xl font-black text-white mb-2">Take a Break 🧘</h2>
            <p className="text-white/50 text-sm mb-1">
              You've been scrolling for
            </p>
            <p className="text-[#B026FF] font-black text-2xl mb-4">
              {formatDuration(screenTimerDuration)}
            </p>
            <p className="text-white/40 text-xs mb-6">
              Your screen is softly locked. Step away, hydrate, stretch — then come back!
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={handleContinue}
                className="w-full py-3 rounded-2xl bg-[#B026FF]/20 text-[#B026FF] font-bold border border-[#B026FF]/30 hover:bg-[#B026FF]/30 transition active:scale-95"
              >
                I'm back, Continue →
              </button>
              <div className="flex items-center gap-2 justify-center text-white/20 text-xs">
                <Coffee className="w-3 h-3" /> The timer starts again when you continue
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* ── TIER 3: HARD LOGOUT ── */}
      {showHardLogout && (
        <motion.div
          key="hardlogout"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[9999] flex items-center justify-center"
        >
          <div className="absolute inset-0 bg-black/90 backdrop-blur-xl" />
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0 }}
            className="relative bg-skrim-surface border border-red-500/30 rounded-3xl p-8 mx-6 max-w-sm w-full shadow-[0_0_80px_rgba(239,68,68,0.25)] text-center"
          >
            {/* Countdown ring */}
            <div className="relative w-24 h-24 mx-auto mb-5">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                <circle cx="48" cy="48" r="40" fill="none" stroke="rgba(239,68,68,0.15)" strokeWidth="6" />
                <circle
                  cx="48" cy="48" r="40"
                  fill="none"
                  stroke={COLORS.semantic.error}
                  strokeWidth="6"
                  strokeDasharray={`${2 * Math.PI * 40}`}
                  strokeDashoffset={`${2 * Math.PI * 40 * (1 - countdown / 30)}`}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 1s linear' }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-black text-red-400">{countdown}</span>
              </div>
            </div>

            <h2 className="text-xl font-black text-white mb-2">Session Ended 🔒</h2>
            <p className="text-white/50 text-sm mb-1">You've been on Skrim for</p>
            <p className="text-red-400 font-black text-2xl mb-3">{formatDuration(screenTimerDuration)}</p>
            <p className="text-white/40 text-xs mb-6">
              Logging you out automatically in <span className="text-red-400 font-bold">{countdown}s</span>. Your data is safe.
            </p>

            {/* SET-B07: Hard Logout is the limit you chose, so there's no
                "stay" button here; Soft Lock is the mode that lets you go on. */}
            <div className="flex gap-3">
              <button
                onClick={onLogout}
                className="flex-1 min-h-12 py-3 rounded-2xl bg-red-500/20 text-red-400 font-bold border border-red-500/30 hover:bg-red-500/30 transition active:scale-95 text-sm flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" /> Log Out Now
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
      {showBedtime && (
        <motion.div
          key="bedtime"
          initial={{ opacity: 0, y: 80 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 80 }}
          role="status"
          className="fixed left-4 right-4 bottom-[calc(var(--bottom-nav-h,64px)+16px)] z-[9998] max-w-md mx-auto rounded-2xl border border-[#00F0FF]/30 bg-[#0A0A12]/95 backdrop-blur-xl p-4 flex items-start gap-3"
        >
          <Clock className="w-5 h-5 text-[#00F0FF] shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-white font-bold text-sm">It's your bedtime</p>
            <p className="text-white/60 text-xs mt-0.5">You set Bedtime in Wellbeing. Skrim will still be here in the morning.</p>
          </div>
          <button type="button" aria-label="Close" onClick={() => setShowBedtime(false)} className="w-11 h-11 -mr-2 -mt-2 flex items-center justify-center text-white/60 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
