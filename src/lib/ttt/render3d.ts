/**
 * Tic Tac Toe 3D view (Three.js, downloaded only when used).
 * - A dark glass board with glowing neon grid lines (9 small boards for
 *   Ultimate), standing in the level's place (shared scenery).
 * - Your ⚡ marks are glowing cyan crosses, the bot's 💜 purple rings; they
 *   drop in and bounce. Bombs blow marks away with a flash and camera shake,
 *   swaps flip a mark over, locks show the moves left.
 * - Won small boards get a big mark on top; the small board you must play
 *   in glows. The winning line is a golden laser, the camera swings round
 *   and fireworks go off. Low-end phones get fewer particles, no shadows.
 */
import * as THREE from 'three';
import { K_BLOCK, K_BOMB, K_LOCK, K_STAR, K_SWAP, type Ev, type State } from './engine';
import { bounceOut, cellRect, HALF, subRect, Tracker } from './view';
import { isMacroLine, type Highlight } from './draw';
import { MARK, type Theme } from './theme';
import { scenery } from '../snl/render3d';

export interface ViewIn { s: State; evs: Ev[]; now: number; highlight: Highlight }
export interface Board3D { draw(v: ViewIn): void; pick(clientX: number, clientY: number): { x: number; y: number } | null; dispose(): void }
const Wp = (x: number, y: number, h = 0) => new THREE.Vector3(x, h, y);

export function create3D(canvas: HTMLCanvasElement, theme: Theme, s0: State): Board3D {
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || /Android [4-8]\b/.test(navigator.userAgent);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !lowEnd;
  const scene = new THREE.Scene();
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t; };
  scene.background = canvasTex(4, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, theme.top); gr.addColorStop(1, theme.bottom); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); });
  scene.fog = new THREE.Fog(theme.bottom, 26, 60);
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x443322, theme.night ? 0.55 : 0.85));
  const sun = new THREE.DirectionalLight(theme.night ? 0xb4c6ff : 0xfff1d6, theme.night ? 1 : 1.8);
  sun.position.set(5, 16, 7); sun.castShadow = !lowEnd; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
  scene.add(sun);
  const mat = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o }));
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(120, 120)), mat(theme.ground, { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.4; ground.receiveShadow = true; scene.add(ground);
  scenery(scene, theme, mat, keep);

  // board
  const frame = new THREE.Mesh(keep(new THREE.BoxGeometry(2 * HALF + 0.9, 0.4, 2 * HALF + 0.9)), mat(theme.frame, { roughness: 0.45 }));
  frame.position.y = -0.21; frame.receiveShadow = true; frame.castShadow = true; scene.add(frame);
  const glass = new THREE.Mesh(keep(new THREE.BoxGeometry(2 * HALF + 0.2, 0.06, 2 * HALF + 0.2)), mat('#0b1020', { roughness: 0.2, metalness: 0.4 }));
  glass.position.y = 0.01; glass.receiveShadow = true; scene.add(glass);
  const lineM = keep(new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.4 }));
  const addLines = (cx: number, cy: number, size: number, k: number, thick: number) => {
    for (let i = 1; i < k; i++) {
      const o = -size / 2 + (size / k) * i;
      const a = new THREE.Mesh(keep(new THREE.BoxGeometry(thick, 0.05, size - 0.2)), lineM); a.position.set(cx + o, 0.06, cy); scene.add(a);
      const b = new THREE.Mesh(keep(new THREE.BoxGeometry(size - 0.2, 0.05, thick)), lineM); b.position.set(cx, 0.06, cy + o); scene.add(b);
    }
  };
  const ult = s0.cfg.ultimate;
  const subGlow: THREE.Mesh[] = [];
  if (ult) for (let b = 0; b < 9; b++) {
    const r = subRect(b); addLines(r.x, r.y, r.size, 3, 0.05);
    const gm = new THREE.Mesh(keep(new THREE.PlaneGeometry(r.size, r.size)), keep(new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0, depthWrite: false })));
    gm.rotation.x = -Math.PI / 2; gm.position.set(r.x, 0.045, r.y); scene.add(gm); subGlow.push(gm);
  } else addLines(0, 0, 2 * HALF, s0.cfg.n, 0.08);
  const cs = cellRect(s0, 0).size;

  // marks
  const xGeo = keep(new THREE.BoxGeometry(0.9, 0.22, 0.18)), oGeo = keep(new THREE.TorusGeometry(0.33, 0.09, 12, 32));
  const markMat = (p: number) => keep(new THREE.MeshStandardMaterial({ color: MARK[p as 1 | 2].main, emissive: MARK[p as 1 | 2].main, emissiveIntensity: 0.9, roughness: 0.25 }));
  const mats = { 1: markMat(1), 2: markMat(2) };
  const makeMark = (p: number) => {
    const g = new THREE.Group();
    if (p === 1) { for (const r of [Math.PI / 4, -Math.PI / 4]) { const m = new THREE.Mesh(xGeo, mats[1]); m.rotation.y = r; m.castShadow = true; g.add(m); } }
    else { const m = new THREE.Mesh(oGeo, mats[2]); m.rotation.x = Math.PI / 2; m.castShadow = true; g.add(m); }
    return g;
  };
  const cellObjs: (THREE.Group | null)[] = [];
  const cellOwner: number[] = [];
  const goneObjs: { g: THREE.Group; t0: number; v: THREE.Vector3 }[] = [];
  const tr = new Tracker();
  // specials
  const specialObjs = new Map<number, THREE.Object3D>();
  const stoneM = mat('#57534e', { roughness: 0.9 }), bombM = mat('#111827', { roughness: 0.3, metalness: 0.5 }), fuseM = keep(new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#f97316', emissiveIntensity: 2 }));
  const goldM = mat('#facc15', { roughness: 0.3, metalness: 0.6, emissive: '#a16207', emissiveIntensity: 0.4 }), swapM = keep(new THREE.MeshStandardMaterial({ color: '#a78bfa', emissive: '#7c3aed', emissiveIntensity: 1.2 }));
  const starShape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.14 : 0.32; if (i) starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const starGeo = keep(new THREE.ExtrudeGeometry(starShape, { depth: 0.08, bevelEnabled: false }));
  const lockTex = new Map<number, THREE.Texture>();
  const lockLabel = (n: number) => { let t = lockTex.get(n); if (!t) { t = canvasTex(64, 64, (g) => { g.fillStyle = '#facc15'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '900 34px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 32, 35); }); lockTex.set(n, t); } return t; };
  function buildSpecial(i: number, kind: number) {
    const r = cellRect(s0, i), sc = r.size / 1.0;
    let o: THREE.Object3D;
    if (kind === K_BLOCK) { o = new THREE.Mesh(keep(new THREE.BoxGeometry(r.size * 0.84, 0.5, r.size * 0.84)), stoneM); o.position.y = 0.25; o.castShadow = true; }
    else if (kind === K_BOMB) { const g = new THREE.Group(); const b = new THREE.Mesh(keep(new THREE.SphereGeometry(0.26, 18, 14)), bombM); b.position.y = 0.28; g.add(b); const f = new THREE.Mesh(keep(new THREE.SphereGeometry(0.07, 8, 8)), fuseM); f.position.set(0.12, 0.58, 0); g.add(f); o = g; }
    else if (kind === K_SWAP) { o = new THREE.Mesh(keep(new THREE.TorusGeometry(0.3, 0.05, 8, 28)), swapM); o.rotation.x = Math.PI / 2; o.position.y = 0.1; }
    else if (kind === K_STAR) { o = new THREE.Mesh(starGeo, goldM); o.rotation.x = -Math.PI / 2; o.position.y = 0.08; }
    else { const g = new THREE.Group(); const box = new THREE.Mesh(keep(new THREE.BoxGeometry(0.5, 0.38, 0.4)), goldM); box.position.y = 0.2; g.add(box); const sp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: lockLabel(1), depthTest: false }))); sp.scale.set(0.38, 0.38, 1); sp.position.y = 0.75; sp.name = 'label'; g.add(sp); o = g; }
    o.position.x = r.x; o.position.z = r.y; o.scale.multiplyScalar(Math.min(1.4, sc)); o.userData.kind = kind;
    scene.add(o); specialObjs.set(i, o);
  }
  // highlight discs
  const hiM = keep(new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.4, depthWrite: false }));
  const lastM = keep(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, depthWrite: false }));
  const disc = keep(new THREE.PlaneGeometry(cs * 0.9, cs * 0.9));
  const hint = new THREE.Mesh(disc, hiM); hint.rotation.x = -Math.PI / 2; hint.position.y = 0.05; hint.visible = false; scene.add(hint);
  const last = new THREE.Mesh(disc, lastM); last.rotation.x = -Math.PI / 2; last.position.y = 0.046; last.visible = false; scene.add(last);
  // won small boards (big marks)
  const subObjs = new Map<number, { g: THREE.Group; t0: number }>();
  // laser
  const beamM = keep(new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#fde047', emissiveIntensity: 3 }));
  const beam = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.09, 0.09, 1, 12)), beamM); beam.visible = false; scene.add(beam);
  let beamInfo: { a: THREE.Vector3; b: THREE.Vector3; t0: number } | null = null;
  const glow = new THREE.PointLight('#fde047', 0, 8); scene.add(glow);
  const flash = new THREE.PointLight('#fb923c', 0, 10); scene.add(flash);

  // particles
  const MAXP = lowEnd ? 220 : 600;
  const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3), pLife = new Float32Array(MAXP);
  const pVel = Array.from({ length: MAXP }, () => new THREE.Vector3());
  const pGeo = keep(new THREE.BufferGeometry()); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const points = new THREE.Points(pGeo, keep(new THREE.PointsMaterial({ size: 0.13, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  points.frustumCulled = false; scene.add(points);
  let pNext = 0; const tc = new THREE.Color();
  const burst = (at: THREE.Vector3, n: number, colors: string[], sp = 3, up = 3) => {
    n = Math.round(n * (lowEnd ? 0.45 : 1));
    for (let i = 0; i < n; i++) { const k = pNext++ % MAXP; pPos.set([at.x, at.y, at.z], k * 3); pVel[k].set((Math.random() - 0.5) * sp, Math.random() * up + 0.5, (Math.random() - 0.5) * sp); tc.set(colors[i % colors.length]); pCol.set([tc.r, tc.g, tc.b], k * 3); pLife[k] = 1; }
  };

  let shake = 0, lastT = 0, winT = -1;
  const camPos = new THREE.Vector3(0, 12.5, 8.8), camLook = new THREE.Vector3(0, 0, 0.6);
  function resize() { const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 0.9 ? 50 : 44; cam.updateProjectionMatrix(); }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.05), hit = new THREE.Vector3();

  function clearRound() {
    for (const g of subObjs.values()) scene.remove(g.g); subObjs.clear();
    beamInfo = null; beam.visible = false; winT = -1;
  }

  function draw(v: ViewIn) {
    const { s, now } = v;
    const dt = Math.min(0.05, lastT ? now - lastT : 0.016); lastT = now;
    for (const e of v.evs) {
      if (e.k === 'place') { const r = cellRect(s, e.c); burst(Wp(r.x, r.y, 0.3), 12, [MARK[e.p as 1 | 2].main, '#ffffff'], 2, 1.5); }
      else if (e.k === 'bomb') { const r = cellRect(s, e.c); burst(Wp(r.x, r.y, 0.4), 70, ['#f97316', '#facc15', '#ef4444', '#ffffff'], 6, 5); shake = 0.5; flash.intensity = 30; flash.position.copy(Wp(r.x, r.y, 1.5)); }
      else if (e.k === 'swap') { const r = cellRect(s, e.flipped); burst(Wp(r.x, r.y, 0.4), 26, ['#a78bfa', '#f0abfc'], 3, 2.5); }
      else if (e.k === 'unlock') { const r = cellRect(s, e.c); burst(Wp(r.x, r.y, 0.4), 18, ['#facc15', '#ffffff'], 2, 2); }
      else if (e.k === 'sub') {
        const r = subRect(e.b);
        if (e.p !== 3) { const g = makeMark(e.p); g.scale.setScalar(r.size * 0.75); g.position.set(r.x, 0.5, r.y); scene.add(g); subObjs.set(e.b, { g, t0: now }); burst(Wp(r.x, r.y, 0.6), 40, [MARK[e.p as 1 | 2].main, '#ffffff'], 4, 3); }
      }
      else if (e.k === 'line') {
        const macro = s.cfg.ultimate && isMacroLine(e.cells);
        const A = macro ? subRect(e.cells[0]) : cellRect(s, e.cells[0]), B = macro ? subRect(e.cells[e.cells.length - 1]) : cellRect(s, e.cells[e.cells.length - 1]);
        beamInfo = { a: Wp(A.x, A.y, macro ? 0.9 : 0.45), b: Wp(B.x, B.y, macro ? 0.9 : 0.45), t0: now };
      }
      else if (e.k === 'round') clearRound();
      else if (e.k === 'won') { winT = now; for (let i = 0; i < 6; i++) burst(new THREE.Vector3((i - 2.5) * 2.2, 3 + Math.random(), -1 - Math.random() * 3), 80, ['#fde047', '#f472b6', '#22d3ee', '#a3e635', '#ffffff'], 7, 7); }
      else if (e.k === 'lost') shake = 0.3;
    }
    if (!s.board.some((x) => x) && !s.winLine && beamInfo) clearRound();
    // marks follow the board
    tr.sync(s.board, now);
    s.board.forEach((p, i) => {
      if (cellOwner[i] !== p) {
        const old = cellObjs[i];
        if (old) { goneObjs.push({ g: old, t0: now, v: new THREE.Vector3((Math.random() - 0.5) * 6, 4 + Math.random() * 3, (Math.random() - 0.5) * 6) }); }
        cellObjs[i] = p ? makeMark(p) : null; cellOwner[i] = p;
        if (cellObjs[i]) { const r = cellRect(s, i); cellObjs[i]!.position.set(r.x, 0.2, r.y); cellObjs[i]!.scale.setScalar(r.size); scene.add(cellObjs[i]!); }
      }
      const o = cellObjs[i]; if (!o) return;
      const a = tr.cells[i], k = Math.min(1, (now - a.t0) / 0.45);
      const r = cellRect(s, i);
      o.position.y = 0.2 + (1 - bounceOut(k)) * 3;
      o.rotation.y = a.from ? (1 - k) * Math.PI * 2 : (1 - k) * 1.5;
      const pulse = beamInfo && !s.cfg.ultimate && s.winLine?.includes(i) && now - beamInfo.t0 > 0.3 ? 1 + Math.sin(now * 10) * 0.1 : 1;
      o.scale.setScalar(r.size * pulse);
    });
    for (let i = goneObjs.length - 1; i >= 0; i--) {
      const gobj = goneObjs[i], k = now - gobj.t0;
      gobj.g.position.addScaledVector(gobj.v, dt); gobj.v.y -= 12 * dt; gobj.g.rotation.x += dt * 8;
      if (k > 1.2) { scene.remove(gobj.g); goneObjs.splice(i, 1); }
    }
    // specials follow the board kinds
    s.kinds.forEach((kind, i) => {
      const o = specialObjs.get(i);
      const show = kind && !(s.board[i] && kind !== K_STAR && kind !== K_BLOCK);
      if (show && (!o || o.userData.kind !== kind)) { if (o) scene.remove(o); buildSpecial(i, kind); }
      else if (!show && o) { scene.remove(o); specialObjs.delete(i); }
      const ob = specialObjs.get(i); if (!ob) return;
      if (kind === K_SWAP) ob.rotation.z += dt * 3;
      if (kind === K_STAR) ob.rotation.z += dt * 1.5;
      if (kind === K_BOMB) { const f = (ob as THREE.Group).children[1]; if (f) f.scale.setScalar(0.8 + Math.random() * 0.6); }
      if (kind === K_LOCK) {
        const left = s.unlockAt[i] - s.totalMoves;
        const sp = (ob as THREE.Group).getObjectByName('label') as THREE.Sprite | undefined;
        if (left <= 0) { scene.remove(ob); specialObjs.delete(i); }
        else if (sp) (sp.material as THREE.SpriteMaterial).map = lockLabel(left);
      }
    });
    // highlights
    const h = v.highlight.hint;
    hint.visible = h >= 0; if (h >= 0) { const r = cellRect(s, h); hint.position.set(r.x, 0.05, r.y); hiM.opacity = 0.3 + Math.sin(now * 8) * 0.15; }
    last.visible = s.lastMove >= 0 && !!s.board[s.lastMove]; if (last.visible) { const r = cellRect(s, s.lastMove); last.position.set(r.x, 0.046, r.y); }
    subGlow.forEach((m, b) => { (m.material as THREE.MeshBasicMaterial).opacity = v.highlight.allowed.includes(b) ? 0.14 + Math.sin(now * 5) * 0.06 : 0; });
    for (const [, o] of subObjs) { const k = Math.min(1, (now - o.t0) / 0.5); o.g.position.y = 0.5 + (1 - bounceOut(k)) * 4; o.g.rotation.y += dt * 0.6; }
    // laser
    if (beamInfo) {
      const k = Math.min(1, (now - beamInfo.t0) / 0.45);
      const end = beamInfo.a.clone().lerp(beamInfo.b, k), mid = beamInfo.a.clone().add(end).multiplyScalar(0.5), len = Math.max(0.01, beamInfo.a.distanceTo(end));
      beam.visible = true; beam.position.copy(mid); beam.scale.set(1, len, 1);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(beamInfo.a).normalize().lengthSq() ? end.clone().sub(beamInfo.a).normalize() : new THREE.Vector3(1, 0, 0));
      glow.position.copy(end).setY(1.2); glow.intensity = 10 + Math.sin(now * 12) * 3;
      if (k < 1) burst(end, 3, ['#fde047', '#ffffff'], 1, 1);
    } else { beam.visible = false; glow.intensity = 0; }
    flash.intensity = Math.max(0, flash.intensity - dt * 50);
    // particles
    for (let i = 0; i < MAXP; i++) {
      if (pLife[i] <= 0) { pPos[i * 3 + 1] = -50; continue; }
      pLife[i] -= dt * 0.8; pVel[i].y -= 6 * dt;
      pPos[i * 3] += pVel[i].x * dt; pPos[i * 3 + 1] += pVel[i].y * dt; pPos[i * 3 + 2] += pVel[i].z * dt;
      if (pPos[i * 3 + 1] < 0.05) { pPos[i * 3 + 1] = 0.05; pVel[i].y *= -0.3; pVel[i].x *= 0.7; pVel[i].z *= 0.7; }
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
    // camera: gentle breathing; swings round on a win
    shake = Math.max(0, shake - dt * 1.2);
    let target = new THREE.Vector3(Math.sin(now * 0.25) * 0.4, 12.5, 8.8);
    if (winT >= 0) { const a = (now - winT) * 0.35; target = new THREE.Vector3(Math.sin(a) * 10, 9, Math.cos(a) * 10); }
    camPos.lerp(target, Math.min(1, dt * 2));
    camLook.lerp(new THREE.Vector3(0, 0, winT >= 0 ? 0 : 0.6), Math.min(1, dt * 2));
    cam.position.set(camPos.x + (Math.random() - 0.5) * shake, camPos.y + (Math.random() - 0.5) * shake, camPos.z);
    cam.lookAt(camLook);
    renderer.render(scene, cam);
  }
  function pick(clientX: number, clientY: number) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), cam);
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    return { x: hit.x, y: hit.z };
  }
  return { draw, pick, dispose() { ro.disconnect(); for (const d of disposables) d.dispose(); renderer.dispose(); } };
}
