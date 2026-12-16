/**
 * Low round 10 (PRO-B06): Promote dates and money, shown the way they are.
 * Dates are the device's own calendar day (not UTC), and amounts keep
 * their paise (₹22.42, not ₹22).
 */

export function localIso(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Reads "2026-12-15" as that calendar day on this device. */
export function parseLocalIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function localIsoPlusDays(iso: string, days: number): string {
  const d = parseLocalIso(iso);
  d.setDate(d.getDate() + days);
  return localIso(d);
}

export function shortDate(iso: string): string {
  return parseLocalIso(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** ₹22.42, or ₹22 when there are no paise. */
export function rupeesFromPaise(paise: number): string {
  const r = paise / 100;
  return `₹${r.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export function daysLabel(n: number): string {
  return `${n} ${n === 1 ? 'day' : 'days'}`;
}
