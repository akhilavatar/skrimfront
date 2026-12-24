/** Vikram aur Betaal — India dates. A new riddle comes at midnight India time. */
const IST_MS = 5.5 * 3_600_000;
const DAY_MS = 86_400_000;

/** The India date (YYYY-MM-DD) at a moment. */
export function istDay(nowMs = Date.now()): string {
  return new Date(nowMs + IST_MS).toISOString().slice(0, 10);
}

/** Milliseconds until the next riddle (the next midnight in India). */
export function msToNextRiddle(nowMs = Date.now()): number {
  const ist = nowMs + IST_MS;
  return DAY_MS - (((ist % DAY_MS) + DAY_MS) % DAY_MS);
}

/** "5h 12m" or "12m 30s" for the countdown. */
export function countdown(ms: number): { h: number; m: number; s: number } {
  const t = Math.max(0, Math.floor(ms / 1000));
  return { h: Math.floor(t / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
}
