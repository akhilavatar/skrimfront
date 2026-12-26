/**
 * 3D round S1 — the 3D sticker shapes and the see-through layer that draws
 * them over a Spark. Every sticker is made from simple shapes (no model files,
 * nothing to download), about one unit across. One canvas draws all the
 * stickers on a Spark; it turns them gently, then rests.
 */
import * as THREE from 'three';
import { createStage } from './stage';
import type { SceneHandle } from '../../components/jyotish/Scene3D';
import { planePoint, type Sticker3D, type Sticker3DId } from './stickerList';

type Mat = (color: number, o?: { emissive?: number; metal?: boolean }) => THREE.MeshStandardMaterial;

function starShape(points: number, outer: number, inner: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i <= points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  return s;
}

function heartShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -0.45);
  s.bezierCurveTo(-0.6, -0.05, -0.55, 0.45, -0.25, 0.45);
  s.bezierCurveTo(-0.08, 0.45, 0, 0.3, 0, 0.22);
  s.bezierCurveTo(0, 0.3, 0.08, 0.45, 0.25, 0.45);
  s.bezierCurveTo(0.55, 0.45, 0.6, -0.05, 0, -0.45);
  return s;
}

/** Builds one sticker. `keep` registers geometries for clean-up. */
export function buildSticker(id: Sticker3DId, mat: Mat, keep: <T extends { dispose(): void }>(x: T) => T, low: boolean): THREE.Group {
  const g = new THREE.Group();
  const seg = low ? 12 : 24;
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(keep(geo), m);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  const extrude = (shape: THREE.Shape, depth: number) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  switch (id) {
    case 'diya': {
      const bowl = add(new THREE.SphereGeometry(0.45, seg, seg / 2, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xc2571a), 0, 0, 0);
      bowl.scale.set(1, 0.55, 1);
      add(new THREE.CylinderGeometry(0.44, 0.44, 0.04, seg), mat(0x7a3410), 0, 0, 0);
      add(new THREE.ConeGeometry(0.1, 0.34, seg), mat(0xffd34d, { emissive: 0xff9a00 }), 0, 0.22, 0);
      break;
    }
    case 'kite': {
      const k = add(new THREE.OctahedronGeometry(0.5, 0), mat(0xff2d87), 0, 0.1, 0);
      k.scale.set(0.8, 1, 0.12);
      for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.1, 0.06, 0.02), mat([0x00f0ff, 0xffd34d, 0xb026ff][i]), 0.05 * i, -0.5 - i * 0.14, 0);
      break;
    }
    case 'chai': {
      add(new THREE.CylinderGeometry(0.28, 0.22, 0.5, seg), mat(0xf5f0e6), 0, 0, 0);
      add(new THREE.CylinderGeometry(0.25, 0.25, 0.02, seg), mat(0x9c5a2b), 0, 0.24, 0);
      const h = add(new THREE.TorusGeometry(0.13, 0.04, 8, seg), mat(0xf5f0e6), 0.3, 0, 0);
      h.rotation.y = Math.PI / 2;
      for (let i = 0; i < 2; i++) add(new THREE.SphereGeometry(0.05, 8, 6), mat(0xffffff, { emissive: 0x888888 }), -0.06 + i * 0.12, 0.42 + i * 0.1, 0);
      break;
    }
    case 'marigold': {
      const m = add(new THREE.IcosahedronGeometry(0.42, 1), mat(0xff9f1a), 0, 0, 0);
      (m.material as THREE.MeshStandardMaterial).flatShading = true;
      add(new THREE.SphereGeometry(0.16, seg, seg / 2), mat(0xffd34d), 0, 0, 0.3);
      break;
    }
    case 'rangoli': {
      const big = add(extrude(starShape(8, 0.5, 0.28), 0.08), mat(0xff2d87), 0, 0, -0.04);
      big.rotation.z = Math.PI / 8;
      add(extrude(starShape(8, 0.32, 0.18), 0.1), mat(0xffd34d), 0, 0, 0.02);
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.1, seg), mat(0x00f0ff), 0, 0, 0.12).rotation.x = Math.PI / 2;
      break;
    }
    case 'cricket': {
      const blade = add(new THREE.BoxGeometry(0.2, 0.62, 0.08), mat(0xe8c48a), -0.1, -0.05, 0);
      blade.rotation.z = 0.35;
      const handle = add(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 8), mat(0x222222), -0.22, 0.38, 0);
      handle.rotation.z = 0.35;
      add(new THREE.SphereGeometry(0.12, seg, seg / 2), mat(0xc81d25), 0.3, -0.25, 0.05);
      break;
    }
    case 'auto': {
      add(new THREE.BoxGeometry(0.8, 0.34, 0.42), mat(0x1f9d55), 0, -0.02, 0);
      add(new THREE.BoxGeometry(0.62, 0.06, 0.46), mat(0xffd34d), -0.04, 0.34, 0);
      add(new THREE.BoxGeometry(0.06, 0.32, 0.42), mat(0xffd34d), 0.24, 0.18, 0);
      const wheelGeo = keep(new THREE.CylinderGeometry(0.11, 0.11, 0.06, seg));
      const wm = mat(0x111111);
      for (const [x, z] of [[0.3, 0], [-0.28, 0.22], [-0.28, -0.22]]) {
        const w = new THREE.Mesh(wheelGeo, wm);
        w.rotation.x = Math.PI / 2;
        w.position.set(x, -0.22, z);
        g.add(w);
      }
      break;
    }
    case 'firework': {
      const cols = [0xff2d87, 0x00f0ff, 0xffd34d, 0xb026ff];
      const spike = keep(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 6));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const m = new THREE.Mesh(spike, mat(cols[i % 4], { emissive: cols[i % 4] }));
        m.position.set(Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0);
        m.rotation.z = a - Math.PI / 2;
        g.add(m);
        add(new THREE.SphereGeometry(0.05, 8, 6), mat(cols[i % 4], { emissive: cols[i % 4] }), Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0);
      }
      add(new THREE.SphereGeometry(0.09, 10, 8), mat(0xffffff, { emissive: 0xffffff }), 0, 0, 0);
      break;
    }
    case 'heart': {
      add(extrude(heartShape(), 0.18), mat(0xb026ff, { emissive: 0x3a0a55 }), 0, 0, -0.09);
      break;
    }
    case 'crown': {
      add(new THREE.CylinderGeometry(0.4, 0.36, 0.22, seg, 1, true), mat(0xffc93c, { metal: true }), 0, -0.12, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        add(new THREE.ConeGeometry(0.08, 0.26, 8), mat(0xffc93c, { metal: true }), Math.cos(a) * 0.38, 0.1, Math.sin(a) * 0.38);
        add(new THREE.SphereGeometry(0.04, 8, 6), mat([0xff2d87, 0x00f0ff][i % 2], { emissive: 0x222222 }), Math.cos(a) * 0.4, -0.12, Math.sin(a) * 0.4);
      }
      break;
    }
    case 'coin': {
      const c = add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, seg * 2), mat(0xffc93c, { metal: true }), 0, 0, 0);
      c.rotation.x = Math.PI / 2;
      add(new THREE.TorusGeometry(0.42, 0.035, 8, seg * 2), mat(0xe0a400, { metal: true }), 0, 0, 0);
      break;
    }
    case 'popper': {
      const cone = add(new THREE.ConeGeometry(0.2, 0.55, seg), mat(0x00f0ff), -0.1, -0.15, 0);
      cone.rotation.z = Math.PI + 0.6;
      const cols = [0xff2d87, 0xffd34d, 0xb026ff, 0x22c55e];
      for (let i = 0; i < 9; i++) {
        const a = 0.2 + (i / 9) * 1.4;
        add(new THREE.BoxGeometry(0.06, 0.06, 0.02), mat(cols[i % 4]), 0.05 + Math.cos(a) * (0.25 + (i % 3) * 0.1), 0.1 + Math.sin(a) * (0.25 + (i % 3) * 0.1), 0);
      }
      break;
    }
  }
  return g;
}

export interface StickerLayerData { stickers: Sticker3D[] }

/** A see-through canvas over the Spark that draws its 3D stickers where they were placed. */
export function create(canvas: HTMLCanvasElement, first: StickerLayerData): SceneHandle<StickerLayerData> {
  const st = createStage(canvas, { camera: [0, 0, 10], look: [0, 0, 0], transparent: true, fov: 40 });
  const { scene, keep } = st;
  const mats = new Map<string, THREE.MeshStandardMaterial>();
  const mat: Mat = (color, o = {}) => {
    const k = `${color}-${o.emissive ?? ''}-${o.metal ? 1 : 0}`;
    let m = mats.get(k);
    if (!m) {
      m = keep(new THREE.MeshStandardMaterial({ color, roughness: o.metal ? 0.3 : 0.6, metalness: o.metal ? 0.85 : 0.05, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissive ? 0.6 : 0 }));
      mats.set(k, m);
    }
    return m;
  };
  let group = new THREE.Group();
  scene.add(group);
  let items: Array<{ obj: THREE.Group; s: Sticker3D; phase: number }> = [];

  const halfSize = () => {
    const halfH = Math.tan((st.camera.fov * Math.PI) / 360) * st.camera.position.z;
    return { halfH, halfW: halfH * st.camera.aspect };
  };
  const place = () => {
    const { halfW, halfH } = halfSize();
    const unit = Math.min(halfW, halfH) * 0.32;
    for (const it of items) {
      const [x, y] = planePoint(it.s.x, it.s.y, halfW, halfH);
      it.obj.position.set(x, y, 0);
      it.obj.scale.setScalar(unit * it.s.size);
    }
  };
  const build = (d: StickerLayerData) => {
    scene.remove(group);
    group = new THREE.Group();
    scene.add(group);
    items = d.stickers.map((s, i) => {
      const obj = buildSticker(s.id, mat, keep, st.lowEnd);
      group.add(obj);
      return { obj, s, phase: i * 1.7 };
    });
    place();
    st.invalidate();
  };
  build(first);

  let t0: number | null = null;
  let lastAspect = st.camera.aspect;
  st.onFrame((t) => {
    if (t0 === null) t0 = t;
    const time = t - t0;
    if (st.camera.aspect !== lastAspect) { lastAspect = st.camera.aspect; place(); }
    // A gentle turn for 8 seconds (or a still sticker if the poster turned spin off).
    const live = time < 8;
    for (const it of items) {
      if (it.s.spin && live) it.obj.rotation.y = Math.sin(time * 1.2 + it.phase) * 0.6;
      it.obj.position.z = live ? Math.sin(time * 2 + it.phase) * 0.08 : 0;
    }
    return live;
  });

  return { update: build, dispose: () => st.dispose() };
}
