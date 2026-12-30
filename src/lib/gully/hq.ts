/**
 * Gully Cricket Super Over — the High picture (round 9), only when the player
 * picks High in Settings. Auto and the other levels keep the round 8 picture.
 *
 * Everything here is three.js's own helpers and pictures painted in code:
 * nothing is downloaded and no package is added. It reuses Awaaz Uchhal's
 * normal-map maker and speed-check rules.
 *
 * - real materials: plaster, brick, road grit, mud, sand, tiles and the wet road
 *   get roughness and normal maps made from the same painting as their colour;
 *   glass is smooth; people have cloth, hair, shoe and wood that feel different;
 * - skin has a soft warm edge (sheen), a cheap stand-in for light through skin,
 *   strongest in evening light;
 * - real sun (or moon) shadows from the key light;
 * - glow: lamps, bulbs, diyas, lanterns, the low sun and lit windows are made
 *   brighter than white so the bloom after-effect (hqPost.ts) catches them;
 * - a mirror under the wet road's puddles (monsoon lane) and on the sea (beach);
 * - light rays down the lane in the evening and light cones under the lamps at
 *   night, with dust in the air (soft see-through shapes, not true volume light);
 * - a glowing trail behind a big hit, and a light smear behind the swinging bat.
 * A speed check turns the heaviest effect off every 5 seconds while the phone
 * runs below 45 frames a second.
 */
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { heightToNormal } from '../awaaz/hqTextures';
import { speedCheck, takeHeaviest, type HqStep } from '../awaaz/hqSteps';
import { paintSurface, type Surface } from './look';
import type { Part } from './people';
import type { Gully } from './theme';

/** The speed check: below this many frames a second, the heaviest effect still on is switched off. */
export const HQ_MIN_FPS = 45;
/** Seconds of play in each speed check (the first one starts after a second to settle). */
export const HQ_CHECK_SECONDS = 5;
/** How much brighter than white glowing things are, so the bloom catches them. */
export const HQ_GLOW = 2.6;
/** The sun's shadow picture size (pixels on a side). */
export const SHADOW_SIZE = 2048;

/** How each surface feels: rough (from the light parts to the dark parts of its painting) and how much its bumps show. */
export const SURFACE_FEEL: Record<Surface, { rough: [number, number]; bump: number }> = {
  plaster: { rough: [0.8, 1], bump: 2 },
  brick: { rough: [0.7, 0.95], bump: 4 },
  road: { rough: [0.72, 0.95], bump: 2.5 },
  mud: { rough: [0.85, 1], bump: 2 },
  sand: { rough: [0.9, 1], bump: 1.5 },
  tiles: { rough: [0.4, 0.75], bump: 3 },
  // the wet road is shiny, shiniest in its dark patches (not smoother than 0.3: a mirror-smooth
  // road throws the low sun back as a glare that the bloom spreads over half the screen)
  wet: { rough: [0.3, 0.6], bump: 1.5 },
};
/** How each part of a person feels. */
export const PART_FEEL: Record<Part, { rough: number; metal: number }> = {
  skin: { rough: 0.55, metal: 0 }, cloth: { rough: 0.9, metal: 0 }, hair: { rough: 0.45, metal: 0 },
  shoe: { rough: 0.6, metal: 0 }, eye: { rough: 0.2, metal: 0 }, wood: { rough: 0.65, metal: 0 }, metal: { rough: 0.35, metal: 0.8 },
};

export type LightKind = 'day' | 'evening' | 'night';
export function lightKind(th: Pick<Gully, 'night'>): LightKind { return th.night >= 0.6 ? 'night' : th.night >= 0.2 ? 'evening' : 'day'; }
/** Depth of field only on the six camera and the replay. */
export function dofOn(camKey: string): boolean { return camKey === 'six' || camKey === 'replay'; }
/** Which lane gets which mirror: puddles on the wet road, or the sea. */
export function mirrorOf(gully: number): 'puddles' | 'sea' | null { return gully === 7 ? 'puddles' : gully === 5 ? 'sea' : null; }

/** The brightness (0..1) of each pixel of an RGBA picture. */
export function lumaOf(px: Uint8ClampedArray): Float32Array {
  const out = new Float32Array(px.length / 4);
  for (let i = 0; i < out.length; i++) out[i] = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255;
  return out;
}
/** A roughness map (three.js reads the green channel): light parts get `lo`, dark parts get `hi`. */
export function roughFrom(luma: Float32Array, [lo, hi]: [number, number]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(luma.length * 4);
  for (let i = 0; i < luma.length; i++) {
    const v = Math.round((lo + (hi - lo) * (1 - luma[i])) * 255);
    out[i * 4] = v; out[i * 4 + 1] = v; out[i * 4 + 2] = v; out[i * 4 + 3] = 255;
  }
  return out;
}
/** Puddles for the wet road: 1 where the floor shows, lower where the mirror under it shows through. */
export function puddleAlpha(size: number, seed: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  let s = seed * 9301 + 49297;
  const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const spots = Array.from({ length: 6 }, () => ({ x: r() * size, y: r() * size, rx: size * (0.08 + r() * 0.1), ry: size * (0.05 + r() * 0.08) }));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let a = 1;
    for (const p of spots) {
      // repeat across the tile edges so the puddles don't cut off
      const dx = Math.min(Math.abs(x - p.x), size - Math.abs(x - p.x)) / p.rx;
      const dy = Math.min(Math.abs(y - p.y), size - Math.abs(y - p.y)) / p.ry;
      const d = Math.hypot(dx, dy);
      if (d < 1) a = Math.min(a, 0.35 + 0.65 * Math.max(0, (d - 0.6) / 0.4));
    }
    const i = (y * size + x) * 4, v = Math.round(a * 255);
    out[i] = v; out[i + 1] = v; out[i + 2] = v; out[i + 3] = 255;
  }
  return out;
}

const dataTex = (px: Uint8ClampedArray, size: number, repeat: [number, number]) => {
  const t = new THREE.DataTexture(px, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
};

/** A real material for a floor or wall: the colour painting, with roughness and normal maps made from it. */
export function hqSurface(kind: Surface, color: string, size: number, repeat: [number, number], seed: number): THREE.MeshStandardMaterial {
  const c = paintSurface(kind, size, seed);
  const px = c.getContext('2d')!.getImageData(0, 0, size, size).data;
  const luma = lumaOf(px);
  const feel = SURFACE_FEEL[kind];
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(repeat[0], repeat[1]);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({
    color, map, metalness: 0,
    normalMap: dataTex(heightToNormal(luma, size, feel.bump), size, repeat),
    roughnessMap: dataTex(roughFrom(luma, feel.rough), size, repeat), roughness: 1,
  });
}

/** A person's material in the High picture. Skin gets a warm soft edge, stronger in the evening. */
export function hqPersonMat(c: string, part: Part, kind: LightKind): THREE.Material {
  if (part === 'eye') return new THREE.MeshBasicMaterial({ color: c });
  const f = PART_FEEL[part];
  if (part === 'skin') {
    return new THREE.MeshPhysicalMaterial({
      color: c, roughness: f.rough, metalness: 0,
      sheen: kind === 'evening' ? 1 : 0.6, sheenColor: new THREE.Color('#ff8a6b'), sheenRoughness: 0.45,
    });
  }
  if (part === 'cloth') return new THREE.MeshPhysicalMaterial({ color: c, roughness: f.rough, metalness: 0, sheen: 0.35, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.4), sheenRoughness: 0.8 });
  return new THREE.MeshStandardMaterial({ color: c, roughness: f.rough, metalness: f.metal });
}

/** Turns real shadows on: the key light casts, solid things cast and catch. Returns the blob-shadow switch. */
export function addShadows(renderer: THREE.WebGLRenderer, scene: THREE.Scene, sun: THREE.DirectionalLight, half: number, end: number) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // point the light at the middle of the lane, keeping its direction
  const dir = sun.position.clone().normalize();
  sun.target.position.set(0, 0, -end / 2); scene.add(sun.target);
  sun.position.copy(sun.target.position).addScaledVector(dir, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  const sc = sun.shadow.camera;
  const span = Math.max(end / 2 + 8, half + 6);
  sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 5; sc.far = 90;
  sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material & { isMeshBasicMaterial?: boolean };
    if (!mat || mat.transparent || mat.isMeshBasicMaterial || o.userData.noShadow) return;
    m.castShadow = true; m.receiveShadow = true;
  });
  return (on: boolean) => {
    sun.castShadow = on; renderer.shadowMap.needsUpdate = true;
  };
}

/** A mirror under the lane (seen through the wet road's puddles) or on the sea. */
export function makeMirror(scene: THREE.Scene, w: number, h: number, pos: THREE.Vector3, tint: string, canvas: HTMLCanvasElement): THREE.Mesh {
  const m = new Reflector(new THREE.PlaneGeometry(w, h), {
    color: new THREE.Color(tint), clipBias: 0.003,
    textureWidth: Math.round((canvas.clientWidth || 640) * 0.5), textureHeight: Math.round((canvas.clientHeight || 360) * 0.5),
  });
  m.rotation.x = -Math.PI / 2; m.position.copy(pos);
  m.userData.noShadow = true;
  scene.add(m);
  return m;
}
/** Makes the wet road's floor see-through in its puddles, so the mirror under it shows. */
export function puddleFloor(floor: THREE.MeshStandardMaterial, repeat: [number, number], seed: number) {
  floor.alphaMap = dataTex(puddleAlpha(128, seed), 128, repeat);
  floor.transparent = true;
  floor.depthWrite = true;
  floor.needsUpdate = true;
}

/** A soft beam picture: bright down the middle, fading to the sides and to the far end. */
function beamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d')!;
  const across = g.createLinearGradient(0, 0, 64, 0);
  across.addColorStop(0, 'rgba(255,255,255,0)'); across.addColorStop(0.5, 'rgba(255,255,255,1)'); across.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = across; g.fillRect(0, 0, 64, 128);
  g.globalCompositeOperation = 'destination-in';
  const along = g.createLinearGradient(0, 0, 0, 128);
  along.addColorStop(0, 'rgba(0,0,0,0.9)'); along.addColorStop(0.7, 'rgba(0,0,0,0.35)'); along.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = along; g.fillRect(0, 0, 64, 128);
  return new THREE.CanvasTexture(c);
}

/**
 * Light in the air: in the evening, rays from the low sun down the lane; at
 * night, a cone of light under each lamp. Dust drifts in both. Lane points
 * `(x, y, h)` go through `P` to the world.
 */
export function makeAirLight(scene: THREE.Scene, th: Gully, half: number, end: number, lamps: { x: number; y: number; h: number }[], P: (x: number, y: number, h?: number) => THREE.Vector3) {
  const kind = lightKind(th);
  const group = new THREE.Group(); scene.add(group);
  const tex = beamTexture();
  const beams: THREE.Mesh[] = [];
  if (kind === 'evening') {
    // rays from the low sun at the far end, fanning down the lane to the ground near the batter;
    // each is a long soft strip turned to face the usual camera spot behind the batter
    const m = new THREE.MeshBasicMaterial({ map: tex, color: '#ffc58a', transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const eye = P(0.8, -4.3, 2.5);
    const S = P(half * 0.5, end + 0.5, 4.2);
    for (let i = 0; i < 6; i++) {
      const F = P(-half + 0.5 + (i / 5) * (2 * half - 1), 3 + (i % 3) * 3.5, 0);
      const up = S.clone().sub(F), len = up.length(); up.normalize();
      const mid = S.clone().add(F).multiplyScalar(0.5);
      const face = eye.clone().sub(mid); face.addScaledVector(up, -face.dot(up)).normalize();
      const side = new THREE.Vector3().crossVectors(up, face);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.5 + (i % 3) * 0.35, len), m);
      b.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, face));
      b.position.copy(mid);
      b.userData.noShadow = true; group.add(b); beams.push(b);
    }
  } else if (kind === 'night') {
    const m = new THREE.MeshBasicMaterial({ map: tex, color: '#fde68a', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    for (const l of lamps) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.3, l.h, 16, 1, true), m);
      // the beam picture's bright end at the lamp
      cone.rotation.x = Math.PI;
      cone.position.copy(P(l.x, l.y, l.h / 2));
      cone.userData.noShadow = true; group.add(cone); beams.push(cone);
    }
  }
  // dust: a few hundred specks drifting slowly in the lit air
  const n = kind === 'day' ? 0 : 260;
  const pos = new Float32Array(n * 3), seedOf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = P((Math.random() * 2 - 1) * (half - 0.2), Math.random() * end, 0.3 + Math.random() * 3.2);
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; seedOf[i] = Math.random() * 100;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: kind === 'night' ? '#fef3c7' : '#ffe4c4', size: 0.025, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  dust.userData.noShadow = true;
  if (n) group.add(dust);
  const base = pos.slice();
  return {
    group,
    tick(t: number) {
      if (!n) return;
      for (let i = 0; i < n; i++) {
        const s = seedOf[i];
        pos[i * 3] = base[i * 3] + Math.sin(t * 0.3 + s) * 0.15;
        pos[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.21 + s * 1.7) * 0.12;
        pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.17 + s) * 0.15;
      }
      geo.attributes.position.needsUpdate = true;
      beams.forEach((b, i) => { (b.material as THREE.MeshBasicMaterial).opacity = (kind === 'night' ? 0.2 : 0.1) * (0.9 + Math.sin(t * 0.7 + i) * 0.1); });
    },
  };
}

/** A glowing trail behind a big hit: the ball's last few places, fading. */
export function makeTrail(scene: THREE.Scene, colour: string) {
  const N = 14;
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(HQ_GLOW), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
  const dots = Array.from({ length: N }, (_, i) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.07 * (1 - i / N) + 0.015, 8, 6), mat);
    d.visible = false; d.userData.noShadow = true; scene.add(d); return d;
  });
  const past: THREE.Vector3[] = [];
  return {
    update(at: THREE.Vector3 | null, big: boolean) {
      if (!at || !big) { past.length = 0; dots.forEach((d) => { d.visible = false; }); return; }
      past.unshift(at.clone()); if (past.length > N) past.pop();
      dots.forEach((d, i) => { d.visible = i > 0 && i < past.length; if (d.visible) d.position.copy(past[i]); });
    },
  };
}

/** A light smear behind the bat while it swings fast: copies of the blade at its last few angles. */
export function makeBatSmear(batPivot: THREE.Group, blade: THREE.Mesh) {
  const ghosts = [0.22, 0.13, 0.06].map((op) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(blade.geometry, new THREE.MeshBasicMaterial({ color: (blade.material as THREE.MeshLambertMaterial).color, transparent: true, opacity: op, depthWrite: false }));
    m.position.copy(blade.position); m.userData.noShadow = true; g.add(m);
    g.visible = false; batPivot.parent!.add(g); return g;
  });
  const past: { p: THREE.Vector3; q: THREE.Quaternion }[] = [];
  return {
    update(swinging: boolean) {
      past.unshift({ p: batPivot.position.clone(), q: batPivot.quaternion.clone() }); if (past.length > 4) past.pop();
      const fast = swinging && past.length > 1 && past[0].q.angleTo(past[1].q) > 0.08;
      ghosts.forEach((g, i) => {
        g.visible = fast && !!past[i + 1];
        if (g.visible) { g.position.copy(past[i + 1].p); g.quaternion.copy(past[i + 1].q); }
      });
    },
  };
}

/** Counts frames on the real clock and switches the heaviest effect off while the phone is slow. */
export function speedWatch(steps: HqStep[], onDrop?: (name: string) => void) {
  let start = -1, frames = 0, settled = false;
  return {
    frame(nowSec: number) {
      if (!steps.length) return;
      if (start < 0) { start = nowSec; frames = 0; return; }
      frames++;
      const span = nowSec - start;
      if (!settled) { if (span >= 1) { settled = true; start = nowSec; frames = 0; } return; }
      if (span < HQ_CHECK_SECONDS) return;
      const r = speedCheck(frames, span, HQ_MIN_FPS);
      start = nowSec; frames = 0;
      if (r && !r.pass) {
        const name = [...steps].sort((a, b) => b.weight - a.weight)[0]?.name;
        if (takeHeaviest(steps) && name) onDrop?.(name);
      } else if (r?.pass) steps.length = 0; // smooth: stop checking
    },
  };
}
