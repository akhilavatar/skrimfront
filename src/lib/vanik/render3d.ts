/**
 * Vanik in 2.5D (Three.js / WebGL): the region map seen from above at a
 * tilt, with towns, roads, workshops and bullock carts that roll along the
 * roads when goods are sold. It only DRAWS and turns taps into towns: every
 * rule is in sim.ts. Downloaded only when the game opens.
 */
import * as THREE from 'three';
import type { ScenarioDef, State, Trip } from './sim';
import { regionOf } from './regions';

export interface DrawOptions { selected: number | null; reach: Set<number> }
export interface Renderer {
  /** draws one frame; dt = seconds since the last frame */
  draw(s: State, o: DrawOptions, dt: number): void;
  /** the town under a point of the canvas (CSS pixels from its top-left), or -1 */
  pick(x: number, y: number): number;
  /** where each town is on the canvas now (CSS pixels), for name labels */
  labels(): { id: number; x: number; y: number }[];
  /** starts a cart (or boat) rolling along a sale's path */
  send(trip: Trip): void;
  /** true while carts are still on the road */
  busy(): boolean;
  resize(): void;
  dispose(): void;
}
export interface RenderOptions { quality: 'low' | 'medium' | 'high'; /** your flag colour */ flag?: string }

/** You are saffron; rivals are blue, green and purple. */
export const OWNER_COLOURS = ['#f97316', '#2563eb', '#16a34a', '#a21caf'];
export const GOOD_COLOURS: Record<string, string> = {
  kapas: '#f8fafc', jowar: '#eab308', handloom: '#4338ca', oil: '#d97706',
  cashew: '#fbbf24', fish: '#94a3b8', salt: '#ffffff', kokum: '#9d174d',
  sugarcane: '#84cc16', wheat: '#facc15', carpet: '#b91c1c', brass: '#ca8a04',
  pepper: '#1f2937', coconut: '#a16207', coir: '#92400e', cardamom: '#65a30d',
  wool: '#e7e5e4', bajra: '#a8a29e', blockprint: '#2563eb',
  jute: '#d6d3d1', rice: '#fefce8', terracotta: '#c2410c',
  tea: '#15803d', ginger: '#fcd34d', silk: '#db2777', bamboo: '#4d7c0f',
  apples: '#dc2626', herbs: '#22c55e', timber: '#78350f',
  bronze: '#b45309', lac: '#7c2d12', forest: '#16a34a', iron: '#475569', coal: '#111827',
};

const lambert = (c: string) => new THREE.MeshLambertMaterial({ color: c });

/** The slot spots around a town where workshops stand. */
const SLOT_SPOT: [number, number][] = [[-0.55, 0.35], [0.55, 0.35], [0, -0.6]];

export function create3D(canvas: HTMLCanvasElement, def: ScenarioDef, opts: RenderOptions): Renderer {
  const low = opts.quality === 'low';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : opts.quality === 'medium' ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const look = regionOf(def.region);
  scene.background = new THREE.Color(look.sky);

  const xs = def.towns.map((t) => t.x), ys = def.towns.map((t) => t.y);
  const minX = Math.min(...xs) - 1.5, maxX = Math.max(...xs) + 1.5, minY = Math.min(...ys) - 1.5, maxY = Math.max(...ys) + 1.5;
  const W = maxX - minX, H = maxY - minY;
  const centre = new THREE.Vector3((minX + maxX) / 2, 0, (minY + maxY) / 2);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  camera.position.set(centre.x + 10, 13, centre.z + 12);
  camera.lookAt(centre);

  const hemi = new THREE.HemisphereLight('#fffbeb', '#57412b', 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff7e0', 1.15); sun.position.set(centre.x - 6, 14, centre.z + 6); sun.target.position.copy(centre); scene.add(sun); scene.add(sun.target);
  if (opts.quality === 'high') {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    const c = sun.shadow.camera; c.left = -W; c.right = W; c.top = H; c.bottom = -H; c.near = 1; c.far = 60;
  }

  // black-soil plateau with a lighter rim and a few fields
  const ground = new THREE.Mesh(new THREE.BoxGeometry(W + 2, 0.5, H + 2), lambert(look.ground));
  ground.position.set(centre.x, -0.3, centre.z); ground.receiveShadow = true; scene.add(ground);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(W + 3, 0.3, H + 3), lambert(look.rim));
  rim.position.set(centre.x, -0.5, centre.z); scene.add(rim);
  const fieldMats = ['#65a30d', '#ca8a04', '#78716c', '#4d7c0f'].map(lambert);
  for (let i = 0; i < (low ? 10 : 26); i++) {
    const fx = minX + ((i * 37) % 97) / 97 * W, fz = minY + ((i * 61) % 89) / 89 * H;
    if (def.towns.some((t) => Math.hypot(t.x - fx, t.y - fz) < 1.1)) continue;
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.9 + (i % 3) * 0.3, 0.04, 0.6 + (i % 2) * 0.3), fieldMats[i % 4]);
    f.position.set(fx, -0.03, fz); f.rotation.y = (i % 5) * 0.3; f.receiveShadow = true; scene.add(f);
  }
  // trees
  const trunk = lambert('#78350f'), leaf = lambert('#3f6212');
  for (let i = 0; i < (low ? 8 : 20); i++) {
    const fx = minX + ((i * 53) % 101) / 101 * W, fz = minY + ((i * 29) % 83) / 83 * H;
    if (def.towns.some((t) => Math.hypot(t.x - fx, t.y - fz) < 1)) continue;
    const g = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.35, 5), trunk); tr.position.y = 0.17; g.add(tr);
    const cr = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), leaf); cr.position.y = 0.45; cr.castShadow = true; g.add(cr);
    g.position.set(fx, 0, fz); scene.add(g);
  }

  // links: a thin pale track when nobody has built it, coloured planks per owner once built
  const linkGroups = new Map<number, THREE.Group>();
  const trackMat = new THREE.MeshLambertMaterial({ color: '#d6d3d1', transparent: true, opacity: 0.55 });
  const waterMat = new THREE.MeshLambertMaterial({ color: '#38bdf8', transparent: true, opacity: 0.8 });
  const ownerMats = [opts.flag ?? OWNER_COLOURS[0], ...OWNER_COLOURS.slice(1)].map(lambert);
  const at = (id: number) => { const t = def.towns.find((x) => x.id === id)!; return new THREE.Vector3(t.x, 0, t.y); };
  for (const l of def.links) {
    const a = at(l.a), b = at(l.b);
    const len = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
    const g = new THREE.Group(); g.position.copy(mid); g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
    if (l.kind === 'boat') {
      const river = new THREE.Mesh(new THREE.BoxGeometry(len + 0.6, 0.03, 0.5), waterMat); river.position.y = 0.0; g.add(river);
    }
    const track = new THREE.Mesh(new THREE.BoxGeometry(len - 0.9, 0.02, 0.08), trackMat); track.position.y = 0.03; g.add(track);
    scene.add(g); linkGroups.set(l.id, g);
  }
  const builtShown = new Map<string, THREE.Mesh>();

  // towns: a cluster of houses with tiled roofs, and a haat flag where the market buys goods
  const wallMat = lambert('#fef3c7'), roofMat = lambert('#b45309'), flagMat = lambert('#dc2626'), poleMat = lambert('#44403c');
  const ringMat = new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.85 });
  const reachMat = new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.35 });
  const townGroups = new Map<number, THREE.Group>();
  const rings = new Map<number, THREE.Mesh>();
  const reachRings = new Map<number, THREE.Mesh>();
  for (const t of def.towns) {
    const g = new THREE.Group(); g.position.set(t.x, 0, t.y);
    const n = 3 + (t.id % 2);
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2 + t.id;
      const h = new THREE.Group();
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.24), wallMat); wall.position.y = 0.11; wall.castShadow = true; h.add(wall);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 4), roofMat); roof.position.y = 0.3; roof.rotation.y = Math.PI / 4; h.add(roof);
      h.position.set(Math.cos(ang) * 0.22, 0, Math.sin(ang) * 0.22); h.rotation.y = ang;
      g.add(h);
    }
    if (Object.keys(t.wants).length) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 4), poleMat); pole.position.set(0, 0.3, 0); g.add(pole);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.01), flagMat); flag.position.set(0.1, 0.52, 0); g.add(flag);
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.82, 28), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; ring.visible = false; g.add(ring);
    const rr = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), reachMat); rr.rotation.x = -Math.PI / 2; rr.position.y = 0.01; rr.visible = false; g.add(rr);
    scene.add(g); townGroups.set(t.id, g); rings.set(t.id, ring); reachRings.set(t.id, rr);
  }

  // workshops, made when they first appear
  const shops = new Map<number, THREE.Group>();
  function shopFor(id: number, owner: number, town: number, slot: number, good: string): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), ownerMats[owner % 4]); base.position.y = 0.1; base.castShadow = true; g.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.34), lambert('#57534e')); top.position.y = 0.23; g.add(top);
    const bale = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), lambert(GOOD_COLOURS[good] ?? '#fff')); bale.position.set(0.18, 0.08, 0.18); bale.name = 'bale'; g.add(bale);
    const tp = at(town); const [dx, dz] = SLOT_SPOT[slot % SLOT_SPOT.length];
    g.position.set(tp.x + dx, 0, tp.z + dz);
    scene.add(g); shops.set(id, g);
    return g;
  }

  // Age 2 and 3 buildings
  const railMat = lambert('#44403c'), sleeperMat = lambert('#a8a29e'), panelMat = lambert('#1d4ed8'), storeMat = lambert('#92400e');
  const extras = new Set<string>();
  function addExtra(key: string, build: () => THREE.Object3D) { if (extras.has(key)) return; extras.add(key); scene.add(build()); }

  // carts on the road
  interface Cart { g: THREE.Group; pts: THREE.Vector3[]; t: number; speed: number }
  const carts: Cart[] = [];
  const bullMat = lambert('#e7e5e4'), wheelMat = lambert('#292524');
  function makeCart(owner: number, good: string, boat: boolean): THREE.Group {
    const g = new THREE.Group();
    if (boat) {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.16), lambert('#92400e')); hull.position.y = 0.05; g.add(hull);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.26, 0.18), lambert('#fef9c3')); sail.position.y = 0.22; g.add(sail);
    } else {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.16), ownerMats[owner % 4]); bed.position.set(-0.08, 0.1, 0); g.add(bed);
      for (const z of [-0.09, 0.09]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 8), wheelMat); w.rotation.x = Math.PI / 2; w.position.set(-0.08, 0.06, z); g.add(w); }
      const ox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.08), bullMat); ox.position.set(0.14, 0.09, 0); g.add(ox);
    }
    const load = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), lambert(GOOD_COLOURS[good] ?? '#fff')); load.position.set(-0.08, 0.17, 0); g.add(load);
    return g;
  }

  // rain for the monsoon seasons
  const rainN = low ? 120 : 360;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(rainN * 3);
  for (let i = 0; i < rainN; i++) { rainPos[i * 3] = minX + Math.random() * W; rainPos[i * 3 + 1] = Math.random() * 6; rainPos[i * 3 + 2] = minY + Math.random() * H; }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: '#bae6fd', size: low ? 0.06 : 0.04, transparent: true, opacity: 0.7 }));
  rain.visible = false; scene.add(rain);
  const skyFor = { good: '#bfdbfe', late: '#fde68a', heavy: '#94a3b8', dry: '#fcd34d' } as const;

  let t = 0;
  function resize() {
    const w = canvas.clientWidth || 360, h = canvas.clientHeight || 360;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    // fit the whole plateau: the tilted view makes it look about 0.8 as deep as it is
    const half = Math.max(H * 0.5, (W * 0.62) / aspect);
    camera.left = -half * aspect; camera.right = half * aspect; camera.top = half; camera.bottom = -half;
    camera.updateProjectionMatrix();
  }
  resize();

  function screenOf(v: THREE.Vector3) {
    const p = v.clone().project(camera);
    return { x: (p.x + 1) / 2 * (canvas.clientWidth || 360), y: (1 - p.y) / 2 * (canvas.clientHeight || 360) };
  }

  return {
    draw(s, o, dt) {
      t += dt;
      // the season's sky, rain and rivers
      (scene.background as THREE.Color).lerp(new THREE.Color(skyFor[s.card.monsoon]), Math.min(1, dt * 2));
      const raining = s.card.monsoon === 'heavy' || s.card.monsoon === 'good';
      rain.visible = raining;
      if (raining) {
        const fall = s.card.monsoon === 'heavy' ? 7 : 3.5;
        for (let i = 0; i < rainN; i++) { let y = rainPos[i * 3 + 1] - dt * fall; if (y < 0) y += 6; rainPos[i * 3 + 1] = y; }
        rainGeo.attributes.position.needsUpdate = true;
      }
      waterMat.color.set(s.card.monsoon === 'heavy' ? '#78716c' : '#38bdf8');
      for (const [id, ring] of rings) { ring.visible = o.selected === id; ring.scale.setScalar(1 + Math.sin(t * 4) * 0.05); }
      for (const [id, rr] of reachRings) rr.visible = o.reach.has(id);
      // built roads, one plank per owner side by side
      for (const p of s.players) {
        p.routes.forEach((lid) => {
          const key = `${p.id}:${lid}`;
          if (builtShown.has(key)) return;
          const l = def.links.find((x) => x.id === lid)!;
          const g = linkGroups.get(lid)!;
          const len = at(l.a).distanceTo(at(l.b));
          const m = new THREE.Mesh(new THREE.BoxGeometry(len - 0.9, 0.05, 0.09), ownerMats[p.id % 4]);
          m.position.set(0, 0.05, -0.15 + p.id * 0.1);
          g.add(m); builtShown.set(key, m);
        });
      }
      // railways, solar parks and warehouses
      for (const p of s.players) {
        for (const lid of p.rails) addExtra(`rail:${p.id}:${lid}`, () => {
          const l = def.links.find((x) => x.id === lid)!;
          const a = at(l.a), b = at(l.b), len = a.distanceTo(b);
          const g = new THREE.Group(); g.position.copy(a.clone().add(b).multiplyScalar(0.5)); g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
          const off = -0.15 + p.id * 0.1;
          const rail = new THREE.Mesh(new THREE.BoxGeometry(len - 0.9, 0.06, 0.05), railMat); rail.position.set(0, 0.08, off); g.add(rail);
          for (let k = 0; k < Math.floor(len * 4); k++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.14), sleeperMat); sl.position.set(-len / 2 + 0.5 + k * 0.25, 0.06, off); g.add(sl); }
          return g;
        });
        for (const tid of p.warehouses) addExtra(`store:${p.id}:${tid}`, () => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.22), storeMat); const tp = at(tid); m.position.set(tp.x - 0.75, 0.12, tp.z - 0.2 + p.id * 0.15); m.castShadow = true; return m;
        });
      }
      for (const [tid] of Object.entries(s.solar)) addExtra(`solar:${tid}`, () => {
        const g = new THREE.Group(); const tp = at(Number(tid));
        for (let k = 0; k < 3; k++) { const pnl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.14), panelMat); pnl.position.set(k * 0.24, 0.12, 0); pnl.rotation.x = -0.5; g.add(pnl); }
        g.position.set(tp.x + 0.5, 0, tp.z - 0.75); return g;
      });
      // workshops and their waiting goods
      const slotCount = new Map<number, number>();
      for (const w of s.workshops) {
        const slot = slotCount.get(w.town) ?? 0; slotCount.set(w.town, slot + 1);
        const g = shops.get(w.id) ?? shopFor(w.id, w.owner, w.town, slot, w.good);
        if (w.mill && !g.getObjectByName('chimney')) {
          const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.45, 6), lambert('#7f1d1d')); ch.name = 'chimney'; ch.position.set(-0.1, 0.42, -0.08); g.add(ch);
          g.scale.setScalar(1.3);
        }
        const bale = g.getObjectByName('bale');
        if (bale) bale.scale.setScalar(0.4 + Math.min(1, w.stock / 4));
      }
      // carts
      for (let i = carts.length - 1; i >= 0; i--) {
        const c = carts[i];
        c.t += dt * c.speed;
        const seg = Math.min(c.pts.length - 2, Math.floor(c.t));
        if (c.t >= c.pts.length - 1) { scene.remove(c.g); carts.splice(i, 1); continue; }
        const a = c.pts[seg], b = c.pts[seg + 1], f = c.t - seg;
        c.g.position.lerpVectors(a, b, f);
        c.g.position.y = Math.abs(Math.sin(c.t * 18)) * 0.015;
        c.g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      }
      renderer.render(scene, camera);
    },
    pick(x, y) {
      let best = -1, bestD = 34;
      for (const tw of def.towns) {
        const p = screenOf(new THREE.Vector3(tw.x, 0.2, tw.y));
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { best = tw.id; bestD = d; }
      }
      return best;
    },
    labels() { return def.towns.map((tw) => ({ id: tw.id, ...screenOf(new THREE.Vector3(tw.x, 0, tw.y + 0.75)) })); },
    send(trip) {
      if (trip.path.length < 2) return;
      const pts = trip.path.map(at);
      const boat = trip.path.some((tid, i) => i > 0 && def.links.some((l) => l.kind === 'boat' && ((l.a === tid && l.b === trip.path[i - 1]) || (l.b === tid && l.a === trip.path[i - 1]))));
      const g = makeCart(trip.who, trip.good, boat);
      g.position.copy(pts[0]); scene.add(g);
      carts.push({ g, pts, t: 0, speed: 1.4 });
    },
    busy() { return carts.length > 0; },
    resize,
    dispose() {
      renderer.dispose();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    },
  };
}
