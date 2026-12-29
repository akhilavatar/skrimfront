/**
 * Vikram aur Betaal — how good the night scene's picture is, on this phone only.
 *
 * - Simple: the painted SVG scene (every phone, no WebGL, reduced motion).
 * - Medium / High: the three.js diorama (render3d.ts), only where can3D() says
 *   the phone can draw 3D.
 * - Automatic: 3D (High) only on a strong phone or computer; a 3-second speed
 *   check while the scene shows switches effects off one by one, and the
 *   result is remembered, so a slow phone starts lighter next time.
 *
 * This file holds the rules and the storage (no browser checks, no three.js),
 * so they can be tested; picture.ts adds the look at the phone.
 */
import type { Quality } from '../vanara/sound';

export type PicturePref = 'auto' | 'simple' | 'medium' | 'high';
export type Picture = 'simple' | 'medium' | 'high';

const KEY = 'betaal_picture_v1';
const AUTO_KEY = 'betaal_picture_auto_v1';
const PREFS: PicturePref[] = ['auto', 'simple', 'medium', 'high'];
const RANK: Record<Picture, number> = { simple: 0, medium: 1, high: 2 };

/** The picture setting chosen on this phone ('auto' when never chosen). */
export function loadPicture(): PicturePref {
  try { const v = localStorage.getItem(KEY) as PicturePref | null; return v && PREFS.includes(v) ? v : 'auto'; } catch { return 'auto'; }
}
/** Saves the setting; choosing again forgets the last speed check (it starts over). */
export function savePicture(p: PicturePref) {
  try { localStorage.setItem(KEY, p); localStorage.removeItem(AUTO_KEY); } catch { /* storage blocked */ }
}
/** What the last speed check settled on (Automatic only), or null before the first check. */
export function loadPictureAuto(): Picture | null {
  try { const v = localStorage.getItem(AUTO_KEY) as Picture | null; return v && v in RANK ? v : null; } catch { return null; }
}
export function savePictureAuto(p: Picture) {
  try { localStorage.setItem(AUTO_KEY, p); } catch { /* storage blocked */ }
}

/** What the phone says about itself, gathered once (kept separate so tests can pass their own). */
export interface PictureEnv {
  /** can3D(): WebGL, more than 2 cores, more than 2 GB, no reduced motion. */
  can3d: boolean;
  reduced: boolean;
  /** Vanara Veer's first guess from cores, memory, touch and graphics chip. */
  guess: Quality;
  /** The last speed check's result on this phone, or null. */
  saved: Picture | null;
}

/**
 * The picture to draw for a setting.
 * - 'simple' is always the SVG scene.
 * - Medium or High chosen by hand still need can3D(); otherwise Simple.
 * - 'auto' gives 3D only when can3D(), reduced motion is off, the first guess
 *   is 'high' and the last speed check did not step down to Simple. A check
 *   that stepped down from High remembered 'medium', so the next visit starts there.
 */
export function decidePicture(pref: PicturePref, env: PictureEnv): Picture {
  if (pref === 'simple') return 'simple';
  if (pref === 'medium' || pref === 'high') return env.can3d ? pref : 'simple';
  if (!env.can3d || env.reduced || env.guess !== 'high') return 'simple';
  return env.saved ?? 'high';
}

// ---- the speed check (Automatic only)

/** How many effects to switch off after a check: none, one, or two when far too slow. */
export function stepsAfterCheck(fps: number, minFps: number, veryLow: number): 0 | 1 | 2 {
  if (fps >= minFps) return 0;
  return fps < veryLow ? 2 : 1;
}

/** What Automatic remembers after a slow check: Medium, or Simple when nothing was left to switch off. */
export function autoAfterSlow(ranOut: boolean): Picture {
  return ranOut ? 'simple' : 'medium';
}

// ---- the 3D effects, and the order they are switched off in

/** The effects of the 3D scene that can be switched off, and their state now. */
export interface Effects {
  dof: boolean;
  /** Moonbeams through the banyan (and, on High, the ground fog with them). */
  moonbeams: boolean;
  /** The pond: a real mirror, a faked shine, or (never by default) nothing. */
  reflection: 'real' | 'faked';
  shadows: boolean;
  bloom: boolean;
}
export type EffectName = 'dof' | 'moonbeams' | 'reflection' | 'shadows' | 'bloom';

/** Heaviest first: depth of field, moonbeams, the real mirror (to faked), soft shadows, bloom. */
export const LIGHTER_ORDER: readonly EffectName[] = ['dof', 'moonbeams', 'reflection', 'shadows', 'bloom'];

/** The effects each 3D level starts with. */
export function effectsFor(q: 'medium' | 'high'): Effects {
  return q === 'high'
    ? { dof: true, moonbeams: true, reflection: 'real', shadows: true, bloom: true }
    : { dof: false, moonbeams: true, reflection: 'faked', shadows: false, bloom: true };
}

/**
 * The next effect to switch off (the heaviest still on), and the effects after
 * that, or null when there is nothing left to switch off.
 */
export function nextLighter(e: Effects): { drop: EffectName; after: Effects } | null {
  for (const name of LIGHTER_ORDER) {
    if (name === 'reflection') {
      if (e.reflection === 'real') return { drop: name, after: { ...e, reflection: 'faked' } };
      continue;
    }
    if (e[name]) return { drop: name, after: { ...e, [name]: false } };
  }
  return null;
}
