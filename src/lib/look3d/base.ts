/**
 * The shared look kit, part 1: the picture base every arcade 3D game uses
 * (Local Train Rush, Bullet Train Sprint, Ghat Road Rider, Auto Wala,
 * Chandrayaan Rover Run).
 *
 * - filmic colours (ACES tone mapping) and the screen's colour space, with a
 *   brightness (exposure) per scene;
 * - how sharp the picture is per tier: Light 1x, Normal up to 1.5x, Best up
 *   to 2x the screen's pixels;
 * - shadows switched on for Normal and Best only (Light uses soft blobs);
 * - a speed check that steps the picture down one tier when a phone can't keep
 *   up in the first seconds of play.
 *
 * Only the picture changes: no game rule reads anything from here.
 */
import * as THREE from 'three';

export type Tier = 'low' | 'medium' | 'high';

/** The most screen pixels per CSS pixel each tier draws. */
export const PIXEL_CAP: Record<Tier, number> = { low: 1, medium: 1.5, high: 2 };
/** Shadow map size per tier (0 = no real shadows, blobs instead). */
export const SHADOW_SIZE: Record<Tier, number> = { low: 0, medium: 1024, high: 2048 };

export interface BaseOptions { tier: Tier; exposure?: number; shadows?: boolean }

/** Sets up a renderer the shared way. Call once, right after making it. */
export function setupRenderer(renderer: THREE.WebGLRenderer, o: BaseOptions) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = o.exposure ?? 1.05;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  renderer.setPixelRatio(Math.min(PIXEL_CAP[o.tier], dpr));
  const shadows = (o.shadows ?? true) && SHADOW_SIZE[o.tier] > 0;
  renderer.shadowMap.enabled = shadows;
  if (shadows) renderer.shadowMap.type = o.tier === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  return { shadows };
}

/** True when this tier draws real shadows. */
export const hasShadows = (tier: Tier) => SHADOW_SIZE[tier] > 0;

/** The tier one step lighter, or null when it is already Light. */
export function lighter(t: Tier): Tier | null { return t === 'high' ? 'medium' : t === 'medium' ? 'low' : null; }

/**
 * Watches the frame times while a level plays. After `warm` seconds it says
 * once whether the picture should step down (the median frame took longer
 * than 1/`minFps`). It never asks again in the same level, so the picture
 * doesn't keep changing while you play.
 */
export class SpeedCheck {
  private times: number[] = [];
  private last = 0;
  private start = 0;
  private decided = false;
  constructor(private minFps = 25, private warm = 3) {}
  /** Call every drawn frame with performance.now(); returns true once when the phone looks too slow. */
  frame(now: number): boolean {
    if (this.decided) return false;
    if (!this.start) { this.start = now; this.last = now; return false; }
    this.times.push(now - this.last); this.last = now;
    if ((now - this.start) / 1000 < this.warm) return false;
    this.decided = true;
    const s = [...this.times].sort((a, b) => a - b);
    const mid = s[Math.floor(s.length / 2)] ?? 0;
    return mid > 1000 / this.minFps;
  }
}

const SLOW_KEY = 'skrim_look3d_slow_v1';
/** Remembers that a game was too slow at a tier, so next time it starts one step lighter. */
export function rememberSlow(game: string, tier: Tier) {
  try { const m = JSON.parse(localStorage.getItem(SLOW_KEY) || '{}') as Record<string, Tier>; const l = lighter(tier); if (l) { m[game] = l; localStorage.setItem(SLOW_KEY, JSON.stringify(m)); } } catch { /* ignore */ }
}
/** The tier to use for a game: the asked one, but no heavier than what was too slow before (only when the player left quality on auto). */
export function tierFor(game: string, asked: Tier, auto: boolean): Tier {
  if (!auto) return asked;
  try {
    const m = JSON.parse(localStorage.getItem(SLOW_KEY) || '{}') as Record<string, Tier>;
    const cap = m[game];
    const order: Tier[] = ['low', 'medium', 'high'];
    if (cap && order.indexOf(cap) < order.indexOf(asked)) return cap;
  } catch { /* ignore */ }
  return asked;
}

/** True when the phone asks for less motion: no camera shake, no speed widening. */
export function reducedMotion(): boolean {
  try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

/** Frees everything in a scene (geometries, materials and their textures). */
export function disposeScene(scene: THREE.Object3D) {
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    const list = Array.isArray(mat) ? mat : mat ? [mat] : [];
    for (const x of list) {
      for (const v of Object.values(x as unknown as Record<string, unknown>)) if (v instanceof THREE.Texture && !(v.userData as { shared?: boolean }).shared) v.dispose();
      x.dispose();
    }
  });
}
