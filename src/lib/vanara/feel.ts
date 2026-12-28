/**
 * Vanara Veer — game feel: how long the game holds still on a big hit (a
 * "hit pause"), how hard the camera shakes, and how the phone vibrates. Pure
 * numbers, kept apart from the drawing so they can be tested. The rules
 * (engine.ts) never see any of this, so replays and the level checker are
 * unchanged.
 */
import type { GameEvent } from './engine';

/** Hit pause in milliseconds for an event (the biggest one in a frame wins). */
export const HIT_PAUSE: Partial<Record<GameEvent, number>> = {
  hitCreature: 45, combo3: 90, calm: 70, bossHit: 110, bossCalm: 220, hit: 80, smash: 90,
};
/** Camera shake (strength, in world units) for an event. */
export const SHAKE: Partial<Record<GameEvent, number>> = {
  combo3: 0.12, calm: 0.06, bossStomp: 0.22, bossHit: 0.16, bossCalm: 0.3, hit: 0.14, fall: 0.1, smash: 0.2, quake: 0.18, power: 0.14, win: 0.08,
};
/** Phone vibration patterns (ms on, off, on…). Small, so it feels like a tap, not a buzz. */
export const BUZZ: Partial<Record<GameEvent, number | number[]>> = {
  hitCreature: 12, combo3: 25, calm: [15, 40, 15], bossHit: 35, bossCalm: [40, 60, 40, 60, 80], hit: 60, fall: 80, win: [30, 50, 30], smash: 40, jamun: 10,
};

/** The longest hit pause among events (0 for none). */
export function hitPauseFor(events: readonly GameEvent[]): number {
  let ms = 0;
  for (const e of events) ms = Math.max(ms, HIT_PAUSE[e] ?? 0);
  return ms;
}
/** The strongest shake among events (0 for none). */
export function shakeFor(events: readonly GameEvent[]): number {
  let a = 0;
  for (const e of events) a = Math.max(a, SHAKE[e] ?? 0);
  return a;
}
/** The vibration for the most important event, or null. */
export function buzzFor(events: readonly GameEvent[]): number | number[] | null {
  let best: number | number[] | null = null, bestLen = 0;
  for (const e of events) {
    const b = BUZZ[e]; if (b === undefined) continue;
    const len = Array.isArray(b) ? b.reduce((x, y) => x + y, 0) : b;
    if (len > bestLen) { best = b; bestLen = len; }
  }
  return best;
}

const VKEY = 'vanara_vibrate_v1';
/** Vibration on or off (this phone only; on unless turned off). */
export function loadVibrate(): boolean { try { return localStorage.getItem(VKEY) !== 'off'; } catch { return true; } }
export function saveVibrate(on: boolean) { try { localStorage.setItem(VKEY, on ? 'on' : 'off'); } catch { /* ignore */ } }
/** Vibrates the phone if it can and the player wants it. */
export function buzz(events: readonly GameEvent[]) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function' || !loadVibrateCached()) return;
  const b = buzzFor(events);
  if (b !== null) { try { navigator.vibrate(b); } catch { /* ignore */ } }
}
let cached: boolean | null = null;
function loadVibrateCached() { if (cached === null) cached = loadVibrate(); return cached; }
/** Call after the setting changes. */
export function vibrateChanged() { cached = null; }
