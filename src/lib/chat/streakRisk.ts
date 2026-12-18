/**
 * CON-I18 — "about to break" streak nudge.
 * The server counts streak days by the India date (Asia/Kolkata, UTC+5:30,
 * no daylight saving), so an at-risk streak breaks at the next IST midnight.
 */
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Milliseconds until the next midnight in India. */
export function msUntilIndiaMidnight(now: number = Date.now()): number {
  const istNow = now + IST_OFFSET_MS;
  const sinceMidnight = ((istNow % DAY_MS) + DAY_MS) % DAY_MS;
  return DAY_MS - sinceMidnight;
}

/** Whole hours left (at least 1) before an at-risk streak breaks. */
export function streakHoursLeft(now: number = Date.now()): number {
  return Math.max(1, Math.ceil(msUntilIndiaMidnight(now) / (60 * 60 * 1000)));
}

export function streakLeftLabel(now: number = Date.now()): string {
  const ms = msUntilIndiaMidnight(now);
  if (ms < 60 * 60 * 1000) return `${Math.max(1, Math.ceil(ms / 60000))}m left`;
  return `${streakHoursLeft(now)}h left`;
}

export function isStreakAtRisk(bond: { count?: number; atRisk?: boolean; doneToday?: boolean } | null | undefined): boolean {
  return !!bond && (bond.count ?? 0) > 0 && !!bond.atRisk && !bond.doneToday;
}
