/**
 * Improvements round 2 (IDN-I05, SET-I07): quick statuses and when they
 * clear. The server keeps the clear time and hides the status after it.
 */
export const STATUS_MAX = 60;

export const STATUS_PRESETS: { emoji: string; text: string }[] = [
  { emoji: '🎮', text: 'Busy' },
  { emoji: '📚', text: 'Studying' },
  { emoji: '💼', text: 'At work' },
  { emoji: '✈️', text: 'Travelling' },
  { emoji: '🙏', text: 'Namaste' },
  { emoji: '📵', text: 'Out of network' },
];

export function presetStatus(p: { emoji: string; text: string }): string {
  return `${p.text} ${p.emoji}`;
}

export type ClearAfter = '1h' | 'today' | 'never';

export const CLEAR_AFTER_OPTIONS: { id: ClearAfter; label: string }[] = [
  { id: '1h', label: '1 hour' },
  { id: 'today', label: 'Today' },
  { id: 'never', label: "Don't clear" },
];

/** ISO time the status clears, or null for never. "Today" = midnight tonight on this phone. */
export function clearTimeFor(choice: ClearAfter, now: Date = new Date()): string | null {
  if (choice === 'never') return null;
  if (choice === '1h') return new Date(now.getTime() + 60 * 60 * 1000).toISOString();
  const end = new Date(now);
  end.setHours(23, 59, 59, 0);
  // Right before midnight, "today" would be almost nothing: give it the hour.
  if (end.getTime() - now.getTime() < 60 * 60 * 1000) return new Date(now.getTime() + 60 * 60 * 1000).toISOString();
  return end.toISOString();
}

/** "Clears at 6:30 PM" / "Clears tomorrow 1:00 AM", or null. */
export function clearsLabel(expiresAt: string | null | undefined, now: Date = new Date()): string | null {
  if (!expiresAt) return null;
  const t = new Date(expiresAt);
  if (Number.isNaN(t.getTime()) || t.getTime() <= now.getTime()) return null;
  const time = t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return t.toDateString() === now.toDateString() ? `Clears at ${time}` : `Clears tomorrow ${time}`;
}

export function counterText(text: string): string {
  return `${text.length}/${STATUS_MAX}`;
}
