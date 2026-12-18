// Improvements round 4 (CON-I07): what a touch on a message bubble meant.
export const SWIPE_REPLY_PX = 60;
export const DOUBLE_TAP_MS = 300;
export const MOVE_CANCELS_PRESS_PX = 10;

/** A sideways drag to the right that is mostly horizontal is a reply. */
export function isSwipeReply(dx: number, dy: number): boolean {
  return dx >= SWIPE_REPLY_PX && Math.abs(dy) < 30 && dx > Math.abs(dy) * 2;
}

/** How far the bubble follows the finger (it stops a little past the trigger point). */
export function swipeOffset(dx: number, dy: number): number {
  if (dx <= 0 || Math.abs(dy) > Math.abs(dx)) return 0;
  return Math.min(dx, SWIPE_REPLY_PX + 15);
}

export function movedTooFar(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) > MOVE_CANCELS_PRESS_PX;
}

export function isDoubleTap(lastTapAt: number, now: number): boolean {
  return lastTapAt > 0 && now - lastTapAt <= DOUBLE_TAP_MS;
}
