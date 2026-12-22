/**
 * Jyotish Mitra round 40 — the Om sign, used as Jyotish Mitra's icon in place
 * of the general "sparkles" icon. It takes the same className as the other
 * icons (size from w-/h- classes, colour from text- classes), so it can stand
 * anywhere a lucide icon does, the sidebar included.
 */
import React from 'react';

export function OmIcon({ className = 'w-5 h-5', title }: { className?: string; title?: string }) {
  return (
    <span
      className={`${className} inline-flex items-center justify-center shrink-0 leading-none select-none`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true">
        <text
          x="12"
          y="13"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="21"
          fill="currentColor"
          fontFamily="'Noto Sans Devanagari','Mangal','Nirmala UI','Kohinoor Devanagari',sans-serif"
        >
          ॐ
        </text>
      </svg>
    </span>
  );
}

export default OmIcon;
