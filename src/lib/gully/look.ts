/**
 * Gully Cricket round 8: a better picture on every phone, with no files to
 * download. Everything here is painted in code once when an over opens:
 *
 * - textures for walls (plaster with stains, or brick), the lane floor (road
 *   grit and cracks, mud, sand, terrace tiles, wet road) — greyscale, so the
 *   gully's own colours still show through
 * - soft "ambient occlusion" made the cheap way: dark gradients where walls
 *   meet the ground, so the lane looks solid instead of floating
 * - a soft round blob shadow under each person and the ball
 * - toon shading for people (three bands of light) and a rim light behind
 *   them so they stand out from the walls
 * - a painted sky dome (the gully's sky colours, a glow where the sun is,
 *   a few soft clouds by day, stars at night)
 * - filmic tone mapping, so bright things roll off softly instead of
 *   clipping, with an exposure for the time of day
 */
import * as THREE from 'three';
import type { Gully } from './theme';
import { hash, rng } from './rng';

export type Surface = 'plaster' | 'brick' | 'road' | 'mud' | 'sand' | 'tiles' | 'wet';

/** Which floor each gully has. */
export function floorOf(gully: number): Surface {
  return gully === 3 ? 'mud' : gully === 4 ? 'tiles' : gully === 5 ? 'sand' : gully === 7 ? 'wet' : gully === 9 ? 'mud' : 'road';
}
/** Which walls each gully has: the chawl, railway quarters and school are brick. */
export function wallOf(gully: number): Surface {
  return gully === 2 || gully === 6 || gully === 9 ? 'brick' : 'plaster';
}

function canvas(n: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = n; c.height = n;
  return [c, c.getContext('2d')!];
}
/**
 * A greyscale texture for a surface, painted in code. The material's colour
 * tints it, so one brick texture serves every brick wall.
 */
export function paintSurface(kind: Surface, size = 256, seed = 1): HTMLCanvasElement {
  const [c, g] = canvas(size);
  const r = rng(hash(`surface-${kind}-${seed}`));
  const speck = (n: number, lo: number, hi: number, rad: number) => {
    for (let i = 0; i < n; i++) {
      const v = Math.round(lo + r() * (hi - lo));
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * size, r() * size, 1 + r() * rad, 1 + r() * rad);
    }
  };
  if (kind === 'brick') {
    g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, size, size);
    const bh = size / 8, bw = size / 4;
    for (let row = 0; row < 8; row++) for (let col = -1; col < 5; col++) {
      const x = col * bw + (row % 2 ? bw / 2 : 0), y = row * bh;
      const v = 200 + Math.round(r() * 45);
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    }
    speck(size * 3, 150, 255, 2);
  } else if (kind === 'tiles') {
    g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, size, size);
    const t = size / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 215 + Math.round(r() * 35); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * t + 1, j * t + 1, t - 2, t - 2); }
    speck(size, 170, 255, 2);
  } else {
    const base = kind === 'plaster' ? 228 : kind === 'sand' ? 235 : kind === 'wet' ? 200 : 215;
    g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, size, size);
    speck(size * (kind === 'sand' ? 14 : 8), base - 45, 255, kind === 'road' || kind === 'wet' ? 2 : 1.5);
    if (kind === 'plaster') {
      // damp stains running down from the top, and a few patches
      for (let i = 0; i < 5; i++) {
        const x = r() * size, w = 10 + r() * 30;
        const grad = g.createLinearGradient(0, 0, 0, size * (0.3 + r() * 0.5));
        grad.addColorStop(0, 'rgba(90,90,90,0.25)'); grad.addColorStop(1, 'rgba(90,90,90,0)');
        g.fillStyle = grad; g.fillRect(x, 0, w, size);
      }
    }
    if (kind === 'road' || kind === 'wet' || kind === 'mud') {
      // cracks and patches
      g.strokeStyle = 'rgba(70,70,70,0.45)'; g.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        let x = r() * size, y = r() * size;
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; g.lineTo(x, y); }
        g.stroke();
      }
      for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(${kind === 'mud' ? 120 : 160},${kind === 'mud' ? 120 : 160},${kind === 'mud' ? 120 : 160},0.25)`; g.beginPath(); g.ellipse(r() * size, r() * size, 10 + r() * 25, 6 + r() * 15, r() * 3, 0, Math.PI * 2); g.fill(); }
    }
  }
  return c;
}
export function surfaceTexture(kind: Surface, size: number, repeat: [number, number], seed = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(paintSurface(kind, size, seed));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A soft dark gradient: dark at the bottom edge, clear at the top (for wall bases and blob shadows). */
export function fadeTexture(kind: 'edge' | 'blob'): THREE.CanvasTexture {
  const [c, g] = canvas(64);
  if (kind === 'blob') {
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)'); grad.addColorStop(0.6, 'rgba(0,0,0,0.25)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  } else {
    const grad = g.createLinearGradient(0, 64, 0, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.5)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
}

/**
 * The cheap ambient occlusion: a dark band up the foot of each side wall and
 * the end wall, and one along the floor beside them, so the lane's corners
 * look solid. `P` maps lane points to the world.
 */
export function addContactShade(scene: THREE.Scene, half: number, end: number, P: (x: number, y: number, h?: number) => THREE.Vector3): THREE.Texture {
  const tex = fadeTexture('edge');
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const len = end + 6;
  for (const side of [-1, 1]) {
    const up = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.7), m);
    up.position.copy(P(side * (half - 0.015), end / 2 - 1, 0.35)); up.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2; scene.add(up);
    const flat = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.9), m);
    flat.rotation.x = -Math.PI / 2; flat.rotation.z = side === -1 ? -Math.PI / 2 : Math.PI / 2;
    flat.position.copy(P(side * (half - 0.45), end / 2 - 1, 0.006)); scene.add(flat);
  }
  const endUp = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, 0.7), m);
  endUp.position.copy(P(0, end - 0.015, 0.35)); scene.add(endUp);
  const endFlat = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, 0.9), m);
  endFlat.rotation.x = -Math.PI / 2; endFlat.rotation.z = Math.PI; endFlat.position.copy(P(0, end - 0.45, 0.006)); scene.add(endFlat);
  return tex;
}

/** Toon shading: three bands of light (dark, middle, lit). */
export function toonGradient(): THREE.DataTexture {
  const data = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

/** The painted sky: the gully's sky colours, a glow where the sun (or moon) is, clouds by day, stars by night. */
export function paintSky(th: Gully, size = 512): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = size; c.height = size / 2;
  const g = c.getContext('2d')!;
  const H = size / 2, r = rng(hash(`sky-${th.gully}`));
  // the top colour high up, blending to the horizon colour over the lowest 30 degrees (what you see down the lane), then the horizon colour below
  g.fillStyle = th.sky[0]; g.fillRect(0, 0, size, H * 0.34);
  const soft = g.createLinearGradient(0, H * 0.34, 0, H * 0.5);
  soft.addColorStop(0, th.sky[0]); soft.addColorStop(1, th.sky[1]);
  g.fillStyle = soft; g.fillRect(0, H * 0.34, size, H * 0.16 + 1);
  g.fillStyle = th.sky[1]; g.fillRect(0, H * 0.5, size, H * 0.5);
  // the glow of the sun (low and warm in the evening) or the moon
  const sx = size * 0.55, sy = th.night >= 0.2 ? H * 0.45 : H * 0.15;
  const glow = g.createRadialGradient(sx, sy, 2, sx, sy, size * 0.18);
  glow.addColorStop(0, th.night >= 0.6 ? 'rgba(226,232,240,0.55)' : th.night >= 0.2 ? 'rgba(255,214,150,0.75)' : 'rgba(255,255,240,0.6)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, size, H);
  if (th.night >= 0.6) {
    // small stars (the sky picture is stretched all round, so one dot here is a few dots on the screen)
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.5})`; g.fillRect(r() * size, r() * H * 0.45, 0.8, 0.8); }
  } else {
    // soft clouds
    for (let i = 0; i < 9; i++) {
      const cx = r() * size, cy = H * (0.12 + r() * 0.3), w = 30 + r() * 60;
      for (let k = 0; k < 5; k++) {
        const puff = g.createRadialGradient(cx + k * w * 0.25, cy + (r() - 0.5) * 6, 1, cx + k * w * 0.25, cy, w * 0.35);
        puff.addColorStop(0, `rgba(255,255,255,${th.night >= 0.2 ? 0.35 : 0.55})`); puff.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = puff; g.fillRect(cx + k * w * 0.25 - w, cy - w, w * 2, w * 2);
      }
    }
  }
  return c;
}
export function skyDome(th: Gully, low: boolean): THREE.Mesh {
  const tex = new THREE.CanvasTexture(paintSky(th, low ? 512 : 1024));
  tex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(140, low ? 16 : 32, low ? 8 : 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.rotation.y = -Math.PI / 2;
  dome.renderOrder = -1;
  return dome;
}

/** Filmic tone mapping, a touch brighter at night so the lane still reads. */
export function exposureFor(th: Gully): number {
  return th.night >= 0.6 ? 1.25 : th.night >= 0.2 ? 1.1 : 1.0;
}
