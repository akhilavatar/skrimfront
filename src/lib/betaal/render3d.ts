/**
 * Vikram aur Betaal — the night scene as a small three.js diorama, for good
 * phones (Medium and High pictures). The SVG scene (BetaalScene.tsx) stays for
 * every other phone; this one only DRAWS, the game rules live elsewhere.
 * Downloaded only when a 3D picture is picked (BetaalScene3D imports it lazily).
 *
 * What is in it: an old banyan with hanging roots and Betaal's branch, a stone
 * forest path, far hills, the moon, a small forest pond, fireflies, and King
 * Vikram walking with Betaal on his shoulder. Everything is built from simple
 * shapes (lathe, capsule, cones) and painted in code (no image files), in the
 * colours of the 2D scene, a little brighter because filmic colours darken the night.
 *
 * Picture levels:
 * - High: soft moon shadows, Betaal see-through (transmission), a real mirror
 *   in the pond (half size), moonbeams and ground fog, bloom, depth of field.
 * - Medium: no shadow map (painted contact shadows instead), Betaal glows at
 *   his edges (fresnel), a faked pond shine, moonbeams, bloom.
 * lighter() switches effects off one by one when the phone is slow.
 */
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { fbm, heightToNormal, paintSurface, rng, tileNoise } from '../awaaz/hqTextures';
import { reducedMotion } from '../threeD';
import { effectsFor, nextLighter, type Effects } from './pictureRules';
import { createPost3D, MOOD_GRADE, type Post3D } from './post3d';

export type Mood3D = 'walk' | 'right' | 'wrong';
/** Vikram's lantern and robe colours and Betaal's face (0 to 9), the same as the SVG scene's look. */
export interface Look3D { lantern?: string; robe?: string; face?: number }

export interface Scene3DOptions { quality: 'medium' | 'high'; look?: Look3D }

export interface Scene3D {
  setMood(m: Mood3D): void;
  /** While the riddle is read, the camera slowly pushes in. */
  setReading(on: boolean): void;
  setLook(l: Look3D): void;
  resize(w: number, h: number): void;
  /** Moves everything on by dt seconds and draws one frame. Throws if WebGL broke. */
  frame(dt: number): void;
  /** Switches off the heaviest effect still on; its name, or null when nothing is left. */
  lighter(): string | null;
  stats(): { calls: number; triangles: number; picture: 'medium' | 'high'; effects: string[] };
  dispose(): void;
}

// ---- colours (the 2D scene's, lifted a little for the filmic tone curve)
const C = {
  skyTop: '#0d1338', skyMid: '#2a387a', skyLow: '#454a8c',
  moon: '#fff6d5', moonGlow: '#ffeab0',
  hillFar: '#2a3470', hillNear: '#1f2758', fog: '#2c3772',
  ground: '#262d62', bark: '#3a2a3e', root: '#4a3644',
  leaves: ['#24493b', '#2b5444', '#275040'], bush: '#21403a',
  skin: '#e0b07a', legs: '#5a2a1a', robe: '#8c1d2c', gold: '#f2c230', steel: '#cfd6e0',
  betaal: '#e8f0ff', eyes: '#e9ffb8', firefly: '#f7ff8a', spark: '#ffe27a', water: '#1d2656',
};

// ---- painted textures (normal and roughness maps from a height field)

type Tracker = <T extends { dispose(): void }>(x: T) => T;

function canvasOf(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** Three textures from one height field: colour, normal (bumps) and roughness (shine). */
function paintMaps(size: number, h: Float32Array, colour: (i: number) => [number, number, number], rough: [number, number], strength: number, track: Tracker) {
  const cc = canvasOf(size, size), cr = canvasOf(size, size), cn = canvasOf(size, size);
  const gc = cc.getContext('2d')!, gr = cr.getContext('2d')!, gn = cn.getContext('2d')!;
  const ic = gc.createImageData(size, size), ir = gr.createImageData(size, size), inn = gn.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const [r, g, b] = colour(i);
    ic.data[i * 4] = r; ic.data[i * 4 + 1] = g; ic.data[i * 4 + 2] = b; ic.data[i * 4 + 3] = 255;
    // high places are drier (rougher), the low places hold a little shine
    const v = Math.round((rough[0] + (rough[1] - rough[0]) * h[i]) * 255);
    ir.data[i * 4] = v; ir.data[i * 4 + 1] = v; ir.data[i * 4 + 2] = v; ir.data[i * 4 + 3] = 255;
  }
  inn.data.set(heightToNormal(h, size, strength));
  gc.putImageData(ic, 0, 0); gr.putImageData(ir, 0, 0); gn.putImageData(inn, 0, 0);
  const tex = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = track(new THREE.CanvasTexture(c));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return { map: tex(cc, true), normalMap: tex(cn, false), roughnessMap: tex(cr, false) };
}

const hexRgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mixRgb = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] =>
  [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)];

/** Banyan bark: long grooves up the trunk, knots from the noise. */
function barkMaps(track: Tracker) {
  const S = 128, n = fbm(S, 41), fine = tileNoise(S, 32, 46), h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    h[i] = 0.55 * (0.5 + 0.5 * Math.sin((x / S) * Math.PI * 2 * 8 + n[i] * 6)) + 0.3 * n[i] + 0.15 * fine[i];
  }
  const dark = hexRgb('#2a1d2e'), light = hexRgb('#6a5262');
  return paintMaps(S, h, (i) => mixRgb(dark, light, h[i]), [0.7, 0.98], 3, track);
}

/** Path stones: cobbles (nearest-point cells), each stone its own shade, dark soil between. */
function stoneMaps(track: Tracker) {
  const S = 128, r = rng(77), pts = Array.from({ length: 16 }, () => [r() * S, r() * S]);
  const shades = ['#8a7590', '#a58e6e', '#7d6a8f', '#9a8478', '#86708a'].map(hexRgb);
  const n = fbm(S, 78), h = new Float32Array(S * S), id = new Uint8Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let d1 = 1e9, d2 = 1e9, k = 0;
    pts.forEach(([px, py], j) => {
      let dx = Math.abs(x - px), dy = Math.abs(y - py);
      dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy); // the cells repeat, so the texture tiles
      const d = Math.hypot(dx, dy);
      if (d < d1) { d2 = d1; d1 = d; k = j; } else if (d < d2) d2 = d;
    });
    const edge = Math.min(1, (d2 - d1) / 6);
    const i = y * S + x;
    h[i] = edge * edge * (3 - 2 * edge) * 0.85 + n[i] * 0.15; id[i] = k;
  }
  const grout = hexRgb('#3d3350');
  return paintMaps(S, h, (i) => mixRgb(grout, shades[id[i] % shades.length], Math.min(1, h[i] * 1.4)), [0.95, 0.6], 4, track);
}

/** Hammered gold for Vikram's crown. */
function goldMaps(track: Tracker) {
  const S = 64, a = fbm(S, 91), b = tileNoise(S, 16, 92), h = new Float32Array(S * S);
  for (let i = 0; i < h.length; i++) h[i] = a[i] * 0.6 + b[i] * 0.4;
  const lo = hexRgb('#c8961c'), hi = hexRgb('#ffd95a');
  return paintMaps(S, h, (i) => mixRgb(lo, hi, h[i]), [0.22, 0.5], 2, track);
}

/** Brushed steel for the sword: fine streaks along the blade. */
function steelMaps(track: Tracker) {
  const S = 64, r = rng(55), rows = Array.from({ length: S }, () => r()), fine = tileNoise(S, 32, 56), h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = rows[x] * 0.7 + fine[y * S + x] * 0.3;
  const lo = hexRgb('#9aa3b0'), hi = hexRgb('#eef2f7');
  return paintMaps(S, h, (i) => mixRgb(lo, hi, h[i]), [0.12, 0.4], 1.5, track);
}

/** Banyan leaves: dark clumps with a few moon-touched specks. */
function leafMaps(track: Tracker) {
  const S = 128, a = fbm(S, 13), b = tileNoise(S, 32, 14), h = new Float32Array(S * S);
  for (let i = 0; i < h.length; i++) h[i] = a[i] * 0.5 + b[i] * 0.5;
  const lo = hexRgb('#9aa8a0'), hi = hexRgb('#ffffff');
  return paintMaps(S, h, (i) => mixRgb(lo, hi, h[i] > 0.62 ? 1 : h[i] * 0.8), [0.6, 0.95], 3, track);
}

/** A soft round gradient (for glows and contact shadows). */
function radialTex(inner: string, outer: string, track: Tracker) {
  const c = canvasOf(64, 64), g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = track(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** The night sky: the 2D scene's gradient with painted stars. */
function skyTex(track: Tracker) {
  const c = canvasOf(512, 256), g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, C.skyTop); gr.addColorStop(0.7, C.skyMid); gr.addColorStop(1, C.skyLow);
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  const r = rng(5);
  for (let i = 0; i < 160; i++) {
    const y = r() * 180; g.globalAlpha = 0.25 + r() * 0.6 * (1 - y / 220);
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(r() * 512, y, 0.4 + r() * 0.9, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  const t = track(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Ground mist: soft noise that thins out upwards (repeats sideways, so it can drift). */
function mistTex(track: Tracker) {
  const S = 128, H = 32, n = fbm(S, 303), c = canvasOf(S, H), g = c.getContext('2d')!, img = g.createImageData(S, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, a = Math.pow(n[y * S + x], 1.4) * Math.pow(y / (H - 1), 1.6);
    img.data[i] = 255; img.data[i + 1] = 255; img.data[i + 2] = 255; img.data[i + 3] = Math.round(a * 255);
  }
  g.putImageData(img, 0, 0);
  const t = track(new THREE.CanvasTexture(c)); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---- small shader helpers

/** Betaal's glowing edge: brighter where the surface turns away from the camera (fresnel). */
function addRimGlow(mat: THREE.MeshStandardMaterial, rim: { value: THREE.Color }, power: number) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = rim; sh.uniforms.uRimPow = { value: power };
    sh.fragmentShader = 'uniform vec3 uRim;\nuniform float uRimPow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float btRim = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), uRimPow);
      totalEmissiveRadiance += uRim * btRim;`);
  };
  mat.customProgramCacheKey = () => `betaal-rim-${power}`;
}

/** Glowing points (fireflies, Betaal's sparkles): drift, blink, soft round or star shaped. */
function glowPoints(positions: number[], opts: { color: string; power: number; size: number; drift: number; star: boolean }, time: { value: number }, scale: { value: number }) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const r = rng(positions.length * 7 + 3);
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(positions.filter((_, i) => i % 3 === 0).map(() => r()), 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: time, uScale: scale, uSize: { value: opts.size }, uDrift: { value: opts.drift }, uOn: { value: 1 },
      uColor: { value: new THREE.Color(opts.color).multiplyScalar(opts.power) }, uStar: { value: opts.star ? 1 : 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime; uniform float uScale; uniform float uSize; uniform float uDrift; uniform float uOn;
      varying float vA;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.5 + aPhase * 6.0) * uDrift;
        p.y += sin(uTime * 0.7 + aPhase * 11.0) * uDrift * 0.6;
        p.z += cos(uTime * 0.4 + aPhase * 7.0) * uDrift;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float blink = 0.5 + 0.5 * sin(uTime * (1.5 + aPhase) + aPhase * 20.0);
        vA = blink * uOn;
        gl_PointSize = uSize * uScale / max(0.1, -mv.z) * (0.6 + 0.4 * blink);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uStar;
      varying float vA;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float r = length(p);
        float glow = pow(max(0.0, 1.0 - r * 2.0), 2.0);
        float star = max(0.0, 1.0 - abs(p.x * p.y) * 90.0 - r * 1.8);
        float a = mix(glow, max(star, glow * 0.4), uStar) * vA;
        if (a < 0.003) discard;
        gl_FragColor = vec4(uColor, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geo, mat);
}

/** A moonbeam: an open, see-through cone, brightest along its middle, fading at both ends. */
function beamMaterial(time: { value: number }, phase: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: time, uPhase: { value: phase }, uColor: { value: new THREE.Color(C.moonGlow) }, uOpacity: { value: 0.16 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uPhase; uniform vec3 uColor; uniform float uOpacity;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
        float along = smoothstep(0.0, 0.4, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
        float flicker = 0.85 + 0.15 * sin(uTime * 0.7 + uPhase);
        gl_FragColor = vec4(uColor, edge * along * flicker * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

/** A cylinder from a to b (tapering r0 to r1): branches and prop roots. */
function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, mat: THREE.Material) {
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 10, 1), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));

export function create3D(canvas: HTMLCanvasElement, opts: Scene3DOptions): Scene3D {
  const q = opts.quality, hq = q === 'high';
  const still = reducedMotion();
  let fx: Effects = effectsFor(q);
  let look: Look3D = { ...(opts.look ?? {}) };

  const owned: { dispose(): void }[] = [];
  const track: Tracker = (x) => { owned.push(x); return x; };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  // a shader that fails to build means this phone can't draw the scene: the SVG one takes over
  let broken = false;
  renderer.debug.onShaderError = () => { broken = true; };
  renderer.info.autoReset = false; // counted once a frame, so the debug corner sees every pass
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, hq ? 2 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; // filmic: the moon rolls off softly, the darks keep their colour
  renderer.toneMappingExposure = 0.95; // play test: 1.3 washed the night out
  if (fx.shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.fog, 14, 62);
  const camera = new THREE.PerspectiveCamera(40, 4 / 3, 0.1, 140);
  const time = { value: 0 }, pointScale = { value: 400 };

  // ---- sky, moon, far hills
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(130, 64), new THREE.MeshBasicMaterial({ map: skyTex(track), fog: false, depthWrite: false }));
  sky.position.set(0, 14, -46); scene.add(sky);
  const MOON = new THREE.Vector3(-12.5, 11.8, -40);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.1, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(C.moon).multiplyScalar(1.7), fog: false }));
  moon.position.copy(MOON); scene.add(moon);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex('rgba(255,234,176,0.9)', 'rgba(255,234,176,0)', track), color: C.moonGlow, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0.3 }));
  halo.position.copy(MOON).add(new THREE.Vector3(0, 0, 0.5)); halo.scale.set(8, 8, 1); scene.add(halo);
  const hill = (color: string, z: number, base: number, amp: number, seed: number) => {
    const s = new THREE.Shape(); s.moveTo(-70, -3);
    for (let x = -70; x <= 70; x += 2) s.lineTo(x, base + amp * (0.5 + 0.35 * Math.sin(x * 0.11 + seed) + 0.15 * Math.sin(x * 0.37 + seed * 2)));
    s.lineTo(70, -3);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color }));
    m.position.z = z; scene.add(m);
  };
  hill(C.hillFar, -32, 1.8, 3.2, 1.3);
  hill(C.hillNear, -22, 0.4, 2, 4.1);

  // ---- lights: the moon (key, soft shadows on High), a cool fill and a rim from behind
  scene.add(new THREE.HemisphereLight('#4a5aa8', '#141024', 0.6));
  const key = new THREE.DirectionalLight('#dfe4ff', 1.6);
  key.position.set(-6, 11, 7); key.target.position.set(1, 0, -2); scene.add(key); scene.add(key.target);
  if (fx.shadows) {
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
    const sc = key.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -7; sc.near = 1; sc.far = 40;
  }
  const fill = new THREE.DirectionalLight('#5468c8', 0.5); fill.position.set(6, 3, 8); scene.add(fill);
  const rimLight = new THREE.DirectionalLight('#b9ccff', 1.2); rimLight.position.set(3, 6, -10); scene.add(rimLight);

  // Medium and High: the sky and moon as a soft reflection on shiny things (crown, sword, water)
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), new THREE.MeshBasicMaterial({ map: sky.material.map, side: THREE.BackSide })));
  const envMoon = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(C.moon).multiplyScalar(1.6) }));
  envMoon.position.copy(MOON).normalize().multiplyScalar(40); envScene.add(envMoon);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();
  envScene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });

  const castAll = (o: THREE.Object3D) => { if (fx.shadows) o.traverse((x) => { x.castShadow = true; }); };

  // ---- ground and the stone path
  const soil = paintSurface('soil', 21, 128); track(soil.map); track(soil.normalMap); track(soil.roughnessMap);
  for (const t of [soil.map, soil.normalMap, soil.roughnessMap]) t.repeat.set(24, 18);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.MeshStandardMaterial({ color: C.ground, map: soil.map, normalMap: soil.normalMap, roughnessMap: soil.roughnessMap, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.z = -16; ground.receiveShadow = true; scene.add(ground);

  const stones = stoneMaps(track);
  const pathCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.6, 0, -14), new THREE.Vector3(2.4, 0, -7), new THREE.Vector3(0.6, 0, -2.6),
    new THREE.Vector3(-0.6, 0, 0.3), new THREE.Vector3(1.9, 0, 3.6), new THREE.Vector3(3.8, 0, 9.5),
  ]);
  {
    const N = 80, pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
    let along = 0, prev = pathCurve.getPoint(0);
    for (let i = 0; i <= N; i++) {
      const u = i / N, p = pathCurve.getPoint(u), tan = pathCurve.getTangent(u);
      along += p.distanceTo(prev); prev = p;
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize(), w = 0.55 + u * 0.75;
      for (const s of [-1, 1]) {
        pos.push(p.x + side.x * w * s, 0.015, p.z + side.z * w * s);
        uv.push(s < 0 ? 0 : w * 1.2, along / 1.4);
        col.push(0.55, 0.55, 0.6); // edges sink into the soil (darker)
      }
      // a middle row, full brightness
      pos.push(p.x, 0.02, p.z); uv.push(w * 0.6, along / 1.4); col.push(1, 1, 1);
    }
    for (let i = 0; i < N; i++) {
      const a = i * 3, b = a + 3; // rows: left, right, middle
      idx.push(a, a + 2, b, a + 2, b + 2, b, a + 2, a + 1, b + 2, a + 1, b + 1, b + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const path = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: stones.map, normalMap: stones.normalMap, roughnessMap: stones.roughnessMap, roughness: 1, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2 }));
    path.receiveShadow = true; scene.add(path);
  }

  // painted contact shadows: darker ground under feet, roots and stones (every level)
  const shadowTex = radialTex('rgba(0,0,0,0.75)', 'rgba(0,0,0,0)', track);
  const contact = (x: number, z: number, sx: number, sz: number, o = 0.6) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: o, polygonOffset: true, polygonOffsetFactor: -1 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.025, z); m.scale.set(sx, sz, 1); scene.add(m); return m;
  };

  // ---- the old banyan: lathe trunk, prop roots, leafy crown, hanging roots and Betaal's branch
  const TREE = new THREE.Vector3(4.4, 0, -4.8);
  const bark = barkMaps(track);
  bark.map.repeat.set(3, 2); bark.normalMap.repeat.set(3, 2); bark.roughnessMap.repeat.set(3, 2);
  const barkMat = new THREE.MeshStandardMaterial({ color: '#b8a6b8', map: bark.map, normalMap: bark.normalMap, roughnessMap: bark.roughnessMap, roughness: 1 });
  const tree = new THREE.Group(); tree.position.copy(TREE); scene.add(tree);
  const trunk = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(1.25, 0), new THREE.Vector2(0.85, 0.35), new THREE.Vector2(0.62, 1.1), new THREE.Vector2(0.55, 2.4),
    new THREE.Vector2(0.62, 3.4), new THREE.Vector2(0.95, 4.0), new THREE.Vector2(0.2, 4.3),
  ], 18), barkMat);
  trunk.receiveShadow = true; tree.add(trunk);
  const rootMat = new THREE.MeshStandardMaterial({ color: C.root, roughness: 0.95 });
  for (const [x, z] of [[-1.5, 0.5], [1.4, 0.9], [-1.1, -1.2], [1.6, -0.8]]) tree.add(limb(new THREE.Vector3(x, 0, z), new THREE.Vector3(x * 0.6, 4.2, z * 0.6), 0.12, 0.07, barkMat));
  const leaves = leafMaps(track);
  leaves.map.repeat.set(2, 2); leaves.normalMap.repeat.set(2, 2);
  const crown = new THREE.Group(); crown.position.y = 5.0; tree.add(crown);
  const blobs: [number, number, number, number, number, number][] = [
    [0, 0.2, 0, 3.0, 1.3, 2.2], [-2.3, -0.2, 0.3, 1.8, 1.0, 1.5], [2.2, -0.1, -0.2, 1.9, 1.0, 1.6],
    [-0.8, 0.9, -0.4, 1.7, 0.9, 1.4], [1.1, 0.8, 0.5, 1.5, 0.8, 1.3], [0.2, -0.5, 1.2, 1.8, 0.8, 1.0],
    [-3.4, -0.6, -0.5, 1.1, 0.7, 1.0], [3.3, -0.5, 0.4, 1.0, 0.7, 0.9],
  ];
  blobs.forEach(([x, y, z, sx, sy, sz], i) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: C.leaves[i % 3], map: leaves.map, normalMap: leaves.normalMap, roughness: 0.9, flatShading: true }));
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); crown.add(m);
  });
  castAll(tree);
  // hanging roots: one instanced mesh, each swaying a little
  const ROOTS = 22, rootGeo = new THREE.CylinderGeometry(0.02, 0.012, 1, 5); rootGeo.translate(0, -0.5, 0);
  const hanging = new THREE.InstancedMesh(rootGeo, rootMat, ROOTS);
  const rootInfo = Array.from({ length: ROOTS }, (_, i) => {
    const r = rng(500 + i), a = r() * Math.PI * 2, rad = 0.9 + r() * 2.6;
    return { x: TREE.x + Math.cos(a) * rad, y: 4.4 + r() * 0.4, z: TREE.z + Math.sin(a) * rad * 0.6, len: 1.6 + r() * 2.4, ph: r() * 6.28 };
  });
  scene.add(hanging);
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
  const swayRoots = (t: number) => {
    rootInfo.forEach((r, i) => {
      tmpE.set(Math.sin(t * 0.8 + r.ph) * 0.04, 0, Math.sin(t * 0.6 + r.ph * 1.3) * 0.05);
      tmpM.compose(tmpP.set(r.x, r.y, r.z), tmpQ.setFromEuler(tmpE), tmpS.set(1, r.len, 1));
      hanging.setMatrixAt(i, tmpM);
    });
    hanging.instanceMatrix.needsUpdate = true;
  };
  swayRoots(0);
  // Betaal's branch, reaching out towards the path
  const BRANCH_END = new THREE.Vector3(TREE.x - 2.5, 3.85, TREE.z + 0.5);
  const branch = limb(new THREE.Vector3(TREE.x - 0.3, 3.55, TREE.z), BRANCH_END, 0.2, 0.08, barkMat);
  castAll(branch); scene.add(branch);
  contact(TREE.x, TREE.z, 4.4, 3.2, 0.7);

  // bushes and stones at the edges, for depth
  const bushMat = new THREE.MeshStandardMaterial({ color: C.bush, map: leaves.map, roughness: 0.95, flatShading: true });
  for (const [x, y, z, s] of [[-6.6, 0.3, -2, 0.9], [-5, 0.35, -6.5, 1], [7.2, 0.4, -1, 1], [6.4, 0.3, 2.8, 0.8], [-6.8, 0.25, 3.2, 0.7], [8.6, 0.5, -7, 1.2], [-2.6, 0.3, -5.5, 0.7]]) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), bushMat); b.position.set(x, y, z); b.scale.y = 0.7; castAll(b); scene.add(b);
  }

  // ---- the forest pond (front left): a real mirror on High, a faked shine otherwise
  const POND = new THREE.Vector3(-1.5, 0.03, 2.9), PR = { x: 1.6, z: 1.35 };
  const pondGeo = new THREE.CircleGeometry(1, 48);
  let mirror: Reflector | null = null;
  if (fx.reflection === 'real') {
    const w = canvas.clientWidth || 640, h = canvas.clientHeight || 480, pr = renderer.getPixelRatio();
    mirror = new Reflector(pondGeo, { color: new THREE.Color('#7f8cba'), textureWidth: Math.round(w * pr * 0.5), textureHeight: Math.round(h * pr * 0.5), clipBias: 0.003 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.copy(POND); mirror.scale.set(PR.x, PR.z, 1); scene.add(mirror);
    // the depth-of-field pass draws the scene again for depth only: no need to redraw the reflection then
    const own = mirror.onBeforeRender.bind(mirror);
    mirror.onBeforeRender = (r, s, c, g, m, gr) => { if ((s as THREE.Scene).overrideMaterial) return; own(r, s, c, g, m, gr); };
  }
  const fakePond = new THREE.Mesh(pondGeo, new THREE.MeshStandardMaterial({ color: C.water, roughness: 0.3, metalness: 0.2, envMapIntensity: 0.35 }));
  fakePond.rotation.x = -Math.PI / 2; fakePond.position.copy(POND); fakePond.scale.set(PR.x, PR.z, 1); scene.add(fakePond);
  // the moon's streak on the faked water, where the real mirror would show it
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: radialTex('rgba(255,240,200,0.9)', 'rgba(255,240,200,0)', track), color: new THREE.Color(C.moonGlow).multiplyScalar(0.55), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  glint.rotation.x = -Math.PI / 2; scene.add(glint);
  const placeGlint = () => {
    // where the line from the camera to the mirrored moon meets the water, kept inside the pond
    const m = new THREE.Vector3(MOON.x, -MOON.y, MOON.z), c = camera.position;
    const k = c.y / (c.y + MOON.y);
    let x = c.x + (m.x - c.x) * k, z = c.z + (m.z - c.z) * k;
    const dx = (x - POND.x) / PR.x, dz = (z - POND.z) / PR.z, d = Math.hypot(dx, dz);
    if (d > 0.7) { x = POND.x + (dx / d) * 0.7 * PR.x; z = POND.z + (dz / d) * 0.7 * PR.z; }
    glint.position.set(x, POND.y + 0.005, z); glint.scale.set(0.3, 0.9, 1);
  };
  const setPond = () => { const real = fx.reflection === 'real' && !!mirror; if (mirror) mirror.visible = real; fakePond.visible = !real; glint.visible = !real; };
  setPond();
  const rockGeo = new THREE.DodecahedronGeometry(1, 0), rocks = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: '#4a4570', roughness: 0.9, flatShading: true }), 12);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.3, r = rng(900 + i), s = 0.1 + r() * 0.12;
    tmpM.compose(tmpP.set(POND.x + Math.cos(a) * PR.x * 1.04, 0.04, POND.z + Math.sin(a) * PR.z * 1.04), tmpQ.setFromEuler(tmpE.set(r(), r(), r())), tmpS.set(s, s * 0.7, s));
    rocks.setMatrixAt(i, tmpM);
  }
  scene.add(rocks);
  contact(POND.x, POND.z, PR.x * 2.5, PR.z * 2.5, 0.35);

  // ---- moonbeams through the banyan, and ground fog on High
  const beams: THREE.Mesh[] = [];
  for (const [x, z, r0, ph] of [[3.0, -4.2, 0.8, 0], [4.8, -3.6, 0.6, 1.7], [5.9, -5.4, 0.9, 3.1], [2.2, -5.6, 0.5, 4.4]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, r0, 6.5, 24, 1, true), beamMaterial(time, ph));
    m.position.set(x, 2.7, z); m.rotation.z = 0.42; m.rotation.x = -0.2; m.renderOrder = 2;
    scene.add(m); beams.push(m);
  }
  const mists: THREE.Mesh[] = [];
  if (hq) {
    const base = mistTex(track);
    for (const [z, y, o, sp] of [[1.6, 0.55, 0.28, 0.012], [-2.6, 0.7, 0.32, -0.008], [-7.5, 0.9, 0.38, 0.006]]) {
      const t = track(base.clone()); t.needsUpdate = true; t.repeat.x = 2;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(32, 2.2), new THREE.MeshBasicMaterial({ map: t, color: '#9aa6dc', transparent: true, opacity: o, depthWrite: false, fog: false }));
      m.position.set(0, y, z); m.userData.speed = sp; m.renderOrder = 3; scene.add(m); mists.push(m);
    }
  }
  const setBeams = () => { for (const m of beams) m.visible = fx.moonbeams; for (const m of mists) m.visible = fx.moonbeams; };

  // ---- fireflies
  {
    const r = rng(31), pos: number[] = [];
    for (let i = 0; i < 40; i++) pos.push(-8 + r() * 16, 0.3 + r() * 2.6, -9 + r() * 12);
    scene.add(glowPoints(pos, { color: C.firefly, power: 3, size: 0.07, drift: 0.35, star: false }, time, pointScale));
  }

  // ---- King Vikram (faces the camera a little turned, walking the path)
  const skinMat = new THREE.MeshStandardMaterial({ color: C.skin, roughness: 0.75 });
  const legMat = new THREE.MeshStandardMaterial({ color: C.legs, roughness: 0.9 });
  const robeMat = new THREE.MeshStandardMaterial({ color: look.robe ?? C.robe, roughness: 0.8, side: THREE.DoubleSide });
  const upperMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.robe ?? C.robe).multiplyScalar(0.75), roughness: 0.8 });
  const gm = goldMaps(track), sm = steelMaps(track);
  const goldMat = new THREE.MeshStandardMaterial({ map: gm.map, normalMap: gm.normalMap, roughnessMap: gm.roughnessMap, roughness: 1, metalness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({ map: sm.map, normalMap: sm.normalMap, roughnessMap: sm.roughnessMap, roughness: 1, metalness: 0.95 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#2a160e', roughness: 0.9 });

  const VIK = new THREE.Vector3(-0.55, 0, 0.35);
  const vik = new THREE.Group(); vik.position.copy(VIK); vik.rotation.y = 0.3; scene.add(vik);
  const body = new THREE.Group(); vik.add(body); // the part that bobs while walking
  const leg = (x: number) => {
    const g = new THREE.Group(); g.position.set(x, 0.72, 0);
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.5, 4, 10), legMat); l.position.y = -0.33; g.add(l);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.07, 0.24), darkMat); f.position.set(0, -0.68, 0.05); g.add(f);
    body.add(g); return g;
  };
  const legA = leg(-0.1), legB = leg(0.1);
  const robe = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.31, 0.42), new THREE.Vector2(0.27, 0.72), new THREE.Vector2(0.23, 1.05), new THREE.Vector2(0.22, 1.3)], 20), robeMat);
  body.add(robe);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.32, 6, 14), upperMat); torso.position.y = 1.47; torso.scale.set(1.1, 1, 0.8); body.add(torso);
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 24), goldMat); sash.rotation.x = Math.PI / 2; sash.position.y = 1.22; body.add(sash);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 10), skinMat); neck.position.y = 1.86; body.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), skinMat); head.position.y = 2.0; body.add(head);
  const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.1, 2, 6), darkMat); stache.rotation.z = Math.PI / 2; stache.position.set(0, 1.965, 0.14); body.add(stache);
  for (const x of [-0.05, 0.05]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), darkMat); e.position.set(x, 2.03, 0.135); body.add(e); }
  // the crown: a hammered gold band with points and a red stone
  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.1, 20, 1, true), goldMat); crownBand.position.y = 2.13; body.add(crownBand);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, s = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 6), goldMat);
    s.position.set(Math.sin(a) * 0.125, 2.23, Math.cos(a) * 0.125); body.add(s);
  }
  const gem = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshStandardMaterial({ color: '#c0182c', emissive: '#ff2a3c', emissiveIntensity: 0.8, roughness: 0.2 }));
  gem.position.set(0, 2.14, 0.15); body.add(gem);
  const arm = (x: number) => {
    const g = new THREE.Group(); g.position.set(x, 1.72, 0);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.45, 4, 8), skinMat); a.position.y = -0.28; g.add(a);
    body.add(g); return g;
  };
  const armA = arm(-0.27), armB = arm(0.27);
  armB.rotation.set(-0.3, 0, 2.8); // raised over the shoulder, holding Betaal
  // the sword at the hip
  const sword = new THREE.Group(); sword.position.set(-0.3, 1.0, 0.06); sword.rotation.z = -0.25; body.add(sword);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 0.012), steelMat); blade.position.y = -0.36; sword.add(blade);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.03), goldMat); sword.add(guard);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), goldMat); hilt.position.y = 0.08; sword.add(hilt);
  // the lantern, in the left hand, when the player has one
  const lantern = new THREE.Group(); lantern.position.set(0, -0.6, 0.06); armA.add(lantern);
  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.14, 10), new THREE.MeshStandardMaterial({ color: '#2a1a10', emissive: '#ffb347', emissiveIntensity: 2.4, roughness: 0.4 }));
  lanternGlass.position.y = -0.1; lantern.add(lanternGlass);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.06, 10), darkMat); lanternCap.position.y = -0.0; lantern.add(lanternCap);
  const lanternHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex('rgba(255,200,120,0.9)', 'rgba(255,200,120,0)', track), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.7 }));
  lanternHalo.position.y = -0.1; lanternHalo.scale.set(0.7, 0.7, 1); lantern.add(lanternHalo);
  let lanternLight: THREE.PointLight | null = null;
  if (hq) { lanternLight = new THREE.PointLight('#ffb347', 1.2, 3.5, 2); lanternLight.position.y = -0.1; lantern.add(lanternLight); }
  castAll(vik);
  const vikShadow = contact(VIK.x, VIK.z, 1.1, 0.8, 0.65);

  // ---- Betaal: a pale, see-through spirit with glowing eyes
  const rim = { value: new THREE.Color('#9fb8ff').multiplyScalar(1.2) };
  const btMat: THREE.MeshStandardMaterial = hq
    ? new THREE.MeshPhysicalMaterial({ color: C.betaal, roughness: 0.4, metalness: 0, transmission: 0.55, thickness: 0.6, ior: 1.25, attenuationColor: new THREE.Color('#8fa6ff'), attenuationDistance: 0.8, sheen: 0.6, sheenColor: new THREE.Color('#c7d6ff'), emissive: '#5c74c0', emissiveIntensity: 0.35 })
    : new THREE.MeshStandardMaterial({ color: C.betaal, roughness: 0.5, emissive: '#5c74c0', emissiveIntensity: 0.3, transparent: true, opacity: 0.82 });
  addRimGlow(btMat, rim, hq ? 2.5 : 2.0);
  const bt = new THREE.Group(); scene.add(bt);
  const btInner = new THREE.Group(); bt.add(btInner); // the part that nods and shakes
  const btBody = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.0, -0.42), new THREE.Vector2(0.05, -0.36), new THREE.Vector2(0.09, -0.22), new THREE.Vector2(0.16, -0.02),
    new THREE.Vector2(0.19, 0.12), new THREE.Vector2(0.15, 0.22), new THREE.Vector2(0.0, 0.26),
  ], 20), btMat);
  btInner.add(btBody);
  const btHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), btMat); btHead.position.y = 0.34; btHead.scale.set(1, 1.08, 0.95); btInner.add(btHead);
  for (const [x, rz] of [[-0.07, 0.5], [0, 0.1], [0.07, -0.4]]) {
    const hair = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 6), btMat); hair.position.set(x, 0.52, -0.05); hair.rotation.set(-0.5, 0, rz); btInner.add(hair);
  }
  const btArms = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(0.14 * s, 0.12, 0.02); g.rotation.x = -1.0;
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.28, 3, 8), btMat); a.position.y = -0.17; g.add(a);
    btInner.add(g); return g;
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(C.eyes).multiplyScalar(3) });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#1b2350' });
  const eyes = [-0.065, 0.065].map((x) => {
    const g = new THREE.Group(); g.position.set(x, 0.37, 0.14);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), eyeMat));
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), pupilMat); p.position.z = 0.035; g.add(p);
    btInner.add(g); return g;
  });
  const grin = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 16, Math.PI), pupilMat); grin.position.set(0, 0.28, 0.155); grin.rotation.z = Math.PI; btInner.add(grin);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), pupilMat); mouth.position.set(0, 0.27, 0.15); mouth.scale.set(1.1, 0.6, 0.4); btInner.add(mouth);
  const btCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.06, 10, 1, true), goldMat); btCrown.position.y = 0.52; btInner.add(btCrown);
  const blushMat = new THREE.MeshBasicMaterial({ color: '#ff9eb5', transparent: true, opacity: 0.7 });
  const blush = [-0.11, 0.11].map((x) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.025, 10), blushMat); m.position.set(x, 0.3, 0.13); m.rotation.y = x > 0 ? 0.6 : -0.6; btInner.add(m); return m; });
  castAll(bt);

  // Betaal's sparkles (right answers)
  const sparkPos: number[] = [];
  { const r = rng(61); for (let i = 0; i < 24; i++) { const a = r() * Math.PI * 2, rad = 0.3 + r() * 0.35; sparkPos.push(Math.cos(a) * rad, 0.1 + r() * 0.7, Math.sin(a) * rad * 0.6); } }
  const sparks = glowPoints(sparkPos, { color: C.spark, power: 3.5, size: 0.11, drift: 0.05, star: true }, time, pointScale);
  const sparkOn = (sparks.material as THREE.ShaderMaterial).uniforms.uOn;
  sparkOn.value = 0; scene.add(sparks);

  // ---- the look (lantern, robe, Betaal's face)
  function applyLook() {
    robeMat.color.set(look.robe ?? C.robe);
    upperMat.color.set(look.robe ?? C.robe).multiplyScalar(0.75);
    lantern.visible = !!look.lantern;
    if (look.lantern) {
      (lanternGlass.material as THREE.MeshStandardMaterial).emissive.set(look.lantern);
      (lanternHalo.material as THREE.SpriteMaterial).color.set(look.lantern);
      lanternLight?.color.set(look.lantern);
    }
    const face = look.face ?? 0;
    eyeMat.color.set(face === 7 ? '#ffd24a' : C.eyes).multiplyScalar(3);
    const big = face === 3 ? 1.25 : 1;
    eyes.forEach((e) => e.scale.setScalar(big));
    btCrown.visible = face === 9;
    blush.forEach((b) => { b.visible = face === 8; });
  }
  applyLook();

  // ---- moods
  let mood: Mood3D = 'walk', moodT = 0, reading = false, t = 0, walkAmt = 1, walkPh = 0, shake = 0;
  const grade = { tint: [...MOOD_GRADE.walk.tint] as [number, number, number], lift: [...MOOD_GRADE.walk.lift] as [number, number, number], sat: MOOD_GRADE.walk.sat };
  const RIMS: Record<Mood3D, THREE.Color> = { walk: new THREE.Color('#9fb8ff').multiplyScalar(1.2), right: new THREE.Color('#ffd890').multiplyScalar(1.3), wrong: new THREE.Color('#b8ff9a').multiplyScalar(1.3) };
  const EXPOSURE: Record<Mood3D, number> = { walk: 0.95, right: 1.05, wrong: 0.9 };
  // Betaal's flight: from where he was to the shoulder or the branch
  const fly = { from: new THREE.Vector3(), fromRot: 0, start: 0, dur: 0.001, arc: 0 };
  const LAUGH = 0.5;
  const shoulder = new THREE.Vector3(), hangAt = new THREE.Vector3(BRANCH_END.x, BRANCH_END.y - 0.5, BRANCH_END.z);
  vik.updateMatrixWorld(true);
  bt.position.copy(vik.localToWorld(shoulder.set(0.28, 1.98, -0.12)));
  fly.from.copy(bt.position);

  function setMood(m: Mood3D) {
    if (m === mood) return;
    mood = m; moodT = 0;
    fly.from.copy(bt.position); fly.fromRot = bt.rotation.z;
    fly.start = m === 'wrong' ? LAUGH : 0;
    fly.dur = still ? 0.001 : m === 'wrong' ? 1.7 : 0.8;
    fly.arc = m === 'wrong' ? 1.4 : 0.5;
    if (m === 'wrong' && !still) shake = 0.06;
  }

  // ---- after-effects
  const size0 = { w: canvas.clientWidth || 640, h: canvas.clientHeight || 480 };
  let post: Post3D | null = null;
  try { post = createPost3D(renderer, scene, camera, size0.w, size0.h, q); } catch { post = null; }

  function resize(w: number, h: number) {
    if (!(w > 0 && h > 0)) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    post?.setSize(w, h);
    // world size to screen pixels for the glowing points
    pointScale.value = (h * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    if (mirror) mirror.getRenderTarget().setSize(Math.round(w * renderer.getPixelRatio() * 0.5), Math.round(h * renderer.getPixelRatio() * 0.5));
  }

  // the camera: a wide view, pushing in slowly while the riddle is read
  const cam = { z: 7.8, y: 1.8, look: 1.45 };
  camera.position.set(0.2, cam.y, cam.z);
  resize(size0.w, size0.h);
  setBeams(); placeGlint();
  const lookAtPt = new THREE.Vector3();

  function frame(dtIn: number) {
    if (broken) throw new Error('betaal-3d: a shader failed to build');
    if (renderer.getContext().isContextLost()) throw new Error('betaal-3d: WebGL context lost');
    const dt = Math.min(0.1, Math.max(0, dtIn));
    t += still ? 0 : dt; moodT += dt; time.value = t;

    // camera: slow push-in while reading (none with reduced motion), a small drift, a shake when Betaal laughs
    if (!still) {
      cam.z = damp(cam.z, reading ? 6.6 : 7.8, 0.35, dt);
      cam.y = damp(cam.y, reading ? 1.9 : 1.8, 0.35, dt);
      cam.look = damp(cam.look, reading ? 1.6 : 1.45, 0.35, dt);
    }
    shake = Math.max(0, shake - dt * 0.12);
    const sx = shake > 0 && mood === 'wrong' && moodT < LAUGH + 0.2 ? Math.sin(t * 90) * shake : 0;
    camera.position.set(0.2 + Math.sin(t * 0.13) * 0.12 + sx, cam.y + Math.sin(t * 0.17) * 0.04, cam.z);
    camera.lookAt(lookAtPt.set(0.25 + sx * 0.5, cam.look, -1.5));

    // Vikram walks while Betaal asks; stops to listen once you answer
    walkAmt = damp(walkAmt, mood === 'walk' && !still ? 1 : 0, 3, dt);
    walkPh += dt * Math.PI * 2 * 0.85 * walkAmt;
    const sw = Math.sin(walkPh) * walkAmt;
    legA.rotation.x = sw * 0.45; legB.rotation.x = -sw * 0.45;
    armA.rotation.x = -sw * 0.3; armA.rotation.z = -0.12;
    body.position.y = Math.abs(Math.sin(walkPh)) * 0.04 * walkAmt;
    body.rotation.z = Math.sin(walkPh) * 0.025 * walkAmt;
    vikShadow.scale.set(1.1 - body.position.y, 0.8, 1);

    // Betaal: on the shoulder (walk, right) or back on the branch, upside down (wrong)
    vik.updateMatrixWorld(true);
    vik.localToWorld(shoulder.set(0.28, 1.98, -0.12));
    const target = mood === 'wrong' ? hangAt : shoulder;
    const toRot = mood === 'wrong' ? Math.PI : 0;
    const u = Math.min(1, Math.max(0, (moodT - fly.start) / fly.dur)), e = ease(u);
    bt.position.lerpVectors(fly.from, target, e);
    bt.position.y += Math.sin(Math.PI * u) * fly.arc;
    bt.rotation.z = fly.fromRot + (toRot - fly.fromRot) * e + (mood === 'wrong' ? Math.sin(Math.PI * u) * 0.8 : 0);
    if (u >= 1) {
      if (mood === 'wrong') { bt.rotation.z = Math.PI + Math.sin(t * 1.3) * 0.08; bt.position.x += Math.sin(t * 1.3) * 0.05; }
      else bt.position.y += Math.sin(t * 2.2) * (mood === 'right' ? 0.008 : 0.03);
    }
    // nods, laughs and blinks
    const laughing = mood === 'wrong' && (moodT < LAUGH + fly.dur || Math.sin(t * 0.9) > 0.7);
    btInner.rotation.x = mood === 'right' ? Math.sin(moodT * 6) * 0.18 * Math.exp(-moodT * 2) : Math.sin(t * 0.5) * 0.08;
    btInner.position.x = laughing && !still ? Math.sin(t * 40) * 0.015 : 0;
    grin.visible = mood === 'right'; mouth.visible = mood !== 'right';
    mouth.scale.y = laughing && !still ? 0.6 + 0.4 * Math.abs(Math.sin(t * 18)) : 0.5;
    const face = look.face ?? 0;
    const blink = !still && (t % 3.7) < 0.12 ? 0.15 : 1;
    eyes[0].scale.y = (face === 1 || face === 2 ? 0.2 : blink) * (face === 3 ? 1.25 : 1);
    eyes[1].scale.y = (face === 2 ? 0.2 : blink) * (face === 3 ? 1.25 : 1);
    // on the shoulder his arms reach forward over it; hanging upside down they dangle past his head
    const hug = mood === 'wrong' ? 2.8 : -1.0;
    btArms.forEach((a, i) => { a.rotation.x = damp(a.rotation.x, hug, 4, dt); a.rotation.z = (i ? -1 : 1) * 0.3; });
    sparks.position.copy(bt.position).add(tmpP.set(0, -0.2, 0));
    sparkOn.value = damp(sparkOn.value, mood === 'right' ? 1 : 0, 4, dt);
    sparks.visible = sparkOn.value > 0.01;

    // mood light: Betaal's glow, the exposure and the colour grade ease over
    rim.value.lerp(RIMS[mood], 1 - Math.exp(-3 * dt));
    renderer.toneMappingExposure = damp(renderer.toneMappingExposure, EXPOSURE[mood], 3, dt);
    const g = MOOD_GRADE[mood], k = 1 - Math.exp(-3 * dt);
    for (let i = 0; i < 3; i++) { grade.tint[i] += (g.tint[i] - grade.tint[i]) * k; grade.lift[i] += (g.lift[i] - grade.lift[i]) * k; }
    grade.sat += (g.sat - grade.sat) * k;

    // the world: roots sway, mist drifts
    if (!still) {
      swayRoots(t);
      for (const m of mists) ((m.material as THREE.MeshBasicMaterial).map as THREE.Texture).offset.x += dt * (m.userData.speed as number);
    }
    if (glint.visible) placeGlint();

    renderer.info.reset();
    if (post) {
      post.setGrade(grade.tint, grade.lift, grade.sat);
      post.setFocus(camera.position.distanceTo(bt.position)); // keep Betaal sharp
      post.render();
    } else renderer.render(scene, camera);
  }

  function lighter(): string | null {
    const n = nextLighter(fx);
    if (!n) return null;
    fx = n.after;
    switch (n.drop) {
      case 'dof': post?.dropOne(); break;
      case 'moonbeams': setBeams(); break;
      case 'reflection': setPond(); break;
      case 'shadows': {
        renderer.shadowMap.enabled = false; key.castShadow = false;
        scene.traverse((o) => { const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(mat)) mat.forEach((x) => { x.needsUpdate = true; }); else if (mat) mat.needsUpdate = true; });
        break;
      }
      case 'bloom': {
        // with depth of field already off, dropOne() now takes the glow
        if (post && post.has().dof) post.dropOne();
        post?.dropOne();
        break;
      }
    }
    return n.drop;
  }

  function stats() {
    const on: string[] = [];
    if (fx.dof) on.push('dof');
    if (fx.moonbeams) on.push('beams');
    on.push(fx.reflection === 'real' ? 'mirror' : 'fakepond');
    if (fx.shadows) on.push('shadows');
    if (fx.bloom) on.push('bloom');
    return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, picture: q, effects: on };
  }

  function dispose() {
    post?.dispose(); post = null;
    mirror?.dispose();
    envRT.dispose();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
    });
    owned.forEach((x) => x.dispose());
    renderer.dispose();
    renderer.forceContextLoss(); // let the phone have the WebGL context back now, not when it gets round to it
  }

  return {
    setMood,
    setReading(on) { reading = on; },
    setLook(l) { look = { ...l }; applyLook(); },
    resize, frame, lighter, stats, dispose,
  };
}
