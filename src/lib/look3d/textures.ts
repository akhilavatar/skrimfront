/**
 * The shared look kit, part 3: surfaces drawn in code (nothing to download,
 * no licence to track). Each surface is a small tiling picture made from a
 * height pattern: the colour picture, and on Normal and Best a matching
 * "normal map" (the bumps that catch the light) and a roughness value.
 * Light phones get only the colour picture on the cheap material, so they
 * still look textured.
 *
 * Pictures are made once per surface and size and reused by every material
 * (each material gets a light copy with its own tiling).
 */
import * as THREE from 'three';
import type { Tier } from './base';

export type Surface =
  | 'asphalt' | 'concrete' | 'tiles' | 'tactile' | 'metal' | 'ballast' | 'grass' | 'soil' | 'sand'
  | 'regolith' | 'snow' | 'wall' | 'brick' | 'fabric' | 'wood' | 'tin' | 'laterite';

interface Recipe {
  /** dark and light colour the height runs between */
  dark: string; light: string;
  roughness: number; metalness: number;
  /** how strong the bumps look */
  bump: number;
  height: (x: number, y: number, n: number) => number;
}

// --- tiling value noise (plain maths, the same on every phone) ---
function hash(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number, period: number, seed: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const w = (a: number) => ((a % period) + period) % period;
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = hash(w(x0), w(y0), seed), b = hash(w(x0 + 1), w(y0), seed), c = hash(w(x0), w(y0 + 1), seed), d = hash(w(x0 + 1), w(y0 + 1), seed);
  const u = s(fx), v = s(fy);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** fractal noise in 0..1 that tiles: `base` cells across the picture, `oct` layers */
function fbm(x: number, y: number, n: number, base: number, oct: number, seed: number): number {
  let sum = 0, amp = 0.5, f = base, tot = 0;
  for (let i = 0; i < oct; i++) { sum += noise((x / n) * f, (y / n) * f, f, seed + i * 17) * amp; tot += amp; amp *= 0.5; f *= 2; }
  return sum / tot;
}
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

const RECIPES: Record<Surface, Recipe> = {
  asphalt: { dark: '#2b2e33', light: '#5b6068', roughness: 0.92, metalness: 0, bump: 1.4, height: (x, y, n) => {
    const g = fbm(x, y, n, 32, 3, 1), crack = Math.abs(fbm(x, y, n, 4, 3, 9) - 0.5) < 0.012 ? -0.35 : 0, patch = fbm(x, y, n, 3, 2, 5) > 0.68 ? 0.12 : 0;
    return clamp01(g * 0.8 + 0.1 + crack + patch);
  } },
  concrete: { dark: '#8f8b84', light: '#c9c5bd', roughness: 0.85, metalness: 0, bump: 0.8, height: (x, y, n) => clamp01(fbm(x, y, n, 16, 4, 2) * 0.9 + (x % (n / 2) < 2 || y % (n / 2) < 2 ? -0.3 : 0)) },
  tiles: { dark: '#8c8780', light: '#d6d1c8', roughness: 0.7, metalness: 0, bump: 1.2, height: (x, y, n) => {
    const t = n / 4, gx = x % t, gy = y % t, grout = gx < 3 || gy < 3 ? -0.45 : 0;
    const tone = hash(Math.floor(x / t), Math.floor(y / t), 3) * 0.15;
    return clamp01(0.62 + tone + fbm(x, y, n, 24, 2, 4) * 0.2 + grout);
  } },
  tactile: { dark: '#b8860b', light: '#facc15', roughness: 0.6, metalness: 0, bump: 2.5, height: (x, y, n) => {
    const s = n / 8, dx = (x % s) - s / 2, dy = (y % s) - s / 2;
    return clamp01(0.4 + (Math.hypot(dx, dy) < s * 0.3 ? 0.5 : 0) + fbm(x, y, n, 16, 2, 6) * 0.1);
  } },
  metal: { dark: '#6b7280', light: '#d1d5db', roughness: 0.42, metalness: 0.6, bump: 0.9, height: (x, y, n) => {
    const seam = y % (n / 2) < 3 ? -0.4 : 0, rivet = (x % (n / 8) < 3 && y % (n / 2) > 4 && y % (n / 2) < 8) ? 0.4 : 0;
    const rust = fbm(x, y, n, 6, 4, 7) > 0.66 ? -0.25 : 0;
    return clamp01(0.6 + fbm(x, y, n, 64, 2, 8) * 0.15 + seam + rivet + rust);
  } },
  ballast: { dark: '#4b4741', light: '#a8a29e', roughness: 0.95, metalness: 0, bump: 2.2, height: (x, y, n) => clamp01(Math.pow(fbm(x, y, n, 24, 2, 10), 0.6)) },
  grass: { dark: '#2f5a17', light: '#7db33a', roughness: 0.95, metalness: 0, bump: 1.0, height: (x, y, n) => clamp01(fbm(x, y, n, 48, 3, 11) * 0.7 + fbm(x, y, n, 4, 2, 12) * 0.4) },
  soil: { dark: '#4a3220', light: '#9a7148', roughness: 0.95, metalness: 0, bump: 1.4, height: (x, y, n) => clamp01(fbm(x, y, n, 20, 4, 13)) },
  sand: { dark: '#c49a5c', light: '#f2d6a0', roughness: 0.9, metalness: 0, bump: 0.9, height: (x, y, n) => clamp01(0.5 + 0.35 * Math.sin((y / n) * Math.PI * 12 + fbm(x, y, n, 4, 2, 14) * 6) * 0.5 + fbm(x, y, n, 32, 2, 15) * 0.3) },
  regolith: { dark: '#55575c', light: '#b4b6ba', roughness: 0.97, metalness: 0, bump: 2.4, height: (x, y, n) => {
    // fine dust with small craterlets: a bowl with a raised rim
    let h = fbm(x, y, n, 24, 4, 16) * 0.7 + 0.15;
    for (let i = 0; i < 9; i++) {
      const cx = hash(i, 1, 21) * n, cy = hash(i, 2, 21) * n, r = 6 + hash(i, 3, 21) * n * 0.08;
      let dx = Math.abs(x - cx), dy = Math.abs(y - cy); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy);
      const d = Math.hypot(dx, dy) / r;
      if (d < 1) h -= (1 - d * d) * 0.35; else if (d < 1.35) h += (1.35 - d) * 0.5;
    }
    return clamp01(h);
  } },
  snow: { dark: '#cbd5e1', light: '#ffffff', roughness: 0.8, metalness: 0, bump: 0.7, height: (x, y, n) => clamp01(fbm(x, y, n, 12, 4, 17)) },
  wall: { dark: '#a8a29e', light: '#e7e5e4', roughness: 0.9, metalness: 0, bump: 0.8, height: (x, y, n) => clamp01(fbm(x, y, n, 10, 4, 18) * 0.8 + (fbm(x, y, n, 3, 3, 19) > 0.7 ? -0.2 : 0) + 0.1) },
  brick: { dark: '#6f2f1f', light: '#c2643f', roughness: 0.9, metalness: 0, bump: 1.6, height: (x, y, n) => {
    const rows = 8, bh = n / rows, row = Math.floor(y / bh), bw = n / 4, ox = (row % 2) * bw / 2;
    const gx = (x + ox) % bw, gy = y % bh, mortar = gx < 3 || gy < 3 ? -0.5 : 0;
    return clamp01(0.6 + hash(Math.floor((x + ox) / bw), row, 20) * 0.2 + fbm(x, y, n, 32, 2, 20) * 0.15 + mortar);
  } },
  fabric: { dark: '#6b7280', light: '#e5e7eb', roughness: 0.95, metalness: 0, bump: 0.6, height: (x, y) => clamp01(0.5 + ((x % 4 < 2) !== (y % 4 < 2) ? 0.2 : -0.2)) },
  wood: { dark: '#5c3a1e', light: '#a8723f', roughness: 0.8, metalness: 0, bump: 0.8, height: (x, y, n) => clamp01(0.5 + 0.4 * Math.sin((x / n) * Math.PI * 16 + fbm(x, y, n, 4, 3, 22) * 8) * 0.5 + fbm(x, y, n, 32, 2, 23) * 0.2) },
  tin: { dark: '#6b7280', light: '#cbd5e1', roughness: 0.5, metalness: 0.5, bump: 1.5, height: (x, y, n) => clamp01(0.5 + 0.4 * Math.sin((x / n) * Math.PI * 24) + (fbm(x, y, n, 5, 3, 24) > 0.65 ? -0.3 : 0)) },
  laterite: { dark: '#6e2b16', light: '#b5552c', roughness: 0.95, metalness: 0, bump: 1.8, height: (x, y, n) => clamp01(fbm(x, y, n, 14, 4, 25) * 0.8 + (fbm(x, y, n, 40, 1, 26) > 0.7 ? -0.25 : 0)) },
};

interface Made { map: THREE.CanvasTexture; normal: THREE.CanvasTexture | null }
const made = new Map<string, Made>();

function hexRgb(h: string): [number, number, number] { const c = new THREE.Color(h); return [c.r * 255, c.g * 255, c.b * 255]; }

function make(kind: Surface, size: number, withNormal: boolean): Made {
  const key = `${kind}:${size}:${withNormal ? 1 : 0}`;
  const hit = made.get(key); if (hit) return hit;
  const r = RECIPES[kind], n = size;
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = r.height(x, y, n);
  const [dr, dg, db] = hexRgb(r.dark), [lr, lg, lb] = hexRgb(r.light);
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!; const img = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const v = h[i]; img.data[i * 4] = dr + (lr - dr) * v; img.data[i * 4 + 1] = dg + (lg - dg) * v; img.data[i * 4 + 2] = db + (lb - db) * v; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
  map.userData.shared = true;
  let normal: THREE.CanvasTexture | null = null;
  if (withNormal) {
    const nc = document.createElement('canvas'); nc.width = nc.height = n;
    const ng = nc.getContext('2d')!; const ni = ng.createImageData(n, n);
    const at = (x: number, y: number) => h[((y + n) % n) * n + ((x + n) % n)];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * r.bump * 4, dy = (at(x, y + 1) - at(x, y - 1)) * r.bump * 4;
      const len = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
      ni.data[i] = (-dx / len * 0.5 + 0.5) * 255; ni.data[i + 1] = (dy / len * 0.5 + 0.5) * 255; ni.data[i + 2] = (1 / len * 0.5 + 0.5) * 255; ni.data[i + 3] = 255;
    }
    ng.putImageData(ni, 0, 0);
    normal = new THREE.CanvasTexture(nc); normal.wrapS = normal.wrapT = THREE.RepeatWrapping; normal.userData.shared = true;
  }
  const out = { map, normal };
  made.set(key, out);
  return out;
}

export interface SurfaceOptions {
  /** times the picture repeats across the surface (u, v) */
  repeat?: [number, number];
  /** a colour the picture is multiplied by (white keeps it as drawn) */
  tint?: string;
  roughness?: number;
  metalness?: number;
  /** self-light colour (signs, lamps) */
  emissive?: string;
  side?: THREE.Side;
}

/** Picture size per tier: small pictures on Light phones. */
export const TEX_SIZE: Record<Tier, number> = { low: 128, medium: 256, high: 512 };

/**
 * A material for a surface, right for the tier: the physically based material
 * with bumps on Normal and Best, the cheap one with only the colour picture on
 * Light. Each call gets its own tiling.
 */
export function surfaceMaterial(kind: Surface, tier: Tier, o: SurfaceOptions = {}): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
  const rec = RECIPES[kind];
  const m = make(kind, TEX_SIZE[tier], tier !== 'low');
  const rep = o.repeat ?? [1, 1];
  const map = m.map.clone(); map.repeat.set(rep[0], rep[1]); map.needsUpdate = true;
  const color = new THREE.Color(o.tint ?? '#ffffff');
  if (tier === 'low') {
    return new THREE.MeshLambertMaterial({ map, color, side: o.side, ...(o.emissive ? { emissive: new THREE.Color(o.emissive) } : {}) });
  }
  const normalMap = m.normal ? m.normal.clone() : null;
  if (normalMap) { normalMap.repeat.set(rep[0], rep[1]); normalMap.needsUpdate = true; }
  return new THREE.MeshStandardMaterial({
    map, color, side: o.side,
    normalMap: normalMap ?? undefined,
    roughness: o.roughness ?? rec.roughness,
    metalness: o.metalness ?? rec.metalness,
    ...(o.emissive ? { emissive: new THREE.Color(o.emissive), emissiveIntensity: 1 } : {}),
  });
}

/** A plain painted material (no picture), physically based on Normal and Best. */
export function paint(color: string, tier: Tier, o: { roughness?: number; metalness?: number; emissive?: string; emissiveIntensity?: number; transparent?: boolean; opacity?: number; side?: THREE.Side } = {}): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
  const base = { color: new THREE.Color(color), transparent: o.transparent, opacity: o.opacity, side: o.side, ...(o.emissive ? { emissive: new THREE.Color(o.emissive), emissiveIntensity: o.emissiveIntensity ?? 1 } : {}) };
  if (tier === 'low') return new THREE.MeshLambertMaterial(base);
  return new THREE.MeshStandardMaterial({ ...base, roughness: o.roughness ?? 0.7, metalness: o.metalness ?? 0 });
}

/** Forgets the made pictures (for tests, or when leaving the games). */
export function clearSurfaces() { for (const m of made.values()) { m.map.dispose(); m.normal?.dispose(); } made.clear(); }
