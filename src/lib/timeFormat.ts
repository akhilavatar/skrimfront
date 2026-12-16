/**
 * Low CON-B23: one time style everywhere. The same message showed "12:04 am",
 * "01:34 PM", "18:34" or "03:34" depending on the browser language. Times
 * now follow the device's 12- or 24-hour setting and always look the same:
 * "9:05 AM" or "21:05".
 */
let cachedHour12: boolean | null = null;

export function uses12HourClock(): boolean {
  if (cachedHour12 !== null) return cachedHour12;
  try {
    const opts = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions() as Intl.ResolvedDateTimeFormatOptions & { hourCycle?: string };
    cachedHour12 = opts.hourCycle ? opts.hourCycle === 'h12' || opts.hourCycle === 'h11' : !!opts.hour12;
  } catch {
    cachedHour12 = true;
  }
  return cachedHour12;
}

function isEnglishDevice(): boolean {
  try { return /^en\b/i.test(new Intl.DateTimeFormat().resolvedOptions().locale || 'en'); } catch { return true; }
}

/** "9:05 AM" on a 12-hour device, "21:05" on a 24-hour one. */
export function formatClock(input: Date | number | string): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  if (uses12HourClock()) {
    // Low round 9 (VEL-B11): a phone set to another language gets its own
    // morning/evening words (Hindi showed the date in Hindi but "PM" in English).
    if (!isEnglishDevice()) {
      try { return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', hour12: true }).format(d); } catch { /* fall through */ }
    }
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
  }
  return `${String(h).padStart(2, '0')}:${m}`;
}

/** "just now", "5m ago", "2h ago", "3d ago", then a short date. */
export function formatAgo(input: Date | number | string, now: number = Date.now()): string {
  const t = (input instanceof Date ? input : new Date(input)).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** Test hook. */
export function __resetClockCache(): void { cachedHour12 = null; }
