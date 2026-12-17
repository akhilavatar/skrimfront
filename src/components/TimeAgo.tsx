import React, { useState } from 'react';

// Improvement round 3 (VIB-I03): short "2h", "3d" times; tap for the full date.

export function shortAgo(ms: number | undefined, now = Date.now()): string {
  if (!ms || Number.isNaN(ms)) return '';
  const mins = Math.max(0, Math.floor((now - ms) / 60000));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  const d = new Date(ms);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString('en-IN', sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fullDate(ms: number): string {
  return new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function TimeAgo({ ms, className = '' }: { ms: number | undefined; className?: string }) {
  const [full, setFull] = useState(false);
  if (!ms) return null;
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); setFull(v => !v); }}
      aria-label={full ? 'Show short time' : `Posted ${fullDate(ms)}`}
      title={fullDate(ms)}
      className={`inline-flex items-center ${className}`}
    >
      <time dateTime={new Date(ms).toISOString()}>{full ? fullDate(ms) : shortAgo(ms)}</time>
    </button>
  );
}
