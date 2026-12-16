/**
 * CON-I08 — decide whether the chat list should follow new content to the
 * bottom. The list only follows when the reader is already near the bottom,
 * or when the newest message is one the user just sent. Otherwise a
 * "Jump to latest" pill is shown instead of yanking the reader down.
 */
export const NEAR_BOTTOM_PX = 120;

export function distanceFromBottom(el: { scrollHeight: number; scrollTop: number; clientHeight: number }): number {
  return Math.max(0, el.scrollHeight - el.scrollTop - el.clientHeight);
}

export function isNearBottom(el: { scrollHeight: number; scrollTop: number; clientHeight: number }, threshold = NEAR_BOTTOM_PX): boolean {
  return distanceFromBottom(el) <= threshold;
}

export interface FollowInput {
  /** Was the reader near the bottom just before this change rendered? */
  wasNearBottom: boolean;
  /** Id of the newest message before the change. */
  prevLastId: string | null;
  /** Id of the newest message now. */
  lastId: string | null;
  /** True when the newest message is the user's own. */
  lastIsMine: boolean;
}

export type FollowDecision = 'follow' | 'stay' | 'stay-new';

/**
 * 'follow'   — scroll to the bottom.
 * 'stay'     — keep position, nothing new at the bottom (edit, reaction, vote).
 * 'stay-new' — keep position and show the pill: a new message arrived below.
 */
export function decideFollow(input: FollowInput): FollowDecision {
  const newAtBottom = input.lastId !== null && input.lastId !== input.prevLastId;
  if (newAtBottom && input.lastIsMine) return 'follow';
  if (input.wasNearBottom) return 'follow';
  return newAtBottom ? 'stay-new' : 'stay';
}
