/**
 * Sanjeevani — the camp in 3D: the chai stall's yard with a bamboo fence,
 * each building in its spot (taller and brighter at each level), and the
 * people who live there walking about. Downloaded only when the camp opens.
 */
import * as THREE from 'three';
import { BUILDINGS, levelOf, type BuildingId, type Settlement } from './settlement';

const flat = (c: string) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const ROOF: Record<BuildingId, string> = { kitchen: '#b45309', clinic: '#0f766e', store: '#7c2d12', workshop: '#1e3a8a', tower: '#57534e', tank: '#0369a1', farm: '#65a30d', school: '#a21caf', radio: '#b91c1c' };
const SKINS = ['#8d5524', '#a0662c', '#c68642', '#7a4a1f'];
const CLOTHES = ['#b91c1c', '#1d4ed8', '#047857', '#a21caf', '#ca8a04', '#0e7490'];

export interface CampView { update(st: Settlement): void; dispose(): void; resize(): void }

export function createCamp(canvas: HTMLCanvasElement, low: boolean): CampView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1b2a1f');
  const camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 100);
  camera.position.set(9, 12, 11); camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight('#fff7e6', '#3f3a2a', 1.05));
  const sun = new THREE.DirectionalLight('#fff1d6', 1.2); sun.position.set(-6, 12, 5); scene.add(sun);
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), flat('#c8a96a')); yard.rotation.x = -Math.PI / 2; scene.add(yard);
  // bamboo fence
  for (let i = -6; i <= 6; i += 0.8) for (const [x, z] of [[i, -6], [i, 6], [-6, i], [6, i]] as [number, number][]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 5), flat('#a16207')); p.position.set(x, 0.45, z); scene.add(p);
  }
  // the chai stall at the gate
  const stall = new THREE.Group();
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.8), flat('#92400e')); counter.position.y = 0.4; stall.add(counter);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 1.1), flat('#facc15')); awning.position.y = 1.5; stall.add(awning);
  stall.position.set(-4.4, 0, 4.4); scene.add(stall);

  const spots = new Map<BuildingId, THREE.Group>();
  const slot = (at: [number, number]) => new THREE.Vector3(-3.4 + at[0] * 3.4, 0, -3.4 + at[1] * 3.4);
  const people: THREE.Group[] = [];
  const makePerson = (i: number) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.8, 6), flat(CLOTHES[i % CLOTHES.length])); b.position.y = 0.4; g.add(b);
    const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), flat(SKINS[i % SKINS.length])); h.position.y = 0.92; g.add(h);
    scene.add(g); return g;
  };
  let raf = 0, t = 0;
  const loop = () => {
    t += 1 / 60;
    people.forEach((p, i) => {
      const r = 1.2 + (i % 4) * 1.1, a = t * (0.15 + (i % 3) * 0.05) + i * 1.7;
      p.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      p.rotation.y = -a;
    });
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  const resize = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    const half = 7.5;
    camera.left = -half; camera.right = half; camera.top = half * (h / w); camera.bottom = -half * (h / w);
    camera.updateProjectionMatrix();
  };
  resize();
  raf = requestAnimationFrame(loop);
  return {
    update(st: Settlement) {
      for (const def of BUILDINGS) {
        const lv = levelOf(st, def.id);
        const old = spots.get(def.id);
        if (old) { scene.remove(old); spots.delete(def.id); }
        const g = new THREE.Group(); g.position.copy(slot(def.at));
        if (lv === 0) {
          // an empty plot marked with stakes
          const plot = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ color: '#8b7348', transparent: true, opacity: 0.5 })); plot.rotation.x = -Math.PI / 2; plot.position.y = 0.01; g.add(plot);
        } else if (def.id === 'tower') {
          for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6 + lv * 0.8, 5), flat('#a16207')); leg.position.set(x, (1.6 + lv * 0.8) / 2, z); g.add(leg); }
          const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.4), flat(ROOF.tower)); top.position.y = 1.6 + lv * 0.8; g.add(top);
        } else if (def.id === 'farm') {
          for (let r = 0; r < 2 + lv; r++) { const row = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 0.3), flat('#4d7c0f')); row.position.set(0, 0.12, -1 + r * (2 / (1 + lv))); g.add(row); }
        } else if (def.id === 'tank') {
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.8 + lv * 0.4, 10), flat('#e5e7eb')); tank.position.y = 1.4 + lv * 0.2; g.add(tank);
          const stand = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 1.2), flat('#78716c')); stand.position.y = 0.5; g.add(stand);
        } else {
          const hgt = 0.9 + lv * 0.45;
          const wall = new THREE.Mesh(new THREE.BoxGeometry(2.2, hgt, 1.8), flat(['#e7d3a7', '#f5e6c8', '#fde68a'][lv - 1])); wall.position.y = hgt / 2; g.add(wall);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.8, 4), flat(ROOF[def.id])); roof.position.y = hgt + 0.4; roof.rotation.y = Math.PI / 4; g.add(roof);
          if (def.id === 'radio') { const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2, 5), flat('#9ca3af')); mast.position.set(0.6, hgt + 1.4, 0); g.add(mast); }
        }
        scene.add(g); spots.set(def.id, g);
      }
      const want = Math.min(low ? 12 : 30, st.people);
      while (people.length < want) people.push(makePerson(people.length));
      while (people.length > want) scene.remove(people.pop()!);
    },
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mat = m.material as THREE.Material | undefined; if (mat && !Array.isArray(mat)) mat.dispose(); });
      renderer.dispose();
    },
  };
}
