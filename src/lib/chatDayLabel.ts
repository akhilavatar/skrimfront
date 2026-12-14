/**
 * Day separators for the chat message list, grouped by the viewer's LOCAL
 * calendar day (browser timezone).
 */

const DAY_MS = 24 * 60 * 60 * 1000;

function validDate(ts: unknown): Date | null {
  if (typeof ts !== 'number' || !Number.isFinite(ts) || ts <= 0) return null;
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Local calendar-day key ("2026-11-3"), or null for a missing/invalid timestamp. */
export function chatDayKey(ts: unknown): string | null {
  const d = validDate(ts);
  return d ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : null;
}

/**
 * "Today", "Yesterday", a weekday name for the 2–6 days before that,
 * otherwise a short date ("3 Dec") — with the year only when it isn't the
 * current year ("3 Dec 2025"). A timestamp in the future (another day) gets
 * the short date. Returns null for a missing/invalid timestamp.
 */
export function chatDayLabel(ts: unknown, now: number = Date.now(), locale?: string | string[]): string | null {
  const d = validDate(ts);
  if (!d) return null;
  const today = new Date(now);
  // Midnight-to-midnight difference; Math.round absorbs DST 23h/25h days.
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOf(today) - startOf(d)) / DAY_MS);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays >= 2 && diffDays <= 6) return d.toLocaleDateString(locale, { weekday: 'long' });
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  if (d.getFullYear() !== today.getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString(locale, opts);
}

/**
 * For each message index, the day label to show ABOVE it (or null).
 * A message without a valid timestamp never starts a new day — it stays in
 * the previous message's day (leading untimed messages get no separator).
 */
export function chatDaySeparators(
  timestamps: unknown[],
  now: number = Date.now(),
  locale?: string | string[],
): (string | null)[] {
  let lastKey: string | null = null;
  return timestamps.map(ts => {
    const key = chatDayKey(ts);
    if (!key || key === lastKey) return null;
    lastKey = key;
    return chatDayLabel(ts, now, locale);
  });
}
