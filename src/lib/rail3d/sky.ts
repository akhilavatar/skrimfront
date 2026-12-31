/**
 * Skrim Rail live-map round 3 — the sky: a big dome that fades from the
 * horizon colour (the same as the fog, so the land melts into it) up to the
 * colour overhead, with stars at night.
 */
import * as THREE from 'three';
import { seeded } from './track';

export type RideLight = 'day' | 'sunset' | 'night';
export const SKY: Record<RideLight, { top: string; horizon: string; ground: string; fogFrom: number; fogTo: number }> = {
  day: { top: '#4AA3F0', horizon: '#CFE9FF', ground: '#86A65C', fogFrom: 260, fogTo: 1700 },
  sunset: { top: '#4B3A8C', horizon: '#FFB184', ground: '#8C7F4E', fogFrom: 200, fogTo: 1500 },
  night: { top: '#050A24', horizon: '#1B2756', ground: '#2C4038', fogFrom: 140, fogTo: 1100 },
};

export interface Sky { group: THREE.Group; set(l: RideLight): void; dispose(): void }

export function createSky(radius: number): Sky {
  const group = new THREE.Group();
  const dome = new THREE.SphereGeometry(radius, 32, 18);
  const colours = new THREE.BufferAttribute(new Float32Array(dome.attributes.position.count * 3), 3);
  dome.setAttribute('color', colours);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  const mesh = new THREE.Mesh(dome, mat);
  mesh.renderOrder = -10;
  group.add(mesh);
  const rnd = seeded('stars');
  const at: number[] = [];
  for (let i = 0; i < 420; i++) {
    const a = rnd() * Math.PI * 2;
    const y = 0.08 + rnd() * 0.9;
    const r = Math.sqrt(1 - y * y);
    at.push(Math.cos(a) * r * radius * 0.97, y * radius * 0.97, Math.sin(a) * r * radius * 0.97);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const starMat = new THREE.PointsMaterial({ color: '#E8EEFF', size: 2, sizeAttenuation: false, fog: false, depthWrite: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.renderOrder = -9;
  group.add(stars);
  return {
    group,
    set(l) {
      const top = new THREE.Color(SKY[l].top);
      const low = new THREE.Color(SKY[l].horizon);
      const c = new THREE.Color();
      const p = dome.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const h = Math.max(0, p.getY(i) / radius);
        c.copy(low).lerp(top, Math.min(1, Math.pow(h, 0.8) * 1.4));
        colours.setXYZ(i, c.r, c.g, c.b);
      }
      colours.needsUpdate = true;
      stars.visible = l === 'night';
    },
    dispose() { dome.dispose(); mat.dispose(); starGeo.dispose(); starMat.dispose(); },
  };
}
