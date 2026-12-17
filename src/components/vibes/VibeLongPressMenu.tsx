// Improvements round 7 (VIB-I10): hold a Vibe (or right-click it on a
// computer) for its menu, and swipe left or right to move between Vibes.
import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bookmark, Repeat, Link2, Flag, EyeOff, X } from 'lucide-react';
import { LONG_PRESS_MS, isLongPress, swipeDirection } from '../../lib/vibes/round7';

/**
 * Pointer handlers for one Vibe card: a long press opens the menu, a
 * sideways swipe goes to the next (left) or previous (right) Vibe. The tap
 * that ends a long press or a swipe is swallowed so it doesn't also pause
 * the video or count as a double-tap.
 */
export function useVibeGestures({ onLongPress, onNext, onPrev }: { onLongPress: () => void; onNext: () => void; onPrev: () => void }) {
  const st = useRef<{ x: number; y: number; t: number; moved: number; timer: ReturnType<typeof setTimeout> | null; fired: boolean; swallow: boolean }>({ x: 0, y: 0, t: 0, moved: 0, timer: null, fired: false, swallow: false });
  const clear = () => { if (st.current.timer) { clearTimeout(st.current.timer); st.current.timer = null; } };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== undefined && e.button !== 0) return;
      // Buttons inside the card (react, follow, #tags) keep their own taps.
      if ((e.target as HTMLElement)?.closest?.('button, a, input, textarea, [data-no-vibe-gesture]')) return;
      clear();
      st.current = { x: e.clientX, y: e.clientY, t: Date.now(), moved: 0, timer: null, fired: false, swallow: false };
      st.current.timer = setTimeout(() => {
        if (isLongPress(Date.now() - st.current.t, st.current.moved)) {
          st.current.fired = true;
          st.current.swallow = true;
          try { navigator.vibrate?.(12); } catch { /* not supported */ }
          onLongPress();
        }
      }, LONG_PRESS_MS);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!st.current.t) return;
      st.current.moved = Math.max(st.current.moved, Math.hypot(e.clientX - st.current.x, e.clientY - st.current.y));
      if (st.current.moved > 10) clear();
    },
    onPointerUp: (e: React.PointerEvent) => {
      clear();
      if (!st.current.t || st.current.fired) { st.current.t = 0; return; }
      const dir = swipeDirection(e.clientX - st.current.x, e.clientY - st.current.y);
      st.current.t = 0;
      if (dir !== 0) {
        st.current.swallow = true;
        if (dir === 1) onNext(); else onPrev();
      }
    },
    onPointerCancel: () => { clear(); st.current.t = 0; },
    onClickCapture: (e: React.MouseEvent) => {
      if (st.current.swallow) {
        st.current.swallow = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
    onContextMenu: (e: React.MouseEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea')) return;
      e.preventDefault();
      if (!st.current.fired) onLongPress();
      st.current.swallow = true;
    },
  };
}

export function VibeLongPressMenu({
  isOpen, onClose, saved, isOwn, canLink, onToggleSave, onReshare, onCopyLink, onReport, onNotInterested,
}: {
  isOpen: boolean;
  onClose: () => void;
  saved: boolean;
  isOwn: boolean;
  canLink: boolean;
  onToggleSave: () => void;
  onReshare: () => void;
  onCopyLink: () => void;
  onReport: () => void;
  onNotInterested: () => void;
}) {
  const item = (label: string, Icon: any, onClick: () => void, tone = 'text-white', testId?: string) => (
    <button
      type="button"
      data-testid={testId}
      onClick={() => { onClose(); onClick(); }}
      className={`w-full min-h-12 flex items-center gap-3 px-4 rounded-2xl hover:bg-white/10 active:bg-white/15 text-left text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue ${tone}`}
    >
      <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
      {label}
    </button>
  );
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-[95] backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            role="dialog" aria-modal="true" aria-label="Vibe options"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 md:left-1/2 md:-translate-x-1/2 md:max-w-md z-[96] bg-[#0d0010] rounded-t-3xl border-t border-neon-purple/30 shadow-[0_-8px_30px_rgba(176,38,255,0.25)] px-3 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
            data-testid="vibe-long-press-menu"
          >
            <div className="flex items-center justify-between px-2 pb-2">
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />
              <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-2 min-w-11 min-h-11 inline-flex items-center justify-center text-white/60 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            {item(saved ? 'Remove from Saved' : 'Save', Bookmark, onToggleSave, 'text-white', 'vibe-menu-save')}
            {!isOwn && item('Re-share', Repeat, onReshare, 'text-white', 'vibe-menu-reshare')}
            {canLink && item('Copy link', Link2, onCopyLink, 'text-white', 'vibe-menu-copy')}
            {!isOwn && item('Not interested', EyeOff, onNotInterested, 'text-white', 'vibe-menu-hide')}
            {!isOwn && item('Report', Flag, onReport, 'text-red-400', 'vibe-menu-report')}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
