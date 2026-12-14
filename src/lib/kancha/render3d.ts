/**
 * Kancha in 3D (Three.js / WebGL). Only DRAWS — every rule stays in
 * engine.ts. Downloaded only when the 3D view is used.
 *
 * The ground is the same picture the 2D view draws (circle / pit, the line,
 * puddles), laid on the floor; on top of it stand glass golis with coloured
 * swirls that roll as they move, the golden Raja with its crown, stones,
 * wooden planks, the moving danger (cycle tyre / hen / cricket ball), the
 * place's props around the ground, time-of-day light and rain.
 * Cheap phones get lighter quality (no shadows, lower resolution).
 */
import * as THREE from 'three';
import { dangerPos, EDGE, H, striker, W, type Marble, type State } from './engine';
import { SKY_LIGHT, type Theme } from './theme';
import type { View } from './draw';

export interface Kancha3D { draw(s: State, view: View, now: number): void; resize(): void; dispose(): void }

const K = 1 / 30;
const X = (x: number) => (x - W / 2) * K, Z = (y: number) => (y - H / 2) * K;
const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);

function crownTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d')!; g.textAlign = 'center'; g.font = '100px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText('👑', 64, 104);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function goliModel(m: Marble, colour: string): { g: THREE.Group; spin: THREE.Group } {
  const r = m.r * K;
  const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
  if (m.kind === 'king') {
    spin.add(new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), new THREE.MeshPhysicalMaterial({ color: '#fbbf24', roughness: 0.15, metalness: 0.9, clearcoat: 1 })));
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: crownTexture(), depthTest: false })); sp.scale.set(r * 2.6, r * 2.6, 1); sp.position.y = r * 2.4; g.add(sp);
  } else {
    const tint = m.kind === 'striker' ? '#bfdbfe' : new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.7);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.03, metalness: 0.1, clearcoat: 1, envMapIntensity: 2.2, transparent: true, opacity: m.kind === 'striker' ? 0.42 : 0.32, depthWrite: false }));
    glass.renderOrder = 2; g.add(glass);
    const core = new THREE.Mesh(new THREE.SphereGeometry(r * 0.9, 16, 12), new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.22, depthWrite: false })); spin.add(core);
    if (m.kind === 'striker') {
      for (let i = 0; i < 3; i++) { const sw = new THREE.Mesh(new THREE.TorusGeometry(r * 0.55, r * 0.12, 8, 26), std({ color: ['#1d4ed8', '#f8fafc', '#1d4ed8'][i], roughness: 0.3, emissive: '#1e3a8a', emissiveIntensity: 0.35 })); sw.rotation.set(i * 1.05, i * 0.7, 0); spin.add(sw); }
    } else {
      for (let i = 0; i < 4; i++) { const v = new THREE.Mesh(new THREE.SphereGeometry(r * 0.8, 14, 10, 0, Math.PI * 2, 0, Math.PI), std({ color: colour, roughness: 0.3, emissive: colour, emissiveIntensity: 0.35 })); v.scale.set(0.22, 1, 1); v.rotation.y = (i * Math.PI) / 4 + 0.3; v.rotation.z = 0.4; spin.add(v); }
    }
    const glint = new THREE.Mesh(new THREE.SphereGeometry(r * 0.16, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' })); glint.position.set(-r * 0.4, r * 0.75, r * 0.35); g.add(glint);
  }
  return { g, spin };
}

function dangerModel(kind: string, r: number): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'tyre') {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, r * 0.22, 12, 28), std({ color: '#111', roughness: 0.8 })); t.name = 'roll'; t.position.y = r; g.add(t);
    for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, r * 1.5, 4), std({ color: '#9ca3af', metalness: 0.8 })); sp.rotation.z = (i / 6) * Math.PI; t.add(sp); }
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, r * 2.2, 5), std({ color: '#8b5a2b' })); stick.rotation.z = 0.9; stick.position.set(-r * 1.3, r * 1.0, 0); stick.name = 'stick'; g.add(stick);
  } else if (kind === 'hen') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(r * 0.6, 14, 10), std({ color: '#f5f5f4', roughness: 0.8 })); body.scale.set(1.3, 1, 1); body.position.y = r * 0.75; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(r * 0.32, 12, 8), std({ color: '#f5f5f4' })); head.position.set(r * 0.7, r * 1.35, 0); g.add(head);
    const comb = new THREE.Mesh(new THREE.BoxGeometry(r * 0.25, r * 0.25, r * 0.08), std({ color: '#dc2626' })); comb.position.set(r * 0.7, r * 1.7, 0); g.add(comb);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(r * 0.1, r * 0.25, 6), std({ color: '#f59e0b' })); beak.rotation.z = -Math.PI / 2; beak.position.set(r * 1.05, r * 1.32, 0); g.add(beak);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(r * 0.3, r * 0.6, 6), std({ color: '#7c2d12' })); tail.rotation.z = 0.8; tail.position.set(-r * 0.8, r * 1.1, 0); g.add(tail);
    for (const z of [-0.12, 0.12]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, r * 0.5, 4), std({ color: '#f59e0b' })); l.position.set(0, r * 0.25, z); g.add(l); }
  } else {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r * 0.75, 18, 12), std({ color: '#b91c1c', roughness: 0.4 })); b.position.y = r * 0.75; b.name = 'roll'; g.add(b);
    const seam = new THREE.Mesh(new THREE.TorusGeometry(r * 0.76, 0.015, 4, 24), std({ color: '#fef3c7' })); b.add(seam);
  }
  return g;
}

function props(scene: THREE.Scene, th: Theme, rnd: () => number, amount: number) {
  const bw = W * K, bh = H * K;
  const side = (fn: (x: number, z: number) => void, n: number) => {
    for (let i = 0; i < Math.round(n * amount); i++) {
      const left = rnd() < 0.5, x = (left ? -1 : 1) * (bw / 2 + 0.8 + rnd() * 2.5), z = -bh / 2 + rnd() * bh;
      fn(x, z);
    }
  };
  const add = (o: THREE.Object3D, x: number, z: number, sc = 1) => { o.position.set(x, 0, z); o.scale.setScalar(sc); o.traverse((m) => { if ((m as THREE.Mesh).isMesh) m.castShadow = true; }); scene.add(o); };
  const tuft = (x: number, z: number, c: string) => { const b = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.4, 4), std({ color: c })); b.position.set(x, 0.2, z); scene.add(b); };
  const hut = () => { const g = new THREE.Group(); const w = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.5, 14), std({ color: '#e7c9a0' })); w.position.y = 0.75; g.add(w); const rf = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.2, 14), std({ color: '#a16207' })); rf.position.y = 2.1; g.add(rf); return g; };
  const palm = () => { const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 3, 6), std({ color: '#7c5a3a' })); tr.position.y = 1.5; tr.rotation.z = 0.1; g.add(tr); for (let i = 0; i < 6; i++) { const lv = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.5, 4), std({ color: '#15803d' })); lv.position.set(Math.cos(i) * 0.5 + 0.15, 3, Math.sin(i) * 0.5); lv.rotation.set(Math.sin(i) * 1.2, 0, -Math.cos(i) * 1.2); g.add(lv); } return g; };
  const pillar = () => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 3, 8), std({ color: '#8b5e34' })); c.position.y = 1.5; g.add(c); const t = new THREE.Mesh(new THREE.BoxGeometry(1, 0.25, 1), std({ color: '#7c4a22' })); t.position.y = 3.1; g.add(t); return g; };
  const tree = (c = '#14532d') => { const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.4, 6), std({ color: '#5b3a1e' })); tr.position.y = 0.7; g.add(tr); const cn = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), std({ color: c, flatShading: true })); cn.position.y = 2; g.add(cn); return g; };
  const box = (w: number, h: number, d: number, c: string) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std({ color: c, roughness: 0.9 })); m.position.y = h / 2; const g = new THREE.Group(); g.add(m); return g; };
  switch (th.place) {
    case 'village': side((x, z) => add(rnd() < 0.5 ? hut() : tree('#3f6212'), x, z, 0.8 + rnd() * 0.4), 5); side((x, z) => tuft(x, z, '#65a30d'), 30); break;
    case 'school': add(box(W * K + 2, 2.6, 0.4, '#f5e6c8'), 0, -H * K / 2 - 1.2); { const bb = box(5, 1.5, 0.08, '#14532d'); bb.children[0].position.y = 1.6; add(bb, 0, -H * K / 2 - 0.95); } side((x, z) => add(tree(), x, z, 0.8), 4); break;
    case 'temple': case 'ghat': side((x, z) => add(pillar(), x, z, 0.8), 6); break;
    case 'terrace': side((x, z) => add(box(1.4, 1.6, 1.4, '#9ca3af'), x, z), 3); { const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.6, 14), std({ color: '#111' })); tank.position.y = 0.8; const g = new THREE.Group(); g.add(tank); add(g, W * K / 2 + 2, -4); } break;
    case 'beach': side((x, z) => add(palm(), x, z, 0.9), 6); break;
    case 'paddy': side((x, z) => tuft(x, z, rnd() < 0.5 ? '#65a30d' : '#84cc16'), 70); break;
    case 'city': side((x, z) => add(box(1.6 + rnd(), 2 + rnd() * 5, 1.6 + rnd(), ['#f1d3a1', '#c7d2fe', '#fca5a5', '#e5e7eb'][Math.floor(rnd() * 4)]), x, z), 8); break;
    case 'desert': side((x, z) => { const c = new THREE.Group(); const cm = std({ color: '#4d7c0f' }); const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.6, 4, 8), cm); t.position.y = 1.1; c.add(t); add(c, x, z); }, 5); break;
    case 'hills': case 'tea': side((x, z) => add(tree(th.place === 'tea' ? '#166534' : '#1f5130'), x, z, 0.9 + rnd() * 0.5), 8); break;
    case 'festival': side((x, z) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), std({ color: '#ef4444', emissive: '#f97316', emissiveIntensity: 1.2 })); l.position.set(x, 1.6 + rnd(), z); scene.add(l); }, 10); break;
  }
}

export function create3D(canvas: HTMLCanvasElement, s0: State, th: Theme, bg: HTMLCanvasElement): Kancha3D {
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || ((navigator as any).deviceMemory || 4) <= 3;
  const light = SKY_LIGHT[th.sky];
  let seed = s0.cfg.level * 131 + 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = th.sky === 'night' ? 1.15 : 0.9;
  renderer.shadowMap.enabled = !lowEnd; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(light.sky);
  scene.fog = new THREE.Fog(light.sky, 30, 70);
  const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  const camBase = new THREE.Vector3(0, 18.5, 11), look = new THREE.Vector3(0, 0, 0.2);
  camera.position.copy(camBase); camera.lookAt(look);

  scene.add(new THREE.HemisphereLight('#ffffff', th.info.ground[1], 0.85 * light.amb));
  const sun = new THREE.DirectionalLight(light.sun, light.sunI);
  sun.position.set(-6, 14, 6); sun.castShadow = !lowEnd;
  sun.shadow.mapSize.set(lowEnd ? 512 : 2048, lowEnd ? 512 : 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); sun.shadow.bias = -0.0006;
  scene.add(sun);
  // a soft environment so the glass golis shine
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene(); env.background = new THREE.Color(light.sky);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' })); lamp.position.set(-3, 5, 2); env.add(lamp);
  const envGround = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: th.info.ground[0] })); envGround.rotation.x = -Math.PI / 2; envGround.position.y = -2; env.add(envGround);
  const envTex = pmrem.fromScene(env, 0.04).texture; scene.environment = envTex;

  // ground = the 2D picture
  const gtex = new THREE.CanvasTexture(bg); gtex.colorSpace = THREE.SRGBColorSpace; gtex.anisotropy = 4;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W * K, H * K), std({ map: gtex, roughness: th.rain ? 0.6 : 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = !lowEnd; scene.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), std({ color: th.info.ground[1], roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.01; outer.receiveShadow = !lowEnd; scene.add(outer);
  // low walls
  const wm = std({ color: th.info.wall, roughness: 0.85 });
  const e = EDGE * K;
  for (const [w, d, x, z] of [[W * K, e, 0, -H * K / 2 + e / 2], [W * K, e, 0, H * K / 2 - e / 2], [e, H * K, -W * K / 2 + e / 2, 0], [e, H * K, W * K / 2 - e / 2, 0]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), wm); m.position.set(x, 0.15, z); m.castShadow = m.receiveShadow = !lowEnd; scene.add(m);
  }
  // stones & planks
  for (const st of s0.stones) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(st.r * K, 0), std({ color: '#8b8680', roughness: 0.9, flatShading: true }));
    m.position.set(X(st.x), st.r * K * 0.6, Z(st.y)); m.scale.y = 0.75; m.rotation.set(rnd(), rnd() * 6, rnd()); m.castShadow = m.receiveShadow = !lowEnd; scene.add(m);
  }
  for (const b of s0.blocks) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b.w * K, 0.32, b.h * K), std({ color: '#9a6436', roughness: 0.8 }));
    m.position.set(X(b.x + b.w / 2), 0.16, Z(b.y + b.h / 2)); m.castShadow = m.receiveShadow = !lowEnd; scene.add(m);
  }
  // dangers
  const dangers = s0.dangers.map((d) => { const m = dangerModel(d.kind, d.r * K); m.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !lowEnd; }); scene.add(m); return m; });
  // golis
  const golis = s0.marbles.map((m) => {
    const { g, spin } = goliModel(m, th.colours[m.colour % th.colours.length]);
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !lowEnd; });
    scene.add(g);
    return { g, spin, px: m.x, py: m.y, goneAt: -1 };
  });
  props(scene, th, rnd, lowEnd ? 0.5 : 1);
  if (th.sky === 'night') for (const [x, z] of [[-4, -6], [4, -6], [0, 3], [-4, 7], [4, 7]].slice(0, lowEnd ? 2 : 5)) { const pl = new THREE.PointLight('#fbbf24', 5, 12, 1.4); pl.position.set(x, 2, z); scene.add(pl); }

  // aim dots + pull band
  const dotMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true });
  const dots = Array.from({ length: 12 }, (_, i) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.075 - i * 0.003, 8, 6), dotMat.clone()); (d.material as THREE.MeshBasicMaterial).opacity = 0.95 - i * 0.05; d.visible = false; scene.add(d); return d; });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), new THREE.MeshBasicMaterial({ color: '#fde68a' })); band.visible = false; scene.add(band);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })); ring.rotation.x = -Math.PI / 2; scene.add(ring);
  // sparks
  const sparkGeo = new THREE.OctahedronGeometry(0.05);
  const sparks = Array.from({ length: 60 }, () => { const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: '#fff7c2', transparent: true })); m.visible = false; scene.add(m); return m; });
  // rain
  let rain: THREE.LineSegments | null = null;
  if (th.rain) {
    const n = lowEnd ? 150 : 350, arr = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { const x = (rnd() - 0.5) * 20, y = rnd() * 12, z = (rnd() - 0.5) * 24; arr.set([x, y, z, x - 0.05, y - 0.6, z + 0.05], i * 6); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.5 })); rain.frustumCulled = false; scene.add(rain);
  }

  let lastW = 0, lastH = 0, lastNow = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === lastW && h === lastH)) return;
    lastW = w; lastH = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const axis = new THREE.Vector3(), q = new THREE.Quaternion();

  function draw(s: State, view: View, now: number) {
    resize();
    const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0.016; lastNow = now;
    // golis: position + rolling
    s.marbles.forEach((m, i) => {
      const o = golis[i]; if (!o) return;
      if (m.gone) {
        if (o.goneAt < 0) o.goneAt = now;
        const k = Math.min(1, (now - o.goneAt) / 450);
        o.g.visible = k < 1; o.g.position.y = m.r * K + k * 1.2; o.g.scale.setScalar(1 - k * 0.7);
        return;
      }
      o.goneAt = -1; o.g.visible = true; o.g.scale.setScalar(1);
      const dx = m.x - o.px, dy = m.y - o.py, dist = Math.hypot(dx, dy);
      if (dist > 0.01 && dist < 200) { axis.set(dy, 0, -dx).normalize(); q.setFromAxisAngle(axis, -(dist / m.r)); o.spin.quaternion.premultiply(q); }
      o.px = m.x; o.py = m.y;
      o.g.position.set(X(m.x), m.r * K, Z(m.y));
    });
    // dangers
    s.dangers.forEach((d, i) => {
      const p = dangerPos(d, s.t), m = dangers[i];
      m.position.set(X(p.x), 0, Z(p.y));
      m.rotation.y = p.vx > 0 ? 0 : Math.PI;
      const roll = m.getObjectByName('roll');
      if (roll) { if (d.kind === 'tyre') roll.rotation.z = -(p.x / d.r) * (p.vx > 0 ? 1 : -1); else roll.rotation.z = -(p.x / d.r); }
      if (d.kind === 'hen') m.position.y = Math.abs(Math.sin(now / 90)) * 0.06;
    });
    // aim
    const st = striker(s);
    const showAim = !!view.aim && s.phase === 'aim';
    if (showAim) {
      const len = 40 + view.aim!.power * 190;
      dots.forEach((d, i) => { const k = ((i + 1) / dots.length) * len; d.visible = true; d.position.set(X(st.x + Math.cos(view.aim!.angle) * k), 0.08, Z(st.y + Math.sin(view.aim!.angle) * k)); });
      const bl = (14 + view.aim!.power * 40) * K;
      band.visible = true; band.scale.y = bl;
      band.position.set(X(st.x) - Math.cos(view.aim!.angle) * bl / 2, 0.06, Z(st.y) - Math.sin(view.aim!.angle) * bl / 2);
      band.rotation.order = 'YXZ'; band.rotation.set(Math.PI / 2, Math.atan2(Math.cos(view.aim!.angle), Math.sin(view.aim!.angle)), 0);
    } else { dots.forEach((d) => (d.visible = false)); band.visible = false; }
    ring.visible = s.phase === 'aim' && !showAim;
    ring.position.set(X(st.x), 0.02, Z(st.y)); (ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(now / 250) * 0.25;
    // sparks (from the shared 2D effect list, mapped onto the ground)
    sparks.forEach((m, i) => {
      const p = view.sparks[i];
      if (!p) { m.visible = false; return; }
      m.visible = true; m.position.set(X(p.x), 0.15 + (1 - p.life) * 0.4, Z(p.y)); m.scale.setScalar(0.6 + p.life);
      (m.material as THREE.MeshBasicMaterial).color.set(p.c.startsWith('rgba') ? '#d6b48a' : p.c); (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life);
    });
    if (rain) { const a = rain.geometry.attributes.position.array as Float32Array; for (let i = 0; i < a.length; i += 6) { a[i + 1] -= dt * 14; a[i + 4] -= dt * 14; if (a[i + 4] < 0) { a[i + 1] += 12; a[i + 4] += 12; } } rain.geometry.attributes.position.needsUpdate = true; }
    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mm of mats) { (mm as THREE.MeshStandardMaterial).map?.dispose(); mm.dispose(); }
    });
    envTex.dispose(); pmrem.dispose(); renderer.dispose();
  }
  return { draw, resize, dispose };
}
