// Improvements round 7 (Discover): the Follow preview row and the Top
// Creators chip bar.
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listVibes, vibeViewToLegacyShape } from '../../lib/pulseContentApi';
import { VibeCover } from '../VibeCover';
import { CREATOR_CHIPS, type CreatorChip } from '../../lib/discover/round7';
import { useAuthStore } from '../../store/authStore';

/**
 * DIS-I06: right after you follow someone from Discover, their 3 newest
 * Vibes show in a row under their name, so you see what you followed
 * without opening their profile. Shows nothing if they have no Vibes.
 */
export function LatestVibesRow({ userId, name }: { userId: string; name?: string }) {
  const navigate = useNavigate();
  const [vibes, setVibes] = useState<any[] | null>(null);
  useEffect(() => {
    let active = true;
    const me = String(useAuthStore.getState().user?.sub || '');
    listVibes({ authorIds: [userId], limit: 3 })
      .then((list) => { if (active) setVibes(list.filter((v) => !v.resharedFromContentId).slice(0, 3).map((v) => vibeViewToLegacyShape(v, me))); })
      .catch(() => { if (active) setVibes([]); });
    return () => { active = false; };
  }, [userId]);

  if (vibes === null) {
    return (
      <div className="flex gap-2 mt-2" aria-hidden="true">
        {[0, 1, 2].map((i) => <div key={i} className="w-16 h-24 rounded-xl bg-white/5 animate-pulse" />)}
      </div>
    );
  }
  if (vibes.length === 0) return null;
  return (
    <div className="mt-2" data-testid="latest-vibes-row">
      <p className="text-white/60 text-xs font-semibold mb-1.5">Latest from {name || 'them'}</p>
      <div className="flex gap-2">
        {vibes.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={(e) => { e.stopPropagation(); navigate(`/vibes?id=${encodeURIComponent(v.serverVibeId || v.id)}`); }}
            aria-label={`Open ${name || 'their'} Vibe${v.caption ? `: ${String(v.caption).slice(0, 40)}` : ''}`}
            className="relative w-16 h-24 rounded-xl overflow-hidden border border-white/10 bg-black shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:shadow-[0_0_14px_rgba(0,240,255,0.5)]"
          >
            <VibeCover vibe={v} className="opacity-90" />
          </button>
        ))}
      </div>
    </div>
  );
}

/** DIS-I08: Top, Near me, My language, New this week, Following. */
export function CreatorChipBar({ value, onChange }: { value: CreatorChip; onChange: (c: CreatorChip) => void }) {
  return (
    <div role="tablist" aria-label="Which creators" className="flex gap-2 overflow-x-auto no-scrollbar px-4 pb-3">
      {CREATOR_CHIPS.map((c) => (
        <button
          key={c.id}
          type="button"
          role="tab"
          aria-selected={value === c.id}
          onClick={() => onChange(c.id)}
          className={`chip whitespace-nowrap min-h-11 text-sm font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue ${value === c.id ? 'chip-selected shadow-[0_0_12px_rgba(176,38,255,0.45)]' : 'hover:bg-white/10'}`}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
