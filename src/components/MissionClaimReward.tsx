import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { can3D, prefers3D, setPrefers3D, COINS_3D_KEY } from '../lib/threeD';
import { loadChest } from '../lib/three/chestLoader';

/**
 * Standalone success animation for a real Daily Mission coin claim
 * (userStatsApi.ts's claimMission -> POST /daily-missions/:missionKey/claim,
 * coins already credited server-side by the time this renders — this is
 * purely a "here's what you got" confirmation, never itself a trigger for
 * anything). Mirrors SharedPaymentModal.tsx's `success` phase (bouncing
 * emoji, headline, detail, single primary button) — the app's existing
 * coin-reward visual language — as a small standalone overlay rather than
 * pulling in that whole payment-flow component, since there is no payment
 * step here.
 *
 * 3D round C1: on phones that can run 3D, a chest opens and the coins rise
 * instead of the bouncing 🪙. It shows only the amount already credited —
 * never a random or surprise amount, and chests are never sold. If the 3D
 * code isn't ready within about half a second, or the phone asks for reduced
 * motion, the bouncing coin shows as before. "Show without 3D" is remembered.
 */
export function MissionClaimReward({ coins, onClose, big = false }: { coins: number | null; onClose: () => void; /** 3D round C2: all of today's missions are now claimed — a bigger chest. */ big?: boolean }) {
  return (
    <AnimatePresence>
      {coins !== null && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 pointer-events-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 10 }}
            transition={{ type: 'spring', bounce: 0.4, duration: 0.5 }}
            className="relative z-10 w-full max-w-xs bg-skrim-surface/95 border border-white/10 rounded-3xl p-8 flex flex-col items-center text-center shadow-[0_0_50px_rgba(0,0,0,0.5)]"
          >
            <RewardPicture coins={coins ?? 0} big={big} />
            <h2 className="text-2xl font-black text-white mb-2">+{coins?.toLocaleString()} coins!</h2>
            <p className="text-[14px] text-white/60 mb-8 max-w-[240px] leading-relaxed">
              {big ? "All of today's missions are done — coins have been added to your wallet." : 'Mission complete — coins have been added to your wallet.'}
            </p>
            <button
              onClick={onClose}
              className="w-full py-4 rounded-xl font-bold uppercase tracking-widest text-white shadow-[0_4px_20px_rgba(176,38,255,0.3)] bg-gradient-to-r from-neon-purple to-neon-blue active:scale-95 transition-transform"
            >
              Nice!
            </button>
            <No3DButton />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** The picture at the top: the 3D chest when it can show quickly, else the bouncing coin. */
function RewardPicture({ coins, big }: { coins: number; big: boolean }) {
  const [want] = useState(() => can3D() && prefers3D(COINS_3D_KEY));
  const [phase, setPhase] = useState<'loading' | '3d' | '2d'>(want ? 'loading' : '2d');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<{ dispose(): void; skip(): void } | null>(null);

  useEffect(() => {
    if (!want) return;
    let cancelled = false;
    const late = setTimeout(() => { if (!handle.current) { cancelled = true; setPhase('2d'); } }, 600);
    loadChest()
      .then(({ create }) => {
        if (cancelled || !canvasRef.current) return;
        handle.current = create(canvasRef.current, { coins, label: `+${coins.toLocaleString()}`, big });
        setPhase('3d');
      })
      .catch(() => { if (!cancelled) setPhase('2d'); });
    return () => { cancelled = true; clearTimeout(late); handle.current?.dispose(); handle.current = null; };
  }, [want, coins, big]);

  if (phase === '2d') {
    return (
      <motion.div
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="text-6xl mb-5 drop-shadow-[0_0_30px_rgba(255,215,0,0.5)]"
        aria-hidden="true"
      >
        🪙
      </motion.div>
    );
  }
  return (
    <div className="w-full h-44 mb-4 rounded-2xl overflow-hidden relative">
      <canvas
        ref={canvasRef}
        className="w-full h-full block touch-none"
        role="img"
        aria-label={`A treasure chest opens with ${coins.toLocaleString()} coins`}
        onClick={() => handle.current?.skip()}
      />
      {phase === 'loading' && <span className="absolute inset-0 flex items-center justify-center text-5xl" aria-hidden="true">🪙</span>}
    </div>
  );
}

/** Small "Show without 3D" choice, remembered on this device (only when 3D could show). */
function No3DButton() {
  const [shown, setShown] = useState(() => can3D() && prefers3D(COINS_3D_KEY));
  if (!shown) return null;
  return (
    <button
      type="button"
      onClick={() => { setPrefers3D(false, COINS_3D_KEY); setShown(false); }}
      className="mt-3 min-h-9 px-3 rounded-full text-[11px] font-bold text-white/50"
    >
      Show rewards without 3D next time
    </button>
  );
}
