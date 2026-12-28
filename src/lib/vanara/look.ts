/**
 * Vanara Veer — the look of each kingdom for every phone: colour grading
 * (light colours and brightness under filmic tone mapping), small textures
 * drawn in code (soil, bricks, sand layers, stone blocks, concrete, bark,
 * grass; nothing to download), soft darkening where things meet the ground
 * (baked ambient occlusion), light through leaves and fur (a cheap stand-in
 * for subsurface scattering), trees and grass that sway in the wind, and a far
 * skyline that drifts more slowly than the level (depth).
 */
import * as THREE from 'three';
import type { KingdomTheme } from './theme';

export type Surface = 'soil' | 'bricks' | 'strata' | 'snow' | 'sand' | 'blocks' | 'concrete' | 'cloud' | 'ash';
export interface Grade {
  /** tone mapping exposure */
  exposure: number;
  /** sky and ground fill light, and its strength */
  hemi: [string, string, number];
  /** the sun (key light) */
  sun: [string, number];
  /** the cool light from behind (rim) */
  rim: [string, number];
  surface: Surface;
  /** the far skyline's shape */
  skyline: 'hills' | 'huts' | 'forts' | 'dunes' | 'peaks' | 'sea' | 'temples' | 'city' | 'clouds' | 'spires';
}

/** One per kingdom, 1 to 10. */
export const GRADES: Grade[] = [
  { exposure: 1.12, hemi: ['#f0fdf4', '#5b3a1a', 1.15], sun: ['#fff4d6', 1.45], rim: ['#d9f99d', 0.6], surface: 'soil', skyline: 'hills' },        // Aranya: warm green jungle light
  { exposure: 1.15, hemi: ['#fff7ed', '#7c4a1e', 1.1], sun: ['#ffe4b5', 1.55], rim: ['#fde68a', 0.6], surface: 'soil', skyline: 'huts' },          // Gramya: golden afternoon
  { exposure: 1.1, hemi: ['#fff1f2', '#7c2d12', 1.1], sun: ['#ffd8c2', 1.5], rim: ['#fecdd3', 0.65], surface: 'bricks', skyline: 'forts' },       // Rajgarh: rosy fort light
  { exposure: 1.2, hemi: ['#fffbeb', '#9a3412', 1.0], sun: ['#fff1c1', 1.7], rim: ['#fed7aa', 0.5], surface: 'strata', skyline: 'dunes' },        // Marubhumi: hot bright sun
  { exposure: 1.05, hemi: ['#f0f9ff', '#475569', 1.25], sun: ['#e0f2fe', 1.3], rim: ['#bae6fd', 0.8], surface: 'snow', skyline: 'peaks' },        // Himadri: cool, crisp
  { exposure: 1.15, hemi: ['#ecfeff', '#a16207', 1.15], sun: ['#fffbe6', 1.5], rim: ['#a5f3fc', 0.7], surface: 'sand', skyline: 'sea' },          // Sagarika: bright seaside
  { exposure: 1.05, hemi: ['#f5f3ff', '#57534e', 1.1], sun: ['#ffe2b8', 1.35], rim: ['#c4b5fd', 0.75], surface: 'blocks', skyline: 'temples' },  // Devgarh: lilac evening
  { exposure: 1.08, hemi: ['#eff6ff', '#334155', 1.15], sun: ['#f8fafc', 1.4], rim: ['#93c5fd', 0.8], surface: 'concrete', skyline: 'city' },    // Navabharat: clean city light
  { exposure: 1.12, hemi: ['#fdf4ff', '#a78bfa', 1.3], sun: ['#fff7fb', 1.3], rim: ['#f0abfc', 0.7], surface: 'cloud', skyline: 'clouds' },      // Akashlok: soft pastel
  { exposure: 0.95, hemi: ['#4c1d95', '#1c1917', 1.0], sun: ['#fca5a5', 1.25], rim: ['#ef4444', 0.9], surface: 'ash', skyline: 'spires' },       // Mahayudh: dark, red rim
];
export function gradeOf(kingdom: number): Grade { return GRADES[Math.max(0, Math.min(GRADES.length - 1, kingdom - 1))]; }

type Rnd = () => number;
function rand(seed: number): Rnd { let r = seed >>> 0 || 1; return () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; }; }

function tex(size: number, paint: (g: CanvasRenderingContext2D, n: number, r: Rnd) => void, seed = 7): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = size;
  paint(c.getContext('2d')!, size, rand(seed));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 2;
  return t;
}
/** A colour made lighter (k > 0) or darker (k < 0). */
export function shade(hex: string, k: number): string {
  const c = new THREE.Color(hex);
  if (k >= 0) c.lerp(new THREE.Color('#ffffff'), k); else c.lerp(new THREE.Color('#000000'), -k);
  return '#' + c.getHexString();
}

/**
 * The kingdom's surface textures. Colours are in the texture itself (the
 * materials are white), so one small picture per surface does it all.
 */
export function surfaceTextures(th: KingdomTheme, surface: Surface, size: number) {
  const base = th.groundSide, top = th.groundTop;
  const side = tex(size, (g, n, r) => {
    g.fillStyle = base; g.fillRect(0, 0, n, n);
    if (surface === 'bricks' || surface === 'blocks') {
      const rows = surface === 'bricks' ? 6 : 4, cols = surface === 'bricks' ? 3 : 2;
      for (let y = 0; y < rows; y++) for (let x = -1; x < cols + 1; x++) {
        const w = n / cols, hh = n / rows, ox = (y % 2) * w / 2;
        g.fillStyle = shade(base, (r() - 0.5) * 0.18); g.fillRect(x * w + ox + 1, y * hh + 1, w - 2, hh - 2);
      }
      g.fillStyle = shade(base, -0.35); for (let y = 0; y <= rows; y++) g.fillRect(0, y * n / rows - 1, n, 2);
    } else if (surface === 'strata' || surface === 'sand') {
      for (let y = 0; y < n; y += 6 + Math.floor(r() * 10)) { g.fillStyle = shade(base, (r() - 0.5) * 0.25); g.fillRect(0, y, n, 3 + r() * 6); }
    } else if (surface === 'concrete') {
      for (let i = 0; i < n * 2; i++) { g.fillStyle = shade(base, (r() - 0.5) * 0.15); g.fillRect(r() * n, r() * n, 2, 2); }
      g.fillStyle = shade(base, -0.25); g.fillRect(0, n / 2, n, 2); g.fillRect(n / 2, 0, 2, n);
    } else if (surface === 'cloud') {
      for (let i = 0; i < 18; i++) { g.fillStyle = shade(base, 0.15 + r() * 0.2); g.beginPath(); g.arc(r() * n, r() * n, 4 + r() * 10, 0, 7); g.fill(); }
    } else {
      // soil, snow, ash: speckles, little stones and roots
      for (let i = 0; i < n * 1.5; i++) { g.fillStyle = shade(base, (r() - 0.5) * 0.3); g.fillRect(r() * n, r() * n, 2 + r() * 2, 2 + r() * 2); }
      for (let i = 0; i < 6; i++) { g.fillStyle = shade(base, 0.15); g.beginPath(); g.ellipse(r() * n, r() * n, 3 + r() * 4, 2 + r() * 3, r() * 3, 0, 7); g.fill(); }
      if (surface === 'soil') { g.strokeStyle = shade(base, -0.3); g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { g.beginPath(); const x = r() * n; g.moveTo(x, 0); g.quadraticCurveTo(x + 8, n * 0.3, x - 4, n * 0.5); g.stroke(); } }
    }
  });
  const topT = tex(size, (g, n, r) => {
    g.fillStyle = top; g.fillRect(0, 0, n, n);
    for (let i = 0; i < n * 2; i++) { g.fillStyle = shade(top, (r() - 0.5) * 0.3); g.fillRect(r() * n, r() * n, 1 + r() * 3, 1 + r() * 3); }
  }, 11);
  const bark = tex(Math.max(32, size / 2), (g, n, r) => {
    g.fillStyle = th.trunk; g.fillRect(0, 0, n, n);
    g.strokeStyle = shade(th.trunk, -0.3); g.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const x = r() * n; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 6, n); g.stroke(); }
  }, 13);
  const rock = tex(Math.max(32, size / 2), (g, n, r) => {
    g.fillStyle = '#78716c'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < n; i++) { g.fillStyle = shade('#78716c', (r() - 0.5) * 0.35); g.fillRect(r() * n, r() * n, 2 + r() * 3, 2 + r() * 3); }
  }, 17);
  return { side, top: topT, bark, rock };
}

/**
 * Scales a box's texture coordinates to its size, so a texture tiles at the
 * same scale on a long ground block and a short one (`tile` units per repeat).
 */
export function tileBox(geo: THREE.BoxGeometry, w: number, h: number, d: number, tile: number) {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  // BoxGeometry faces, 4 corners each: +x, -x, +y, -y, +z, -z
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
  }
  uv.needsUpdate = true;
}

/**
 * Baked ambient occlusion on a box: its lower corners darker, its top corners
 * full brightness. With vertexColors on the material, a ground block looks
 * lit from above and shadowed where it meets the depths.
 */
export function aoBox(geo: THREE.BoxGeometry, dark = 0.5) {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  geo.computeBoundingBox();
  const bb = geo.boundingBox!; const h = Math.max(0.001, bb.max.y - bb.min.y);
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = (pos.getY(i) - bb.min.y) / h;
    const v = dark + (1 - dark) * Math.min(1, k * 1.15);
    cols[i * 3] = cols[i * 3 + 1] = cols[i * 3 + 2] = v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
}

/** A soft dark spot on the ground under something (contact shadow). One texture, shared. */
let blobTex: THREE.CanvasTexture | null = null;
export function contactShadow(w: number, strength = 0.35): THREE.Mesh {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.6), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: strength, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.name = 'contact';
  return m;
}

/** Light passing through leaves, fur and fruit: a little of their own colour, even on the shadow side. */
export function glowThrough(mat: THREE.Material, k = 0.22) {
  const m = mat as THREE.MeshLambertMaterial;
  if (!m.color || !('emissive' in m)) return;
  if (m.emissive.getHex() === 0) { m.emissive.copy(m.color).multiplyScalar(k); }
}

/** Marks a part to sway in the wind (tree tops, palm fronds, grass, ropes). */
export function markSway(o: THREE.Object3D, amp = 0.04) { o.userData.sway = amp; o.userData.phase = o.position.x * 0.37 + o.position.z; o.userData.rz = o.rotation.z; }
/** Moves every marked part a little; call once a frame. */
export function swayAll(list: THREE.Object3D[], t: number) {
  for (const o of list) o.rotation.z = o.userData.rz + Math.sin(t * 1.4 + o.userData.phase) * o.userData.sway;
}

/**
 * The far skyline: a wide strip drawn in code, in a misty version of the sky
 * colour, that drifts more slowly than the level (it follows the camera most
 * of the way), so the world feels deep.
 */
export function farLayer(th: KingdomTheme, grade: Grade): { mesh: THREE.Mesh; update(camX: number, camY: number): void } {
  const W = 512, H = 128;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!; const r = rand(th.kingdom * 97 + 5);
  const col = shade(th.fog, -0.12);
  g.fillStyle = col; g.strokeStyle = col;
  const ground = H * 0.8;
  g.fillRect(0, ground, W, H - ground);
  const s = grade.skyline;
  for (let x = 0; x < W;) {
    const w = 18 + r() * 40;
    if (s === 'hills' || s === 'dunes' || s === 'sea' || s === 'huts') {
      const hgt = s === 'sea' ? 6 + r() * 6 : s === 'dunes' ? 18 + r() * 20 : 20 + r() * 30;
      g.beginPath(); g.ellipse(x + w / 2, ground, w * 0.9, hgt, 0, Math.PI, 0); g.fill();
      if (s === 'huts' && r() < 0.5) { g.beginPath(); g.moveTo(x, ground - hgt * 0.3); g.lineTo(x + 10, ground - hgt * 0.3 - 12); g.lineTo(x + 20, ground - hgt * 0.3); g.fill(); }
    } else if (s === 'peaks' || s === 'spires') {
      const hgt = s === 'peaks' ? 50 + r() * 50 : 40 + r() * 60, ww = s === 'peaks' ? w : w * 0.4;
      g.beginPath(); g.moveTo(x, ground); g.lineTo(x + ww / 2, ground - hgt); g.lineTo(x + ww, ground); g.fill();
    } else if (s === 'forts') {
      const hgt = 20 + r() * 25; g.fillRect(x, ground - hgt, w, hgt);
      for (let k = 0; k < w; k += 8) g.fillRect(x + k, ground - hgt - 5, 5, 5);
      if (r() < 0.4) { g.beginPath(); g.ellipse(x + w / 2, ground - hgt, w * 0.25, 12, 0, Math.PI, 0); g.fill(); }
    } else if (s === 'temples') {
      const hgt = 30 + r() * 40; g.beginPath(); g.moveTo(x, ground); g.lineTo(x + w * 0.2, ground - hgt * 0.6); g.lineTo(x + w * 0.5, ground - hgt); g.lineTo(x + w * 0.8, ground - hgt * 0.6); g.lineTo(x + w, ground); g.fill();
    } else if (s === 'city') {
      const hgt = 25 + r() * 70; g.fillRect(x, ground - hgt, w * 0.8, hgt);
    } else {
      for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * w / 4, ground - 10 - r() * 20, 10 + r() * 12, 0, 7); g.fill(); }
    }
    x += w * (s === 'city' ? 0.9 : 0.8);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  const span = 220;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(span, span * H / W), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false }));
  mesh.position.set(0, 4, -70); mesh.renderOrder = -1;
  return {
    mesh,
    update(camX: number, camY: number) {
      mesh.position.x = camX; mesh.position.y = 2 + camY * 0.85;
      t.offset.x = (camX * 0.25) / span;
    },
  };
}
