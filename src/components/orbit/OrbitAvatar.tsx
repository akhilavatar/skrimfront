import React, { useState } from 'react';

const COLORS = ['#B026FF', '#00B8D9', '#F97316', '#22C55E', '#E11D74', '#6366F1', '#EAB308', '#14B8A6'];

function colorFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

/**
 * An Orbit person's picture: their photo when they've added one, otherwise
 * a coloured circle with the first letter of their nickname. (Profiles
 * without a photo used to show a broken image.)
 */
export function OrbitAvatar({ src, name, size = 56, className = '' }: { src?: string | null; name: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const letter = (name || '?').trim().charAt(0).toUpperCase() || '?';
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className={`rounded-full object-cover ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={name}
      className={`rounded-full flex items-center justify-center font-black text-white select-none ${className}`}
      style={{ width: size, height: size, background: colorFor(name || '?'), fontSize: Math.round(size * 0.42) }}
    >
      {letter}
    </div>
  );
}
