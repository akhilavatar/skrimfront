// Improvements round 4 (CON-I15): long chats draw only the newest messages
// and add older ones as you scroll up.
export const WINDOW_SIZE = 40;
export const WINDOW_STEP = 40;

/** Index of the first message to draw. Always includes `mustShowIndex` (a search hit or jump target). */
export function windowStart(total: number, shown: number, mustShowIndex = -1): number {
  let start = Math.max(0, total - Math.max(WINDOW_SIZE, shown));
  if (mustShowIndex >= 0 && mustShowIndex < start) start = Math.max(0, mustShowIndex - 10);
  return start;
}

/** How many to show after the reader reaches the top of what's drawn. */
export function growWindow(shown: number, total: number): number {
  return Math.min(total, shown + WINDOW_STEP);
}
