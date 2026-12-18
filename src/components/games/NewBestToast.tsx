import React, { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { NEW_BEST_EVENT } from '../../lib/games/round11';

/** Round 11 (GAM-I09): a short glowing "New best" when a classic game's best goes up. */
export function NewBestToast() {
  const [score, setScore] = useState<number | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ score: number }>).detail;
      if (!d) return;
      setScore(d.score);
      if (t) clearTimeout(t);
      t = setTimeout(() => setScore(null), 3500);
    };
    window.addEventListener(NEW_BEST_EVENT, on);
    return () => { window.removeEventListener(NEW_BEST_EVENT, on); if (t) clearTimeout(t); };
  }, []);
  if (score == null) return null;
  return (
    <div className="fixed top-16 inset-x-0 z-[650] flex justify-center pointer-events-none" role="status" aria-live="polite" data-testid="new-best">
      <span className="new-best-glow flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/15 border border-amber-400/50 text-amber-300 text-sm font-bold">
        <Trophy className="w-4 h-4" /> New best: {score}
      </span>
    </div>
  );
}
