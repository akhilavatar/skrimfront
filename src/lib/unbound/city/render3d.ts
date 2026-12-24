/**
 * India Unbound — the district in 3D (Three.js / WebGL). Low-poly and made in
 * code: buildings are boxes with roofs and lit windows at night, roads with
 * markings, the sea or creek, the railway, trees and street lamps, and pins
 * over the case places. It only DRAWS: the city maker (gen.ts) decides what is
 * where, and the case rules decide what matters. Loaded only when a case opens.
 *
 * Quality: low draws fewer things and no shadows, high adds shadows and more
 * detail. Day, evening and night change the light, and lamps and windows glow
 * at night.
 */
import * as THREE from 'three';
import { DISTRICTS } from '../districts';
import type { Building, BuildingKind, CityMap } from './gen';

export interface Marker { id: string; x: number; z: number; emoji: string; label: string; state: 'active' | 'known' | 'done' | 'here' }
/** People and vehicles on the map (rounds 3 on). */
export interface Actor { id: string; kind: 'officer' | 'person' | 'suspect' | 'foe' | 'bike' | 'auto' | 'car' | 'boat' | 'train'; x: number; z: number; rot: number; tint?: number; anim?: number; down?: boolean; hurt?: number; label?: string }
export interface CityRenderer {
  setMarkers(ms: Marker[]): void;
  setActors(as: Actor[]): void;
  /** the point the camera looks at, and how far away it is */
  look(x: number, z: number, dist?: number): void;
  zoomBy(f: number): void;
  panBy(dx: number, dy: number): void;
  /** the camera's turn around the point it looks at (radians) */
  yaw(): number;
  pick(clientX: number, clientY: number): string | null;
  /** a point on the ground under the screen point (for tap-to-go) */
  ground(clientX: number, clientY: number): { x: number; z: number } | null;
  render(dt: number): void;
  resize(): void;
  dispose(): void;
  setBlood(on: boolean): void;
}
export interface CityOptions { quality: 'low' | 'medium' | 'high'; time: 0 | 1 | 2; blood?: boolean }

const WALLS: Partial<Record<BuildingKind, string[]>> = {
  chawl: ['#d8c3a5', '#c9b18f', '#e3d5b8', '#bfa27e'], shop: ['#e8d8b0', '#f0c987', '#d9b38c', '#e6e0d0'], tower: ['#7fa6c9', '#9db7cf', '#6b8fb3', '#a9c4dc'],
  office: ['#b9c2cc', '#a7b2bd', '#cfd6dd', '#9aa6b2'], warehouse: ['#8a8f96', '#7a6f5f', '#9a8f7f', '#6f7780'], garage: ['#8f8a7a', '#a39b84', '#7c7466', '#b5aa90'],
  mill: ['#9a5a45', '#8a4e3c', '#a8664e', '#7f4a3a'], clinic: ['#eef2f0', '#dfe9e6', '#f4f1ea', '#e2ece8'], hospital: ['#f1f5f4', '#e3ecea', '#f7f7f2', '#e6efee'],
  studio: ['#c8b0c8', '#b89ab8', '#d8c0d8', '#a888a8'], hotel: ['#e0cfa8', '#d4c19a', '#ead9b4', '#c9b58c'], bank: ['#d9d2c0', '#cfc6b0', '#e4ddcb', '#c4bba5'],
  hq: ['#b8b2a2'], court: ['#e7e0cf'], station: ['#c0533a'], house: ['#e6c9a8', '#d8b48e', '#f0d8b8', '#cfa680'], shed: ['#8a8070', '#7a7062', '#99907f', '#6f6658'],
  tea: ['#b45309'], stall: ['#b45309', '#a16207'], chemist: ['#dfeee6', '#e8f4ec'], market: ['#c2410c', '#b45309', '#a16207'], school: ['#e8d9a0'],
};

export function createCity(canvas: HTMLCanvasElement, m: CityMap, o: CityOptions): CityRenderer {
  const D = DISTRICTS[m.district - 1];
  const low = o.quality === 'low', high = o.quality === 'high';
  const night = o.time === 2, evening = o.time === 1;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : o.quality === 'medium' ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (high) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  const scene = new THREE.Scene();
  const sky = night ? '#0b1020' : evening ? '#f4a261' : '#9fd3f0';
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, 160, low ? 320 : 480);
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 900);
  scene.add(new THREE.HemisphereLight(night ? '#5a6a9a' : '#fff6e5', D.ground, night ? 0.55 : evening ? 0.9 : 1.1));
  const sun = new THREE.DirectionalLight(night ? '#9fb4ff' : evening ? '#ffb06b' : '#fff1d6', night ? 0.35 : evening ? 1.0 : 1.4);
  sun.position.set(-160, 260, 120);
  if (high) {
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -120; sc.right = 120; sc.top = 120; sc.bottom = -120; sc.far = 700;
  }
  scene.add(sun); scene.add(sun.target);
  const disposables: { dispose(): void }[] = [];
  const mat = (c: string, extra: THREE.MeshLambertMaterialParameters = {}) => { const x = new THREE.MeshLambertMaterial({ color: c, ...extra }); disposables.push(x); return x; };
  const geo = <G extends THREE.BufferGeometry>(g: G) => { disposables.push(g); return g; };

  // ground, water, railway
  const S = m.size;
  const ground = new THREE.Mesh(geo(new THREE.PlaneGeometry(S + 400, S + 400)), mat(D.ground));
  ground.rotation.x = -Math.PI / 2; ground.position.set(S / 2, -0.05, S / 2); ground.receiveShadow = high; scene.add(ground);
  for (const w of m.water) {
    const wx = Math.max(-200, w.x0), wz = Math.max(-200, w.z0), ww = Math.min(S + 200, w.x1) - wx, wd = Math.min(S + 200, w.z1) - wz;
    const sea = new THREE.Mesh(geo(new THREE.PlaneGeometry(ww, wd)), mat(night ? '#0e2a44' : '#2f7fa8', { transparent: true, opacity: 0.95 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(wx + ww / 2, 0.02, wz + wd / 2); scene.add(sea);
  }
  for (const q of m.rail) {
    const bed = new THREE.Mesh(geo(new THREE.PlaneGeometry(q.x1 - q.x0, q.z1 - q.z0)), mat('#5b524a'));
    bed.rotation.x = -Math.PI / 2; bed.position.set((q.x0 + q.x1) / 2, 0.03, (q.z0 + q.z1) / 2); scene.add(bed);
    for (const dz of [-2.5, 2.5]) for (const s of [-0.7, 0.7]) {
      const rail = new THREE.Mesh(geo(new THREE.BoxGeometry(q.x1 - q.x0, 0.15, 0.12)), mat('#9ca3af'));
      rail.position.set((q.x0 + q.x1) / 2, 0.1, (q.z0 + q.z1) / 2 + dz + s); scene.add(rail);
    }
  }
  for (const p of m.parks) {
    const g = new THREE.Mesh(geo(new THREE.PlaneGeometry(p.x1 - p.x0, p.z1 - p.z0)), mat('#4d7c3f'));
    g.rotation.x = -Math.PI / 2; g.position.set((p.x0 + p.x1) / 2, 0.02, (p.z0 + p.z1) / 2); scene.add(g);
  }
  // roads with a centre line on main roads
  const roadMat = mat(D.road), lineMat = mat('#e9e4d6');
  for (const rd of m.roads) {
    const vert = rd.x1 === rd.x2, len = vert ? Math.abs(rd.z2 - rd.z1) + rd.w : Math.abs(rd.x2 - rd.x1) + rd.w;
    const r = new THREE.Mesh(geo(new THREE.PlaneGeometry(vert ? rd.w : len, vert ? len : rd.w)), roadMat);
    r.rotation.x = -Math.PI / 2; r.position.set((rd.x1 + rd.x2) / 2, 0.04 + (rd.main ? 0.005 : 0), (rd.z1 + rd.z2) / 2); r.receiveShadow = high; scene.add(r);
    if (rd.main && !low) {
      const line = new THREE.Mesh(geo(new THREE.PlaneGeometry(vert ? 0.25 : len, vert ? len : 0.25)), lineMat);
      line.rotation.x = -Math.PI / 2; line.position.set((rd.x1 + rd.x2) / 2, 0.06, (rd.z1 + rd.z2) / 2); scene.add(line);
    }
  }

  // buildings: one instanced box mesh for walls, one for roofs, one for night windows
  const n = m.buildings.length;
  const wallMesh = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(1, 1, 1)), mat('#ffffff'), n);
  const roofMesh = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(1, 1, 1)), mat('#ffffff'), n);
  wallMesh.castShadow = high; wallMesh.receiveShadow = high; roofMesh.castShadow = high;
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const roofCols = [new THREE.Color(D.roofs[0]), new THREE.Color(D.roofs[1])];
  m.buildings.forEach((b: Building, i) => {
    dummy.position.set(b.x, b.h / 2, b.z); dummy.scale.set(b.w, b.h, b.d); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    wallMesh.setMatrixAt(i, dummy.matrix);
    const ws = WALLS[b.kind] ?? ['#cccccc'];
    col.set(ws[b.tint % ws.length]); wallMesh.setColorAt(i, col);
    dummy.position.set(b.x, b.h + 0.25, b.z); dummy.scale.set(b.w + 0.6, 0.5, b.d + 0.6); dummy.updateMatrix();
    roofMesh.setMatrixAt(i, dummy.matrix);
    roofMesh.setColorAt(i, b.kind === 'hq' ? col.set('#1e3a8a') : b.kind === 'court' ? col.set('#7c2d12') : roofCols[b.tint % 2]);
  });
  scene.add(wallMesh, roofMesh);
  // windows: lit strips at evening and night, dark glass by day (skipped on low)
  if (!low) {
    const strips: THREE.Matrix4[] = [];
    for (const b of m.buildings) {
      if (b.h < 6 || b.kind === 'stall' || b.kind === 'tea' || b.kind === 'market') continue;
      const floors = Math.min(18, Math.floor(b.h / 3.5));
      const zf = b.face === 1 ? b.z - b.d / 2 - 0.06 : b.z + b.d / 2 + 0.06;
      for (let f = 1; f < floors; f++) {
        dummy.position.set(b.x, f * 3.5, zf); dummy.scale.set(b.w * 0.8, 1.1, 0.1); dummy.updateMatrix();
        strips.push(dummy.matrix.clone());
      }
    }
    const winMat = new THREE.MeshBasicMaterial({ color: night || evening ? '#ffd88a' : '#26313d' }); disposables.push(winMat);
    const win = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(1, 1, 1)), winMat, strips.length);
    strips.forEach((mm, i) => win.setMatrixAt(i, mm));
    scene.add(win);
  }
  // trees and lamps
  if (m.trees.length) {
    const trunk = new THREE.InstancedMesh(geo(new THREE.CylinderGeometry(0.25, 0.35, 3, 5)), mat('#6b4423'), m.trees.length);
    const crown = new THREE.InstancedMesh(geo(new THREE.IcosahedronGeometry(2.4, 0)), mat(D.look === 'creek' ? '#3f6f3a' : '#4f8a3c', { flatShading: true }), m.trees.length);
    m.trees.forEach((t, i) => {
      dummy.position.set(t.x, 1.5 * t.s, t.z); dummy.scale.setScalar(t.s); dummy.updateMatrix(); trunk.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x, 4 * t.s, t.z); dummy.updateMatrix(); crown.setMatrixAt(i, dummy.matrix);
    });
    crown.castShadow = high; scene.add(trunk, crown);
  }
  const lampList = low ? m.lamps.filter((_, i) => i % 2 === 0) : m.lamps;
  if (lampList.length) {
    const pole = new THREE.InstancedMesh(geo(new THREE.CylinderGeometry(0.1, 0.12, 6, 5)), mat('#4b5563'), lampList.length);
    const bulbMat = new THREE.MeshBasicMaterial({ color: night || evening ? '#ffe7a3' : '#d1d5db' }); disposables.push(bulbMat);
    const bulb = new THREE.InstancedMesh(geo(new THREE.SphereGeometry(0.35, 6, 4)), bulbMat, lampList.length);
    lampList.forEach((l, i) => {
      dummy.scale.setScalar(1);
      dummy.position.set(l.x, 3, l.z); dummy.updateMatrix(); pole.setMatrixAt(i, dummy.matrix);
      dummy.position.set(l.x, 6.1, l.z); dummy.updateMatrix(); bulb.setMatrixAt(i, dummy.matrix);
    });
    scene.add(pole, bulb);
    if (night && !low) {
      // pools of lamp light on the road
      const poolMat = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.18, depthWrite: false }); disposables.push(poolMat);
      const pools = new THREE.InstancedMesh(geo(new THREE.CircleGeometry(5, 12)), poolMat, lampList.length);
      lampList.forEach((l, i) => { dummy.position.set(l.x, 0.08, l.z); dummy.rotation.set(-Math.PI / 2, 0, 0); dummy.updateMatrix(); pools.setMatrixAt(i, dummy.matrix); });
      dummy.rotation.set(0, 0, 0);
      scene.add(pools);
    }
  }

  // place pins: a pole, a glowing ring on the ground and an emoji label that always faces the camera
  const pins = new Map<string, { g: THREE.Group; ring: THREE.Mesh; sprite: THREE.Sprite; tex: THREE.Texture; key: string }>();
  const labelTex = (emoji: string, label: string, state: Marker['state']) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const x = c.getContext('2d')!;
    x.fillStyle = state === 'active' ? 'rgba(250,204,21,0.95)' : state === 'here' ? 'rgba(56,189,248,0.95)' : state === 'done' ? 'rgba(40,40,40,0.7)' : 'rgba(20,22,28,0.85)';
    x.beginPath(); (x as any).roundRect ? (x as any).roundRect(4, 4, 248, 88, 22) : x.rect(4, 4, 248, 88); x.fill();
    x.font = '44px sans-serif'; x.textBaseline = 'middle'; x.fillText(emoji, 14, 50);
    x.font = 'bold 26px sans-serif'; x.fillStyle = state === 'active' || state === 'here' ? '#111' : '#fff';
    x.fillText(label.length > 13 ? `${label.slice(0, 12)}…` : label, 70, 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  function setMarkers(ms: Marker[]) {
    const keep = new Set(ms.map((x) => x.id));
    for (const [id, p] of pins) if (!keep.has(id)) { scene.remove(p.g); p.tex.dispose(); (p.sprite.material as THREE.Material).dispose(); pins.delete(id); }
    for (const mk of ms) {
      const key = `${mk.emoji}|${mk.label}|${mk.state}`;
      let p = pins.get(mk.id);
      if (!p) {
        const g = new THREE.Group();
        const ring = new THREE.Mesh(geo(new THREE.RingGeometry(3, 4, 24)), new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.8, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12; g.add(ring);
        const tex = labelTex(mk.emoji, mk.label, mk.state);
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
        sprite.scale.set(16, 6, 1); sprite.position.y = 14; sprite.renderOrder = 10; sprite.userData.id = mk.id; g.add(sprite);
        scene.add(g);
        p = { g, ring, sprite, tex, key };
        pins.set(mk.id, p);
      } else if (p.key !== key) {
        p.tex.dispose(); p.tex = labelTex(mk.emoji, mk.label, mk.state); (p.sprite.material as THREE.SpriteMaterial).map = p.tex; (p.sprite.material as THREE.SpriteMaterial).needsUpdate = true; p.key = key;
      }
      p.g.position.set(mk.x, 0, mk.z);
      (p.ring.material as THREE.MeshBasicMaterial).color.set(mk.state === 'active' ? '#facc15' : mk.state === 'here' ? '#38bdf8' : mk.state === 'done' ? '#6b7280' : '#e5e7eb');
      p.g.userData.state = mk.state;
    }
  }

  // actors: the officer and the people on the streets (vehicles join in round 4)
  const actorHooks = makeActors(scene, { low, high, mat, geo, blood: o.blood !== false });

  // the camera: looks down at a point from behind, at an angle
  const target = new THREE.Vector3(m.hq.x, 0, m.hq.z);
  let dist = 120, yawA = 0;
  const pitch = 0.95;
  function placeCamera() {
    camera.position.set(target.x + Math.sin(yawA) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, target.z + Math.cos(yawA) * Math.cos(pitch) * dist);
    camera.lookAt(target);
    sun.position.set(target.x - 160, 260, target.z + 120); sun.target.position.copy(target);
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const toNdc = (cx: number, cy: number) => { const r = canvas.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); };
  let clock = 0;
  function resize() {
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize(); placeCamera();
  return {
    setMarkers,
    setActors: (as) => actorHooks.set(as),
    look(x, z, d) { target.set(x, 0, z); if (d) dist = d; placeCamera(); },
    zoomBy(f) { dist = Math.min(340, Math.max(25, dist * f)); placeCamera(); },
    panBy(dx, dy) {
      const k = dist / 300;
      const rx = Math.cos(yawA), rz = -Math.sin(yawA);
      target.x = Math.min(S, Math.max(0, target.x - (dx * rx + dy * Math.sin(yawA)) * k));
      target.z = Math.min(S, Math.max(0, target.z - (dx * rz + dy * Math.cos(yawA)) * k));
      placeCamera();
    },
    yaw: () => yawA,
    pick(cx, cy) {
      toNdc(cx, cy); ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects([...pins.values()].map((p) => p.sprite), false);
      return hits.length ? (hits[0].object.userData.id as string) : null;
    },
    ground(cx, cy) {
      toNdc(cx, cy); ray.setFromCamera(ndc, camera);
      const p = new THREE.Vector3();
      return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? { x: p.x, z: p.z } : null;
    },
    render(dt) {
      clock += dt;
      for (const p of pins.values()) {
        const pulse = p.g.userData.state === 'active' ? 1 + Math.sin(clock * 4) * 0.12 : 1;
        p.ring.scale.setScalar(pulse);
      }
      actorHooks.tick(dt);
      renderer.render(scene, camera);
    },
    resize,
    setBlood: (on) => actorHooks.blood(on),
    dispose() {
      for (const p of pins.values()) { p.tex.dispose(); (p.sprite.material as THREE.Material).dispose(); }
      for (const d of disposables) d.dispose();
      wallMesh.dispose(); roofMesh.dispose();
      renderer.dispose();
    },
  };
}

// ---------------------------------------------------------------- people

const SKINS = ['#8d5524', '#a0662c', '#c68642', '#7a4a1f', '#b07040', '#9a5b2e'];
const CLOTHES = ['#b91c1c', '#1d4ed8', '#047857', '#a21caf', '#ca8a04', '#0e7490', '#9a3412', '#f8fafc', '#4b5563', '#be185d', '#65a30d', '#7c3aed'];
const LEGS = ['#1f2937', '#374151', '#78350f', '#1e3a8a', '#f5f5f4', '#44403c'];

/** The officer's outfit colour (unlocked outfits, chosen in settings). */
let OUTFIT = '#1e293b';
export function setOutfitColour(c: string) { OUTFIT = c; }

export interface Figure { g: THREE.Group; body: THREE.Group; legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group; kind: Actor['kind'] }
export type MatFn = (c: string, extra?: THREE.MeshLambertMaterialParameters) => THREE.MeshLambertMaterial;
export type GeoFn = <G extends THREE.BufferGeometry>(g: G) => G;

/** A low-poly person: legs that swing, a body, a head, arms; the officer wears a dark jacket with a made-up Crime Branch patch. */
export function figure(kind: Actor['kind'], tint: number, low: boolean, mat: MatFn, geo: GeoFn): Figure {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const seg = low ? 5 : 7;
  const officer = kind === 'officer';
  const skin = SKINS[tint % SKINS.length];
  const top = officer ? OUTFIT : kind === 'foe' ? '#3f3f46' : CLOTHES[tint % CLOTHES.length];
  const legsC = officer ? '#a68a4a' : LEGS[(tint >> 1) % LEGS.length];
  const leg = (side: number) => {
    const p = new THREE.Group(); p.position.set(side * 0.13, 0.9, 0);
    const l = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.1, 0.09, 0.9, seg)), mat(legsC)); l.position.y = -0.45; p.add(l);
    body.add(p); return p;
  };
  const legL = leg(-1), legR = leg(1);
  const torso = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.22, 0.25, 0.72, seg)), mat(top)); torso.position.y = 1.26; body.add(torso);
  const head = new THREE.Mesh(geo(new THREE.IcosahedronGeometry(0.19, low ? 0 : 1)), mat(skin)); head.position.y = 1.83; body.add(head);
  const hair = new THREE.Mesh(geo(new THREE.SphereGeometry(0.2, seg, 4, 0, Math.PI * 2, 0, Math.PI / 2)), mat(tint % 5 === 4 ? '#9ca3af' : '#111827')); hair.position.y = 1.86; body.add(hair);
  if (officer) {
    const patch = new THREE.Mesh(geo(new THREE.BoxGeometry(0.12, 0.08, 0.02)), mat('#facc15')); patch.position.set(0.1, 1.42, 0.24); body.add(patch);
    const belt = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.255, 0.255, 0.07, seg)), mat('#3f2a14')); belt.position.y = 0.92; body.add(belt);
  }
  const arm = (side: number) => {
    const p = new THREE.Group(); p.position.set(side * 0.3, 1.55, 0);
    const a = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.065, 0.06, 0.66, 5)), mat(officer ? OUTFIT : skin)); a.position.y = -0.31; p.add(a);
    body.add(p); return p;
  };
  const armL = arm(-1), armR = arm(1);
  if (kind === 'suspect' || kind === 'foe') {
    const ring = new THREE.Mesh(geo(new THREE.RingGeometry(0.55, 0.7, 18)), new THREE.MeshBasicMaterial({ color: kind === 'foe' ? '#ef4444' : '#f59e0b', transparent: true, opacity: 0.7, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
  }
  return { g, body, legL, legR, armL, armR, kind };
}

const CAR_COLS = ['#dc2626', '#f8fafc', '#1f2937', '#2563eb', '#9ca3af', '#ca8a04', '#065f46', '#7c2d12'];

/** Low-poly vehicles: a bike with its rider, the green-and-yellow auto, a car. The Crime Branch's own are dark blue with a yellow stripe. */
export function vehicle(kind: 'bike' | 'auto' | 'car', tint: number, police: boolean, low: boolean, mat: MatFn, geo: GeoFn): Figure {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const seg = low ? 6 : 10;
  const wheel = (x: number, z: number, r: number) => { const w = new THREE.Mesh(geo(new THREE.CylinderGeometry(r, r, 0.22, seg)), mat('#111827')); w.rotation.z = Math.PI / 2; w.position.set(x, r, z); body.add(w); };
  if (kind === 'bike') {
    wheel(0, 0.75, 0.33); wheel(0, -0.75, 0.33);
    const frame = new THREE.Mesh(geo(new THREE.BoxGeometry(0.28, 0.35, 1.4)), mat(police ? '#1e3a8a' : CAR_COLS[tint % CAR_COLS.length])); frame.position.y = 0.6; body.add(frame);
    const seat = new THREE.Mesh(geo(new THREE.BoxGeometry(0.3, 0.1, 0.55)), mat('#111827')); seat.position.set(0, 0.82, -0.2); body.add(seat);
    const bar = new THREE.Mesh(geo(new THREE.BoxGeometry(0.7, 0.06, 0.06)), mat('#6b7280')); bar.position.set(0, 1.0, 0.55); body.add(bar);
  } else if (kind === 'auto') {
    wheel(0, 0.95, 0.28); wheel(0.6, -0.65, 0.28); wheel(-0.6, -0.65, 0.28);
    const base = new THREE.Mesh(geo(new THREE.BoxGeometry(1.4, 0.7, 2.4)), mat('#16a34a')); base.position.y = 0.65; body.add(base);
    const hood = new THREE.Mesh(geo(new THREE.BoxGeometry(1.45, 0.12, 2.0)), mat('#facc15')); hood.position.set(0, 1.85, -0.15); body.add(hood);
    const back = new THREE.Mesh(geo(new THREE.BoxGeometry(1.4, 0.95, 0.12)), mat('#111827')); back.position.set(0, 1.35, -1.1); body.add(back);
    for (const sx of [-0.68, 0.68]) { const post = new THREE.Mesh(geo(new THREE.BoxGeometry(0.06, 0.9, 0.06)), mat('#111827')); post.position.set(sx, 1.4, 0.8); body.add(post); }
  } else {
    wheel(0.85, 1.2, 0.34); wheel(-0.85, 1.2, 0.34); wheel(0.85, -1.2, 0.34); wheel(-0.85, -1.2, 0.34);
    const c = police ? '#1e3a8a' : CAR_COLS[tint % CAR_COLS.length];
    const base = new THREE.Mesh(geo(new THREE.BoxGeometry(1.8, 0.6, 3.9)), mat(c)); base.position.y = 0.65; body.add(base);
    const cab = new THREE.Mesh(geo(new THREE.BoxGeometry(1.6, 0.55, 2.0)), mat(c)); cab.position.set(0, 1.2, -0.2); body.add(cab);
    const glass = new THREE.Mesh(geo(new THREE.BoxGeometry(1.62, 0.4, 1.7)), mat('#1f2937')); glass.position.set(0, 1.22, -0.2); body.add(glass);
    if (police) { const stripe = new THREE.Mesh(geo(new THREE.BoxGeometry(1.82, 0.12, 3.92)), mat('#facc15')); stripe.position.y = 0.72; body.add(stripe); }
  }
  const dummy = new THREE.Group();
  return { g, body, legL: dummy, legR: dummy, armL: dummy, armR: dummy, kind };
}

function makeActors(scene: THREE.Scene, o: { low: boolean; high: boolean; mat: MatFn; geo: GeoFn; blood: boolean }) {
  const figs = new Map<string, Figure>();
  let list: Actor[] = [];
  let blood = o.blood;
  return {
    set(as: Actor[]) {
      list = as;
      const keep = new Set(as.map((a) => a.id));
      for (const [id, f] of figs) if (!keep.has(id)) { scene.remove(f.g); figs.delete(id); }
      for (const a of as) {
        let f = figs.get(a.id);
        if (!f || f.kind !== a.kind) {
          if (f) scene.remove(f.g);
          const lab = a.label ?? '';
          f = a.kind === 'bike' || a.kind === 'auto' || a.kind === 'car' ? vehicle(a.kind, a.tint ?? 0, lab.includes('police'), o.low, o.mat, o.geo) : figure(a.kind, a.tint ?? 0, o.low, o.mat, o.geo);
          if (lab.includes('rider')) { const rider = figure(lab.includes('me') ? 'officer' : 'person', (a.tint ?? 0) + 3, o.low, o.mat, o.geo); rider.g.position.set(0, 0.35, -0.15); rider.legL.rotation.x = -1.2; rider.legR.rotation.x = -1.2; rider.armL.rotation.x = -1.1; rider.armR.rotation.x = -1.1; f.body.add(rider.g); }
          f.g.traverse((x) => { if ((x as THREE.Mesh).isMesh) (x as THREE.Mesh).castShadow = o.high; });
          scene.add(f.g); figs.set(a.id, f);
        }
        f.g.position.set(a.x, 0, a.z);
        f.g.rotation.y = a.rot;
        const sw = Math.sin(a.anim ?? 0) * Math.min(1, (a.anim ?? 0) ? 0.7 : 0);
        f.legL.rotation.x = sw; f.legR.rotation.x = -sw;
        f.armL.rotation.x = -sw * 0.8; f.armR.rotation.x = sw * 0.8;
        f.body.rotation.x = a.down ? -Math.PI / 2 + 0.1 : 0;
        f.body.position.y = a.down ? 0.25 : 0;
      }
    },
    tick(_dt: number) { void list; void blood; },
    blood(on: boolean) { blood = on; },
  };
}
