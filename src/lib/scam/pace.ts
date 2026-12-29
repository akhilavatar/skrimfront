/**
 * UPI Scam Buster — round 7: time that fits what you have to read.
 *
 * - A long message gets more seconds than a short one (about 3 words a second,
 *   plus a moment to decide), and the round's clock is the sum of its messages,
 *   never less than the round's own time.
 * - The first 20 rounds of world 1 get at least 45 seconds, so new players learn
 *   without rushing.
 * - Each message has its own thin bar: the speed bonus runs out over that
 *   message's window, which is longer for longer messages.
 * - Parents mode gives twice the time and twice the window (PARENTS_TIME).
 * - Daily and weekly rounds have the same messages in the same order for everyone,
 *   so the time depends only on the messages and the language they are read in.
 */
import type { RoundDef } from './sim';

/** Words read a second, and the seconds to decide after reading. */
export const READ_WPS = 3;
export const DECIDE = 3;
/** Seconds one message gets at least and at most. */
export const MSG_MIN = 5, MSG_MAX = 16;
/** The first rounds of world 1 get at least this long. */
export const EASY_ROUNDS = 20, EASY_TIME = 45;

/** Words in a message (any language: runs of letters or numbers between spaces). */
export function words(text: string): number {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** Seconds to read and decide one message. */
export function readSeconds(text: string): number {
  return Math.max(MSG_MIN, Math.min(MSG_MAX, DECIDE + words(text) / READ_WPS));
}

/** The speed-bonus window for one message (a little over half its reading time, 4 to 9 seconds), times `slow`. */
export function msgWindow(text: string, slow = 1): number {
  return Math.round(Math.max(4, Math.min(9, readSeconds(text) * 0.6)) * slow * 10) / 10;
}

/**
 * Seconds for the whole round: the messages' reading time (a challenge gets 85% of it),
 * never less than the round's own time, 45 at least for the first rounds of world 1, times `slow`.
 */
export function roundTime(round: RoundDef, texts: string[], slow = 1, special = false): number {
  const byText = Math.ceil(texts.reduce((a, t) => a + readSeconds(t), 0) * (round.kind === 'challenge' ? 0.85 : 1));
  let t = Math.max(round.time, byText);
  if (!special && round.world === 1 && round.id <= EASY_ROUNDS) t = Math.max(t, EASY_TIME);
  return Math.round(t * slow);
}
