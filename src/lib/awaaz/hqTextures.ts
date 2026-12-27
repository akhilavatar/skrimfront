/**
 * Awaaz Uchhal high quality picture: surface textures painted in code when a
 * level opens (nothing is downloaded). Each surface has three textures:
 * - a colour detail map (light grey, so the world's own colour still shows),
 * - a normal map (small bumps that catch the light),
 * - a roughness map (where it shines and where it stays matte).
 *
 * The maths parts (noise, bumps to normal map, box texture repeat) are kept
 * apart from the canvas parts so they can be tested without a browser.
 */
import * as THREE from 'three';

export type SurfaceKind = 'soil' | 'top' | 'wood' | 'mud';

/** A small seeded random number maker (the same seed gives the same picture). */
export function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; };
}

/**
 * Smooth noise that repeats every `size` pixels in both directions, so a
 * texture can be laid side by side without seams. Values are 0..1.
 */
export function tileNoise(size: number, cells: number, seed: number): Float32Array {
  const r = rng(seed);
  const grid = Array.from({ length: cells * cells }, () => r());
  const out = new Float32Array(size * size);
  const fade = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const gx = (x / size) * cells, gy = (y / size) * cells;
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const fx = fade(gx - x0), fy = fade(gy - y0);
    const at = (i: number, j: number) => grid[((j % cells) * cells) + (i % cells)];
    const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
    out[y * size + x] = (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  }
  return out;
}

/** Several sizes of noise added together (big shapes plus fine grain), 0..1. */
export function fbm(size: number, seed: number, octaves = 4): Float32Array {
  const out = new Float32Array(size * size);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++) {
    const n = tileNoise(size, 4 << o, seed + o * 101);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    total += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

/**
 * Turns a height field (0..1, `size` x `size`, repeating) into a normal map
 * (RGBA bytes, the usual tangent-space colours: flat = 128, 128, 255).
 */
export function heightToNormal(h: Float32Array, size: number, strength: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
    const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    let nx = -dx, ny = dy, nz = 1; // canvas rows go down, texture v goes up
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const i = (y * size + x) * 4;
    out[i] = Math.round((nx * 0.5 + 0.5) * 255);
    out[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
    out[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    out[i + 3] = 255;
  }
  return out;
}

/**
 * Makes a box's textures repeat once every `unit` world units on each face,
 * instead of stretching one copy over the whole face (a ground block can be
 * 10 units long). Works on THREE.BoxGeometry with one segment per side.
 */
export function boxUvScale(geo: THREE.BufferGeometry, w: number, h: number, d: number, unit: number) {
  const uv = geo.getAttribute('uv');
  // faces in BoxGeometry order: +x, -x, +y, -y, +z, -z (4 corners each)
  const spans: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    if (i >= uv.count) return;
    uv.setXY(i, uv.getX(i) * spans[f][0] / unit, uv.getY(i) * spans[f][1] / unit);
  }
  uv.needsUpdate = true;
}

/** How each surface looks: bump size, how shiny, and how the detail is laid out. */
const LOOK: Record<SurfaceKind, { strength: number; rough: [number, number] }> = {
  soil: { strength: 2.5, rough: [0.85, 1] },
  top: { strength: 4, rough: [0.7, 0.95] },
  wood: { strength: 3, rough: [0.55, 0.8] },
  mud: { strength: 2.5, rough: [0.2, 0.45] },
};

/** The height field for one kind of surface (0..1). */
export function surfaceHeight(kind: SurfaceKind, size: number, seed: number): Float32Array {
  const base = fbm(size, seed);
  if (kind === 'wood') {
    // long grain along the plank, wobbled a little by the noise
    const out = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const n = base[y * size + x];
      out[y * size + x] = 0.5 + 0.5 * Math.sin((y / size) * Math.PI * 2 * 7 + n * 5);
    }
    return out;
  }
  if (kind === 'soil') {
    // small pebbles pressed into the earth
    const r = rng(seed + 7), out = base.slice();
    // a few small, low pebbles (play test: many big ones made a bubbly repeating pattern)
    for (let p = 0; p < 9; p++) {
      const cx = r() * size, cy = r() * size, rad = 1.5 + r() * 2.5;
      for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
        const dd = Math.hypot(x - cx, y - cy) / rad; if (dd > 1) continue;
        const i = ((y + size) % size) * size + ((x + size) % size);
        out[i] = Math.max(out[i], 0.55 + 0.25 * Math.sqrt(1 - dd * dd));
      }
    }
    return out;
  }
  if (kind === 'top') {
    // tufts: short upright strokes on top of soft noise
    const fine = tileNoise(size, 32, seed + 3), out = new Float32Array(size * size);
    for (let i = 0; i < out.length; i++) out[i] = base[i] * 0.6 + fine[i] * 0.4;
    return out;
  }
  return base; // mud: soft, smooth bumps
}

/** Paints one surface into three canvas textures (browser only). */
export function paintSurface(kind: SurfaceKind, seed: number, size = 128) {
  const look = LOOK[kind];
  const h = surfaceHeight(kind, size, seed);
  const canvas = () => { const c = document.createElement('canvas'); c.width = size; c.height = size; return c; };
  const toTex = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    return t;
  };
  // colour detail: light grey (205..255), so the material's own colour carries the world's look
  const cMap = canvas(), cg = cMap.getContext('2d')!, img = cg.createImageData(size, size);
  const cRough = canvas(), rg = cRough.getContext('2d')!, rImg = rg.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = Math.round(205 + h[i] * 50);
    img.data.set([v, v, v, 255], i * 4);
    // high places are drier (rougher); low places hold a little shine
    const r = Math.round((look.rough[0] + (look.rough[1] - look.rough[0]) * h[i]) * 255);
    rImg.data.set([r, r, r, 255], i * 4);
  }
  cg.putImageData(img, 0, 0); rg.putImageData(rImg, 0, 0);
  const cNorm = canvas(), ng = cNorm.getContext('2d')!, nImg = ng.createImageData(size, size);
  nImg.data.set(heightToNormal(h, size, look.strength));
  ng.putImageData(nImg, 0, 0);
  return { map: toTex(cMap, true), normalMap: toTex(cNorm, false), roughnessMap: toTex(cRough, false) };
}

/**
 * A shiny-or-matte surface material for high quality, coloured like the world.
 * `track` frees the textures and the material when the level closes.
 */
export function surfaceMaterial(kind: SurfaceKind, color: string, seed: number, track: <T extends { dispose(): void }>(x: T) => T): THREE.MeshStandardMaterial {
  const tex = paintSurface(kind, seed);
  track(tex.map); track(tex.normalMap); track(tex.roughnessMap);
  return track(new THREE.MeshStandardMaterial({ color, map: tex.map, normalMap: tex.normalMap, roughnessMap: tex.roughnessMap, roughness: 1, metalness: 0 }));
}
