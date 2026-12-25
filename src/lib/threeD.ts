/**
 * 3D rounds J1/R1 — whether this phone should get 3D, and each section's
 * remembered 2D/3D choice. Shared by Jyotish Mitra and Skrim Rail.
 *
 * No 3D when the phone asks for reduced motion, looks slow (2 or fewer cores,
 * or 2 GB or less memory) or has no WebGL.
 */
export const JYOTISH_3D_KEY = 'skrim_jyotish_3d';
export const RAIL_3D_KEY = 'skrim_rail_3d';

export function can3D(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    const nav = navigator as Navigator & { deviceMemory?: number };
    if ((nav.hardwareConcurrency || 4) <= 2) return false;
    if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return false;
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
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

/** True when the phone asks for less motion (cameras jump instead of flying). */
export function reducedMotion(): boolean {
  try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}
