import React, { useState } from 'react';

const COLORS = ['#B026FF', '#00B8D9', '#F97316', '#22C55E', '#E11D74', '#6366F1', '#EAB308', '#14B8A6'];

function colorFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

/**
 * A person's photo, or a coloured circle with their first letter when they
 * have no photo (or it fails to load) — instead of a broken image icon.
 */
export function UserAvatar({ src, name, size = 40, className = '' }: { src?: string | null; name: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const clean = (name || '?').replace(/^@/, '').trim();
  const letter = clean.charAt(0).toUpperCase() || '?';
  const usable = !!src && !failed && !/^data:image\/svg\+xml.*%3Ctext/i.test(src);
  if (usable) {
    return (
      <img
        src={src!}
        alt=""
        onError={() => setFailed(true)}
        className={`rounded-full object-cover shrink-0 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={clean || 'User'}
      className={`rounded-full flex items-center justify-center font-black text-white select-none shrink-0 ${className}`}
      style={{ width: size, height: size, background: colorFor(clean || '?'), fontSize: Math.round(size * 0.42) }}
    >
      {letter}
    </div>
  );
}
