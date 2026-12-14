/**
 * Snakes & Ladders 3D view (Three.js, downloaded only when used).
 * - The board is a wooden 10×10 board (numbers + special squares drawn on
 *   it); the place's scenery stands around it.
 * - Snakes are striped 3D bodies with eyes and a tongue; they sway. When a
 *   piece lands on a head the snake lunges (bite), the camera shakes and the
 *   piece slides down its body. Moving snakes swap their head every round.
 * - Ladders are wooden; the camera tilts up as a piece climbs.
 * - Two dice tumble across the board when rolled.
 * - Stars spin above their squares and burst when collected; portals
 *   swirl; shields glow around the piece that has one.
 * - The camera follows the moving piece; winning = fireworks + slow orbit.
 * Low-end phones get fewer particles and no shadows.
 */
import * as THREE from 'three';
import { cellXY, snakeHead, snakePath, type State } from './engine';
import type { FxNow, Piece } from './anim';
import { PIECE_COLORS, SPECIAL_ICON, type Theme } from './theme';

export interface DiceView { vals: number[]; t0: number; tint: string; pick: number | null }
export interface ViewIn { s: State; pieces: Piece[]; fx: FxNow[]; dice: DiceView | null; now: number; focus: number; highlight: { cell: number; good: boolean }[]; labels: string[] }
export interface Board3D { draw(v: ViewIn): void; dispose(): void }

// board coords (x, y) → world (x, 0, -y)
const W = (x: number, y: number, h = 0) => new THREE.Vector3(x, h, -y);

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
  scene.fog = new THREE.Fog(theme.bottom, 26, 60);
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x443322, theme.night ? 0.55 : 0.95));
  const sun = new THREE.DirectionalLight(theme.night ? 0xb4c6ff : 0xfff1d6, theme.night ? 1.1 : 2.2);
  sun.position.set(6, 16, 8); sun.castShadow = !lowEnd; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 }); sun.shadow.bias = -0.0005;
  scene.add(sun);
  const mat = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o }));

  // ground + scenery
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(120, 120)), mat(theme.ground, { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.4; ground.receiveShadow = true; scene.add(ground);
  scenery(scene, theme, mat, keep);

  // board
  const b = s0.cfg.board;
  const boardTex = canvasTex(1024, 1024, (g) => {
    const c = 102.4;
    for (let n = 1; n <= 100; n++) {
      const { x, y } = cellXY(n); const px = (x + 4.5) * c, py = (9 - (y + 4.5)) * c;
      const row = Math.floor((n - 1) / 10), col = (n - 1) % 10;
      g.fillStyle = (row + col) % 3 === 0 ? theme.cellC : (row + col) % 2 ? theme.cellB : theme.cellA;
      g.fillRect(px, py, c, c);
      g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; g.strokeRect(px + 1, py + 1, c - 2, c - 2);
      g.fillStyle = theme.num; g.globalAlpha = 0.75; g.font = '800 26px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText(String(n), px + 7, py + 6); g.globalAlpha = 1;
      const sp = b.specials[n];
      if (sp && sp !== 'star') { g.font = '48px "Noto Color Emoji", "Apple Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SPECIAL_ICON[sp], px + c / 2, py + c / 2 + 8); }
    }
    g.font = '50px "Noto Color Emoji", "Apple Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const f = cellXY(100); g.fillText('🏁', (f.x + 4.5) * c + c / 2, (9 - (f.y + 4.5)) * c + c / 2 + 8);
  });
  const frameM = mat(theme.frame, { roughness: 0.5 });
  const top = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.75 }); keep(top);
  const board = new THREE.Mesh(keep(new THREE.BoxGeometry(10.6, 0.4, 10.6)), [frameM, frameM, top, frameM, frameM, frameM]);
  board.position.y = -0.2; board.receiveShadow = true; scene.add(board);
  board.material = [frameM, frameM, frameM, frameM, frameM, frameM];
  const face = new THREE.Mesh(keep(new THREE.PlaneGeometry(10, 10)), top); face.rotation.x = -Math.PI / 2; face.position.y = 0.005; face.receiveShadow = true; scene.add(face);
  // start pad
  const pad = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.42, 0.46, 0.12, 24)), mat('#78716c')); pad.position.copy(W(cellXY(0).x, cellXY(0).y, 0.0)); scene.add(pad);

  // highlight squares (dice preview)
  const hiMats = [new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.45, depthWrite: false }), new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.45, depthWrite: false })]; hiMats.forEach(keep);
  const hiGeo = keep(new THREE.PlaneGeometry(0.96, 0.96));
  const his = [0, 1].map(() => { const m = new THREE.Mesh(hiGeo, hiMats[0]); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.visible = false; scene.add(m); return m; });

  // ladders
  const ladM = mat(theme.ladder, { roughness: 0.55 }), rungM = mat('#d97706', { roughness: 0.5 });
  for (const l of b.ladders) {
    const A = cellXY(l.foot), B = cellXY(l.top);
    const a = W(A.x, A.y, 0.14), bb = W(B.x, B.y, 0.14);
    const dir = bb.clone().sub(a), len = dir.length(); dir.normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(0.2);
    const g = new THREE.Group();
    for (const sgn of [-1, 1]) {
      const r = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.05, 0.05, len + 0.2, 8)), ladM);
      r.position.copy(a.clone().add(bb).multiplyScalar(0.5).add(side.clone().multiplyScalar(sgn)));
      r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); r.castShadow = true; g.add(r);
    }
    for (let d = 0.3; d < len; d += 0.38) {
      const r = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 6)), rungM);
      r.position.copy(a.clone().add(dir.clone().multiplyScalar(d))); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), side.clone().normalize()); r.castShadow = true; g.add(r);
    }
    scene.add(g);
  }

  // snakes
  interface SnakeObj { idx: number; group: THREE.Group; body: THREE.Mesh; head: THREE.Group; headCell: number; color: string; bite: number }
  const snakes: SnakeObj[] = [];
  const stripeTex = (color: string) => canvasTex(256, 32, (g) => { g.fillStyle = color; g.fillRect(0, 0, 256, 32); g.fillStyle = 'rgba(255,255,255,.28)'; for (let i = 0; i < 256; i += 32) { g.beginPath(); g.ellipse(i + 16, 16, 9, 6, 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 26, 256, 6); });
  function buildSnake(i: number, headCell: number, tail: number, color: string): SnakeObj {
    const group = new THREE.Group();
    const pts = snakePath(headCell, tail, 40).map((p, k, arr) => W(p.x, p.y, 0.12 + Math.sin((k / (arr.length - 1)) * Math.PI) * 0.12));
    const curve = new THREE.CatmullRomCurve3(pts);
    const t = stripeTex(color); t.wrapS = THREE.RepeatWrapping; t.repeat.set(Math.max(2, Math.round(curve.getLength() * 1.3)), 1);
    const body = new THREE.Mesh(keep(new THREE.TubeGeometry(curve, 80, 0.14, 10)), keep(new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 })));
    body.castShadow = true; group.add(body);
    const tailTip = new THREE.Mesh(keep(new THREE.ConeGeometry(0.14, 0.4, 10)), mat(color)); tailTip.position.copy(pts[pts.length - 1]);
    tailTip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pts[pts.length - 1].clone().sub(pts[pts.length - 3]).normalize()); group.add(tailTip);
    const head = new THREE.Group();
    const skull = new THREE.Mesh(keep(new THREE.SphereGeometry(0.26, 20, 16)), mat(color, { roughness: 0.3 })); skull.scale.set(1.1, 0.7, 1.35); skull.castShadow = true; head.add(skull);
    for (const sx of [-0.12, 0.12]) { const e = new THREE.Mesh(keep(new THREE.SphereGeometry(0.07, 10, 10)), mat('#ffffff')); e.position.set(sx, 0.13, 0.16); head.add(e); const pu = new THREE.Mesh(keep(new THREE.SphereGeometry(0.035, 8, 8)), mat('#111111')); pu.position.set(sx, 0.15, 0.21); head.add(pu); }
    const tongue = new THREE.Mesh(keep(new THREE.BoxGeometry(0.04, 0.015, 0.28)), mat('#dc2626')); tongue.position.set(0, -0.02, 0.45); head.add(tongue);
    head.position.copy(pts[0]).add(new THREE.Vector3(0, 0.12, 0));
    head.lookAt(pts[0].clone().sub(pts[3]).add(head.position));
    group.add(head);
    scene.add(group);
    return { idx: i, group, body, head, headCell, color, bite: -1 };
  }
  b.snakes.forEach((sn, i) => snakes.push(buildSnake(i, snakeHead(s0, sn), sn.tail, theme.snakes[i % theme.snakes.length])));

  // stars, portals
  const starShape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.13 : 0.3, a = (i / 10) * Math.PI * 2 - Math.PI / 2; if (i) starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const starGeo = keep(new THREE.ExtrudeGeometry(starShape, { depth: 0.08, bevelEnabled: false }));
  const starM = mat('#facc15', { emissive: '#f59e0b', emissiveIntensity: 0.5, metalness: 0.3, roughness: 0.3 });
  const starMeshes = new Map<number, THREE.Mesh>();
  for (const c of s0.stars) { const m = new THREE.Mesh(starGeo, starM); const p = cellXY(c); m.position.copy(W(p.x, p.y, 0.55)); m.castShadow = true; scene.add(m); starMeshes.set(c, m); }
  const portalRings: THREE.Mesh[] = [];
  for (const pr of b.portals) for (const c of pr) { const m = new THREE.Mesh(keep(new THREE.TorusGeometry(0.34, 0.05, 8, 32)), keep(new THREE.MeshBasicMaterial({ color: '#a78bfa' }))); const p = cellXY(c); m.position.copy(W(p.x, p.y, 0.1)); m.rotation.x = Math.PI / 2; scene.add(m); portalRings.push(m); }

  // pieces
  const pieceObjs = s0.players.map((pl, i) => {
    const g = new THREE.Group(); const color = PIECE_COLORS[i];
    const base = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.2, 0.26, 0.1, 20)), mat(color, { roughness: 0.3 })); base.position.y = 0.05;
    const bodyM = new THREE.Mesh(keep(new THREE.ConeGeometry(0.18, 0.46, 20)), mat(color, { roughness: 0.3 })); bodyM.position.y = 0.3;
    const headM = new THREE.Mesh(keep(new THREE.SphereGeometry(0.13, 16, 12)), mat(color, { roughness: 0.25 })); headM.position.y = 0.58;
    g.add(base, bodyM, headM); g.traverse((o) => { o.castShadow = true; });
    if (!pl.bot) { const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(0.3, 0.03, 8, 32)), keep(new THREE.MeshBasicMaterial({ color: '#ffffff' }))); ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; g.add(ring); }
    const shield = new THREE.Mesh(keep(new THREE.SphereGeometry(0.42, 20, 14)), keep(new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.22, depthWrite: false })));
    shield.position.y = 0.35; shield.visible = false; g.add(shield);
    const lt = canvasTex(64, 64, (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(32, 32, 28, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = color; c.stroke(); c.fillStyle = '#111'; c.font = '900 34px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), 32, 35); });
    const tag = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: lt, depthTest: false })));
    tag.scale.set(0.34, 0.34, 1); tag.position.y = 0.98; tag.renderOrder = 5; g.add(tag);
    scene.add(g);
    return { g, shield, tag, label: String(i + 1) };
  });

  // dice
  const pip = (v: number, tint = '#fafafa') => canvasTex(128, 128, (g) => {
    g.fillStyle = tint; g.fillRect(0, 0, 128, 128); g.fillStyle = v === 1 ? '#dc2626' : '#111';
    const P: Record<number, number[][]> = { 1: [[64, 64]], 2: [[34, 34], [94, 94]], 3: [[30, 30], [64, 64], [98, 98]], 4: [[34, 34], [94, 34], [34, 94], [94, 94]], 5: [[30, 30], [98, 30], [64, 64], [30, 98], [98, 98]], 6: [[34, 28], [94, 28], [34, 64], [94, 64], [34, 100], [94, 100]] };
    for (const [a, c] of P[v]) { g.beginPath(); g.arc(a, c, v === 1 ? 17 : 12, 0, 7); g.fill(); }
  });
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z → values 3,4,1,6,2,5
  const faceVals = [3, 4, 1, 6, 2, 5];
  const matSets = new Map<string, THREE.MeshStandardMaterial[]>();
  const diceMatsFor = (tint: string) => {
    let m = matSets.get(tint);
    if (!m) { m = faceVals.map((v) => keep(new THREE.MeshStandardMaterial({ map: pip(v, tint), roughness: 0.3, emissive: '#fde047', emissiveIntensity: 0 }))); matSets.set(tint, m); }
    return m;
  };
  const diceMats = diceMatsFor('#fafafa');
  const diceGeo = keep(new THREE.BoxGeometry(0.62, 0.62, 0.62));
  const dice = [0, 1].map(() => { const m = new THREE.Mesh(diceGeo, diceMats); m.castShadow = true; m.visible = false; scene.add(m); return m; });
  // rotation that puts value v on top
  const upRot: Record<number, THREE.Euler> = { 1: new THREE.Euler(0, 0, 0), 6: new THREE.Euler(Math.PI, 0, 0), 2: new THREE.Euler(-Math.PI / 2, 0, 0), 5: new THREE.Euler(Math.PI / 2, 0, 0), 3: new THREE.Euler(0, 0, Math.PI / 2), 4: new THREE.Euler(0, 0, -Math.PI / 2) };

  // particles
  const MAXP = lowEnd ? 200 : 500;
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
  const flash = new THREE.PointLight('#ef4444', 0, 4); scene.add(flash);

  let shake = 0, last = 0, winT = -1, round = s0.round;
  const camPos = new THREE.Vector3(0, 13.2, 8.9), camLook = new THREE.Vector3(0, 0, 0.6);
  function resize() {
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 0.9 ? 54 : 47; cam.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(canvas);

  function draw(v: ViewIn) {
    const { s, now } = v;
    const dt = Math.min(0.05, last ? now - last : 0.016); last = now;
    // moving snakes: rebuild when their head swaps
    if (s.round !== round) {
      round = s.round;
      b.snakes.forEach((sn, i) => {
        const h = snakeHead(s, sn); const o = snakes[i];
        if (o.headCell !== h) { scene.remove(o.group); const n = buildSnake(i, h, sn.tail, o.color); snakes[i] = n; burst(n.head.position, 16, ['#ffffff', o.color], 2, 1.5); }
      });
    }
    // effects
    for (const f of v.fx) {
      const at = f.cell ? (() => { const p = cellXY(f.cell!); return W(p.x, p.y, 0.4); })() : null;
      if (f.kind === 'snake') { const o = snakes.find((x) => x.headCell === f.from); if (o) o.bite = now; shake = 0.35; flash.intensity = 14; const p = cellXY(f.from!); flash.position.copy(W(p.x, p.y, 1)); }
      else if (f.kind === 'ladder') { const p = cellXY(f.from!); burst(W(p.x, p.y, 0.3), 14, ['#fde047', '#ffffff'], 1.6, 2); }
      else if (f.kind === 'star' && at) { burst(at, 30, ['#facc15', '#fde047', '#ffffff'], 3, 3); const m = starMeshes.get(f.cell!); if (m) { scene.remove(m); starMeshes.delete(f.cell!); } }
      else if (f.kind === 'boost' && at) burst(at, 24, ['#facc15', '#38bdf8'], 3, 2);
      else if ((f.kind === 'shield' || f.kind === 'getshield') && at) burst(at, 26, ['#38bdf8', '#ffffff'], 3, 2.5);
      else if (f.kind === 'portal') { const p = cellXY(f.from!), q = cellXY(f.to!); burst(W(p.x, p.y, 0.3), 20, ['#a78bfa', '#f0abfc'], 2, 2); burst(W(q.x, q.y, 0.3), 20, ['#a78bfa', '#f0abfc'], 2, 2); }
      else if (f.kind === 'mud' && at) burst(at, 18, ['#78350f', '#a16207'], 2, 1);
      else if (f.kind === 'six') { const pc = v.pieces[f.p ?? 0]; burst(W(pc.x, pc.y, 0.7), 20, ['#fde047', '#f97316'], 2.5, 2.5); }
      else if (f.kind === 'land' && at && f.p === v.focus) burst(W(cellXY(f.cell!).x, cellXY(f.cell!).y, 0.05), 3, ['#ffffff'], 0.8, 0.4);
      else if (f.kind === 'won') { winT = now; for (let i = 0; i < 5; i++) burst(new THREE.Vector3((i - 2) * 2.2, 2.5 + Math.random(), -1 - Math.random() * 3), 70, ['#fde047', '#f472b6', '#22d3ee', '#a3e635', '#ffffff'], 6, 6); }
      else if (f.kind === 'lost') shake = 0.25;
    }
    // snakes sway + bite
    snakes.forEach((o, i) => {
      const bt = o.bite >= 0 ? now - o.bite : 99;
      const lunge = bt < 0.45 ? Math.sin((bt / 0.45) * Math.PI) : 0;
      o.head.scale.setScalar(1 + lunge * 0.6);
      o.head.position.y = 0.24 + Math.sin(now * 2 + i) * 0.03 + lunge * 0.35;
      o.head.rotation.z = Math.sin(now * 1.6 + i * 2) * 0.12;
    });
    flash.intensity = Math.max(0, flash.intensity - dt * 30);
    // stars + portals spin
    for (const m of starMeshes.values()) { m.rotation.y += dt * 1.8; m.position.y = 0.55 + Math.sin(now * 2 + m.position.x) * 0.06; }
    for (const r of portalRings) r.rotation.z += dt * 3;
    // highlight squares
    his.forEach((m, i) => { const h = v.highlight[i]; m.visible = !!h; if (h) { const p = cellXY(h.cell); m.position.set(p.x, 0.02, -p.y); m.material = hiMats[h.good ? 0 : 1]; (m.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(now * 6) * 0.15; } });
    // pieces (several on one square stand side by side)
    const counts = new Map<string, number>();
    v.pieces.forEach((pc, i) => {
      const key = `${Math.round(pc.x * 2)},${Math.round(pc.y * 2)}`; const k = counts.get(key) ?? 0; counts.set(key, k + 1);
      const off = pc.h > 0.01 ? 0 : [0, 0.22, -0.22, 0.11][k] ?? 0;
      const o = pieceObjs[i]; o.g.position.copy(W(pc.x + off, pc.y - (k ? 0.18 : 0), pc.h)); o.g.scale.setScalar(Math.max(0.01, pc.s));
      const want = v.labels[i] ?? String(i + 1);
      if (o.label !== want) {
        o.label = want;
        const col = PIECE_COLORS[i];
        (o.tag.material as THREE.SpriteMaterial).map = canvasTex(64, 64, (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(32, 32, 28, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = col; c.stroke(); c.fillStyle = '#111'; c.font = `900 ${want.length > 1 ? 22 : 34}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(want, 32, 35); });
        (o.tag.material as THREE.SpriteMaterial).needsUpdate = true;
      }
      o.g.visible = !s.players[i].left;
      o.shield.visible = s.players[i].shield; (o.shield.material as THREE.MeshBasicMaterial).opacity = 0.18 + Math.sin(now * 4) * 0.06;
    });
    // dice
    if (v.dice) {
      const t = now - v.dice.t0, roll = Math.min(1, t / 0.75);
      const mats = diceMatsFor(v.dice.tint);
      v.dice.vals.forEach((val, i) => {
        const d = dice[i]; d.visible = true; d.material = mats;
        const x = 3.2 + i * 0.95, z = 3.4;
        const chosen = v.dice!.pick === i, other = v.dice!.pick !== null && !chosen && roll >= 1;
        d.position.set(x - (1 - roll) * 3, 0.31 + Math.abs(Math.sin(roll * Math.PI * 3)) * (1 - roll) * 1.4 + (chosen && roll >= 1 ? 0.25 + Math.sin(now * 5) * 0.05 : 0), z + (1 - roll) * 1.5);
        d.scale.setScalar(other ? 0.7 : 1);
        const e = upRot[val]; const sp = (1 - roll) * 14;
        d.rotation.set(e.x + sp * 1.1, (i ? 0.4 : -0.3) + sp, e.z + sp * 0.7);
      });
      for (const m of mats) m.emissiveIntensity = v.dice.pick !== null && roll >= 1 ? 0.12 : 0;
      for (let i = v.dice.vals.length; i < 2; i++) dice[i].visible = false;
    } else dice.forEach((d) => (d.visible = false));
    // particles
    for (let i = 0; i < MAXP; i++) {
      if (pLife[i] <= 0) { pPos[i * 3 + 1] = -50; continue; }
      pLife[i] -= dt * 0.8; pVel[i].y -= 6 * dt;
      pPos[i * 3] += pVel[i].x * dt; pPos[i * 3 + 1] += pVel[i].y * dt; pPos[i * 3 + 2] += pVel[i].z * dt;
      if (pPos[i * 3 + 1] < 0.02) { pPos[i * 3 + 1] = 0.02; pVel[i].y *= -0.3; pVel[i].x *= 0.7; pVel[i].z *= 0.7; }
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
    // camera: overview, leaning toward the moving piece; orbit when won
    shake = Math.max(0, shake - dt * 1.1);
    const fp = v.focus >= 0 ? v.pieces[v.focus] : null;
    const fx = fp ? fp.x * 0.35 : 0, fy = fp ? fp.y * 0.3 : 0;
    let target = new THREE.Vector3(fx * 0.7, 13.2 - (fp ? 0.5 : 0), 8.9 - fy * 0.45);
    if (winT >= 0) { const a = (now - winT) * 0.35; target = new THREE.Vector3(Math.sin(a) * 11, 10, Math.cos(a) * 11); }
    camPos.lerp(target, Math.min(1, dt * 2.2));
    camLook.lerp(new THREE.Vector3(fx, 0, winT >= 0 ? 0 : -fy * 0.25 + 0.5), Math.min(1, dt * 2.2));
    cam.position.set(camPos.x + (Math.random() - 0.5) * shake, camPos.y + (Math.random() - 0.5) * shake, camPos.z);
    cam.lookAt(camLook);
    renderer.render(scene, cam);
  }
  return { draw, dispose() { ro.disconnect(); for (const d of disposables) d.dispose(); renderer.dispose(); } };
}

export function scenery(scene: THREE.Object3D, th: Theme, mat: (c: string, o?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, keep: <T extends { dispose(): void }>(x: T) => T) {
  const tree = (x: number, z: number, s = 1, leaf = '#2f7d32', trunk = '#6b4423') => {
    const t = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.2 * s, 0.3 * s, 2.4 * s, 8)), mat(trunk)); t.position.set(x, 1.2 * s - 0.4, z); t.castShadow = true; scene.add(t);
    const l = new THREE.Mesh(keep(new THREE.IcosahedronGeometry(1.4 * s, 1)), mat(leaf, { flatShading: true })); l.position.set(x, 2.9 * s - 0.4, z); l.castShadow = true; scene.add(l);
  };
  const palm = (x: number, z: number, s = 1) => {
    const t = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, 3.2 * s, 8)), mat('#8b5a2b')); t.position.set(x, 1.6 * s - 0.4, z); t.rotation.z = 0.12; scene.add(t);
    for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(keep(new THREE.ConeGeometry(0.25 * s, 1.8 * s, 4)), mat('#15803d')); f.position.set(x + Math.cos(i) * 0.7 * s, 3.1 * s - 0.4, z + Math.sin(i) * 0.7 * s); f.rotation.set(Math.sin(i) * 1.2, 0, Math.cos(i) * 1.2); scene.add(f); }
  };
  const ring: [number, number][] = [[-9, -6], [9, -7], [-10, 2], [10, 3], [-7, -11], [6, -12], [0, -13], [-12, -2], [12, -2]];
  if (th.place === 'jungle' || th.place === 'village') ring.forEach(([x, z], i) => tree(x, z, 0.9 + (i % 3) * 0.25, i % 2 ? '#166534' : '#2f7d32'));
  else if (th.place === 'beach') { ring.forEach(([x, z], i) => i % 2 ? palm(x, z, 1.1) : null); const sea = new THREE.Mesh(keep(new THREE.PlaneGeometry(120, 30)), mat('#0ea5e9', { roughness: 0.2, metalness: 0.2 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.38, -28); scene.add(sea); }
  else if (th.place === 'desert') ring.forEach(([x, z], i) => { if (i % 2) { const d = new THREE.Mesh(keep(new THREE.SphereGeometry(3, 16, 8, 0, 7, 0, 1.2)), mat('#d6a65f')); d.position.set(x * 1.2, -1.4, z * 1.2); scene.add(d); } else { const c = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.25, 0.3, 1.8, 8)), mat('#4d7c0f')); c.position.set(x, 0.5, z); scene.add(c); } });
  else if (th.place === 'hills') ring.forEach(([x, z], i) => { const m = new THREE.Mesh(keep(new THREE.ConeGeometry(2.4 + (i % 3), 4 + (i % 2) * 2, 6)), mat(i % 2 ? '#94a3b8' : '#64748b', { flatShading: true })); m.position.set(x * 1.3, 1.2, z * 1.3); scene.add(m); const cap = new THREE.Mesh(keep(new THREE.ConeGeometry(1, 1.6, 6)), mat('#f8fafc', { flatShading: true })); cap.position.set(x * 1.3, 3.2 + (i % 2), z * 1.3); scene.add(cap); });
  else if (th.place === 'temple' || th.place === 'palace') {
    for (const [x, z] of [[-8, -9], [8, -9], [-9.5, 0], [9.5, 0]] as [number, number][]) {
      const p = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.45, 0.55, 4.5, 12)), mat(th.place === 'temple' ? '#e7c79a' : '#f5f3ff')); p.position.set(x, 1.85, z); p.castShadow = true; scene.add(p);
      const c = new THREE.Mesh(keep(new THREE.ConeGeometry(0.8, 1.2, th.place === 'temple' ? 4 : 12)), mat(th.place === 'temple' ? '#b45309' : '#facc15')); c.position.set(x, 4.7, z); scene.add(c);
    }
  } else {
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, r = 8.2; const d = new THREE.Mesh(keep(new THREE.SphereGeometry(0.16, 10, 10)), keep(new THREE.MeshBasicMaterial({ color: ['#fbbf24', '#f97316', '#ec4899'][i % 3] }))); d.position.set(Math.cos(a) * r, -0.2, Math.sin(a) * r); scene.add(d); if (i % 4 === 0) { const l = new THREE.PointLight('#fbbf24', 5, 6); l.position.set(Math.cos(a) * r, 0.6, Math.sin(a) * r); scene.add(l); } }
    const n = 200, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) pos.set([(Math.random() - 0.5) * 80, 10 + Math.random() * 20, -20 - Math.random() * 20], i * 3);
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); scene.add(new THREE.Points(g, keep(new THREE.PointsMaterial({ color: '#ffffff', size: 0.15 }))));
  }
}
