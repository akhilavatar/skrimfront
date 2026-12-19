/**
 * Jyotish Mitra round 6 — today's Panchang in one line, for the Calendar tab.
 * Hides itself if the Panchang can't be loaded, so Calendar never breaks.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Sparkles } from 'lucide-react';
import { formatPanchangTime, getPanchang, getPanchangPlace, todayIn, type DailyPanchang } from '../../lib/jyotishApi';

export function PanchangCard({ className = '' }: { className?: string }) {
  const navigate = useNavigate();
  const [p, setP] = useState<DailyPanchang | null>(null);
  const place = getPanchangPlace();

  useEffect(() => {
    let live = true;
    getPanchang(todayIn(place.timeZone), place)
      .then((r) => live && setP(r.panchang))
      .catch(() => { /* stay hidden */ });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!p) return null;
  const tz = p.place.timeZone;
  const tithi = p.tithi[0];
  const rk = p.timings?.rahuKalam;
  return (
    <button
      type="button"
      onClick={() => navigate('/jyotish/panchang')}
      className={`text-left rounded-2xl bg-gradient-to-r from-amber-500/15 to-purple-500/15 border border-amber-400/25 p-3 flex items-center gap-3 ${className}`}
    >
      <Sparkles className="w-5 h-5 text-premium-gold shrink-0" aria-hidden />
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold text-white truncate">
          {tithi.paksha === 'shukla' ? 'Shukla' : 'Krishna'} {tithi.name} · {p.nakshatra[0].name}
        </span>
        <span className="block text-[11px] text-white/55 truncate">
          Today's Panchang, {place.label}{rk ? ` · Rahu Kalam ${formatPanchangTime(rk.start, tz)} to ${formatPanchangTime(rk.end, tz)}` : ''}
        </span>
      </span>
      <ChevronRight className="w-4 h-4 text-white/40 shrink-0" aria-hidden />
    </button>
  );
}
