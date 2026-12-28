/**
 * Vanara Veer — little bits that fly: dust when Veer lands, sparkles when he
 * picks fruit, petals when a creature is calmed, a splash when he falls,
 * gold at the bell. One InstancedMesh (one draw call) for all of them, so
 * it stays cheap on phones; how many at once depends on the picture level.
 */
import * as THREE from 'three';

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; age: number; size: number; grav: number; spin: number }

export type BurstKind = 'dust' | 'sparkle' | 'petals' | 'splash' | 'gold' | 'hit' | 'heart' | 'mist';

const LOOK: Record<BurstKind, { colors: string[]; n: number; speed: number; up: number; life: number; size: number; grav: number }> = {
  dust: { colors: ['#d6b48a', '#b9936a', '#e7d3b0'], n: 7, speed: 1.6, up: 0.8, life: 0.45, size: 0.11, grav: 3 },
  sparkle: { colors: ['#ffffff', '#fef08a'], n: 8, speed: 2.2, up: 1.5, life: 0.4, size: 0.07, grav: 0 },
  petals: { colors: ['#f9a8d4', '#fde047', '#ffffff', '#fb7185'], n: 12, speed: 2.4, up: 2.5, life: 1.0, size: 0.1, grav: 4 },
  splash: { colors: ['#e0f2fe', '#bae6fd', '#ffffff'], n: 14, speed: 2.5, up: 5, life: 0.7, size: 0.1, grav: 14 },
  gold: { colors: ['#facc15', '#fde68a', '#f59e0b'], n: 24, speed: 4, up: 4, life: 1.2, size: 0.1, grav: 5 },
  hit: { colors: ['#ffffff', '#fde68a'], n: 6, speed: 3.5, up: 1, life: 0.22, size: 0.07, grav: 0 },
  heart: { colors: ['#ef4444', '#f87171'], n: 6, speed: 1.2, up: 2.2, life: 0.8, size: 0.09, grav: -0.5 },
  mist: { colors: ['#ffffff', '#e0e7ff'], n: 10, speed: 1.5, up: 1.2, life: 0.9, size: 0.18, grav: -0.5 },
};

export interface Particles { burst(kind: BurstKind, x: number, y: number, tint?: string): void; update(dt: number): void; dispose(): void }

export function createParticles(scene: THREE.Scene, max: number): Particles {
  const geo = new THREE.OctahedronGeometry(1, 0);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const bits: (Bit | null)[] = Array.from({ length: max }, () => null);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < max; i++) { m.makeScale(0, 0, 0); mesh.setMatrixAt(i, m); mesh.setColorAt(i, col.set('#ffffff')); }
  scene.add(mesh);
  let next = 0, seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return {
    burst(kind, x, y, tint) {
      const L = LOOK[kind];
      const n = Math.max(2, Math.round(L.n * Math.min(1, max / 60)));
      for (let k = 0; k < n; k++) {
        const i = next; next = (next + 1) % max;
        const a = rnd() * Math.PI * 2, sp = L.speed * (0.4 + rnd() * 0.6);
        bits[i] = { x, y, z: (rnd() - 0.5) * 0.6, vx: Math.cos(a) * sp, vy: Math.abs(Math.sin(a)) * sp * 0.5 + L.up * (0.5 + rnd() * 0.5), vz: (rnd() - 0.5) * sp * 0.4,
          life: L.life * (0.7 + rnd() * 0.6), age: 0, size: L.size * (0.7 + rnd() * 0.6), grav: L.grav, spin: (rnd() - 0.5) * 12 };
        mesh.setColorAt(i, col.set(tint && k % 2 === 0 ? tint : L.colors[k % L.colors.length]));
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    update(dt) {
      let any = false;
      for (let i = 0; i < max; i++) {
        const b = bits[i];
        if (!b) continue;
        b.age += dt;
        if (b.age >= b.life) { bits[i] = null; m.makeScale(0, 0, 0); mesh.setMatrixAt(i, m); any = true; continue; }
        b.vy -= b.grav * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        const k = 1 - b.age / b.life;
        e.set(b.age * b.spin, b.age * b.spin * 0.7, 0); q.setFromEuler(e);
        p.set(b.x, b.y, b.z); sc.setScalar(b.size * (0.3 + 0.7 * k));
        m.compose(p, q, sc); mesh.setMatrixAt(i, m); any = true;
      }
      if (any) mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); mesh.dispose(); },
  };
}
