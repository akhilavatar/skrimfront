/** Improvements round 10: Social Calendar helpers (pure, tested). */
import type { CalendarEventRow } from '../calendarApi';
import type { FestivalRegion } from '../festivals';

/** CAL-I05: the extra reminder choices shown in the form. */
export const EXTRA_OFFSETS = [14, 7, 3, 1] as const;

/** The phone's own time zone, sent with each reminder. */
export function deviceTimeZone(): string | null {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; }
}

/** "7d, 1d before + on the day · 8:30 am" for a reminder row. */
export function reminderSummary(ev: Pick<CalendarEventRow, 'remindDaysBefore' | 'remindOffsets' | 'remindTime'>): string {
  const days = Array.from(new Set([...(ev.remindOffsets || []), ev.remindDaysBefore].filter((d) => d > 0))).sort((a, b) => b - a);
  const base = days.length ? `${days.map((d) => `${d}d`).join(', ')} before + on the day` : 'On the day';
  return ev.remindTime ? `${base} · ${formatClock(ev.remindTime)}` : base;
}

export function formatClock(hhmm: string): string {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!m) return hhmm;
  const h = Number(m[1]);
  const suffix = h < 12 ? 'am' : 'pm';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m[2] === '00' ? `${h12} ${suffix}` : `${h12}:${m[2]} ${suffix}`;
}

/** CAL-I06: search by name or note. */
export function matchesQuery(ev: Pick<CalendarEventRow, 'personName' | 'note'>, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return ev.personName.toLowerCase().includes(t) || (ev.note || '').toLowerCase().includes(t);
}

/** CAL-I06: a month as weeks (Sunday first); null pads the edges. */
export function monthWeeks(year: number, month: number): (number | null)[][] {
  const first = new Date(year, month - 1, 1).getDay();
  const days = new Date(year, month, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Days of a month that have a reminder (Feb 29 shows on Feb 28 in other years). */
export function daysWithItems(items: { month: number; day: number }[], year: number, month: number): Set<number> {
  const last = new Date(year, month, 0).getDate();
  const out = new Set<number>();
  for (const it of items) if (it.month === month) out.add(Math.min(it.day, last));
  return out;
}

/** CAL-I04: the festival region picked on this phone. */
const REGION_KEY = 'skrim_festival_region';
export const REGION_CHOICES: { id: FestivalRegion; label: string }[] = [
  { id: 'all', label: 'All India' },
  { id: 'north', label: 'North' },
  { id: 'south', label: 'South' },
  { id: 'east', label: 'East' },
  { id: 'west', label: 'West' },
];
export function loadRegion(): FestivalRegion {
  try {
    const v = localStorage.getItem(REGION_KEY);
    return REGION_CHOICES.some((r) => r.id === v) ? (v as FestivalRegion) : 'all';
  } catch { return 'all'; }
}
export function saveRegion(r: FestivalRegion): void {
  try { localStorage.setItem(REGION_KEY, r); } catch { /* ignore */ }
}

/** CAL-I04: is there already a reminder for this festival day? */
export function hasFestivalReminder(events: Pick<CalendarEventRow, 'personName' | 'eventMonth' | 'eventDay'>[], f: { name: string; month: number; day: number }): boolean {
  return events.some((e) => e.personName === f.name && e.eventMonth === f.month && e.eventDay === f.day);
}
