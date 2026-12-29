/**
 * UPI Scam Buster — the 3D picture for good phones (round 6), chosen in Settings.
 *
 * - Normal: the painted room and the phone in a hand (round 5), on every phone.
 * - 3D and 3D best: the same room built in three.js, only where can3D() says the
 *   phone can draw 3D. Nobody gets 3D without choosing it (it uses more battery).
 * - Light mode (older phones) still wins over all of these: the plain phone.
 *
 * While the 3D picture shows, a 3-second speed check switches the heaviest
 * effect off, one at a time, when the phone is slow; with nothing left to switch
 * off the game goes back to Normal for this visit.
 *
 * Rules and storage only (no three.js, no browser checks), so they can be tested.
 */
export type ScamPicture = 'flat' | 'medium' | 'high';
const KEY = 'scam_picture_v1';
const ALL: ScamPicture[] = ['flat', 'medium', 'high'];

/** The picture chosen on this phone ('flat' when never chosen). */
export function loadScamPicture(): ScamPicture {
  try { const v = localStorage.getItem(KEY) as ScamPicture | null; return v && ALL.includes(v) ? v : 'flat'; } catch { return 'flat'; }
}
export function saveScamPicture(p: ScamPicture) {
  try { localStorage.setItem(KEY, p); } catch { /* storage blocked */ }
}

/** The picture to draw: light mode gives the plain phone, and 3D needs a phone that can draw it. */
export function decideScamPicture(pref: ScamPicture, env: { can3d: boolean; light: boolean }): ScamPicture | 'plain' {
  if (env.light) return 'plain';
  if (pref === 'flat' || !env.can3d) return 'flat';
  return pref;
}

/** The 3D effects that can be switched off, and their state now. */
export interface ScamEffects {
  /** Depth of field: the room behind goes soft, the phone stays sharp. */
  dof: boolean;
  /** Light beams from the window, with dust floating in them. */
  beams: boolean;
  /** The phone's reflection in the shiny desk: an exact mirror copy, or a faint streak. */
  reflection: 'real' | 'faked';
  /** Soft shadows from the window light. */
  shadows: boolean;
  /** The soft glow around the window, the lamp, the diya and the bright screen. */
  bloom: boolean;
}
export type ScamEffectName = 'dof' | 'beams' | 'reflection' | 'shadows' | 'bloom';
/** Heaviest first. */
export const SCAM_LIGHTER_ORDER: readonly ScamEffectName[] = ['dof', 'beams', 'reflection', 'shadows', 'bloom'];

export function scamEffectsFor(q: 'medium' | 'high'): ScamEffects {
  return q === 'high'
    ? { dof: true, beams: true, reflection: 'real', shadows: true, bloom: true }
    : { dof: false, beams: true, reflection: 'faked', shadows: false, bloom: true };
}

/** The next effect to switch off and the effects after it, or null when nothing is left. */
export function scamNextLighter(e: ScamEffects): { drop: ScamEffectName; after: ScamEffects } | null {
  for (const name of SCAM_LIGHTER_ORDER) {
    if (name === 'reflection') {
      if (e.reflection === 'real') return { drop: name, after: { ...e, reflection: 'faked' } };
      continue;
    }
    if (e[name]) return { drop: name, after: { ...e, [name]: false } };
  }
  return null;
}

/** The phone's screen is drawn by the 2D code into a picture this many CSS pixels big, then sharpened by `scale`. */
export function screenTexture(q: 'medium' | 'high', dpr: number): { w: number; h: number; scale: number } {
  return { w: 300, h: 600, scale: Math.min(q === 'high' ? 2.5 : 1.75, Math.max(1, dpr) * (q === 'high' ? 1.25 : 1)) };
}

/** How far the camera stands so the phone fills about 78% of the height and 70% of the width. */
export function cameraDistance(aspect: number, fovDeg: number, phone: { w: number; h: number }): number {
  const t = Math.tan((fovDeg * Math.PI) / 360);
  const byH = phone.h / (0.78 * 2 * t);
  const byW = phone.w / (0.7 * 2 * t * Math.max(0.2, aspect));
  return Math.max(byH, byW);
}
