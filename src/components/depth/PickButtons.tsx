/**
 * 2.5D round 1 — the same choices as a flat view's tappable parts, as real
 * buttons under it, so nobody has to hit a small planet or station and
 * screen readers get every choice. (The 3D frame had the same row.)
 */
import React from 'react';

export interface PickItem { id: string; label: string; active?: boolean }

export function PickButtons({ items, label, onPick }: { items: PickItem[]; label: string; onPick?: (id: string) => void }) {
  if (!items.length) return null;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          onClick={() => onPick?.(it.id)}
          aria-pressed={it.active}
          className={`min-h-9 px-3 rounded-full text-[11px] font-bold border ${it.active ? 'bg-white/15 border-white/30 text-white' : 'bg-white/5 border-white/10 text-white/75'}`}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

export default PickButtons;
