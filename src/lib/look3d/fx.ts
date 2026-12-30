/**
 * The shared look kit, part 4: small effects that make a scene feel real.
 * - blob shadows: a soft dark spot under people and vehicles (all tiers;
 *   the only shadows on Light phones);
 * - light shafts: see-through beams of light (sun through a roof, trees or a
 *   tunnel mouth), a cheap stand-in for volumetric light (Normal and Best);
 * - a sky reflection map made in code from the scene's own sky colours, so
 *   glossy paint, glass, wet roads and gold foil reflect something (Normal
 *   and Best; made once per level, nothing downloaded);
 * - rain and dust particles.
 */
import * as THREE from 'three';
import type { Tier } from './base';

let blobTex: THREE.CanvasTexture | null = null;
function blobTexture(): THREE.CanvasTexture {
  if (blobTex) return blobTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  blobTex = new THREE.CanvasTexture(c); blobTex.userData.shared = true;
  return blobTex;
}

/** A soft round shadow lying on the ground (w across, d deep, in metres). */
export function blobShadow(w: number, d = w, strength = 1): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: strength }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.015; m.renderOrder = 1;
  return m;
}

let shaftTex: THREE.CanvasTexture | null = null;
function shaftTexture(): THREE.CanvasTexture {
  if (shaftTex) return shaftTex;
  const c = document.createElement('canvas'); c.width = 32; c.height = 128;
  const g = c.getContext('2d')!;
  const v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, 'rgba(255,255,255,0.9)'); v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v; g.fillRect(0, 0, 32, 128);
  g.globalCompositeOperation = 'destination-in';
  const h = g.createLinearGradient(0, 0, 32, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = h; g.fillRect(0, 0, 32, 128);
  shaftTex = new THREE.CanvasTexture(c); shaftTex.userData.shared = true;
  return shaftTex;
}

/**
 * A beam of light w wide and h long, glowing at its top and fading down.
 * Place it where the light comes in and tilt it along the sun's direction.
 */
export function lightShaft(w: number, h: number, color = '#fff7d6', opacity = 0.35): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: shaftTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  m.geometry.translate(0, -h / 2, 0);
  m.renderOrder = 2;
  return m;
}

/**
 * A reflection map made from a simple sky: `top` above, `horizon` around,
 * `ground` below, plus an optional bright sun spot. Set it as
 * scene.environment so every physically based material reflects it.
 * Returns null on Light (no reflections there).
 */
export function skyEnvironment(renderer: THREE.WebGLRenderer, tier: Tier, top: string, horizon: string, ground: string, sun?: { dir: [number, number, number]; color: string }): THREE.Texture | null {
  if (tier === 'low') return null;
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const cols: number[] = [];
  const ct = new THREE.Color(top), ch = new THREE.Color(horizon), cg = new THREE.Color(ground);
  const pos = geo.getAttribute('position');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 10;
    if (y >= 0) tmp.copy(ch).lerp(ct, Math.pow(y, 0.6)); else tmp.copy(ch).lerp(cg, Math.min(1, -y * 3));
    cols.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  if (sun) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(sun.color).multiplyScalar(4) }));
    s.position.set(...sun.dir).normalize().multiplyScalar(9); scene.add(s);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.04);
  pm.dispose();
  geo.dispose();
  scene.traverse((o) => { const m = o as THREE.Mesh; if (m.material) (m.material as THREE.Material).dispose(); if (m.geometry) m.geometry.dispose(); });
  return rt.texture;
}

/**
 * Falling rain (or drifting dust with `dust`) in a box around a point that
 * moves with the camera. Call update(dt, x, y, z) each frame.
 */
export function particles(tier: Tier, o: { count: number; area: number; height: number; color: string; size: number; speed: number; dust?: boolean }) {
  const n = Math.round(o.count * (tier === 'low' ? 0.3 : tier === 'medium' ? 0.6 : 1));
  const pos = new Float32Array(n * 3);
  let seed = 12345;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < n; i++) { pos[i * 3] = (rnd() - 0.5) * o.area; pos[i * 3 + 1] = rnd() * o.height; pos[i * 3 + 2] = (rnd() - 0.5) * o.area; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: o.color, size: o.size, transparent: true, opacity: o.dust ? 0.5 : 0.7, depthWrite: false }));
  pts.frustumCulled = false;
  return {
    points: pts,
    update(dt: number, x: number, y: number, z: number) {
      pts.position.set(x, y, z);
      for (let i = 0; i < n; i++) {
        if (o.dust) { pos[i * 3] += Math.sin(i + pos[i * 3 + 1]) * dt * o.speed * 0.3; pos[i * 3 + 1] += dt * o.speed * 0.2; }
        else pos[i * 3 + 1] -= dt * o.speed;
        if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] += o.height;
        if (pos[i * 3 + 1] > o.height) pos[i * 3 + 1] -= o.height;
      }
      geo.getAttribute('position').needsUpdate = true;
    },
    dispose() { geo.dispose(); (pts.material as THREE.Material).dispose(); },
  };
}

/** A glowing sign or panel: bright enough to glow on Best (bloom) and simply bright elsewhere. */
export function glowMaterial(color: string, strength = 2): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), toneMapped: false });
}
