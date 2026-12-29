/**
 * Vikram aur Betaal — phone vibration: a light double tap for a right answer,
 * a longer shake for a wrong one and a tiny tick for a pick. On unless the
 * player turns it off in Settings (this phone only). Does nothing where the
 * phone or browser can't vibrate (iPhones, most computers).
 */
const KEY = 'betaal_vibrate_v1';

/** Vibration patterns (ms on, off, on…). Small, so it feels like a tap, not a buzz. */
export const BUZZ = {
  right: [20, 60, 30],
  wrong: [70, 50, 110],
  tick: 8,
} as const;
export type BuzzKind = keyof typeof BUZZ;

/** Vibration on or off (on unless turned off). */
export function loadVibrate(): boolean { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } }
export function saveVibrate(on: boolean) { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* ignore */ } }

/** True if this phone or browser can vibrate. */
export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

/** Vibrates for a kind of moment, if the phone can and the player wants it. Returns true if it asked the phone to. */
export function buzz(kind: BuzzKind): boolean {
  if (!canVibrate() || !loadVibrate()) return false;
  const p = BUZZ[kind];
  try { return navigator.vibrate(typeof p === 'number' ? p : [...p]) !== false; } catch { return false; }
}
export const buzzRight = () => buzz('right');
export const buzzWrong = () => buzz('wrong');
export const buzzTick = () => buzz('tick');
