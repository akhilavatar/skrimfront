import React from 'react';
import { motion, AnimatePresence } from 'motion/react';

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
 */
export function MissionClaimReward({ coins, onClose }: { coins: number | null; onClose: () => void }) {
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
            <motion.div
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="text-6xl mb-5 drop-shadow-[0_0_30px_rgba(255,215,0,0.5)]"
            >
              🪙
            </motion.div>
            <h2 className="text-2xl font-black text-white mb-2">+{coins?.toLocaleString()} coins!</h2>
            <p className="text-[14px] text-white/60 mb-8 max-w-[240px] leading-relaxed">
              Mission complete — coins have been added to your wallet.
            </p>
            <button
              onClick={onClose}
              className="w-full py-4 rounded-xl font-bold uppercase tracking-widest text-white shadow-[0_4px_20px_rgba(176,38,255,0.3)] bg-gradient-to-r from-neon-purple to-neon-blue active:scale-95 transition-transform"
            >
              Nice!
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
