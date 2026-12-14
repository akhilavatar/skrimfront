/**
 * Gilli Danda in 3D (Three.js / WebGL). Only DRAWS — every rule stays in
 * engine.ts. Downloaded only when the 3D view is used.
 *
 * A mud lane runs away from the batter; distance stakes every 5 danda; the
 * camera starts close to the batter and the pit, then follows the gilli.
 * Kids (batter + fielders), trees, brick walls, bullock carts, buffaloes,
 * the gold zone, puddles, the place's props, time-of-day light and rain.
 * Cheap phones get lighter quality (no shadows, lower resolution).
 */
import * as THREE from 'three';
import { DANDA, needleAt, popHeight, type State } from './engine';
import { SKY, type Theme } from './theme';

export interface Gilli3D { draw(s: State, now: number): void; resize(): void; dispose(): void }
const U = 1 / DANDA; // world units per metre (1 unit = 1 danda)
const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

function kidModel(shirt: string): { g: THREE.Group; armL: THREE.Mesh; armR: THREE.Mesh; legL: THREE.Mesh; legR: THREE.Mesh } {
  const g = new THREE.Group(), sk = std({ color: '#c68642', roughness: 0.7 });
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.5, 4, 8), sk), legR = legL.clone();
  legL.position.set(0, 0.32, -0.13); legR.position.set(0, 0.32, 0.13); g.add(legL, legR);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.3, 10), std({ color: '#1e3a8a' })); sh.position.y = 0.7; g.add(sh);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.45, 4, 10), std({ color: shirt, roughness: 0.8 })); body.position.y = 1.08; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), sk); head.position.y = 1.62; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: '#1f1209' })); hair.position.y = 1.65; g.add(hair);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), std({ color: '#111' })); e.position.set(0.19, 1.66, s * 0.08); g.add(e); }
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.45, 4, 8), sk), armR = armL.clone();
  armL.position.set(0, 1.0, -0.3); armR.position.set(0, 1.0, 0.3); g.add(armL, armR);
  return { g, armL, armR, legL, legR };
}

function gilliModel() {
  const g = new THREE.Group(), m = std({ color: '#d4a537', roughness: 0.55 });
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 10), m); mid.rotation.z = Math.PI / 2; g.add(mid);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 10), m); c.rotation.z = -s * Math.PI / 2; c.position.x = s * 0.19; g.add(c); }
  return g;
}

function obstacleModel(kind: string, w: number, h: number): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'tree') {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.35, w * 0.5, h, 8), std({ color: '#5b3a1e' })); tr.position.y = h / 2; g.add(tr);
    const cn = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 0), std({ color: '#2f6b2a', flatShading: true })); cn.position.y = h + 0.6; g.add(cn);
  } else if (kind === 'wall') {
    const wt = tex(128, 64, (c) => { c.fillStyle = '#c2703d'; c.fillRect(0, 0, 128, 64); c.strokeStyle = 'rgba(0,0,0,0.3)'; for (let y = 0; y < 64; y += 10) { c.beginPath(); c.moveTo(0, y); c.lineTo(128, y); c.stroke(); for (let x = (y / 10) % 2 ? 0 : 16; x < 128; x += 32) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 10); c.stroke(); } } });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 6.5), std({ map: wt, roughness: 0.9 })); m.position.y = h / 2; g.add(m);
  } else if (kind === 'cart') {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, 1.4), std({ color: '#92400e' })); bed.position.y = h * 0.55; g.add(bed);
    for (const z of [-0.75, 0.75]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 6, 18), std({ color: '#451a03' })); wh.position.set(0, 0.45, z); g.add(wh); }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), std({ color: '#78350f' })); pole.rotation.z = Math.PI / 2; pole.position.set(-w / 2 - 0.7, 0.6, 0); g.add(pole);
  } else {
    const fur = std({ color: '#262626', roughness: 0.9 });
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, w * 0.55, 4, 12), fur); b.rotation.z = Math.PI / 2; b.position.y = h * 0.62; g.add(b);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), fur); hd.scale.set(1.3, 1, 1); hd.position.set(-w * 0.5, h * 0.7, 0); g.add(hd);
    for (const s of [-1, 1]) { const hn = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 6, 12, Math.PI), std({ color: '#d6d3d1' })); hn.position.set(-w * 0.48, h * 0.95, s * 0.22); hn.rotation.set(0, Math.PI / 2, s * 0.8); g.add(hn); }
    for (const [x, z] of [[0.5, 0.28], [0.5, -0.28], [-0.5, 0.28], [-0.5, -0.28]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, h * 0.5, 6), fur); l.position.set(x, h * 0.25, z); g.add(l); }
  }
  return g;
}

function props(scene: THREE.Scene, th: Theme, rnd: () => number, amount: number, night: boolean) {
  const add = (o: THREE.Object3D, x: number, z: number, s = 1) => { o.position.set(x, 0, z); o.scale.setScalar(s); o.traverse((m) => { if ((m as THREE.Mesh).isMesh) m.castShadow = true; }); scene.add(o); };
  const hut = () => { const g = new THREE.Group(); const w = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1.8, 14), std({ color: '#e7c9a0' })); w.position.y = 0.9; g.add(w); const rf = new THREE.Mesh(new THREE.ConeGeometry(1.8, 1.4, 14), std({ color: '#a16207' })); rf.position.y = 2.5; g.add(rf); return g; };
  const tree = (c = '#2f6b2a') => { const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 2, 7), std({ color: '#5b3a1e' })); tr.position.y = 1; g.add(tr); const cn = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 0), std({ color: c, flatShading: true })); cn.position.y = 2.9; g.add(cn); return g; };
  const palm = () => { const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 3.4, 6), std({ color: '#7c5a3a' })); tr.position.y = 1.7; tr.rotation.z = 0.1; g.add(tr); for (let i = 0; i < 6; i++) { const lv = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.7, 4), std({ color: '#15803d' })); lv.position.set(Math.cos(i) * 0.55 + 0.17, 3.4, Math.sin(i) * 0.55); lv.rotation.set(Math.sin(i) * 1.2, 0, -Math.cos(i) * 1.2); g.add(lv); } return g; };
  const pine = () => { const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.8, 6), std({ color: '#5b3a1e' })); tr.position.y = 0.4; g.add(tr); for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.1 - i * 0.28, 1.2, 8), std({ color: '#1f5130' })); c.position.y = 1.1 + i * 0.7; g.add(c); } return g; };
  const box = (w: number, h: number, d: number, c: string) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std({ color: c, roughness: 0.9 })); m.position.y = h / 2; g.add(m); return g; };
  const lamp = () => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), std({ color: '#44403c' })); p.position.y = 1.2; g.add(p); const l = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), std({ color: '#ef4444', emissive: '#f97316', emissiveIntensity: 1.2 })); l.position.y = 2.6; g.add(l); return g; };
  const n = Math.round(14 * amount);
  for (let i = 0; i < n; i++) {
    const x = -4 + i * (70 / n) + rnd() * 3, z = -8 - rnd() * 5;
    switch (th.info.props) {
      case 'huts': case 'paddy': add(i % 3 === 0 ? hut() : tree(), x, z); break;
      case 'school': add(i % 4 === 0 ? box(6, 2.6, 2, '#f5e6c8') : tree(), x, z); break;
      case 'temple': add(i % 4 === 0 ? box(3, 4 + rnd() * 2, 3, '#b45309') : tree(), x, z); break;
      case 'palms': case 'ghat': add(palm(), x, z); break;
      case 'desert': add(i % 3 ? box(0.6, 1.6 + rnd(), 0.6, '#4d7c0f') : hut(), x, z); break;
      case 'pines': add(pine(), x, z, 1 + rnd() * 0.6); break;
      case 'tea': case 'mango': add(tree(th.info.props === 'tea' ? '#166534' : '#3f6212'), x, z, 0.8 + rnd() * 0.5); break;
      case 'town': add(box(2.5, 2 + rnd() * 5, 2.5, ['#f1d3a1', '#c7d2fe', '#fca5a5', '#e5e7eb'][i % 4]), x, z); break;
      case 'lamps': add(i % 2 ? lamp() : hut(), x, z); break;
    }
  }
  if (th.info.props === 'palms' || th.info.props === 'ghat') { const w = new THREE.Mesh(new THREE.PlaneGeometry(200, 30), std({ color: th.info.far, roughness: 0.15, metalness: 0.2 })); w.rotation.x = -Math.PI / 2; w.position.set(30, 0.005, -24); scene.add(w); }
  if (night) for (let i = 0; i < 4; i++) { const pl = new THREE.PointLight('#fbbf24', 6, 16, 1.4); pl.position.set(i * 12, 3, -2); scene.add(pl); }
}

export function create3D(canvas: HTMLCanvasElement, s0: State, th: Theme): Gilli3D {
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || ((navigator as any).deviceMemory || 4) <= 3;
  const sky = SKY[th.sky], cfg = s0.cfg;
  let seed = cfg.level * 97 + 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = th.sky === 'night' ? 1.15 : 0.95;
  renderer.shadowMap.enabled = !lowEnd; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(sky.top).lerp(new THREE.Color(sky.bottom), 0.5);
  scene.fog = new THREE.Fog(scene.background as THREE.Color, 35, 90);
  const camera = new THREE.PerspectiveCamera(45, 2 / 3, 0.1, 300);
  scene.add(new THREE.HemisphereLight('#ffffff', th.info.grass, 0.85 * sky.amb));
  const sun = new THREE.DirectionalLight(sky.sun, sky.sunI); sun.castShadow = !lowEnd;
  sun.shadow.mapSize.set(lowEnd ? 512 : 2048, lowEnd ? 512 : 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 14, bottom: -14, far: 80 }); sun.shadow.bias = -0.0006;
  scene.add(sun, sun.target);

  // ground: mud lane + grass
  const laneTex = tex(2048, 256, (g, w, h) => {
    g.fillStyle = th.info.lane; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '40,20,5' : '255,240,210'},${0.05 + rnd() * 0.08})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, rnd() * 3, 0, 7); g.fill(); }
  });
  const LEN = 90 * U * 2;
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(LEN, 7), std({ map: laneTex, roughness: th.rain ? 0.55 : 0.95 })); lane.rotation.x = -Math.PI / 2; lane.position.set(LEN / 2 - 4, 0, 0); lane.receiveShadow = !lowEnd; scene.add(lane);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(260, 120), std({ color: th.info.grass, roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.set(40, -0.01, 0); grass.receiveShadow = !lowEnd; scene.add(grass);
  for (let i = 0; i < (lowEnd ? 120 : 280); i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.35 + rnd() * 0.3, 4), std({ color: rnd() < 0.5 ? '#4d7c0f' : '#65a30d' })); t.position.set(-6 + rnd() * 100, 0.17, (rnd() < 0.5 ? -1 : 1) * (3.8 + rnd() * 10)); scene.add(t); }
  // stakes every 5 danda
  const label = (text: string, col = '#ffffff') => { const t = tex(256, 96, (g) => { g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.roundRect(8, 8, 240, 80, 24); g.fill(); g.fillStyle = col; g.font = 'bold 50px sans-serif'; g.textAlign = 'center'; g.fillText(text, 128, 66); }); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); sp.scale.set(1.6, 0.6, 1); return sp; };
  for (let d = 5; d <= 80; d += 5) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6), std({ color: '#fef3c7' })); st.position.set(d, 0.5, -3.4); st.castShadow = !lowEnd; scene.add(st);
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 7), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 })); ln.rotation.x = -Math.PI / 2; ln.position.set(d, 0.012, 0); scene.add(ln);
    const sp = label(String(d)); sp.position.set(d, 1.35, -3.4); scene.add(sp);
  }
  if (cfg.goal === 'zone') {
    const a = cfg.zoneFrom * U, b = cfg.zoneTo * U;
    const z = new THREE.Mesh(new THREE.PlaneGeometry(b - a, 6.6), new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.32, depthWrite: false })); z.rotation.x = -Math.PI / 2; z.position.set((a + b) / 2, 0.015, 0); scene.add(z);
    const zl = label('GOLD', '#fde047'); zl.position.set((a + b) / 2, 1.4, 2.6); scene.add(zl);
  } else if (cfg.goal === 'longest') {
    const x = cfg.target * U;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 7), new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.9 })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, 0); scene.add(m);
    const fl = label(`🎯 ${Math.round(cfg.target / DANDA)}`, '#fde047'); fl.position.set(x, 1.9, 2.6); scene.add(fl);
  }
  for (const p of cfg.puddles) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshPhysicalMaterial({ color: '#7a8c9c', roughness: 0.05, metalness: 0.5, clearcoat: 1, transparent: true, opacity: 0.8 })); m.scale.set((p.w * U) / 2, 2.4, 1); m.rotation.x = -Math.PI / 2; m.position.set((p.x + p.w / 2) * U, 0.01, 0.3); scene.add(m); }
  for (const o of cfg.obstacles) { const m = obstacleModel(o.kind, o.w * U, o.h * U); m.position.set((o.x + o.w / 2) * U, 0, 0); m.traverse((q) => { if ((q as THREE.Mesh).isMesh) { q.castShadow = !lowEnd; q.receiveShadow = !lowEnd; } }); scene.add(m); }
  props(scene, th, rnd, lowEnd ? 0.5 : 1, th.sky === 'night');
  // pit, batter, danda, gilli
  const pit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.28), new THREE.MeshBasicMaterial({ color: '#1a0d07' })); pit.position.set(0.2, 0, 0); scene.add(pit);
  const batter = kidModel(th.shirt); batter.g.position.set(-0.9, 0, 0.6); scene.add(batter.g);
  batter.armL.position.set(0.18, 1.12, -0.12); batter.armL.rotation.z = -1.0; batter.armR.position.set(0.18, 1.12, 0.12); batter.armR.rotation.z = -1.1;
  const dg = new THREE.Group(); const danda = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.7, 8), std({ color: '#a16207', roughness: 0.6 })); danda.position.y = 0.85; dg.add(danda); dg.position.set(-0.55, 1.05, 0.55); scene.add(dg);
  const gilli = gilliModel(); scene.add(gilli);
  const fielders = cfg.fielders.map((f, i) => { const k = kidModel(['#22c55e', '#0ea5e9', '#a855f7'][i % 3]); k.g.position.set(f.x * U, 0, (i % 2 ? 1 : -1) * 0.8); k.g.rotation.y = Math.PI;
    const ring = new THREE.Mesh(new THREE.RingGeometry(f.reach * U + 0.3, f.reach * U + 0.42, 32), new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.45, depthWrite: false })); ring.rotation.x = -Math.PI / 2; scene.add(ring); scene.add(k.g); return { ...k, ring }; });
  [batter, ...fielders].forEach((k) => k.g.traverse((q) => { if ((q as THREE.Mesh).isMesh) q.castShadow = !lowEnd; }));
  gilli.traverse((q) => { if ((q as THREE.Mesh).isMesh) q.castShadow = !lowEnd; });
  const trailMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 });
  const trailDots = Array.from({ length: 40 }, () => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), trailMat); d.visible = false; scene.add(d); return d; });
  const flag = new THREE.Group(); const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 5), std({ color: '#fff' })); fp.position.y = 0.6; flag.add(fp);
  const ff = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), std({ color: '#22c55e', side: THREE.DoubleSide })); ff.position.set(0.25, 1.05, 0); flag.add(ff); flag.visible = false; scene.add(flag);
  let rain: THREE.LineSegments | null = null;
  if (th.rain) {
    const n = lowEnd ? 200 : 500, arr = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { const x = -10 + rnd() * 50, y = rnd() * 14, z = (rnd() - 0.5) * 24; arr.set([x, y, z, x - 0.05, y - 0.6, z + 0.05], i * 6); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.45 })); rain.frustumCulled = false; scene.add(rain);
  }

  let lastW = 0, lastH = 0, lastNow = 0, follow = 0, trailN = 0;
  const camPos = new THREE.Vector3(1.6, 2.3, 5.6), camLook = new THREE.Vector3(0.6, 1.0, 0);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === lastW && h === lastH)) return;
    lastW = w; lastH = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function draw(s: State, now: number) {
    resize();
    const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0.016; lastNow = now;
    const g = s.gilli;
    // gilli
    let gx = g.x * U, gy = g.y * U, rot = 0.2;
    if (s.phase === 'pop') { gy = popHeight(needleAt(s)) * U * 1.4 + 0.08; rot = needleAt(s) * 9; }
    else if (s.phase === 'fly' && !g.landed) rot = (now / 1000) * g.spin;
    const flying = s.phase === 'fly' || s.phase === 'done';
    gilli.position.set(gx, gy + 0.1, 0); gilli.rotation.set(0.2, 0.3, rot);
    gilli.scale.setScalar(flying ? 3 : 1.6);
    // trail
    if (s.phase === 'aim') { trailN = 0; trailDots.forEach((d) => (d.visible = false)); }
    if (s.phase === 'fly' && !g.landed && Math.floor(now / 50) !== Math.floor((now - dt * 1000) / 50)) { const d = trailDots[trailN++ % trailDots.length]; d.visible = true; d.position.set(gx, gy + 0.1, 0); }
    // danda swing
    dg.rotation.set(s.phase === 'aim' ? 0.35 : 0, 0, s.phase === 'aim' ? -2.05 : s.phase === 'pop' ? -2.05 + needleAt(s) * 1.2 : -0.6);
    // fielders
    fielders.forEach((f, i) => {
      const x = (s.runner?.i === i ? s.runner.x : cfg.fielders[i].x) * U;
      f.g.position.x = x; f.ring.position.set(x, 0.02, f.g.position.z);
      const running = s.phase === 'fly' && !g.landed && s.runner?.i === i;
      f.legL.rotation.z = running ? Math.sin(now / 60) * 0.6 : 0; f.legR.rotation.z = -f.legL.rotation.z;
      const reaching = running && Math.abs(g.x * U - x) < 2;
      f.armL.rotation.x = reaching ? 2.6 : 0.3; f.armR.rotation.x = reaching ? -2.6 : -0.3;
    });
    // landing flag
    const last = s.results[s.hit];
    flag.visible = s.phase === 'done' && !!last && !last.caught && last.rating !== 'MISS';
    if (flag.visible) { flag.position.set(gx, 0, 0.4); (ff.material as THREE.MeshStandardMaterial).color.set(last!.inZone ? '#facc15' : '#22c55e'); }
    // camera: close to the batter while aiming, then follows the gilli
    follow += ((flying ? 1 : 0) - follow) * Math.min(1, dt * (flying ? 3 : 2));
    const fx = Math.max(gx, 2);
    camPos.lerpVectors(new THREE.Vector3(1.6, 2.3, 5.6), new THREE.Vector3(fx - 3, 4.6, 12), follow);
    camLook.lerpVectors(new THREE.Vector3(0.6, 1.0, 0), new THREE.Vector3(fx + 4, Math.min(3, gy * 0.5 + 1.2), 0), follow);
    camera.position.copy(camPos); camera.lookAt(camLook);
    sun.position.set(camLook.x - 8, 16, 10); sun.target.position.set(camLook.x, 0, 0);
    if (rain) { const a = rain.geometry.attributes.position.array as Float32Array; for (let i = 0; i < a.length; i += 6) { a[i + 1] -= dt * 14; a[i + 4] -= dt * 14; if (a[i + 4] < 0) { a[i + 1] += 14; a[i + 4] += 14; } if (a[i] < camLook.x - 25) { a[i] += 50; a[i + 3] += 50; } } rain.geometry.attributes.position.needsUpdate = true; }
    renderer.render(scene, camera);
  }
  function dispose() {
    scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mm of mats) { (mm as THREE.MeshStandardMaterial).map?.dispose(); mm.dispose(); }
    });
    renderer.dispose();
  }
  return { draw, resize, dispose };
}
