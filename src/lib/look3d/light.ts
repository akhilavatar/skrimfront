/**
 * The shared look kit, part 2: light for each time of day. Each preset has
 * a key light (the sun or the main lamp), a fill (sky above, ground below)
 * and a cool or warm rim light from behind, plus fog and the tone-mapping
 * brightness. On Normal and Best the key light casts one shadow map that
 * follows the player, so the shadow stays sharp near you without drawing the
 * whole world into it.
 */
import * as THREE from 'three';
import { SHADOW_SIZE, type Tier } from './base';

export type TimeOfDay = 'dawn' | 'morning' | 'noon' | 'afternoon' | 'golden' | 'dusk' | 'night' | 'monsoon' | 'indoor' | 'moon';

export interface LightPreset {
  exposure: number;
  /** key light colour, strength, and where it comes from (a direction, scaled) */
  key: [string, number, [number, number, number]];
  /** sky colour, ground colour, strength */
  fill: [string, string, number];
  rim: [string, number];
  /** fog colour and how thick (0 = none); null keeps the scene's own */
  fog: [string, number] | null;
}

export const PRESETS: Record<TimeOfDay, LightPreset> = {
  dawn: { exposure: 1.0, key: ['#ffd1a6', 1.4, [-6, 3, 4]], fill: ['#c7d2fe', '#5b4636', 0.75], rim: ['#fbcfe8', 0.5], fog: ['#e9d5ff', 0.012] },
  morning: { exposure: 1.08, key: ['#fff1d6', 1.9, [-5, 6, 4]], fill: ['#e0f2fe', '#6b5b45', 0.85], rim: ['#fde68a', 0.4], fog: ['#fef3c7', 0.006] },
  noon: { exposure: 1.05, key: ['#fffbeb', 2.2, [-1, 10, 2]], fill: ['#e0f2fe', '#57534e', 0.95], rim: ['#ffffff', 0.25], fog: ['#e0f2fe', 0.003] },
  afternoon: { exposure: 1.06, key: ['#fff7e6', 2.0, [4, 7, 3]], fill: ['#dbeafe', '#5b4a3a', 0.9], rim: ['#fde68a', 0.35], fog: ['#e0f2fe', 0.004] },
  golden: { exposure: 1.1, key: ['#ffc78a', 2.1, [6, 2.5, -3]], fill: ['#fed7aa', '#4a3426', 0.7], rim: ['#fb923c', 0.7], fog: ['#fed7aa', 0.008] },
  dusk: { exposure: 1.15, key: ['#fca5a5', 1.1, [6, 1.5, -4]], fill: ['#a5b4fc', '#2e2236', 0.6], rim: ['#f0abfc', 0.6], fog: ['#c4b5fd', 0.01] },
  night: { exposure: 1.3, key: ['#bfdbfe', 0.45, [-3, 8, 2]], fill: ['#1e3a8a', '#0f172a', 0.45], rim: ['#93c5fd', 0.35], fog: ['#0b1026', 0.012] },
  monsoon: { exposure: 1.12, key: ['#e2e8f0', 1.1, [-2, 9, 3]], fill: ['#cbd5e1', '#334155', 1.0], rim: ['#bae6fd', 0.3], fog: ['#94a3b8', 0.02] },
  indoor: { exposure: 1.1, key: ['#f8fafc', 1.4, [0, 9, 3]], fill: ['#f1f5f9', '#64748b', 1.0], rim: ['#e0e7ff', 0.3], fog: null },
  // the Moon: one hard low sun, no blue sky light, almost black shadows
  moon: { exposure: 1.15, key: ['#fffbeb', 3.0, [-8, 2.2, 3]], fill: ['#334155', '#111111', 0.12], rim: ['#94a3b8', 0.15], fog: null },
};

export interface Lights {
  key: THREE.DirectionalLight;
  fill: THREE.HemisphereLight;
  rim: THREE.DirectionalLight;
  /** Keeps the key light (and its shadow box) centred on a point, usually the player. */
  follow(x: number, y: number, z: number): void;
  preset: LightPreset;
}

/**
 * Adds a preset's lights to the scene. `area` is how far (metres) around the
 * followed point the shadow reaches; smaller is sharper.
 */
export function addLights(scene: THREE.Scene, time: TimeOfDay, tier: Tier, area = 30, keyScale = 1): Lights {
  const p = PRESETS[time];
  const fill = new THREE.HemisphereLight(p.fill[0], p.fill[1], p.fill[2]);
  scene.add(fill);
  const key = new THREE.DirectionalLight(p.key[0], p.key[1] * keyScale);
  const dir = new THREE.Vector3(...p.key[2]).normalize();
  const dist = area * 1.5;
  key.position.copy(dir).multiplyScalar(dist);
  scene.add(key); scene.add(key.target);
  const size = SHADOW_SIZE[tier];
  if (size > 0) {
    key.castShadow = true;
    key.shadow.mapSize.set(size, size);
    const c = key.shadow.camera;
    c.left = -area; c.right = area; c.top = area; c.bottom = -area; c.near = 0.5; c.far = dist * 3;
    key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
    c.updateProjectionMatrix();
  }
  const rim = new THREE.DirectionalLight(p.rim[0], p.rim[1]);
  rim.position.set(-dir.x * dist, Math.max(2, dir.y * dist * 0.6), -dir.z * dist);
  scene.add(rim);
  if (p.fog) scene.fog = new THREE.FogExp2(p.fog[0], p.fog[1]);
  return {
    key, fill, rim, preset: p,
    follow(x, y, z) {
      key.target.position.set(x, y, z);
      key.position.set(x + dir.x * dist, y + dir.y * dist, z + dir.z * dist);
      rim.position.set(x - dir.x * dist, y + Math.max(2, dir.y * dist * 0.6), z - dir.z * dist);
    },
  };
}

/** Makes a mesh (and everything in it) cast and/or receive shadows. */
export function shadowsOn(o: THREE.Object3D, cast = true, receive = false) {
  o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = cast; m.receiveShadow = receive; } });
}
