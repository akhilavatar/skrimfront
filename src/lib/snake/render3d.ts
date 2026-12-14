/**
 * Snake in 3D (Three.js / WebGL). Only DRAWS — every rule stays in engine.ts.
 * Downloaded only when the 3D view is used.
 *
 * - The board is seen slightly tilted (like looking at a table) so the far
 *   rows stay easy to read.
 * - Mud walls are drawn as the scene's obstacles (scenes.ts), the mongoose as
 *   the scene's moving danger on a red-tinted lane, food as the scene's food.
 * - The snake is one smooth, tapering 3D body (rebuilt in place every frame,
 *   no new memory), with the player's chosen Indian snake skin, a head with
 *   eyes, a flicking tongue and a hood for cobras.
 * - Time of day, weather (rain / fog / snow), sparkles when eating and a
 *   small camera shake on a crash. Cheap phones get lighter quality.
 */
import * as THREE from 'three';
import { mongooseCell, POWER_ICON, type Board, type State } from './engine';
import { segWidth } from './draw';
import { obstacleAt, TIME_LIGHT, type DangerId, type FoodId, type LevelScene, type ObstacleId } from './scenes';

export interface Snake3D { draw(s: State, f: number, now: number, hood: number): void; resize(): void; dispose(): void }
export interface Snake3DOptions { board: Board; level: number; edgesKill: boolean; ls: LevelScene; skin: string }

type G = THREE.Group;
const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
function tex(w: number, h: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function emojiTex(e: string) {
  return tex(128, 128, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText(e, 64, 72); });
}

// ---------------------------------------------------------------- snake skins in 3D

interface Skin3D { base: string; dark: string; band: string; belly: string; r: number; hood: boolean; eye: string; pattern: 'bands' | 'paleBands' | 'spots' | 'mesh' | 'stripe' }
const SKINS3D: Record<string, Skin3D> = {
  cobra: { base: '#8a5a2b', dark: '#3b2412', band: '#2a1709', belly: '#c69c6d', r: 0.37, hood: true, eye: '#111111', pattern: 'bands' },
  king: { base: '#3f4a24', dark: '#161a0c', band: '#e7e2b0', belly: '#c9c18a', r: 0.39, hood: true, eye: '#111111', pattern: 'paleBands' },
  viper: { base: '#b0814a', dark: '#8a6236', band: '#5b3a17', belly: '#e3cfa6', r: 0.41, hood: false, eye: '#fbbf24', pattern: 'spots' },
  rat: { base: '#c49a3c', dark: '#6b5320', band: '#2a2110', belly: '#f1e3a8', r: 0.34, hood: false, eye: '#3f3f46', pattern: 'mesh' },
  vine: { base: '#4ade80', dark: '#16a34a', band: '#fde047', belly: '#bef264', r: 0.25, hood: false, eye: '#fde68a', pattern: 'stripe' },
};

function skinTexture(k: Skin3D) {
  // u runs along the body (one tile = 2 cells), v around it: v=0.25 back (top), v=0.75 belly
  const t = tex(256, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, k.dark); gr.addColorStop(0.25, k.base); gr.addColorStop(0.5, k.dark); gr.addColorStop(0.7, k.belly); gr.addColorStop(0.8, k.belly); gr.addColorStop(1, k.dark);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = k.band;
    if (k.pattern === 'bands') { g.globalAlpha = 0.55; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 14, h * 0.6); }
    if (k.pattern === 'paleBands') { g.globalAlpha = 0.85; for (let x = 0; x < w; x += 64) { g.fillRect(x, 0, 8, h * 0.62); g.fillRect(x, h * 0.88, 8, h * 0.12); } }
    if (k.pattern === 'spots') for (let x = 16; x < w; x += 64) for (const [dy, s] of [[16, 1], [4, 0.6], [30, 0.6]] as const) {
      g.globalAlpha = 1; g.fillStyle = '#f5f0e6'; g.beginPath(); g.ellipse(x, dy, 15 * s, 8 * s, 0, 0, 7); g.fill();
      g.fillStyle = '#1c1917'; g.beginPath(); g.ellipse(x, dy, 13 * s, 6.5 * s, 0, 0, 7); g.fill();
      g.fillStyle = '#7c2d12'; g.beginPath(); g.ellipse(x, dy, 10 * s, 4.5 * s, 0, 0, 7); g.fill();
    }
    if (k.pattern === 'mesh') { g.strokeStyle = k.band; g.lineWidth = 3; g.globalAlpha = 0.5; for (let x = -64; x < w + 64; x += 22) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 40, h * 0.6); g.stroke(); g.beginPath(); g.moveTo(x + 40, 0); g.lineTo(x, h * 0.6); g.stroke(); } }
    if (k.pattern === 'stripe') { g.globalAlpha = 0.8; g.fillRect(0, h * 0.55, w, 3); g.fillRect(0, h * 0.95, w, 2); }
    // scales
    g.globalAlpha = 1; g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 1;
    for (let x = 0; x < w; x += 8) for (let y = 0; y < h; y += 8) { g.beginPath(); g.arc(x + (y % 16 ? 4 : 0), y, 4, 0, Math.PI); g.stroke(); }
  });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.flipY = false; // canvas row y = v
  return t;
}

// ---------------------------------------------------------------- models (all fit in one cell, base at y = 0)

function quadruped(o: { body: string; dark: string; len?: number; h?: number; horns?: string; hump?: boolean; ears?: number; shaggy?: boolean; stripe?: boolean; muzzle?: string; tailTuft?: boolean }): G {
  const len = o.len ?? 0.62, h = o.h ?? 0.36;
  const g = new THREE.Group();
  const fur = std({ color: o.body, roughness: o.shaggy ? 1 : 0.8, flatShading: !!o.shaggy }), dk = std({ color: o.dark, roughness: 0.9 });
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, len * 0.6, 4, 10), fur); b.rotation.x = Math.PI / 2; b.position.y = h; if (o.shaggy) b.scale.set(1.3, 1, 1.25); g.add(b);
  if (o.hump) { const hp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), fur); hp.position.set(0, h + 0.13, len * 0.22); g.add(hp); }
  if (o.stripe) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, len * 0.6), dk); st.position.set(0, h + 0.15, 0); g.add(st); }
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), fur); hd.scale.set(0.9, 1, 1.4); hd.position.set(0, h + 0.08, len * 0.5); g.add(hd);
  const mz = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), std({ color: o.muzzle ?? '#f3c7b5', roughness: 0.7 })); mz.position.set(0, h + 0.03, len * 0.5 + 0.14); g.add(mz);
  for (const sd of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), std({ color: '#000' })); e.position.set(sd * 0.08, h + 0.13, len * 0.5 + 0.07); g.add(e);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, (o.ears ?? 0.06) * 2.2, 6), dk); ear.position.set(sd * 0.08, h + 0.2, len * 0.45); ear.rotation.z = -sd * 0.5; g.add(ear);
    if (o.horns) { const hn = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.18, 6), std({ color: o.horns })); hn.position.set(sd * 0.1, h + 0.22, len * 0.45); hn.rotation.z = -sd * 0.6; g.add(hn); }
  }
  for (const [x, z] of [[0.09, len * 0.28], [-0.09, len * 0.28], [0.09, -len * 0.28], [-0.09, -len * 0.28]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, h, 6), dk); l.position.set(x, h / 2, z); g.add(l); }
  const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.3, 5), dk); tl.position.set(0, h - 0.04, -len * 0.55); tl.rotation.x = -0.6; g.add(tl);
  if (o.tailTuft) { const tt = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), dk); tt.position.set(0, h - 0.14, -len * 0.66); g.add(tt); }
  return g;
}

function dangerModel(id: DangerId): G {
  switch (id) {
    case 'cow': return quadruped({ body: '#f5f5f4', dark: '#57534e', horns: '#e7e5e4', hump: true, tailTuft: true });
    case 'camel': { const g = quadruped({ body: '#c8a06a', dark: '#8a6a3e', h: 0.48, len: 0.66, muzzle: '#b08a58' }); const hp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), std({ color: '#c8a06a' })); hp.position.set(0, 0.62, -0.02); g.add(hp); return g; }
    case 'yak': return quadruped({ body: '#2b2522', dark: '#171412', horns: '#e7e5e4', shaggy: true, hump: true, muzzle: '#3a3a3a' });
    case 'goat': return quadruped({ body: '#e7e5e4', dark: '#78716c', horns: '#a8a29e', len: 0.5, h: 0.3, ears: 0.07 });
    case 'wildass': return quadruped({ body: '#c8a27a', dark: '#5b4630', ears: 0.1, stripe: true, len: 0.66, h: 0.4, muzzle: '#e7dccb' });
    case 'tiger': {
      const g = quadruped({ body: '#f59e0b', dark: '#1c1917', len: 0.7, h: 0.3, ears: 0.05, muzzle: '#fff7ed' });
      for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 4, 12, Math.PI), std({ color: '#1c1917' })); st.position.set(0, 0.3, -0.18 + i * 0.12); st.rotation.y = Math.PI / 2; g.add(st); }
      return g;
    }
    case 'monkey': {
      const g = new THREE.Group(); const fur = std({ color: '#a8977f', roughness: 0.9 }), face = std({ color: '#f1c6a8' });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), fur); b.scale.set(1, 1.2, 1); b.position.y = 0.28; g.add(b);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), fur); hd.position.set(0, 0.52, 0.04); g.add(hd);
      const fc = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), face); fc.position.set(0, 0.5, 0.12); g.add(fc);
      for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), std({ color: '#000' })); e.position.set(sd * 0.03, 0.53, 0.19); g.add(e); const ear = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), face); ear.position.set(sd * 0.12, 0.53, 0.04); g.add(ear); }
      const tail = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 5, 12, Math.PI * 1.3), fur); tail.position.set(0, 0.3, -0.18); tail.rotation.y = Math.PI / 2; g.add(tail);
      return g;
    }
    case 'taxi': {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.8), std({ color: '#111111', roughness: 0.4 })); b.position.y = 0.18; g.add(b);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.44), std({ color: '#facc15', roughness: 0.4 })); top.position.set(0, 0.35, -0.04); g.add(top);
      for (const [x, z] of [[0.21, 0.26], [-0.21, 0.26], [0.21, -0.26], [-0.21, -0.26]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 12), std({ color: '#111' })); w.rotation.z = Math.PI / 2; w.position.set(x, 0.08, z); g.add(w); }
      for (const sd of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#fef9c3' })); l.position.set(sd * 0.13, 0.2, 0.41); g.add(l); }
      return g;
    }
    case 'crab': {
      const g = new THREE.Group(); const red = std({ color: '#ea580c', roughness: 0.5 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), red); b.scale.set(1.3, 0.5, 1); b.position.y = 0.14; g.add(b);
      for (const sd of [-1, 1]) {
        const cl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), red); cl.scale.set(1, 0.7, 1.4); cl.position.set(sd * 0.22, 0.16, 0.2); g.add(cl);
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), std({ color: '#000' })); e.position.set(sd * 0.06, 0.27, 0.12); g.add(e);
        for (let i = 0; i < 3; i++) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 4), red); lg.position.set(sd * 0.27, 0.08, -0.08 + i * 0.08); lg.rotation.z = sd * 1.0; g.add(lg); }
      }
      return g;
    }
    case 'duck': {
      const g = new THREE.Group(); const wh = std({ color: '#fafaf9', roughness: 0.6 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), wh); b.scale.set(0.9, 0.8, 1.3); b.position.y = 0.2; g.add(b);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), wh); hd.position.set(0, 0.4, 0.17); g.add(hd);
      const bk = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), std({ color: '#f59e0b' })); bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.38, 0.3); g.add(bk);
      for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), std({ color: '#000' })); e.position.set(sd * 0.06, 0.43, 0.24); g.add(e); }
      return g;
    }
    case 'chakri': {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 8, 20), std({ color: '#dc2626', emissive: '#f97316', emissiveIntensity: 0.6 })); disc.rotation.x = Math.PI / 2; disc.position.y = 0.12; disc.name = 'spin'; g.add(disc);
      for (let i = 0; i < 8; i++) { const sp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: i % 2 ? '#fde047' : '#fb923c' })); const a = (i / 8) * Math.PI * 2; sp.position.set(Math.cos(a) * 0.3, 0.14, Math.sin(a) * 0.3); sp.name = 'spark'; g.add(sp); }
      return g;
    }
    case 'mongoose':
    default: {
      const g = new THREE.Group(); const fur = std({ color: '#8b7355', roughness: 0.9 }), dk = std({ color: '#5c4a32', roughness: 0.9 });
      const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.38, 4, 10), fur); b.rotation.x = Math.PI / 2; b.position.y = 0.18; g.add(b);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), fur); hd.scale.set(0.9, 0.85, 1.35); hd.position.set(0, 0.22, 0.34); g.add(hd);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), std({ color: '#1f1f1f' })); nose.position.set(0, 0.22, 0.5); g.add(nose);
      for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), std({ color: '#b91c1c' })); e.position.set(sd * 0.06, 0.27, 0.42); g.add(e); }
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 10), fur); tail.rotation.x = -Math.PI / 2 - 0.35; tail.position.set(0, 0.26, -0.45); g.add(tail);
      for (const [x, z] of [[0.08, 0.15], [-0.08, 0.15], [0.08, -0.15], [-0.08, -0.15]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.13, 6), dk); l.position.set(x, 0.06, z); g.add(l); }
      return g;
    }
  }
}

function foodModel(id: FoodId): G {
  const g = new THREE.Group();
  const leaf = (x: number, y: number) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), std({ color: '#16a34a' })); l.scale.set(1.8, 0.3, 0.8); l.position.set(x, y, 0); g.add(l); };
  const stem = (y: number) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 5), std({ color: '#5b3a17' })); s.position.y = y; g.add(s); };
  const ball = (r: number, c: string, sx = 1, sy = 1, sz = 1, rough = 0.35) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), std({ color: c, roughness: rough })); m.scale.set(sx, sy, sz); g.add(m); return m; };
  switch (id) {
    case 'mango': ball(0.24, '#f59e0b', 1.25, 0.95, 0.9); leaf(0.18, 0.18); break;
    case 'samosa': { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.3, 0), std({ color: '#d99a3a', roughness: 0.7, flatShading: true })); m.rotation.set(0.6, 0.4, 0.9); g.add(m); break; }
    case 'watermelon': { ball(0.26, '#15803d', 1.2, 1, 1); const s = ball(0.262, '#86efac', 1.2, 1, 1); (s.material as THREE.MeshStandardMaterial).wireframe = true; break; }
    case 'jamun': for (const [x, z] of [[0, 0], [0.13, 0.08], [-0.1, 0.1], [0.04, -0.13]]) { const b = ball(0.11, '#4c1d95', 1, 1.15, 1, 0.25); b.position.set(x, 0, z); } break;
    case 'coconut': ball(0.25, '#78350f', 1, 0.95, 1, 0.9); break;
    case 'apple': ball(0.25, '#b91c1c', 1, 0.9, 1, 0.3); stem(0.26); leaf(0.1, 0.28); break;
    case 'prasad': { const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std({ color: '#a16207', side: THREE.DoubleSide })); bowl.position.y = 0.12; g.add(bowl); const rice = ball(0.2, '#fef3c7', 1, 0.5, 1, 0.9); rice.position.y = 0.12; break; }
    case 'orange': ball(0.24, '#f97316', 1, 0.95, 1, 0.5); leaf(0.08, 0.24); break;
    case 'banana': { const b = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 8, 16, Math.PI * 0.9), std({ color: '#facc15', roughness: 0.5 })); b.rotation.z = Math.PI * 1.05; g.add(b); break; }
    case 'honey': { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.3, 14), std({ color: '#f59e0b', roughness: 0.15, transparent: true, opacity: 0.9 })); g.add(j); const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 14), std({ color: '#b45309' })); lid.position.y = 0.17; g.add(lid); break; }
    case 'ber': for (const [x, z] of [[0, 0], [0.14, 0.08], [-0.1, 0.12], [0.04, -0.14]]) { const b = ball(0.11, '#ea580c', 1, 1, 1, 0.3); b.position.set(x, 0, z); } break;
    case 'sweets': default: for (const [x, z, c] of [[0, 0, '#f97316'], [0.15, 0.08, '#facc15'], [-0.12, 0.1, '#f472b6']] as const) { const b = ball(0.12, c, 1, 1, 1, 0.6); b.position.set(x, 0, z); } break;
  }
  return g;
}

function obstacleModel(id: ObstacleId, r: () => number): G {
  const g = new THREE.Group();
  const add = (m: THREE.Mesh, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); g.add(m); return m; };
  switch (id) {
    case 'hay': { const h = add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.8, 16), std({ color: '#e0b84a', roughness: 1 })), 0, 0.38); h.rotation.z = Math.PI / 2; for (const x of [-0.2, 0.2]) { const b = add(new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.02, 5, 18), std({ color: '#8b5a2b' })), x, 0.38); b.rotation.y = Math.PI / 2; } break; }
    case 'well': { add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.43, 0.4, 16, 1, true), std({ color: '#9ca3af', roughness: 0.9, side: THREE.DoubleSide })), 0, 0.2); const w = add(new THREE.Mesh(new THREE.CircleGeometry(0.38, 16), std({ color: '#1e40af', roughness: 0.1 })), 0, 0.18); w.rotation.x = -Math.PI / 2;
      for (const sd of [-1, 1]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 6), std({ color: '#6b4423' })), sd * 0.36, 0.55); const bm = add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 6), std({ color: '#6b4423' })), 0, 0.9); bm.rotation.z = Math.PI / 2; break; }
    case 'auto': {
      add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.74), std({ color: '#15803d', roughness: 0.5 })), 0, 0.25);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.62), std({ color: '#facc15', roughness: 0.5 })), 0, 0.55, -0.04);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.7), std({ color: '#eab308' })), 0, 0.72); // yellow canopy: easy to spot from above
      for (const [x, z] of [[0, 0.36], [0.24, -0.22], [-0.24, -0.22]]) { const w = add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12), std({ color: '#111' })), x, 0.1, z); w.rotation.z = Math.PI / 2; }
      add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#fef9c3' })), 0, 0.36, 0.38); break;
    }
    case 'barricade': { const t = tex(64, 16, (x) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#fff' : '#dc2626'; x.fillRect(i * 8, 0, 8, 16); } }); add(new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.2, 0.1), std({ map: t })), 0, 0.42); add(new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 0.1), std({ map: t })), 0, 0.2);
      for (const sd of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.32), std({ color: '#374151' })), sd * 0.38, 0.27); break; }
    case 'cactus': { const cm = std({ color: '#4d7c0f', roughness: 0.8 }); add(new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.6, 4, 10), cm), 0, 0.44);
      for (const sd of [-1, 1]) { add(new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.25, 4, 8), cm), sd * 0.22, 0.5 + sd * 0.08); add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 6), cm), sd * 0.13, 0.4 + sd * 0.08).rotation.z = Math.PI / 2; } break; }
    case 'sandrock': case 'rock': { const m = add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), std({ color: id === 'sandrock' ? '#a8865a' : '#8b8680', roughness: 0.9, flatShading: true })), 0, 0.27); m.scale.set(1, 0.7 + r() * 0.3, 1); m.rotation.set(r(), r() * 6, r()); break; }
    case 'log': { const l = add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.9, 12), std({ color: '#5b3a1e', roughness: 1 })), 0, 0.22); l.rotation.z = Math.PI / 2; l.rotation.y = r() < 0.5 ? 0 : Math.PI / 2; break; }
    case 'bush': case 'teabush': { const c = id === 'teabush' ? '#166534' : '#15803d'; for (const [x, y, z, s] of [[0, 0.25, 0, 0.33], [0.18, 0.2, 0.12, 0.22], [-0.17, 0.2, -0.1, 0.24]]) { const b = add(new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), std({ color: c, roughness: 0.9, flatShading: true })), x, y, z); b.scale.y = id === 'teabush' ? 0.75 : 1; } break; }
    case 'boat': { const hull = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.9, 12, 1, false, 0, Math.PI), std({ color: '#7c2d12', side: THREE.DoubleSide })), 0, 0.22); hull.rotation.x = Math.PI / 2; hull.rotation.z = Math.PI;
      add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.36), std({ color: '#d6b48a' })), 0, 0.32); add(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 0.42), std({ color: '#a16207' })), 0, 0.44); break; }
    case 'ice': { const m = add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), new THREE.MeshPhysicalMaterial({ color: '#bae6fd', roughness: 0.1, transparent: true, opacity: 0.85, clearcoat: 1 })), 0, 0.3); m.rotation.y = r() * 0.5; break; }
    case 'pine': { add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 6), std({ color: '#5b3a1e' })), 0, 0.15);
      for (let i = 0; i < 3; i++) { add(new THREE.Mesh(new THREE.ConeGeometry(0.42 - i * 0.1, 0.42, 8), std({ color: '#1f5130', roughness: 0.9 })), 0, 0.4 + i * 0.24); add(new THREE.Mesh(new THREE.ConeGeometry(0.25 - i * 0.06, 0.18, 8), std({ color: '#ffffff', roughness: 0.6 })), 0, 0.53 + i * 0.24); } break; }
    case 'pillar': { const st = std({ color: '#8b5e34', roughness: 0.85 }); add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.6), st), 0, 0.06); add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.85, 8), st), 0, 0.55); add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.56), st), 0, 1.02); break; }
    case 'bell': { const fr = std({ color: '#7c2d12' }); for (const sd of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.08), fr), sd * 0.3, 0.4); add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.1), fr), 0, 0.8);
      add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.3, 14, 1, true), std({ color: '#d4a017', metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide })), 0, 0.6); break; }
    case 'palm': { const tr = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.1, 6), std({ color: '#7c5a3a' })), 0, 0.55); tr.rotation.z = 0.12;
      for (let i = 0; i < 6; i++) { const lv = add(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.65, 4), std({ color: '#15803d' })), Math.cos(i) * 0.25 + 0.07, 1.08, Math.sin(i) * 0.25); lv.rotation.set(Math.sin(i) * 1.2, 0, -Math.cos(i) * 1.2); } break; }
    case 'root': { const rm = std({ color: '#57401f', roughness: 1 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const rt = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.6, 5), rm), Math.cos(a) * 0.2, 0.22, Math.sin(a) * 0.2); rt.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.6, 6), rm), 0, 0.6); add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), std({ color: '#3f6212', flatShading: true })), 0, 0.95); break; }
    case 'salt': { add(new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.7 + r() * 0.15, 9), std({ color: '#ffffff', roughness: 0.55, flatShading: true })), 0, 0.38); add(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.47, 0.07, 16), std({ color: '#8d7b68' })), 0, 0.035); break; }
    case 'gift': { const c = ['#dc2626', '#2563eb', '#16a34a', '#a855f7'][Math.floor(r() * 4)]; add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.62), std({ color: c, roughness: 0.5 })), 0, 0.25);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.52, 0.1), std({ color: '#facc15' })), 0, 0.25); add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.64), std({ color: '#facc15' })), 0, 0.25); break; }
    case 'lantern': { add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), std({ color: '#44403c' })), 0, 0.45); const l = add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), std({ color: '#ef4444', emissive: '#f97316', emissiveIntensity: 1.1 })), 0, 0.75); l.scale.y = 1.2; break; }
  }
  return g;
}

// ---------------------------------------------------------------- the renderer

export function create3D(canvas: HTMLCanvasElement, o: Snake3DOptions): Snake3D {
  const { board, level, edgesKill, ls } = o;
  const N = board.size, sc = ls.scene, light = TIME_LIGHT[ls.time];
  const night = ls.time === 'night';
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || ((navigator as any).deviceMemory || 4) <= 3;
  let seed = level * 7919 + 13; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = night ? 1.25 : 1.05;
  renderer.shadowMap.enabled = !lowEnd; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(light.sky);
  // fog starts just past the camera-to-board distance so the board itself stays clear and readable
  scene.fog = new THREE.Fog(ls.weather === 'fog' ? '#d6dde4' : light.sky, N * (ls.weather === 'fog' ? 1.55 : 2.4), N * (ls.weather === 'fog' ? 3.6 : 5));
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, N * 10);
  const camBase = new THREE.Vector3(0, N * 1.5, N * 0.62), lookAt = new THREE.Vector3(0, 0, N * 0.045);
  camera.position.copy(camBase); camera.lookAt(lookAt);

  scene.add(new THREE.HemisphereLight('#ffffff', sc.outside, 0.85 * light.amb));
  const sun = new THREE.DirectionalLight(light.sun, light.sunI);
  sun.position.set(-N * 0.5, N * 1.2, N * 0.6); sun.castShadow = !lowEnd;
  sun.shadow.mapSize.set(lowEnd ? 512 : 2048, lowEnd ? 512 : 2048);
  Object.assign(sun.shadow.camera, { left: -N * 0.75, right: N * 0.75, top: N * 0.75, bottom: -N * 0.75, far: N * 4 });
  sun.shadow.bias = -0.0008;
  scene.add(sun);

  const wx = (c: number) => (c % N) - N / 2 + 0.5, wz = (c: number) => Math.floor(c / N) - N / 2 + 0.5;
  const shadowy = (obj: THREE.Object3D) => { obj.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = !lowEnd; m.receiveShadow = !lowEnd; } }); return obj; };

  // ---- ground: board + outside
  const boardTex = tex(N * 32, N * 32, (g) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { g.fillStyle = (x + y) % 2 ? sc.ground[1] : sc.ground[0]; g.fillRect(x * 32, y * 32, 32, 32); }
    for (let i = 0; i < N * N * 3; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},0.06)`; g.fillRect(rnd() * N * 32, rnd() * N * 32, 2, 2); }
    if (sc.id === 'city') { g.fillStyle = 'rgba(250,204,21,0.8)'; for (let x = 0; x < N * 32; x += 40) g.fillRect(x, 2 * 32 + 14, 22, 4); }
    if (sc.id === 'rann') { g.strokeStyle = 'rgba(160,140,110,0.35)'; g.lineWidth = 1.5; for (let i = 0; i < N * 4; i++) { g.beginPath(); let x = rnd() * N * 32, y = rnd() * N * 32; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * 50; y += (rnd() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); } }
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(N, N), std({ map: boardTex, roughness: sc.id === 'snow' ? 0.6 : 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = !lowEnd; scene.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(N * 8, N * 8), std({ color: sc.outside, roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.02; outer.receiveShadow = !lowEnd; scene.add(outer);

  // ---- edges: deadly = a fence with a red glowing top; wrap-around = a glowing cyan dashed line
  if (edgesKill) {
    const wm = std({ color: sc.border, roughness: 0.85 }), glow = new THREE.MeshBasicMaterial({ color: '#ef4444' });
    for (const [w, d, x, z] of [[N + 0.6, 0.3, 0, -N / 2 - 0.15], [N + 0.6, 0.3, 0, N / 2 + 0.15], [0.3, N, -N / 2 - 0.15, 0], [0.3, N, N / 2 + 0.15, 0]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.45, d), wm); m.position.set(x, 0.22, z); shadowy(m); scene.add(m);
      const t = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d * 0.5), glow); t.position.set(x, 0.47, z); scene.add(t);
    }
  } else {
    const dash = new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.85 });
    for (let i = 0; i < N * 2; i++) {
      const p = -N / 2 + 0.25 + i * 0.5; if (i % 2) continue;
      for (const [x, z, rot] of [[p, -N / 2, 0], [p, N / 2, 0], [-N / 2, p, 1], [N / 2, p, 1]] as const) {
        const d = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.07), dash); d.rotation.x = -Math.PI / 2; d.rotation.z = rot ? Math.PI / 2 : 0; d.position.set(x, 0.02, z); scene.add(d);
      }
    }
  }

  // ---- obstacles (the level's mud walls, in the scene's look)
  for (let c = 0; c < N * N; c++) if (board.walls[c]) {
    const m = obstacleModel(obstacleAt(sc, level, c), rnd); m.position.set(wx(c), 0, wz(c)); m.rotation.y = (Math.floor(rnd() * 4) * Math.PI) / 2; shadowy(m); scene.add(m);
  }
  // ---- danger lanes (red tint) + the moving dangers
  const laneMat = new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.2, depthWrite: false });
  for (const lane of board.lanes) for (const c of lane) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), laneMat); p.rotation.x = -Math.PI / 2; p.position.set(wx(c), 0.012, wz(c)); scene.add(p); }
  const dangers = board.lanes.map(() => { const m = dangerModel(sc.danger.id); m.scale.setScalar(1.35); shadowy(m); scene.add(m); return { m, x: NaN, z: NaN, rot: 0 }; });

  // ---- decorations around the board
  decorate(scene, sc.id, N, rnd, lowEnd ? 0.5 : 1, night, shadowy);

  // ---- night lights
  if (night) {
    for (const [x, z] of [[-N * 0.3, -N * 0.3], [N * 0.3, -N * 0.3], [0, N * 0.25], [-N * 0.3, N * 0.35], [N * 0.3, N * 0.35]].slice(0, lowEnd ? 2 : 5)) {
      const pl = new THREE.PointLight(sc.id === 'snow' ? '#c7d2fe' : '#fbbf24', 4, N * 0.7, 1.4); pl.position.set(x, 1.6, z); scene.add(pl);
    }
  }

  // ---- food, power-up
  const food = foodModel(sc.food.id); food.scale.setScalar(1.25); shadowy(food); scene.add(food);
  const ringMat = new THREE.MeshBasicMaterial({ color: ['snow', 'rann', 'beach', 'temple'].includes(sc.id) ? '#f97316' : '#fde68a', transparent: true, opacity: 0.75, depthWrite: false });
  const foodRing = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.47, 32), ringMat); foodRing.rotation.x = -Math.PI / 2; scene.add(foodRing);
  const powerMats = new Map<string, THREE.SpriteMaterial>();
  const power = new THREE.Sprite(new THREE.SpriteMaterial()); power.scale.set(0.75, 0.75, 1); scene.add(power);
  const powerRing = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 32), new THREE.MeshBasicMaterial({ color: '#b026ff', transparent: true, opacity: 0.6, depthWrite: false })); powerRing.rotation.x = -Math.PI / 2; scene.add(powerRing);

  // ---- snake body: a planar tube we rebuild in place
  const k = SKINS3D[o.skin] || SKINS3D.cobra;
  const RAD = lowEnd ? 10 : 14, MAXS = 900;
  const skinMap = skinTexture(k);
  const bodyMat = std({ map: skinMap, roughness: 0.42, metalness: 0.05 });
  const idx: number[] = [];
  for (let i = 0; i < MAXS - 1; i++) for (let j = 0; j < RAD; j++) { const a = i * (RAD + 1) + j, b = a + RAD + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const makeTube = () => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXS * (RAD + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(MAXS * (RAD + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(MAXS * (RAD + 1) * 2), 2).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(idx); geo.setDrawRange(0, 0);
    const m = new THREE.Mesh(geo, bodyMat); m.castShadow = !lowEnd; m.frustumCulled = false; scene.add(m);
    return { geo, m };
  };
  const tubes = [makeTube(), makeTube(), makeTube()];

  type P = { x: number; z: number; r: number };
  function fillTube(t: ReturnType<typeof makeTube>, pts: P[], u0: number) {
    const n = Math.min(pts.length, MAXS);
    const pos = t.geo.attributes.position.array as Float32Array, nor = t.geo.attributes.normal.array as Float32Array, uv = t.geo.attributes.uv.array as Float32Array;
    let dist = u0;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      if (i > 0) dist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      const sx = -tz, sz = tx, p = pts[i], r = p.r, cy = r * 0.82;
      for (let j = 0; j <= RAD; j++) {
        const th = (j / RAD) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
        const q = (i * (RAD + 1) + j);
        pos[q * 3] = p.x + sx * c * r; pos[q * 3 + 1] = Math.max(0.01, cy + s * r * 0.82); pos[q * 3 + 2] = p.z + sz * c * r;
        nor[q * 3] = sx * c; nor[q * 3 + 1] = s; nor[q * 3 + 2] = sz * c;
        uv[q * 2] = dist / 2; uv[q * 2 + 1] = 0.5 - j / RAD; // top of the body → v 0.25, belly → v 0.75 (texture repeats)
      }
    }
    t.geo.attributes.position.needsUpdate = true; t.geo.attributes.normal.needsUpdate = true; t.geo.attributes.uv.needsUpdate = true;
    t.geo.setDrawRange(0, Math.max(0, n - 1) * RAD * 6);
    t.m.visible = n > 1;
    return dist;
  }

  // head
  const head = new THREE.Group(); scene.add(head);
  const headMat = std({ color: k.base, roughness: 0.42 });
  const R = k.r;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(R * 1.2, 20, 14), headMat); skull.scale.set(1, 0.68, 1.4); skull.position.set(0, R * 0.8, R * 0.25); head.add(skull);
  for (const sd of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(R * 0.27, 12, 10), std({ color: k.eye, roughness: 0.15 })); eye.position.set(sd * R * 0.72, R * 1.12, R * 0.75); head.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(R * 0.12, 8, 6), std({ color: '#000' })); pupil.position.set(sd * R * 0.88, R * 1.18, R * 0.86); head.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(R * 0.05, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff' })); glint.position.set(sd * R * 0.82, R * 1.3, R * 0.9); head.add(glint);
  }
  const tongue = new THREE.Group(); tongue.position.set(0, R * 0.7, R * 1.85); head.add(tongue);
  const tm = std({ color: '#dc2626' });
  const tStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 5), tm); tStem.rotation.x = Math.PI / 2; tStem.position.z = 0.1; tongue.add(tStem);
  for (const sd of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 5), tm); f.rotation.x = Math.PI / 2; f.rotation.y = sd * 0.4; f.position.set(sd * 0.025, 0, 0.25); tongue.add(f); }
  let hoodMesh: THREE.Mesh | null = null;
  if (k.hood) {
    const hoodTex = tex(256, 256, (g) => {
      g.fillStyle = k.base; g.beginPath(); g.ellipse(128, 128, 126, 126, 0, 0, 7); g.fill();
      if (o.skin === 'cobra') { g.strokeStyle = '#f5e1b8'; g.lineWidth = 12; for (const sd of [-1, 1]) { g.beginPath(); g.arc(128 + sd * 34, 120, 26, 0, 7); g.stroke(); } g.fillStyle = '#1a0f06'; for (const sd of [-1, 1]) { g.beginPath(); g.arc(128 + sd * 34, 120, 14, 0, 7); g.fill(); } }
      else { g.fillStyle = '#e7e2b0'; for (let y = 60; y < 220; y += 40) g.fillRect(30, y, 196, 8); }
    });
    hoodMesh = new THREE.Mesh(new THREE.CircleGeometry(R * 1.9, 32), std({ map: hoodTex, side: THREE.DoubleSide, roughness: 0.5 }));
    hoodMesh.position.set(0, R * 1.7, -R * 0.75); hoodMesh.rotation.x = -0.55; head.add(hoodMesh); // raised behind the head
  }
  shadowy(head);

  // ---- weather
  let rain: THREE.LineSegments | null = null, snow: THREE.Points | null = null;
  const WN = lowEnd ? 160 : 360, span = N * 1.6;
  if (ls.weather === 'rain') {
    const arr = new Float32Array(WN * 6);
    for (let i = 0; i < WN; i++) { const x = (rnd() - 0.5) * span, y = rnd() * N, z = (rnd() - 0.5) * span; arr.set([x, y, z, x - 0.05, y - 0.5, z + 0.05], i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.55 })); rain.frustumCulled = false; scene.add(rain);
  } else if (ls.weather === 'snow') {
    const arr = new Float32Array(WN * 3);
    for (let i = 0; i < WN; i++) arr.set([(rnd() - 0.5) * span, rnd() * N, (rnd() - 0.5) * span], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    snow = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 0.09, transparent: true, opacity: 0.9 })); snow.frustumCulled = false; scene.add(snow);
  }

  // ---- sparkles when eating
  const sparkGeo = new THREE.OctahedronGeometry(0.06);
  const sparkMat = new THREE.MeshBasicMaterial({ color: '#fff7c2' });
  const sparks = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(sparkGeo, sparkMat); m.visible = false; scene.add(m); return { m, vx: 0, vy: 0, vz: 0, life: 0 }; });

  // ---------------------------------------------------------------- per frame
  let lastW = 0, lastH = 0, lastNow = 0, lastEaten = -1, lastFood = -1, shakeUntil = 0, lastStatus = '';
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === lastW && h === lastH)) return;
    lastW = w; lastH = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  function draw(s: State, f: number, now: number, hood: number) {
    resize();
    const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0.016; lastNow = now;

    // food
    if (lastEaten >= 0 && s.eaten > lastEaten && lastFood >= 0) {
      for (const sp of sparks) { sp.life = 1; sp.m.visible = true; sp.m.position.set(wx(lastFood), 0.4, wz(lastFood)); const a = Math.random() * Math.PI * 2; sp.vx = Math.cos(a) * 2; sp.vz = Math.sin(a) * 2; sp.vy = 1.5 + Math.random() * 2; }
    }
    lastEaten = s.eaten; lastFood = s.food;
    const blink = s.foodTtl > 0 && s.foodTtl < 10 && Math.floor(now / 150) % 2 === 0;
    food.visible = foodRing.visible = s.food >= 0 && s.status !== 'won' && !blink;
    if (s.food >= 0) {
      food.position.set(wx(s.food), 0.38 + Math.sin(now / 220) * 0.06, wz(s.food)); food.rotation.y = now / 900;
      foodRing.position.set(wx(s.food), 0.015, wz(s.food)); foodRing.scale.setScalar(1 + Math.sin(now / 250) * 0.06);
    }
    for (const sp of sparks) if (sp.life > 0) { sp.life -= dt * 1.6; sp.vy -= 6 * dt; sp.m.position.x += sp.vx * dt; sp.m.position.y = Math.max(0.05, sp.m.position.y + sp.vy * dt); sp.m.position.z += sp.vz * dt; sp.m.scale.setScalar(Math.max(0.01, sp.life)); if (sp.life <= 0) sp.m.visible = false; }

    // power-up
    const pw = s.power && !(s.power.ttl < 10 && Math.floor(now / 150) % 2 === 0) ? s.power : null;
    power.visible = powerRing.visible = !!pw;
    if (pw) {
      let mat = powerMats.get(pw.type);
      if (!mat) { mat = new THREE.SpriteMaterial({ map: emojiTex(POWER_ICON[pw.type]), depthWrite: false }); powerMats.set(pw.type, mat); }
      power.material = mat; power.position.set(wx(pw.cell), 0.55 + Math.sin(now / 200) * 0.06, wz(pw.cell));
      powerRing.position.set(wx(pw.cell), 0.015, wz(pw.cell));
    }

    // dangers: glide smoothly towards their cell, face where they go
    s.mongooses.forEach((mg, i) => {
      const d = dangers[i]; if (!d) return;
      const c = mongooseCell(mg), nx = mg.lane[Math.max(0, Math.min(mg.lane.length - 1, mg.i + mg.dir))];
      const tx = wx(c), tz = wz(c);
      if (Number.isNaN(d.x)) { d.x = tx; d.z = tz; }
      const kk = Math.min(1, dt * 10); d.x += (tx - d.x) * kk; d.z += (tz - d.z) * kk;
      const fx = wx(nx) - tx, fz = wz(nx) - tz;
      if (fx || fz) d.rot = Math.atan2(fx, fz);
      d.m.position.set(d.x, Math.abs(Math.sin(now / 110)) * 0.04, d.z); d.m.rotation.y = d.rot;
      if (sc.danger.id === 'chakri') d.m.children.forEach((ch, q) => { if (ch.name === 'spin') ch.rotation.z = now / 60; if (ch.name === 'spark') { const a = now / 120 + q; ch.position.set(Math.cos(a) * 0.3, 0.14, Math.sin(a) * 0.3); } });
    });

    // snake: slide each segment between ticks (same maths as the 2D view)
    const cur = s.snake, prev = s.prevSnake, n = cur.length;
    const pts: P[] = cur.map((c, i) => {
      const p = prev[Math.min(i, prev.length - 1)];
      let x = wx(c), z = wz(c); const px = wx(p), pz = wz(p);
      if (Math.abs(px - x) <= 1.01 && Math.abs(pz - z) <= 1.01 && s.status !== 'lost') { x = px + (x - px) * f; z = pz + (z - pz) * f; }
      return { x, z, r: R * segWidth(i, n) };
    });
    const runs: P[][] = [[pts[0]]];
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (Math.abs(a.x - b.x) > 1.5 || Math.abs(a.z - b.z) > 1.5) runs.push([]); runs[runs.length - 1].push(b); }
    let u = 0;
    tubes.forEach((t, ti) => {
      const run = runs[ti];
      if (!run || run.length < 2) { t.m.visible = false; return; }
      u = fillTube(t, smooth(run), u);
    });
    // head
    const h = pts[0], nb = runs[0][Math.min(1, runs[0].length - 1)];
    let hx = h.x - nb.x, hz = h.z - nb.z;
    if (runs[0].length < 2 || (!hx && !hz)) { hx = [0, 1, 0, -1][s.dir]; hz = [-1, 0, 1, 0][s.dir]; }
    head.position.set(h.x, 0, h.z); head.rotation.y = Math.atan2(hx, hz);
    tongue.visible = Math.sin(now / 130) > 0.35;
    tongue.scale.z = 0.7 + Math.sin(now / 45) * 0.3;
    if (hoodMesh) { const sc2 = 0.45 + hood * 0.55; hoodMesh.scale.set(sc2, sc2, 1); }
    // shield: the whole snake glows purple
    for (const m of [headMat, bodyMat]) { m.emissive.set(s.shield ? '#7c3aed' : '#000000'); m.emissiveIntensity = s.shield ? 0.45 : 0; }

    // weather
    if (rain) { const a = rain.geometry.attributes.position.array as Float32Array; for (let i = 0; i < a.length; i += 6) { a[i + 1] -= dt * 14; a[i + 4] -= dt * 14; if (a[i + 4] < 0) { a[i + 1] += N; a[i + 4] += N; } } rain.geometry.attributes.position.needsUpdate = true; }
    if (snow) { const a = snow.geometry.attributes.position.array as Float32Array; for (let i = 0; i < a.length; i += 3) { a[i + 1] -= dt * 1.2; a[i] += Math.sin(now / 900 + i) * dt * 0.3; if (a[i + 1] < 0) a[i + 1] += N; } snow.geometry.attributes.position.needsUpdate = true; }

    // camera shake on a crash
    if (s.status === 'lost' && lastStatus !== 'lost') shakeUntil = now + 450;
    lastStatus = s.status;
    camera.position.copy(camBase);
    if (now < shakeUntil) { const a = (shakeUntil - now) / 450 * 0.25; camera.position.x += (Math.random() - 0.5) * a; camera.position.z += (Math.random() - 0.5) * a; }
    camera.lookAt(lookAt);
    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mm of mats) { (mm as THREE.MeshStandardMaterial).map?.dispose(); mm.dispose(); }
    });
    renderer.dispose();
  }
  return { draw, resize, dispose };
}

/** Catmull-Rom through the cell centres (5 steps per cell), carrying the radius along. */
function smooth(pts: { x: number; z: number; r: number }[]) {
  const out: { x: number; z: number; r: number }[] = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    for (let k = 0; k < 5; k++) {
      const u = k / 5, u2 = u * u, u3 = u2 * u;
      const cr = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      out.push({ x: cr(p0.x, p1.x, p2.x, p3.x), z: cr(p0.z, p1.z, p2.z, p3.z), r: p1.r + (p2.r - p1.r) * u });
    }
  }
  out.push(pts[n - 1]);
  return out;
}

/** Scene decorations around the board (outside the play area, never on it). */
function decorate(scene: THREE.Scene, id: string, N: number, rnd: () => number, amount: number, night: boolean, shadowy: (o: THREE.Object3D) => THREE.Object3D) {
  const around = (n: number, f: (x: number, z: number) => void) => {
    for (let i = 0; i < Math.round(n * amount); i++) {
      const side = Math.floor(rnd() * 3); // far side and the two sides (the near side is out of view)
      const t = rnd() * 2 - 1, d = 0.9 + rnd() * N * 0.35;
      const [x, z] = side === 0 ? [t * (N / 2 + 2), -N / 2 - d] : side === 1 ? [-N / 2 - d, t * N / 2] : [N / 2 + d, t * N / 2];
      f(x, z);
    }
  };
  const put = (o: THREE.Object3D, x: number, z: number, s = 1) => { o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = rnd() * 6; shadowy(o); scene.add(o); };
  const tuft = (x: number, z: number, c: string) => { const b = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.4 + rnd() * 0.3, 4), std({ color: c })); b.position.set(x, 0.2, z); scene.add(b); };
  const r = () => rnd();
  switch (id) {
    case 'village':
      around(10, (x, z) => { const g = new THREE.Group(); const w = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.1, 14), std({ color: '#d6b48a' })); w.position.y = 0.55; g.add(w); const rf = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1, 14), std({ color: '#a16207', roughness: 1 })); rf.position.y = 1.6; g.add(rf); put(g, x, z); });
      around(10, (x, z) => put(obstacleModel('palm', r), x, z, 2));
      around(40, (x, z) => tuft(x, z, rnd() < 0.5 ? '#65a30d' : '#84cc16'));
      around(12, (x, z) => put(obstacleModel('hay', r), x, z, 1.4));
      break;
    case 'city':
      around(22, (x, z) => {
        const h = 2 + rnd() * N * 0.4, col = ['#f1d3a1', '#c7d2fe', '#fca5a5', '#d9f99d', '#e5e7eb', '#fde68a'][Math.floor(rnd() * 6)];
        const wt = tex(64, 128, (g) => { g.fillStyle = col; g.fillRect(0, 0, 64, 128); for (let y = 6; y < 128; y += 14) for (let xx = 6; xx < 64; xx += 14) { g.fillStyle = rnd() < (night ? 0.6 : 0.4) ? '#fde68a' : '#334155'; g.fillRect(xx, y, 8, 8); } });
        const bd = new THREE.Mesh(new THREE.BoxGeometry(2 + rnd(), h, 2 + rnd()), std({ map: wt, roughness: 0.8, emissive: night ? '#332200' : '#000', emissiveIntensity: night ? 0.6 : 0 }));
        bd.position.set(x, h / 2, z); shadowy(bd); scene.add(bd);
      });
      break;
    case 'desert':
      around(10, (x, z) => put(obstacleModel('cactus', r), x, z, 1.8));
      around(14, (x, z) => { const d = new THREE.Mesh(new THREE.SphereGeometry(1.5 + rnd() * 2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: '#d9a85e', roughness: 1 })); d.scale.y = 0.35; d.position.set(x, 0, z); scene.add(d); });
      break;
    case 'forest': case 'mangrove':
      around(16, (x, z) => { const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.6, 7), std({ color: '#4b3621' })); tr.position.y = 0.8; g.add(tr); const cn = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 0), std({ color: id === 'forest' ? '#14532d' : '#3f6212', flatShading: true })); cn.position.y = 2.2; g.add(cn); put(g, x, z, 0.8 + rnd() * 0.6); });
      around(30, (x, z) => tuft(x, z, '#166534'));
      break;
    case 'beach': case 'backwaters':
      around(12, (x, z) => put(obstacleModel('palm', r), x, z, 2.2));
      { const w = new THREE.Mesh(new THREE.PlaneGeometry(N * 6, N * 1.5), std({ color: id === 'beach' ? '#0ea5e9' : '#0d9488', roughness: 0.15, metalness: 0.2 })); w.rotation.x = -Math.PI / 2; w.position.set(0, 0.0, -N / 2 - N * 0.75 - 1); scene.add(w); }
      around(5, (x, z) => put(obstacleModel('boat', r), x, z, 1.8));
      break;
    case 'snow':
      for (const [x, z, s] of [[-N * 0.8, -N * 1.1, N * 0.5], [-N * 0.2, -N * 1.3, N * 0.65], [N * 0.5, -N * 1.2, N * 0.55], [N * 1.0, -N * 0.9, N * 0.4]]) {
        const m = new THREE.Mesh(new THREE.ConeGeometry(s, s * 1.1, 7), std({ color: '#8a7b6b', flatShading: true })); m.position.set(x, s * 0.55, z); scene.add(m);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(s * 0.4, s * 0.45, 7), std({ color: '#ffffff', flatShading: true })); cap.position.set(x, s * 0.88, z); scene.add(cap);
      }
      around(14, (x, z) => put(obstacleModel('pine', r), x, z, 1.6 + rnd()));
      { const cols = ['#2563eb', '#ffffff', '#dc2626', '#16a34a', '#facc15'];
        for (let i = 0; i < 22; i++) { const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.28), std({ color: cols[i % 5], side: THREE.DoubleSide })); const t = i / 21; fl.position.set(-N / 2 + t * N, 1.6 - Math.sin(t * Math.PI) * 0.5, -N / 2 - 0.9); scene.add(fl); } }
      break;
    case 'temple':
      for (const x of [-N * 0.32, N * 0.32]) { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(3 - i * 0.45, 0.8, 2 - i * 0.28), std({ color: i % 2 ? '#d97706' : '#b45309' })); t.position.y = 0.4 + i * 0.8; g.add(t); } const k = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 8), std({ color: '#facc15', metalness: 0.7, roughness: 0.3 })); k.position.y = 5.1; g.add(k); g.position.set(x, 0, -N / 2 - 2.5); shadowy(g); scene.add(g); }
      around(10, (x, z) => put(obstacleModel('pillar', r), x, z, 1.5));
      break;
    case 'tea':
      around(40, (x, z) => put(obstacleModel('teabush', r), x, z, 1.2));
      around(6, (x, z) => { const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 2.4, 6), std({ color: '#5b3a1e' })); tr.position.y = 1.2; g.add(tr); const cn = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 6), std({ color: '#3f6212' })); cn.scale.y = 0.4; cn.position.y = 2.5; g.add(cn); put(g, x, z); });
      break;
    case 'rann':
      around(20, (x, z) => put(obstacleModel('salt', r), x, z, 1 + rnd()));
      for (const x of [-N * 0.7, N * 0.7]) { const g = new THREE.Group(); const w = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.2, 16), std({ color: '#fafaf9' })); w.position.y = 0.6; g.add(w); const b = new THREE.Mesh(new THREE.CylinderGeometry(1.01, 1.01, 0.15, 16), std({ color: '#dc2626' })); b.position.y = 0.9; g.add(b); const rf = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.1, 16), std({ color: '#b45309' })); rf.position.y = 1.75; g.add(rf); put(g, x, -N * 0.3); }
      break;
    case 'festival': {
      const dm = std({ color: '#b45309' }), fl = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
      for (let i = 0; i <= N; i++) for (const z of [-N / 2 - 0.5]) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), dm); d.position.set(-N / 2 + i, 0.14, z); d.rotation.x = Math.PI; scene.add(d); const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), fl); f.position.set(-N / 2 + i, 0.24, z); scene.add(f); }
      around(14, (x, z) => put(obstacleModel('lantern', r), x, z, 1.6));
      around(30, (x, z) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: ['#fde047', '#f472b6', '#22d3ee'][Math.floor(rnd() * 3)] })); s.position.set(x, 1 + rnd() * 4, z); scene.add(s); });
      break;
    }
  }
}
