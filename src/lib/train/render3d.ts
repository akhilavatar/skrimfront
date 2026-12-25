/**
 * Local Train Rush in 3D (Three.js / WebGL): the platform and one coach,
 * seen from the platform side and a little above. The coach's near wall is
 * cut away at waist height so you can see the people inside. Downloaded only
 * when the game opens. It only DRAWS: every rule is in sim.ts.
 *
 * Rule points (x along the platform, y across it, y < 0 inside the coach)
 * become world points (x, up, y).
 */
import * as THREE from 'three';
import { Jiggle } from '../soft/spring';
import { COACH_DEPTH, DOOR_HW, HALF_LEN, PLATFORM_DEPTH, SEAT_Y, thingAt, WINDOW_X, type Body, type StationDef, type TrainState } from './sim';
import { lineLook } from './lines';

const lambert = (c: string) => new THREE.MeshLambertMaterial({ color: c });
export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; outfit?: { top: string; bottom: string; extra?: string } }
export interface Renderer { render(st: TrainState, t: number): void; resize(): void; dispose(): void }

const SHIRTS = ['#0ea5e9', '#f97316', '#22c55e', '#a855f7', '#ef4444', '#eab308', '#14b8a6', '#ec4899', '#64748b', '#84cc16'];

function personMesh(b: Body, i: number, look: RenderOptions['outfit'], seg: number, bag?: string): THREE.Group {
  const g = new THREE.Group();
  const h = b.kind === 'elder' ? 1.55 : 1.65;
  const top = b.kind === 'you' ? look?.top ?? '#facc15' : b.kind === 'alighter' ? '#94a3b8' : b.kind === 'inside' ? '#64748b' : SHIRTS[i % SHIRTS.length];
  const bottom = b.kind === 'you' ? look?.bottom ?? '#1e3a8a' : '#334155';
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.55, b.r * 0.6, h * 0.45, seg), lambert(bottom));
  legs.position.y = h * 0.225; g.add(legs);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(b.r * 0.85, h * 0.25, 4, seg), lambert(top));
  body.position.y = h * 0.62; body.name = 'body'; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, seg, 8), lambert('#c68642'));
  head.position.y = h * 0.93; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.125, seg, 8, 0, Math.PI * 2, 0, Math.PI / 2), lambert(b.kind === 'elder' ? '#e5e7eb' : '#111827'));
  hair.position.y = h * 0.94; g.add(hair);
  if (b.kind === 'elder') { const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 5), lambert('#78350f')); stick.position.set(b.r + 0.05, 0.45, 0); g.add(stick); }
  if (b.kind === 'parent') { const kid = new THREE.Mesh(new THREE.SphereGeometry(0.13, seg, 8), lambert('#f472b6')); kid.position.set(b.r * 0.7, 0.75, 0.12); g.add(kid); }
  if (b.bag) { const bag = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.14), lambert('#1e293b')); bag.position.set(0, h * 0.6, -b.r - 0.05); g.add(bag); }
  if (b.kind === 'load') { const sack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.4), lambert('#a16207')); sack.position.y = h + 0.12; g.add(sack); }
  if (b.kind === 'you' && bag === 'backpack') { const bp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.16), lambert('#b91c1c')); bp.position.set(0, h * 0.62, -b.r - 0.06); g.add(bp); }
  if (b.kind === 'you' && bag === 'guitar') { const gt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.1), lambert('#78350f')); gt.position.set(0, h * 0.55, -b.r - 0.06); gt.rotation.z = 0.35; g.add(gt); }
  if (b.kind === 'you' && bag === 'pot') { const pt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.28, seg), lambert('#a1a1aa')); pt.position.set(0, h * 0.5, b.r + 0.15); g.add(pt); }
  if (b.kind === 'you') {
    const ring = new THREE.Mesh(new THREE.RingGeometry(b.r + 0.05, b.r + 0.12, 24), new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);
    if (look?.extra) { const sash = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, b.r * 1.9), lambert(look.extra)); sash.position.y = h * 0.64; sash.rotation.x = 0.5; g.add(sash); }
  }
  return g;
}

export function create3D(canvas: HTMLCanvasElement, s: StationDef, opts: RenderOptions): Renderer {
  const look = lineLook(s.line);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: opts.quality !== 'low', preserveDrawingBuffer: !!opts.size });
  renderer.setPixelRatio(Math.min(opts.quality === 'high' ? 2 : opts.quality === 'low' ? 1 : 1.25, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(look.sky);
  scene.add(new THREE.HemisphereLight('#ffffff', '#57534e', 1.1));
  const sun = new THREE.DirectionalLight('#fff7ed', 1); sun.position.set(-4, 12, 8); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 200);
  const seg = opts.quality === 'low' ? 6 : 12;

  // the platform with its yellow line, and the coach with a cut-away near wall
  const platform = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN * 2 + 4, 0.4, PLATFORM_DEPTH + 1), lambert(look.platform));
  platform.position.set(0, -0.2, (PLATFORM_DEPTH + 1) / 2); scene.add(platform);
  // a steep hill platform leans a little downhill
  if (s.slope) platform.rotation.z = -s.slope * 0.4;
  const yellow = new THREE.Mesh(new THREE.PlaneGeometry(HALF_LEN * 2 + 4, 0.12), lambert('#facc15'));
  yellow.rotation.x = -Math.PI / 2; yellow.position.set(0, 0.01, 0.75); scene.add(yellow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF_LEN * 2 + 2, COACH_DEPTH), lambert('#57534e'));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.01, -COACH_DEPTH / 2); scene.add(floor);
  const farWall = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN * 2 + 2, 2.6, 0.1), lambert(look.coach));
  farWall.position.set(0, 1.3, -COACH_DEPTH); scene.add(farWall);
  const wallH = 0.9;
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN + 1 - DOOR_HW, wallH, 0.08), lambert(look.coach));
  wallL.position.set(-(HALF_LEN + 1 + DOOR_HW) / 2, wallH / 2, 0); scene.add(wallL);
  const wallR = wallL.clone(); wallR.position.x = -wallL.position.x; scene.add(wallR);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN * 2 + 2, 0.12, 0.1), lambert(look.stripe));
  stripe.position.set(0, 2.4, 0); scene.add(stripe);
  // posts by the door, and the two door leaves that slide shut
  for (const px of [-DOOR_HW - 0.04, DOOR_HW + 0.04]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 0.12), lambert('#d4d4d8')); p.position.set(px, 1.2, 0); scene.add(p); }
  const leafGeo = new THREE.BoxGeometry(DOOR_HW, 2.3, 0.05);
  const leafL = new THREE.Mesh(leafGeo, lambert(look.door)), leafR = new THREE.Mesh(leafGeo, lambert(look.door));
  leafL.position.set(-DOOR_HW / 2, 1.15, 0.03); leafR.position.set(DOOR_HW / 2, 1.15, 0.03);
  scene.add(leafL, leafR);
  // overhead handles inside
  for (let x = -HALF_LEN; x <= HALF_LEN; x += opts.quality === 'low' ? 1.2 : 0.6) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 8), lambert('#e5e7eb'));
    h.position.set(x, 1.95, -0.9); scene.add(h);
  }

  // the seats along the far side, the window spots, and the platform's pillar, tea stall or puddle
  const bench = new THREE.Mesh(new THREE.BoxGeometry(HALF_LEN * 2, 0.45, 0.45), lambert('#7c2d12'));
  bench.position.set(0, 0.22, SEAT_Y - 0.3); scene.add(bench);
  for (const wx of [-WINDOW_X - 0.6, WINDOW_X + 0.6]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.04), new THREE.MeshLambertMaterial({ color: '#bae6fd', transparent: true, opacity: 0.7 }));
    win.position.set(wx, 1.6, -COACH_DEPTH + 0.06); scene.add(win);
  }
  const goats: { o: NonNullable<StationDef['obstacles']>[number]; g: THREE.Group }[] = [];
  for (const o of s.obstacles ?? []) {
    if (o.kind === 'goat') {
      // a little white goat that wanders up and down the platform
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.35, 4, 8), lambert('#f5f5f4')); body.rotation.z = Math.PI / 2; body.position.y = 0.45; g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lambert('#e7e5e4')); head.position.set(0.32, 0.62, 0); g.add(head);
      for (const lx of [-0.15, 0.15]) for (const lz of [-0.08, 0.08]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 5), lambert('#a8a29e')); leg.position.set(lx, 0.17, lz); g.add(leg); }
      scene.add(g); goats.push({ o, g }); continue;
    }
    if (o.kind === 'puddle') { const p = new THREE.Mesh(new THREE.CircleGeometry(o.r, 20), new THREE.MeshLambertMaterial({ color: '#60a5fa', transparent: true, opacity: 0.6 })); p.rotation.x = -Math.PI / 2; p.position.set(o.x, 0.015, o.y); scene.add(p); }
    else if (o.kind === 'pillar') { const p = new THREE.Mesh(new THREE.CylinderGeometry(o.r, o.r, 3.2, 12), lambert('#d6d3d1')); p.position.set(o.x, 1.6, o.y); scene.add(p); }
    else { const p = new THREE.Mesh(new THREE.BoxGeometry(o.r * 1.8, 1, o.r * 1.6), lambert('#b45309')); p.position.set(o.x, 0.5, o.y); scene.add(p); const k = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.25, 10), lambert('#cbd5e1')); k.position.set(o.x, 1.12, o.y); scene.add(k); }
  }
  const people = s.people.map((p, i) => personMesh({ ...p, inside: false, insideAt: -1, lastPush: -99 }, i + 1, opts.outfit, seg));
  const youMesh = personMesh({ kind: 'you', x: 0, y: 0, r: 0.25, mass: 1, speed: 1.6, side: 0, wait: 0, inside: false, insideAt: -1, lastPush: -99 }, 0, opts.outfit, seg, s.youBag);
  const meshes = [youMesh, ...people];
  meshes.forEach((m) => scene.add(m));
  const jig = meshes.map((_, i) => new Jiggle(i === 0 ? 1.1 : 0.9));
  let seen = 0, lastT = 0;

  let w = 0, h = 0;
  const resize = () => {
    const nw = opts.size?.w ?? canvas.clientWidth, nh = opts.size?.h ?? canvas.clientHeight;
    if (!nw || !nh || (nw === w && nh === h)) return;
    w = nw; h = nh;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();
  const cam = { x: s.you.x * 0.5 };
  const prev = meshes.map(() => ({ x: 0, z: 0 }));

  return {
    render(st: TrainState, t: number) {
      resize();
      const dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t;
      for (; seen < st.log.length; seen++) {
        const e = st.log[seen];
        if (e.what === 'push' && e.who !== undefined) { jig[e.who].hit(0.7, Math.sign(st.bodies[e.who].x - st.bodies[0].x) || 1); jig[0].hit(0.4); }
        if (e.what === 'squeeze') jig[0].hit(-0.6);
        if (e.what === 'move') jig[0].hit(e.who === 1 ? 0.5 : -0.3, e.who === 2 ? st.moveSide : 0);
        if (e.what === 'door') jig[0].hit(1.2, 0);
        if (e.what === 'snag' && e.who !== undefined) jig[e.who].hit(0.5, -Math.sign(st.bodies[e.who].x) || 1);
        if (e.what === 'in') jig[0].hit(-0.5);
      }
      jig.forEach((j) => j.step(dt));
      const open = st.doorOpen;
      leafL.position.x = -DOOR_HW / 2 - DOOR_HW * open * 0.98;
      leafR.position.x = DOOR_HW / 2 + DOOR_HW * open * 0.98;
      st.bodies.forEach((b, i) => {
        const m = meshes[i]; if (!m) return;
        m.position.set(b.x, 0, b.y);
        // face where you're walking, and bob a little while moving
        const dx = b.x - prev[i].x, dz = b.y - prev[i].z;
        if (dx * dx + dz * dz > 1e-6) m.rotation.y = Math.atan2(dx, dz);
        const moving = dx * dx + dz * dz > 1e-5;
        m.position.y = moving ? Math.abs(Math.sin(t * 10 + i)) * 0.04 : 0;
        prev[i].x = b.x; prev[i].z = b.y;
        const [sx, sy] = jig[i].scale();
        const narrow = i === 0 ? b.r / 0.25 : 1;
        m.scale.set(sx * narrow, sy, sx * narrow);
        m.rotation.z = jig[i].lean() * 0.5;
      });
      for (const { o, g } of goats) { const [gx, gy] = thingAt(o, st.f); g.rotation.y = gx > g.position.x ? 0 : Math.PI; g.position.set(gx, 0, gy); }
      const you = st.bodies[0];
      cam.x += (you.x * 0.5 - cam.x) * 0.06;
      camera.position.set(cam.x, 6.2, 6.8);
      camera.lookAt(cam.x, 0.4, -0.2);
      renderer.render(scene, camera);
    },
    resize,
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
      });
      renderer.dispose();
    },
  };
}
