/**
 * The feel kit: short vibrations for game moments. Android browsers support
 * it; iPhone browsers don't (nothing happens there), and the app version
 * can swap in the phone's own haptics later through setHapticsDriver.
 */
import { loadFeel } from './switches';

export type Buzz = 'tick' | 'bump' | 'hit' | 'win' | 'fail' | 'perfect';
const PATTERNS: Record<Buzz, number | number[]> = {
  tick: 12,
  bump: 30,
  hit: [40, 30, 60],
  win: [20, 40, 20, 40, 60],
  fail: 180,
  perfect: [15, 30, 15, 30, 15, 30, 80],
};

type Driver = (b: Buzz, pattern: number | number[]) => void;
let driver: Driver | null = null;
/** For the app version: hands vibrations to the phone's own haptics. */
export function setHapticsDriver(d: Driver | null) { driver = d; }

let lastAt = 0;
/** Vibrates for a game moment, if the vibration switch is on. Rate-limited so a burst of bumps stays gentle. */
export function buzz(b: Buzz) {
  try {
    if (!loadFeel().vibrate) return;
    const now = Date.now();
    if (b === 'tick' && now - lastAt < 60) return;
    lastAt = now;
    if (driver) { driver(b, PATTERNS[b]); return; }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(PATTERNS[b]);
  } catch { /* ignore */ }
}
