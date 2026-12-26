/**
 * 3D rounds J1/R1 — whether this phone should get 3D, and each section's
 * remembered 2D/3D choice. Shared by Jyotish Mitra and Skrim Rail.
 *
 * No 3D when the phone asks for reduced motion, looks slow (2 or fewer cores,
 * or 2 GB or less memory) or has no WebGL.
 */
export const JYOTISH_3D_KEY = 'skrim_jyotish_3d';
export const RAIL_3D_KEY = 'skrim_rail_3d';

/** Why this device gets no 3D, or null when it does. */
export type ThreeDBlock = 'reduced-motion' | 'few-cores' | 'low-memory' | 'no-webgl';

/**
 * The reason 3D is switched off on this device, or null when 3D can show.
 * The same checks as can3D(), so a settings screen can say why.
 */
export function threeDBlock(): ThreeDBlock | null {
  try {
    if (typeof window === 'undefined') return 'no-webgl';
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'reduced-motion';
    const nav = navigator as Navigator & { deviceMemory?: number };
    if ((nav.hardwareConcurrency || 4) <= 2) return 'few-cores';
    if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return 'low-memory';
    const c = document.createElement('canvas');
    return c.getContext('webgl2') || c.getContext('webgl') ? null : 'no-webgl';
  } catch {
    return 'no-webgl';
  }
}

export function can3D(): boolean {
  return threeDBlock() === null;
}

/** Whether 3D is wanted. `dflt` is used when the person never chose (Skrim Rail starts flat). */
export function prefers3D(key = JYOTISH_3D_KEY, dflt = true): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? dflt : v !== 'off';
  } catch { return dflt; }
}

export function setPrefers3D(on: boolean, key = JYOTISH_3D_KEY): void {
  try { localStorage.setItem(key, on ? 'on' : 'off'); } catch { /* storage blocked */ }
}

/**
 * True when the phone asks for less motion (cameras jump instead of flying).
 * 2.5D round 1: the flat depth views use this too: they still show, but
 * nothing spins, drifts or tilts by itself.
 */
export function reducedMotion(): boolean {
  try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

// 3D round G1 — each new section remembers its own 2D/3D choice.
export const IDENTITY_3D_KEY = 'skrim_identity_3d';
export const COINS_3D_KEY = 'skrim_coins_3d';
export const ORBIT_3D_KEY = 'skrim_orbit_3d';
export const SPARK_3D_KEY = 'skrim_spark_3d';
export const WORLDS_3D_KEY = 'skrim_worlds_3d';
/** Voice rooms can run for hours, so their 3D view starts off (see W2). */
export const VOICE_ROOM_3D_KEY = 'skrim_voice_room_3d';

let threePromise: Promise<unknown> | null = null;
/**
 * Start downloading three.js now, so a 3D view that is about to open (the
 * reward chest, for one) can show at once. Safe to call many times; does
 * nothing on phones that won't get 3D.
 */
export function preloadThree(): Promise<unknown> | null {
  if (!can3D()) return null;
  if (!threePromise) threePromise = import('three').catch(() => { threePromise = null; return null; });
  return threePromise;
}

/** iPhones (Safari and the app) ask permission before a page may read the phone's tilt. */
export function motionNeedsPermission(): boolean {
  try {
    const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    return typeof D?.requestPermission === 'function';
  } catch { return false; }
}

/** Ask for tilt permission. Call only from a tap. True when tilt may be read. */
export async function askMotionPermission(): Promise<boolean> {
  try {
    const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    if (typeof D?.requestPermission !== 'function') return true;
    return (await D.requestPermission()) === 'granted';
  } catch { return false; }
}
