/**
 * Ludo 3D view (Three.js, downloaded only when used).
 * - The board is a wooden-framed Ludo board (painted by draw.ts) standing in
 *   the level's place (same scenery as Snakes & Ladders).
 * - Tokens are glossy pawns; movable ones glow and bob, with a ghost marker
 *   where each would land. Knocked-out tokens spin back to their yard.
 * - The die tumbles in the roller's own corner, in their colour.
 * - Captures flash and shake the camera, a token reaching home bursts into
 *   sparkles, winning = fireworks + a slow orbit. The camera leans toward
 *   the moving token. Low-end phones get fewer particles and no shadows.
 */
import * as THREE from 'three';
import type { State } from './engine';
import { boardXY, spread, type FxNow, type Piece } from './anim';
import { drawBoard, type Highlight } from './draw';
import { TOKEN, type Theme } from './theme';
import { scenery } from '../snl/render3d';

export interface DiceView { val: number; t0: number; tint: string; who: number }
export interface ViewIn { s: State; pieces: Piece[][]; fx: FxNow[]; dice: DiceView | null; now: number; focus: [number, number] | null; highlight: Highlight; labels: string[][] }
export interface Board3D { draw(v: ViewIn): void; pick(clientX: number, clientY: number): { x: number; y: number } | null; dispose(): void }

const Wp = (x: number, y: number, h = 0) => new THREE.Vector3(x - 7.5, h, y - 7.5);

export function create3D(canvas: HTMLCanvasElement, theme: Theme, s0: State): Board3D {
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || /Android [4-8]\b/.test(navigator.userAgent);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !lowEnd;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  scene.background = canvasTex(4, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, theme.top); gr.addColorStop(1, theme.bottom); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); });
  scene.fog = new THREE.Fog(theme.bottom, 34, 80);
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x443322, theme.night ? 0.6 : 1.0));
  const sun = new THREE.DirectionalLight(theme.night ? 0xb4c6ff : 0xfff1d6, theme.night ? 1.2 : 2.2);
  sun.position.set(8, 20, 10); sun.castShadow = !lowEnd; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 60 }); sun.shadow.bias = -0.0005;
  scene.add(sun);
  const mat = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o }));

  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(160, 160)), mat(theme.ground, { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.4; ground.receiveShadow = true; scene.add(ground);
  const sceneryG = new THREE.Group(); sceneryG.scale.setScalar(1.45); scene.add(sceneryG);
  scenery(sceneryG, theme, mat, keep);

  // board
  const boardTex = canvasTex(1536, 1536, (g) => drawBoard(g, 102.4, s0.players.map((p) => p.color), s0.cfg.boosts, theme.night));
  const frameM = mat(theme.frame, { roughness: 0.5 });
  const board = new THREE.Mesh(keep(new THREE.BoxGeometry(15.8, 0.45, 15.8)), frameM);
  board.position.y = -0.23; board.receiveShadow = true; board.castShadow = true; scene.add(board);
  const face = new THREE.Mesh(keep(new THREE.PlaneGeometry(15, 15)), keep(new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.7 })));
  face.rotation.x = -Math.PI / 2; face.position.y = 0.005; face.receiveShadow = true; scene.add(face);

  // tokens
  const bodyGeo = keep(new THREE.CylinderGeometry(0.1, 0.3, 0.5, 20)), baseGeo = keep(new THREE.CylinderGeometry(0.33, 0.36, 0.12, 24)), headGeo = keep(new THREE.SphereGeometry(0.2, 20, 16));
  const ringGeo = keep(new THREE.RingGeometry(0.4, 0.52, 32));
  const ringMat = keep(new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  interface TokObj { g: THREE.Group; ring: THREE.Mesh; tag: THREE.Sprite; label: string }
  const tokMats = new Map<string, THREE.MeshStandardMaterial>();
  const tokMat = (c: string) => { let m = tokMats.get(c); if (!m) { m = mat(c, { roughness: 0.25, metalness: 0.1 }); tokMats.set(c, m); } return m; };
  const toks: TokObj[][] = s0.players.map((pl) => pl.tokens.map(() => {
    const g = new THREE.Group();
    const m = tokMat(TOKEN[pl.color].main), d = tokMat(TOKEN[pl.color].dark);
    const base = new THREE.Mesh(baseGeo, d); base.position.y = 0.06; base.castShadow = true; g.add(base);
    const body = new THREE.Mesh(bodyGeo, m); body.position.y = 0.37; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(headGeo, m); head.position.y = 0.72; head.castShadow = true; g.add(head);
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; ring.visible = false; g.add(ring);
    const tag = new THREE.Sprite(keep(new THREE.SpriteMaterial({ depthTest: false, transparent: true }))); tag.scale.set(0.42, 0.42, 1); tag.position.y = 1.18; tag.visible = false; g.add(tag);
    scene.add(g);
    return { g, ring, tag, label: '' };
  }));
  // landing markers
  const markGeo = keep(new THREE.CircleGeometry(0.38, 28));
  const markMats = [keep(new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.5, depthWrite: false })), keep(new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.5, depthWrite: false }))];
  const marks = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(markGeo, markMats[0]); m.rotation.x = -Math.PI / 2; m.position.y = 0.025; m.visible = false; scene.add(m); return m; });

  // die
  const pip = (v: number, tint: string) => canvasTex(128, 128, (g) => {
    g.fillStyle = tint; g.fillRect(0, 0, 128, 128); g.fillStyle = v === 1 ? '#dc2626' : '#111';
    const P: Record<number, number[][]> = { 1: [[64, 64]], 2: [[34, 34], [94, 94]], 3: [[30, 30], [64, 64], [98, 98]], 4: [[34, 34], [94, 34], [34, 94], [94, 94]], 5: [[30, 30], [98, 30], [64, 64], [30, 98], [98, 98]], 6: [[34, 28], [94, 28], [34, 64], [94, 64], [34, 100], [94, 100]] };
    for (const [a, c] of P[v]) { g.beginPath(); g.arc(a, c, v === 1 ? 17 : 12, 0, 7); g.fill(); }
  });
  const faceVals = [3, 4, 1, 6, 2, 5];
  const matSets = new Map<string, THREE.MeshStandardMaterial[]>();
  const diceMatsFor = (tint: string) => { let m = matSets.get(tint); if (!m) { m = faceVals.map((v) => keep(new THREE.MeshStandardMaterial({ map: pip(v, tint), roughness: 0.3, emissive: '#fde047', emissiveIntensity: 0 }))); matSets.set(tint, m); } return m; };
  const die = new THREE.Mesh(keep(new THREE.BoxGeometry(0.85, 0.85, 0.85)), diceMatsFor('#fafafa')); die.castShadow = true; die.visible = false; scene.add(die);
  const upRot: Record<number, THREE.Euler> = { 1: new THREE.Euler(0, 0, 0), 6: new THREE.Euler(Math.PI, 0, 0), 2: new THREE.Euler(-Math.PI / 2, 0, 0), 5: new THREE.Euler(Math.PI / 2, 0, 0), 3: new THREE.Euler(0, 0, Math.PI / 2), 4: new THREE.Euler(0, 0, -Math.PI / 2) };
  const yardCentre = (p: number) => { const c = s0.players[p]?.color ?? 'red'; let x = 0, y = 0; for (let k = 0; k < 4; k++) { const q = boardXY(c, -1, k); x += q.x / 4; y += q.y / 4; } return { x, y }; };

  // particles
  const MAXP = lowEnd ? 220 : 600;
  const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3), pLife = new Float32Array(MAXP);
  const pVel = Array.from({ length: MAXP }, () => new THREE.Vector3());
  const pGeo = keep(new THREE.BufferGeometry()); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const points = new THREE.Points(pGeo, keep(new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  points.frustumCulled = false; scene.add(points);
  let pNext = 0; const tc = new THREE.Color();
  const burst = (at: THREE.Vector3, n: number, colors: string[], sp = 3, up = 3) => {
    n = Math.round(n * (lowEnd ? 0.45 : 1));
    for (let i = 0; i < n; i++) { const k = pNext++ % MAXP; pPos.set([at.x, at.y, at.z], k * 3); pVel[k].set((Math.random() - 0.5) * sp, Math.random() * up + 0.5, (Math.random() - 0.5) * sp); tc.set(colors[i % colors.length]); pCol.set([tc.r, tc.g, tc.b], k * 3); pLife[k] = 1; }
  };
  const flash = new THREE.PointLight('#ef4444', 0, 5); scene.add(flash);

  let shake = 0, last = 0, winT = -1;
  const camPos = new THREE.Vector3(0, 17.5, 12.5), camLook = new THREE.Vector3(0, 0, 0.8);
  function resize() {
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 0.9 ? 56 : 48; cam.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3), hit = new THREE.Vector3();

  function draw(v: ViewIn) {
    const { s, now } = v;
    const dt = Math.min(0.05, last ? now - last : 0.016); last = now;
    for (const f of v.fx) {
      const at = f.x !== undefined ? Wp(f.x, f.y!, 0.4) : null;
      if (f.kind === 'capture' && at) { shake = 0.4; flash.intensity = 18; flash.position.copy(at).setY(1.2); burst(at, 40, ['#ef4444', '#fde047', '#ffffff'], 4, 4); }
      else if (f.kind === 'home' && at) { burst(at, 36, ['#fde047', '#22c55e', '#ffffff', TOKEN[s.players[f.p ?? 0].color].main], 3, 4); }
      else if (f.kind === 'enter' && at) burst(at, 18, [TOKEN[s.players[f.p ?? 0].color].main, '#ffffff'], 2.5, 2.5);
      else if (f.kind === 'boost' && at) burst(at, 24, ['#facc15', '#38bdf8'], 3, 2);
      else if (f.kind === 'land' && at && v.focus && f.p === v.focus[0]) burst(Wp(f.x!, f.y!, 0.05), 3, ['#ffffff'], 0.8, 0.4);
      else if (f.kind === 'six') burst(die.position.clone(), 22, ['#fde047', '#f97316'], 2.5, 2.5);
      else if (f.kind === 'won') { winT = now; for (let i = 0; i < 6; i++) burst(new THREE.Vector3((i - 2.5) * 2.8, 3 + Math.random(), -2 - Math.random() * 3), 80, ['#fde047', '#f472b6', '#22d3ee', '#a3e635', '#ffffff'], 7, 7); }
      else if (f.kind === 'lost') shake = 0.25;
    }
    flash.intensity = Math.max(0, flash.intensity - dt * 36);
    // tokens
    const hi = new Set(v.highlight.tokens.map((x) => `${x.p}:${x.t}`));
    for (const q of spread(v.pieces)) {
      const o = toks[q.p]?.[q.t]; if (!o) continue;
      const lifted = hi.has(`${q.p}:${q.t}`);
      const bob = lifted ? 0.12 + Math.sin(now * 6 + q.t) * 0.08 : 0;
      o.g.position.copy(Wp(q.x, q.y, q.h * 1.4 + bob));
      o.g.rotation.y = q.spin;
      o.g.scale.setScalar(Math.max(0.01, q.s) * (q.n > 2 ? 0.82 : 1));
      o.ring.visible = lifted; o.ring.position.y = 0.02 - bob;
      o.g.visible = !s.players[q.p]?.left;
      const want = v.labels[q.p]?.[q.t] ?? '';
      if (o.label !== want) {
        o.label = want; o.tag.visible = !!want;
        if (want) {
          const col = TOKEN[s.players[q.p].color].main;
          (o.tag.material as THREE.SpriteMaterial).map = canvasTex(64, 64, (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(32, 32, 28, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = col; c.stroke(); c.fillStyle = '#111'; c.font = '900 34px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(want, 32, 35); });
          (o.tag.material as THREE.SpriteMaterial).needsUpdate = true;
        }
      }
    }
    ringMat.opacity = 0.6 + Math.sin(now * 7) * 0.3;
    marks.forEach((m, i) => { const t = v.highlight.targets[i]; m.visible = !!t; if (t) { m.position.copy(Wp(t.x, t.y, 0.025)); m.material = markMats[t.good ? 0 : 1]; (m.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(now * 6) * 0.15; } });
    // die: tumbles in the roller's corner
    if (v.dice) {
      const t = now - v.dice.t0, roll = Math.min(1, t / 0.75);
      die.visible = true; die.material = diceMatsFor(v.dice.tint);
      const yc = yardCentre(v.dice.who), home = Wp(yc.x, yc.y, 0);
      die.position.set(home.x - (1 - roll) * 2.5, 0.43 + Math.abs(Math.sin(roll * Math.PI * 3)) * (1 - roll) * 2 + (roll >= 1 ? Math.sin(now * 4) * 0.04 : 0), home.z - (1 - roll) * 1.5);
      const e = upRot[v.dice.val]; const sp = (1 - roll) * 14;
      die.rotation.set(e.x + sp * 1.1, 0.3 + sp, e.z + sp * 0.7);
      for (const m of die.material as THREE.MeshStandardMaterial[]) m.emissiveIntensity = roll >= 1 && v.dice.val === 6 ? 0.25 + Math.sin(now * 8) * 0.1 : 0;
    } else die.visible = false;
    // particles
    for (let i = 0; i < MAXP; i++) {
      if (pLife[i] <= 0) { pPos[i * 3 + 1] = -50; continue; }
      pLife[i] -= dt * 0.8; pVel[i].y -= 6 * dt;
      pPos[i * 3] += pVel[i].x * dt; pPos[i * 3 + 1] += pVel[i].y * dt; pPos[i * 3 + 2] += pVel[i].z * dt;
      if (pPos[i * 3 + 1] < 0.02) { pPos[i * 3 + 1] = 0.02; pVel[i].y *= -0.3; pVel[i].x *= 0.7; pVel[i].z *= 0.7; }
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
    // camera
    shake = Math.max(0, shake - dt * 1.1);
    const fp = v.focus ? v.pieces[v.focus[0]]?.[v.focus[1]] : null;
    const fx = fp ? (fp.x - 7.5) * 0.25 : 0, fz = fp ? (fp.y - 7.5) * 0.2 : 0;
    let target = new THREE.Vector3(fx * 0.6, 17.5 - (fp ? 0.6 : 0), 12.5 + fz * 0.4);
    if (winT >= 0) { const a = (now - winT) * 0.3; target = new THREE.Vector3(Math.sin(a) * 15, 13, Math.cos(a) * 15); }
    camPos.lerp(target, Math.min(1, dt * 2.2));
    camLook.lerp(new THREE.Vector3(fx, 0, winT >= 0 ? 0 : fz * 0.5 + 0.8), Math.min(1, dt * 2.2));
    cam.position.set(camPos.x + (Math.random() - 0.5) * shake, camPos.y + (Math.random() - 0.5) * shake, camPos.z);
    cam.lookAt(camLook);
    renderer.render(scene, cam);
  }
  function pick(clientX: number, clientY: number) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), cam);
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    return { x: hit.x + 7.5, y: hit.z + 7.5 };
  }
  return { draw, pick, dispose() { ro.disconnect(); for (const d of disposables) d.dispose(); renderer.dispose(); } };
}
