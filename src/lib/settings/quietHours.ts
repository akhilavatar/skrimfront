/**
 * Improvements round 2 (SET-I13): quiet times for notifications on this
 * device. While quiet, new notifications still arrive and still show in the
 * list, but they make no sound. Two kinds:
 *  - a snooze for the next hour or until morning (7 am)
 *  - daily quiet hours, by default 10 pm to 7 am
 */
export interface QuietSettings {
  /** Epoch ms; quiet until then. null = no snooze. */
  snoozeUntil: number | null;
  quietHoursEnabled: boolean;
  /** "HH:MM", 24-hour clock. */
  quietStart: string;
  quietEnd: string;
}

export const DEFAULT_QUIET: QuietSettings = { snoozeUntil: null, quietHoursEnabled: false, quietStart: '22:00', quietEnd: '07:00' };
const KEY = 'skrimchat_notif_quiet';

function minutesOf(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return 0;
  return (Number(m[1]) % 24) * 60 + (Number(m[2]) % 60);
}

/** True when the clock time is inside start→end (which may cross midnight). */
export function inQuietHours(now: Date, start: string, end: string): boolean {
  const n = now.getHours() * 60 + now.getMinutes();
  const s = minutesOf(start);
  const e = minutesOf(end);
  if (s === e) return false;
  return s < e ? n >= s && n < e : n >= s || n < e;
}

export function isQuiet(now: Date, q: QuietSettings): boolean {
  if (q.snoozeUntil && now.getTime() < q.snoozeUntil) return true;
  return q.quietHoursEnabled && inQuietHours(now, q.quietStart, q.quietEnd);
}

/** The next time the clock reads `morning` (default 7:00), after `now`. */
export function nextMorning(now: Date, morning = '07:00'): number {
  const t = new Date(now);
  const mins = minutesOf(morning);
  t.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1);
  return t.getTime();
}

export function loadQuiet(): QuietSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_QUIET };
    const v = JSON.parse(raw);
    return {
      snoozeUntil: typeof v.snoozeUntil === 'number' ? v.snoozeUntil : null,
      quietHoursEnabled: v.quietHoursEnabled === true,
      quietStart: typeof v.quietStart === 'string' ? v.quietStart : DEFAULT_QUIET.quietStart,
      quietEnd: typeof v.quietEnd === 'string' ? v.quietEnd : DEFAULT_QUIET.quietEnd,
    };
  } catch {
    return { ...DEFAULT_QUIET };
  }
}

export function saveQuiet(q: QuietSettings): void {
  try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* storage full or blocked */ }
}

export function isQuietNow(): boolean {
  return isQuiet(new Date(), loadQuiet());
}
