/**
 * Bullet Train Sprint in 3D (Three.js / WebGL): the train seen from behind
 * and a little above, racing along a made-up line with platforms, stop
 * marks, speed boards, signals, tunnels, slopes, rain and night. Downloaded
 * only when the game opens. It only DRAWS: every rule is in sim.ts.
 *
 * Metres along the line (x in the rules) run into the screen (−z here).
 */
import * as THREE from 'three';
import { FPS, isRed, type BulletState, type LineDef } from './sim';
import { lineLook } from './lines';

export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; paint?: { body: string; stripe: string; nose: string } }
export interface Renderer { render(st: BulletState, t: number): void; resize(): void; dispose(): void }

const lambert = (c: string) => new THREE.MeshLambertMaterial({ color: c });
export const CAR_LEN = 25;
const CARS = 4;

/** a number on a white board, for speed limits */
function boardTexture(text: string, bg = '#ffffff', fg = '#111827'): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
  g.lineWidth = 12; g.strokeStyle = '#dc2626'; g.stroke();
  g.fillStyle = fg; g.font = 'bold 52px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 68);
  return new THREE.CanvasTexture(c);
}

export function create3D(canvas: HTMLCanvasElement, l: LineDef, opts: RenderOptions): Renderer {
  const look = lineLook(l.line);
  const low = opts.quality === 'low';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, preserveDrawingBuffer: !!opts.size });
  renderer.setPixelRatio(Math.min(opts.quality === 'high' ? 2 : low ? 1 : 1.25, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const sky = l.night ? '#0b1026' : l.rain ? '#64748b' : look.sky;
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, l.night ? 120 : l.rain ? 260 : 500, l.night ? 700 : l.rain ? 900 : 1600);
  scene.add(new THREE.HemisphereLight('#ffffff', look.ground, l.night ? 0.35 : 1.05));
  const sun = new THREE.DirectionalLight(l.night ? '#93c5fd' : '#fff7ed', l.night ? 0.25 : 0.9); sun.position.set(-60, 120, 40); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 2200);
  const seg = low ? 6 : 14;
  const len = (l.stops[l.stops.length - 1] ?? 2000) + 600;
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };

  // ground and the track bed
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(1600, len + 3000)), keep(lambert(look.ground)));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.05, -len / 2); scene.add(ground);
  const bed = new THREE.Mesh(keep(new THREE.BoxGeometry(6, 0.3, len + 3000)), keep(lambert('#78716c')));
  bed.position.set(0, 0.1, -len / 2); scene.add(bed);
  for (const side of [-0.72, 0.72]) {
    const rail = new THREE.Mesh(keep(new THREE.BoxGeometry(0.08, 0.16, len + 3000)), keep(new THREE.MeshLambertMaterial({ color: '#d4d4d8' })));
    rail.position.set(side, 0.34, -len / 2); scene.add(rail);
  }
  // sleepers and line-side masts are a few dozen pieces moved along with the train
  const sleeperGeo = keep(new THREE.BoxGeometry(2.6, 0.12, 0.3));
  const sleepers = new THREE.InstancedMesh(sleeperGeo, keep(lambert('#57534e')), low ? 150 : 300);
  scene.add(sleepers);
  const mastGeo = keep(new THREE.BoxGeometry(0.3, 8, 0.3));
  const masts = new THREE.InstancedMesh(mastGeo, keep(lambert('#9ca3af')), 30);
  scene.add(masts);
  const wire = new THREE.Mesh(keep(new THREE.BoxGeometry(0.05, 0.05, len + 3000)), keep(lambert('#374151')));
  wire.position.set(0, 6.6, -len / 2); scene.add(wire);
  const treeGeo = keep(l.line === 3 ? new THREE.CylinderGeometry(0.6, 0.8, 5, 6) : new THREE.ConeGeometry(3, 9, seg));
  const trees = new THREE.InstancedMesh(treeGeo, keep(lambert(l.line === 3 ? '#4d7c0f' : look.far)), l.line === 3 ? 20 : low ? 40 : 90);
  scene.add(trees);
  const dummy = new THREE.Object3D();

  // each line's own scenery: the sea beside the coastal line, dunes in the desert, rivers under the bridges
  if (l.line === 2 || l.line === 10) {
    const sea = new THREE.Mesh(keep(new THREE.PlaneGeometry(900, len + 3000)), keep(lambert('#0ea5e9')));
    sea.rotation.x = -Math.PI / 2; sea.position.set(480, 0, -len / 2); scene.add(sea);
  }
  if (l.line === 3) {
    for (let i = 0; i < (low ? 10 : 24); i++) {
      const dune = new THREE.Mesh(keep(new THREE.SphereGeometry(30 + (i % 4) * 12, seg, 6, 0, Math.PI * 2, 0, Math.PI / 2)), keep(lambert('#f5d08a')));
      dune.scale.y = 0.35; dune.position.set((i % 2 ? 1 : -1) * (60 + (i % 5) * 50), 0, -(i * (len / 24))); scene.add(dune);
    }
  }
  if (l.line === 4 || l.line === 9) {
    for (const z of l.limits) {
      const river = new THREE.Mesh(keep(new THREE.PlaneGeometry(1600, z.to - z.from)), keep(lambert('#38bdf8')));
      river.rotation.x = -Math.PI / 2; river.position.set(0, 0.02, -(z.from + z.to) / 2); scene.add(river);
      for (let x = z.from; x <= z.to; x += 50) {
        const pier = new THREE.Mesh(keep(new THREE.BoxGeometry(5, 6, 2)), keep(lambert('#a8a29e')));
        pier.position.set(0, -2.8, -x); scene.add(pier);
      }
    }
  }
  // busy junctions: more tracks beside yours, with other trains standing on them
  if (l.line === 8 || l.line === 10) {
    for (const side of [-1, 1]) for (let k = 1; k <= 2; k++) {
      const x0 = side * (7 + k * 4.5);
      const bed2 = new THREE.Mesh(keep(new THREE.BoxGeometry(5, 0.3, len + 3000)), keep(lambert('#78716c')));
      bed2.position.set(x0, 0.1, -len / 2); scene.add(bed2);
      for (let z = 800 * k; z < len; z += 1_700) {
        const other = new THREE.Mesh(keep(new THREE.BoxGeometry(3, 3.2, 70)), keep(lambert(k === 1 ? '#fbbf24' : '#94a3b8')));
        other.position.set(x0, 2, -z - side * 300); scene.add(other);
      }
    }
  }
  // far hills
  for (let i = 0; i < (low ? 6 : 12); i++) {
    const h = new THREE.Mesh(keep(new THREE.ConeGeometry(120 + (i % 3) * 60, 80 + (i % 4) * 40, seg)), keep(lambert(look.far)));
    h.position.set((i % 2 ? 1 : -1) * (400 + (i % 5) * 90), 20, -(i * 420)); scene.add(h);
  }

  // platforms with a stop mark and a stop board at each station
  const marks: THREE.Mesh[] = [];
  for (const at of l.stops) {
    const plat = new THREE.Mesh(keep(new THREE.BoxGeometry(5, 1.1, 230)), keep(lambert('#d6d3d1')));
    plat.position.set(-5.6, 0.55, -(at - 105)); scene.add(plat);
    const edge = new THREE.Mesh(keep(new THREE.BoxGeometry(0.4, 0.02, 230)), keep(lambert('#facc15')));
    edge.position.set(-3.3, 1.12, -(at - 105)); scene.add(edge);
    const roof = new THREE.Mesh(keep(new THREE.BoxGeometry(6, 0.3, 120)), keep(lambert(look.color)));
    roof.position.set(-6, 5, -(at - 60)); scene.add(roof);
    const mark = new THREE.Mesh(keep(new THREE.BoxGeometry(5, 0.04, 0.6)), keep(new THREE.MeshBasicMaterial({ color: '#22c55e' })));
    mark.position.set(-5.6, 1.13, -at); scene.add(mark); marks.push(mark);
    const pole = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.08, 0.08, 4, 6)), keep(lambert('#111827')));
    pole.position.set(-3.6, 2, -at); scene.add(pole);
    const sign = new THREE.Mesh(keep(new THREE.BoxGeometry(1.4, 0.9, 0.1)), keep(new THREE.MeshBasicMaterial({ color: '#16a34a' })));
    sign.position.set(-3.6, 4.2, -at); scene.add(sign);
    if (l.night) { const lamp = new THREE.PointLight('#fde68a', 1.2, 90); lamp.position.set(-6, 4.5, -(at - 50)); scene.add(lamp); }
  }
  // speed boards before each limit
  for (const z of l.limits) {
    const tex = keep(boardTexture(String(Math.round(z.limit * 3.6))));
    const b = new THREE.Mesh(keep(new THREE.CircleGeometry(1.1, seg)), keep(new THREE.MeshBasicMaterial({ map: tex })));
    b.position.set(3.4, 3.2, -(z.from - 300)); scene.add(b);
    const p = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.06, 0.06, 3, 5)), keep(lambert('#374151')));
    p.position.set(3.4, 1.5, -(z.from - 300)); scene.add(p);
    // the curve itself is marked by red and white kerbs
    const kerb = new THREE.Mesh(keep(new THREE.BoxGeometry(0.5, 0.2, z.to - z.from)), keep(lambert('#ef4444')));
    kerb.position.set(3.2, 0.2, -(z.from + z.to) / 2); scene.add(kerb);
  }
  // signals: red until their time, then green
  const lamps: { s: LineDef['signals'][number]; m: THREE.MeshBasicMaterial }[] = [];
  for (const sg of l.signals) {
    const p = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.1, 0.1, 6, 6)), keep(lambert('#111827')));
    p.position.set(3, 3, -sg.at); scene.add(p);
    const head = new THREE.Mesh(keep(new THREE.BoxGeometry(0.8, 1.6, 0.5)), keep(lambert('#1f2937')));
    head.position.set(3, 6.4, -sg.at); scene.add(head);
    const m = keep(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    const lamp = new THREE.Mesh(keep(new THREE.SphereGeometry(0.35, seg, 8)), m);
    lamp.position.set(3, 6.4, -sg.at + 0.3); scene.add(lamp);
    lamps.push({ s: sg, m });
  }
  // tunnels
  for (const tn of l.tunnels) {
    const tube = new THREE.Mesh(keep(new THREE.CylinderGeometry(7, 7, tn.to - tn.from, seg, 1, true, 0, Math.PI)), keep(new THREE.MeshLambertMaterial({ color: '#57534e', side: THREE.DoubleSide })));
    tube.rotation.z = Math.PI / 2; tube.rotation.y = Math.PI / 2; tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0, -(tn.from + tn.to) / 2); scene.add(tube);
    const hill = new THREE.Mesh(keep(new THREE.BoxGeometry(40, 18, tn.to - tn.from)), keep(lambert(look.far)));
    hill.position.set(0, 16, -(tn.from + tn.to) / 2); scene.add(hill);
  }
  // slopes are shown as the land rising or falling beside the line
  for (const gr of l.grades) {
    const bank = new THREE.Mesh(keep(new THREE.BoxGeometry(30, 6, gr.to - gr.from)), keep(lambert(look.far)));
    bank.position.set(gr.g > 0 ? 22 : -22, 3, -(gr.from + gr.to) / 2); scene.add(bank);
  }

  // the train: a long nose and four cars behind it
  const paint = opts.paint ?? { body: '#f8fafc', stripe: look.color, nose: '#e2e8f0' };
  const train = new THREE.Group();
  const bodyMat = keep(lambert(paint.body)), stripeMat = keep(lambert(paint.stripe));
  for (let i = 0; i < CARS; i++) {
    const car = new THREE.Mesh(keep(new THREE.BoxGeometry(3.2, 3.4, CAR_LEN - 0.6)), bodyMat);
    car.position.set(0, 2.2, i * CAR_LEN + CAR_LEN / 2); train.add(car);
    const st = new THREE.Mesh(keep(new THREE.BoxGeometry(3.25, 0.35, CAR_LEN - 0.6)), stripeMat);
    st.position.set(0, 1.6, i * CAR_LEN + CAR_LEN / 2); train.add(st);
    const win = new THREE.Mesh(keep(new THREE.BoxGeometry(3.26, 0.6, CAR_LEN - 2)), keep(lambert('#1e293b')));
    win.position.set(0, 2.8, i * CAR_LEN + CAR_LEN / 2); train.add(win);
  }
  const nose = new THREE.Mesh(keep(new THREE.SphereGeometry(1.7, seg, 10)), keep(lambert(paint.nose)));
  nose.scale.set(1, 1, 4); nose.position.set(0, 2, 2.5); train.add(nose);
  const glass = new THREE.Mesh(keep(new THREE.SphereGeometry(1.0, seg, 8)), keep(lambert('#0f172a')));
  glass.scale.set(1.2, 0.5, 2); glass.position.set(0, 3.1, 1.5); train.add(glass);
  scene.add(train);
  const head = new THREE.SpotLight('#fffbeb', l.night ? 3 : 0, 260, 0.35, 0.5);
  head.position.set(0, 2, -2); head.target.position.set(0, 0, -80); train.add(head); train.add(head.target);

  // rain falls around the camera
  let rain: THREE.Points | null = null;
  if (l.rain && !low) {
    const n = 1200, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (((i * 7919) % 1000) / 1000 - 0.5) * 80; pos[i * 3 + 1] = ((i * 104729) % 1000) / 1000 * 40; pos[i * 3 + 2] = -((i * 1301) % 1000) / 1000 * 160; }
    const geo = keep(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    rain = new THREE.Points(geo, keep(new THREE.PointsMaterial({ color: '#cbd5e1', size: 0.25, transparent: true, opacity: 0.7 })));
    scene.add(rain);
  }

  let w = 0, h = 0;
  const resize = () => {
    w = opts.size?.w ?? canvas.clientWidth; h = opts.size?.h ?? canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
  };
  resize();
  const ro = opts.size ? null : new ResizeObserver(resize);
  ro?.observe(canvas);

  return {
    render(st, t) {
      const z = -st.x;
      train.position.set(0, 0, z);
      const kmh = st.v * 3.6;
      // the camera sits behind and above; it pulls back and widens a little with speed
      camera.fov = 52 + Math.min(16, kmh / 22);
      camera.updateProjectionMatrix();
      const back = 30 + Math.min(14, kmh / 25);
      camera.position.set(4.5, 8.5 + Math.min(3, kmh / 120), z + back);
      camera.lookAt(0, 2.5, z - 70);
      // move the repeating pieces into view
      const base = Math.floor(st.x / 2) * 2;
      for (let i = 0; i < sleepers.count; i++) { dummy.position.set(0, 0.28, -(base - 40 + i * 2)); dummy.updateMatrix(); sleepers.setMatrixAt(i, dummy.matrix); }
      sleepers.instanceMatrix.needsUpdate = true;
      const mb = Math.floor(st.x / 60) * 60;
      for (let i = 0; i < masts.count; i++) { dummy.position.set(2.6, 4, -(mb - 60 + i * 60)); dummy.updateMatrix(); masts.setMatrixAt(i, dummy.matrix); }
      masts.instanceMatrix.needsUpdate = true;
      const tb = Math.floor(st.x / 25) * 25;
      for (let i = 0; i < trees.count; i++) {
        const k = Math.floor(tb / 25) + i, hsh = Math.imul(k ^ 0x27d4eb2d, 2654435761) >>> 0;
        dummy.position.set((hsh & 1 ? 1 : -1) * (14 + (hsh % 60)), 4.5, -(tb - 50 + i * 25 + ((hsh >>> 8) % 20)));
        dummy.scale.setScalar(0.7 + ((hsh >>> 4) % 6) / 10); dummy.updateMatrix(); trees.setMatrixAt(i, dummy.matrix); dummy.scale.setScalar(1);
      }
      trees.instanceMatrix.needsUpdate = true;
      for (const lp of lamps) lp.m.color.set(isRed(lp.s, st.f) ? '#ef4444' : '#22c55e');
      marks.forEach((m, i) => { (m.material as THREE.MeshBasicMaterial).color.set(i < st.stop ? '#94a3b8' : i === st.stop ? (((t * 2) | 0) % 2 ? '#22c55e' : '#86efac') : '#22c55e'); });
      if (rain) {
        rain.position.set(0, 0, z + 20);
        const p = rain.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) { let y = p.getY(i) - 0.9; if (y < 0) y += 40; p.setY(i, y); }
        p.needsUpdate = true;
      }
      // a little sway at speed
      train.rotation.z = Math.min(0.01, kmh / 30000) * (((st.f / FPS) * 3) % 2 < 1 ? 1 : -1) * 0.3;
      renderer.render(scene, camera);
    },
    resize,
    dispose() {
      ro?.disconnect();
      disposables.forEach((d) => { try { d.dispose(); } catch { /* ignore */ } });
      renderer.dispose();
    },
  };
}
