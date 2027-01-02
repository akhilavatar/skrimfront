/**
 * Speaking Krishna round 2: the surface textures for Kurukshetra, painted in
 * code when the scene opens (nothing downloaded, nothing to license).
 * Each surface gets a colour map, a normal map (fine bumps without extra
 * shapes) and a roughness map (matte earth, soft silk, gleaming gold), with
 * ambient occlusion folded into the colour where it matters.
 */
import * as THREE from 'three';

/** A repeatable random number from a seed (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Tileable value noise, size×size, several octaves, values 0..1.
 * Tileable so the ground repeats without seams.
 */
export function tileNoise(size: number, octaves: number, seed: number, base = 4): Float32Array {
  const out = new Float32Array(size * size);
  let amp = 1;
  let total = 0;
  const r = rng(seed);
  for (let o = 0; o < octaves; o++) {
    const cells = base << o;
    const grid = new Float32Array(cells * cells);
    for (let i = 0; i < grid.length; i++) grid[i] = r();
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * cells;
      const y0 = Math.floor(gy) % cells;
      const y1 = (y0 + 1) % cells;
      const fy = gy - Math.floor(gy);
      const sy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells;
        const x0 = Math.floor(gx) % cells;
        const x1 = (x0 + 1) % cells;
        const fx = gx - Math.floor(gx);
        const sx = fx * fx * (3 - 2 * fx);
        const a = grid[y0 * cells + x0] + (grid[y0 * cells + x1] - grid[y0 * cells + x0]) * sx;
        const b = grid[y1 * cells + x0] + (grid[y1 * cells + x1] - grid[y1 * cells + x0]) * sx;
        out[y * size + x] += (a + (b - a) * sy) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

/** A normal map (tangent space, RGB) from a height field; wraps at the edges. */
export function heightToNormal(h: Float32Array, size: number, strength: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      out[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      out[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      out[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      out[i + 3] = 255;
    }
  }
  return out;
}

function toTexture(data: Uint8ClampedArray, size: number, srgb: boolean, repeat: number): THREE.Texture {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hex = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

export interface PbrSet { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture; dispose: () => void }

function pack(colour: (i: number) => [number, number, number], rough: (i: number) => number, height: Float32Array, size: number, strength: number, repeat: number): PbrSet {
  const c = new Uint8ClampedArray(size * size * 4);
  const r = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const [R, G, B] = colour(i);
    c[i * 4] = R; c[i * 4 + 1] = G; c[i * 4 + 2] = B; c[i * 4 + 3] = 255;
    // three.js reads roughness from the green channel.
    const v = Math.round(rough(i) * 255);
    r[i * 4] = v; r[i * 4 + 1] = v; r[i * 4 + 2] = v; r[i * 4 + 3] = 255;
  }
  const map = toTexture(c, size, true, repeat);
  const normalMap = toTexture(heightToNormal(height, size, strength), size, false, repeat);
  const roughnessMap = toTexture(r, size, false, repeat);
  return { map, normalMap, roughnessMap, dispose: () => { map.dispose(); normalMap.dispose(); roughnessMap.dispose(); } };
}

/** Dusty battlefield earth: packed soil, pebbles and dry grass tufts. */
export function groundSet(size = 256, repeat = 28): PbrSet {
  const big = tileNoise(size, 5, 11, 3);
  const fine = tileNoise(size, 3, 29, 24);
  const r = rng(7);
  const pebbles = new Float32Array(size * size);
  for (let k = 0; k < size * 2; k++) {
    const cx = r() * size; const cy = r() * size; const rad = 0.6 + r() * 1.4;
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      const d = Math.hypot(x, y) / rad;
      if (d < 1) { const i = (((Math.floor(cy) + y) % size + size) % size) * size + (((Math.floor(cx) + x) % size + size) % size); pebbles[i] = Math.max(pebbles[i], Math.sqrt(1 - d * d)); }
    }
  }
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; i++) height[i] = big[i] * 0.35 + fine[i] * 0.35 + pebbles[i] * 0.35;
  const soil = hex('#8a6f50'); const dry = hex('#a48d6a'); const dark = hex('#6a5038'); const grass = hex('#76744a');
  return pack((i) => {
    const t = big[i];
    const tt = Math.min(1, t * 1.2);
    let c = [lerp(dark[0], soil[0], tt), lerp(dark[1], soil[1], tt), lerp(dark[2], soil[2], tt)];
    const d = Math.max(0, fine[i] - 0.55) * 2.2;
    c = c.map((v, k) => lerp(v, dry[k], d));
    const g = Math.max(0, big[i] - 0.62) * 2;
    c = c.map((v, k) => lerp(v, grass[k], g * 0.6));
    const ao = 1 - pebbles[i] * 0.15;
    return [c[0] * ao + pebbles[i] * 18, c[1] * ao + pebbles[i] * 16, c[2] * ao + pebbles[i] * 14] as [number, number, number];
  }, (i) => 0.92 - pebbles[i] * 0.2, height, size, 3, repeat);
}

/** Carved, oiled sheesham wood for the chariot. */
export function woodSet(size = 256, repeat = 1): PbrSet {
  const n = tileNoise(size, 4, 41, 4);
  const height = new Float32Array(size * size);
  const light = hex('#9a5a2c'); const dark = hex('#4f2a12');
  const grain = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const v = Math.sin((x / size) * Math.PI * 2 * 9 + n[i] * 9) * 0.5 + 0.5;
    grain[i] = v;
    height[i] = v * 0.4 + n[i] * 0.3;
  }
  return pack((i) => {
    const t = grain[i] * 0.7 + n[i] * 0.3;
    return [lerp(dark[0], light[0], t), lerp(dark[1], light[1], t), lerp(dark[2], light[2], t)];
  }, (i) => 0.45 + grain[i] * 0.2, height, size, 3, repeat);
}

/** Hammered temple gold: mostly smooth, with soft dents that catch the light. */
export function goldSet(size = 128, repeat = 2): PbrSet {
  const n = tileNoise(size, 4, 53, 6);
  const g1 = hex('#f2c45a'); const g2 = hex('#c8912e');
  return pack((i) => [lerp(g2[0], g1[0], n[i]), lerp(g2[1], g1[1], n[i]), lerp(g2[2], g1[2], n[i])], (i) => 0.22 + n[i] * 0.18, n, size, 2.5, repeat);
}

/** Woven silk: a fine cross weave that shines softly (for the dhoti and banner). */
export function silkSet(colour: string, size = 128, repeat = 6): PbrSet {
  const c = hex(colour);
  const n = tileNoise(size, 2, 67, 8);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const warp = Math.sin((x / size) * Math.PI * 2 * 32) * 0.5 + 0.5;
    const weft = Math.sin((y / size) * Math.PI * 2 * 32) * 0.5 + 0.5;
    height[i] = ((x + y) % 2 ? warp : weft) * 0.6 + n[i] * 0.2;
  }
  return pack((i) => { const s = 0.88 + n[i] * 0.2; return [c[0] * s, c[1] * s, c[2] * s]; }, (i) => 0.5 + height[i] * 0.15, height, size, 1.2, repeat);
}

/** A soft round spot for dust motes and glows. */
export function softDot(size = 64): THREE.Texture {
  const d = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2);
    const a = Math.max(0, 1 - r);
    const i = (y * size + x) * 4;
    d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = Math.round(a * a * 255);
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
}
