/**
 * 2.5D round 8 — the Daily Mission reward chest, in CSS and SVG instead of
 * 3D. The chest drops in, its lid swings open, coins pop out in a fan and
 * the number counts up to exactly what the server already credited. It is
 * never a random or surprise amount, and chests are never sold. Tap to skip
 * to the end. It shows at once on every phone and laptop (nothing to
 * download). When the device asks for less motion it shows open, with the
 * coins out and the final number.
 */
import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { reducedMotion } from '../../lib/threeD';

/** How many coin shapes pop out for a reward: 3 to 12 (decoration only). */
export function chestCoinCount(coins: number): number {
  if (!Number.isFinite(coins) || coins <= 0) return 3;
  return Math.max(3, Math.min(12, Math.round(3 + Math.log10(coins) * 2)));
}

export function RewardChest({ coins, big = false }: { coins: number; big?: boolean }) {
  const [still] = useState(() => reducedMotion());
  const [done, setDone] = useState(still);
  const [shown, setShown] = useState(still ? coins : 0);
  const n = chestCoinCount(coins) + (big ? 3 : 0);
  const scale = big ? 1.15 : 1;

  // Count up over about a second, after the lid opens.
  useEffect(() => {
    if (done) { setShown(coins); return; }
    let raf = 0;
    const start = performance.now() + 700;
    const step = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - start) / 1000));
      setShown(Math.round(coins * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(step); else setDone(true);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [coins, done]);

  const open = done || !still;
  return (
    <div
      className="w-full h-44 mb-4 relative flex items-end justify-center select-none"
      role="img"
      aria-label={`A treasure chest opens with ${coins.toLocaleString()} coins`}
      onClick={() => setDone(true)}
      style={{ perspective: 700 }}
    >
      {/* Glow behind */}
      <div className="absolute left-1/2 bottom-8 -translate-x-1/2 w-40 h-24 rounded-full bg-yellow-300/25 blur-2xl" aria-hidden />
      {/* Coins */}
      {Array.from({ length: n }, (_, i) => {
        const a = n <= 1 ? 0 : (i / (n - 1) - 0.5) * 2.2;
        const x = Math.sin(a) * 78 * scale;
        const y = -(70 + Math.cos(a) * 30 + (i % 2) * 10) * scale;
        return (
          <motion.div
            key={i}
            aria-hidden
            className="absolute left-1/2 bottom-12 w-6 h-6 -ml-3 rounded-full"
            style={{ background: 'radial-gradient(circle at 35% 30%, #fff4b8, #ffd34d 45%, #c98a05)', boxShadow: '0 3px 6px rgba(0,0,0,0.45), inset 0 0 0 2px rgba(255,255,255,0.35)' }}
            initial={still ? { x, y, opacity: 1 } : { x: 0, y: 0, opacity: 0, rotateY: 0 }}
            animate={done ? { x, y, opacity: 1, rotateY: 0 } : { x, y, opacity: 1, rotateY: 360 }}
            transition={done ? { duration: 0 } : { delay: 0.6 + i * 0.05, duration: 0.8, ease: 'easeOut' }}
          />
        );
      })}
      {/* Chest */}
      <motion.div
        className="relative mb-2"
        style={{ width: 112 * scale, height: 72 * scale, transformStyle: 'preserve-3d', filter: 'drop-shadow(0 14px 12px rgba(0,0,0,0.6))' }}
        initial={still ? false : { y: -60, scale: 0.6, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ type: 'spring', bounce: 0.45, duration: 0.6 }}
      >
        {/* Lid, hinged at its back edge */}
        <motion.div
          aria-hidden
          className="absolute left-0 right-0 rounded-t-[18px]"
          style={{
            top: -26 * scale,
            height: 30 * scale,
            transformOrigin: '50% 0%',
            background: 'linear-gradient(180deg, #c0752a, #7a3f12)',
            boxShadow: 'inset 0 0 0 3px #f5c542, inset 0 6px 8px rgba(255,255,255,0.18)',
          }}
          initial={still ? { rotateX: 115 } : { rotateX: 0 }}
          animate={{ rotateX: open ? 115 : 0 }}
          transition={done && still ? { duration: 0 } : { delay: 0.35, duration: 0.5, ease: 'easeOut' }}
        />
        {/* Body */}
        <div
          className="absolute inset-0 rounded-b-xl rounded-t-sm"
          style={{ background: 'linear-gradient(180deg, #a85a1f, #5e2d0c)', boxShadow: 'inset 0 0 0 3px #f5c542, inset 0 -10px 14px rgba(0,0,0,0.35)' }}
          aria-hidden
        >
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-4 bg-[#f5c542]/80" />
          <div className="absolute left-1/2 top-3 -translate-x-1/2 w-5 h-6 rounded bg-[#ffe27a] shadow" />
        </div>
      </motion.div>
      {/* Exact amount */}
      <div className="absolute top-1 left-0 right-0 text-center text-2xl font-black text-yellow-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" aria-hidden>
        +{shown.toLocaleString()}
      </div>
    </div>
  );
}

export default RewardChest;
