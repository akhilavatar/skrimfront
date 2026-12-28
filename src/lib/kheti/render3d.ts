/**
 * Kheti Duniya in 2.5D (Three.js / WebGL): the village seen from above at a
 * tilt, with the camera following you. It only DRAWS a View (view.ts) and
 * turns taps into map tiles; every rule lives elsewhere. Downloaded only when
 * the world opens.
 */
import * as THREE from 'three';
import { LAYOUT, MAP_H, MAP_W, PLOT, PLOT_TILES, TRIAL_TILES } from './map';
import type { BedLook, Palette, Renderer, RenderOptions, View } from './view';

const lambert = (c: string): any => new THREE.MeshLambertMaterial({ color: c });
const mix = (a: string, b: string, t: number): any => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));

function bounds(ch: string) {
  let x0 = 99, y0 = 99, x1 = -1, y1 = -1;
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (LAYOUT[y][x] === ch) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x: x0, y: y0, w: x1 - x0 + 1, d: y1 - y0 + 1, cx: (x0 + x1 + 1) / 2, cz: (y0 + y1 + 1) / 2 };
}

export function create3D(canvas: HTMLCanvasElement, opts: RenderOptions): Renderer {
  const low = opts.quality === 'low';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : opts.quality === 'medium' ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#fde68a');

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const look = new THREE.Vector3(MAP_W / 2, 0, MAP_H / 2);
  const hemi = new THREE.HemisphereLight('#ffffff', '#6b4423', 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff7e0', 1.2); scene.add(sun); scene.add(sun.target);
  if (opts.quality === 'high') {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    const c = sun.shadow.camera; c.left = -14; c.right = 14; c.top = 14; c.bottom = -14; c.near = 1; c.far = 80;
  }
  const add = (m: any, x: number, y: number, z: number) => { m.position.set(x, y, z); m.castShadow = !low; m.receiveShadow = true; scene.add(m); return m; };

  // ---- the land: one tile each, materials shared by kind so a palette change is cheap
  const mats = { grass: lambert('#84cc16'), path: lambert('#d6b98c'), tree: lambert('#5b3a1e'), leaf: lambert('#3f6212'), soil: lambert('#b45309') };
  const water = new THREE.MeshLambertMaterial({ color: '#38bdf8', transparent: true, opacity: 0.92 });
  const tileGeo = new THREE.BoxGeometry(1, 0.2, 1);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(MAP_W + 12, 0.4, MAP_H + 12), mats.grass);
  skirt.position.set(MAP_W / 2, -0.36, MAP_H / 2); skirt.receiveShadow = true; scene.add(skirt);

  const bedMats: any[] = [], trialMats: any[] = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const ch = LAYOUT[y][x];
    const cx = x + 0.5, cz = y + 0.5;
    if (ch === '~' || ch === 'D') { const m = new THREE.Mesh(tileGeo, water); m.position.set(cx, ch === 'D' ? -0.16 : -0.14, cz); m.userData.pond = ch === 'D'; scene.add(m); continue; }
    if (ch === 'F' || ch === 'X') {
      const mat = lambert('#b45309');
      if (ch === 'F') bedMats[(y - PLOT.y) * PLOT.w + (x - PLOT.x)] = mat; else trialMats.push(mat);
      const m = new THREE.Mesh(tileGeo, mat); m.position.set(cx, -0.1, cz); m.receiveShadow = true; scene.add(m);
      continue;
    }
    const m = new THREE.Mesh(tileGeo, ch === '=' ? mats.path : mats.grass); m.position.set(cx, -0.1, cz); m.receiveShadow = true; scene.add(m);
    if (ch === 't') {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.9, 6), mats.tree), cx, 0.45, cz);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.48, low ? 6 : 10, low ? 5 : 8), mats.leaf), cx, 1.2, cz);
    } else if (ch === '.' && !low && (x * 7 + y * 13) % 5 === 0) {
      for (let k = 0; k < 3; k++) { const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), mats.leaf); tuft.position.set(cx - 0.25 + k * 0.22, 0.08, cz - 0.2 + ((k * 37) % 40) / 100); scene.add(tuft); }
    }
  }

  // ---- buildings and things
  const house = (ch: string, wall: string, roof: string, h = 0.9) => {
    const b = bounds(ch);
    add(new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.15, h, b.d - 0.15), lambert(wall)), b.cx, h / 2, b.cz);
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.7072, 1, 4), lambert(roof)); cone.rotation.y = Math.PI / 4; cone.castShadow = !low; g.add(cone);
    g.scale.set(b.w + 0.1, 0.7, b.d + 0.1); g.position.set(b.cx, h + 0.35, b.cz); scene.add(g);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.45, 0.04), lambert('#78350f')), b.cx, 0.23, b.y + b.d - 0.06);
    return b;
  };
  house('H', '#f5e6c8', '#b45309');
  const ps = house('P', '#fef3c7', '#dc2626', 1.1);
  add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 0.05), lambert('#166534')), ps.cx, 0.8, ps.y + ps.d - 0.05); // the school's board
  house('S', '#e7d9b0', '#a16207', 0.8);
  // mandi: posts and a striped awning over a counter
  { const b = bounds('M');
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), lambert('#78350f')), b.cx + dx * (b.w / 2 - 0.15), 0.5, b.cz + dz * (b.d / 2 - 0.15));
    for (let k = 0; k < 5; k++) add(new THREE.Mesh(new THREE.BoxGeometry(b.w / 5, 0.06, b.d + 0.1), lambert(k % 2 ? '#fef3c7' : '#f97316')), b.x + (k + 0.5) * (b.w / 5), 1.05, b.cz);
    add(new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.4, 0.4, 0.5), lambert('#d6a35c')), b.cx, 0.2, b.cz + 0.3);
    for (let k = 0; k < 3; k++) add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), lambert(['#f59e0b', '#16a34a', '#dc2626'][k])), b.cx - 0.5 + k * 0.5, 0.48, b.cz + 0.3); }
  // bus stand: a blue roof on posts, and a bench
  { const b = bounds('B');
    for (const dx of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), lambert('#475569')), b.cx + dx * (b.w / 2 - 0.15), 0.55, b.cz - 0.4);
    add(new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.08, b.d - 0.3), lambert('#0ea5e9')), b.cx, 1.12, b.cz);
    add(new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.5, 0.12, 0.3), lambert('#a16207')), b.cx, 0.3, b.cz); }
  // cowshed: an open shed
  { const b = bounds('C');
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.08), lambert('#78350f')), b.cx + dx * (b.w / 2 - 0.1), 0.45, b.cz + dz * (b.d / 2 - 0.1));
    add(new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.2, 0.08, b.d + 0.2), lambert('#a16207')), b.cx, 0.95, b.cz);
    add(new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.2, 0.06, b.d - 0.2), lambert('#d6b98c')), b.cx, 0.03, b.cz); }
  // bee boxes
  for (const p of [{ x: 6, y: 13 }, { x: 7, y: 13 }]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), lambert('#fef3c7')), p.x + 0.5, 0.35, p.y + 0.5);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), lambert('#f59e0b')), p.x + 0.5, 0.64, p.y + 0.5);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.1), lambert('#a8a29e')), p.x + 0.5, 0.05, p.y + 0.5);
  }
  // compost pit: low brick walls with dark compost in it
  { const b = bounds('K');
    add(new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.1, 0.3, b.d - 0.1), lambert('#9a3412')), b.cx, 0.15, b.cz);
    add(new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.35, 0.05, b.d - 0.35), lambert('#3f2a14')), b.cx, 0.29, b.cz); }
  // the well
  { const b = bounds('W');
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.4, 12, 1, true), lambert('#a8a29e')), b.cx, 0.2, b.cz);
    const ww = new THREE.Mesh(new THREE.CircleGeometry(0.32, 12), water); ww.rotation.x = -Math.PI / 2; ww.position.set(b.cx, 0.1, b.cz); scene.add(ww);
    for (const dx of [-0.32, 0.32]) add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.06), mats.tree), b.cx + dx, 0.5, b.cz);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 5), mats.tree); bar.rotation.z = Math.PI / 2; add(bar, b.cx, 0.82, b.cz); }

  // ---- your plot and the try-it beds
  const bedTiles = Array.from({ length: PLOT_TILES }, (_, i) => ({ x: PLOT.x + (i % PLOT.w), y: PLOT.y + Math.floor(i / PLOT.w) }));
  const nStalks = low ? 4 : 9;
  const stalkGeo = new THREE.CylinderGeometry(0.025, 0.035, 1, 4), headGeo = new THREE.ConeGeometry(0.06, 0.18, 5);
  const furrowMat = lambert('#6b2f12'), mulchMat = lambert('#d6b98c'), weedMat = lambert('#65a30d');
  const bugGeo = new THREE.BufferGeometry();
  { const p = new Float32Array(10 * 3); for (let k = 0; k < 10; k++) { p[k * 3] = ((k * 37) % 80) / 100 - 0.4; p[k * 3 + 1] = 0.25 + ((k * 53) % 60) / 100; p[k * 3 + 2] = ((k * 71) % 80) / 100 - 0.4; } bugGeo.setAttribute('position', new THREE.BufferAttribute(p, 3)); }
  const bugMat = new THREE.PointsMaterial({ color: '#1c1917', size: low ? 0.09 : 0.06 });
  interface BedParts { soil: any; furrow: any; mulch: any; weeds: any; plant: any; stalk: any; bugs: any }
  const makeBed = (t: { x: number; y: number }, soil: any): BedParts => {
    const cx = t.x + 0.5, cz = t.y + 0.5;
    const furrow = new THREE.Group();
    for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.03, 0.08), furrowMat); f.position.set(0, 0.015, -0.3 + k * 0.3); furrow.add(f); }
    furrow.position.set(cx, 0, cz); furrow.visible = false; scene.add(furrow);
    const mulch = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.9), mulchMat); mulch.position.set(cx, 0.025, cz); mulch.visible = false; scene.add(mulch);
    const weeds = new THREE.Group();
    for (let k = 0; k < 4; k++) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 4), weedMat); w.position.set(-0.35 + ((k * 41) % 70) / 100, 0.11, -0.35 + ((k * 67) % 70) / 100); weeds.add(w); }
    weeds.position.set(cx, 0, cz); weeds.visible = false; scene.add(weeds);
    const stalk = lambert('#4d7c0f');
    const plant = new THREE.Group();
    for (let k = 0; k < nStalks; k++) {
      const col = k % 3, row = Math.floor(k / 3) % 3;
      const sx = low ? (k % 2 ? 0.2 : -0.2) : -0.28 + col * 0.28, sz = low ? (k < 2 ? -0.2 : 0.2) : -0.28 + row * 0.28;
      const st = new THREE.Mesh(stalkGeo, stalk); st.position.set(sx, 0.5, sz); st.castShadow = !low; plant.add(st);
      const hd = new THREE.Mesh(headGeo, stalk); hd.position.set(sx, 1.05, sz); plant.add(hd);
    }
    plant.position.set(cx, 0, cz); plant.visible = false; scene.add(plant);
    const bugs = new THREE.Points(bugGeo, bugMat); bugs.position.set(cx, 0, cz); bugs.visible = false; scene.add(bugs);
    return { soil, furrow, mulch, weeds, plant, stalk, bugs };
  };
  const beds = bedTiles.map((t, i) => makeBed(t, bedMats[i]));
  const trialBeds = TRIAL_TILES.map((t, i) => makeBed(t, trialMats[i]));

  // ---- people: you, and up to 8 others
  const person = (shirt: string) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.55, 8), lambert(shirt)); body.position.y = 0.32; body.castShadow = !low; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), lambert('#a0673f')); head.position.y = 0.75; g.add(head);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 10), lambert('#f8fafc')); hat.position.y = 0.88; hat.visible = false; g.add(hat);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.24, 12), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.18 })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.01; g.add(shadow);
    g.userData = { body, head, hat };
    scene.add(g);
    return g;
  };
  const me = person('#f97316');
  me.userData.hat.visible = true; me.userData.hat.material.color.set('#f8fafc');
  const others = Array.from({ length: 8 }, () => { const g = person('#64748b'); g.visible = false; return g; });

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 24), new THREE.MeshBasicMaterial({ color: '#fde047', side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
  const bedRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.52, 4, 1), new THREE.MeshBasicMaterial({ color: '#fde047', side: THREE.DoubleSide }));
  bedRing.rotation.x = -Math.PI / 2; bedRing.rotation.z = Math.PI / 4; bedRing.visible = false; scene.add(bedRing);

  // ---- rain
  const drops = low ? 150 : 500;
  const rainGeo = new THREE.BufferGeometry();
  const rp = new Float32Array(drops * 3);
  for (let i = 0; i < drops; i++) { rp[i * 3] = Math.random() * 24 - 12; rp[i * 3 + 1] = Math.random() * 9; rp[i * 3 + 2] = Math.random() * 24 - 12; }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: '#bae6fd', size: low ? 0.06 : 0.04, transparent: true, opacity: 0.8 }));
  rain.visible = false; scene.add(rain);

  let span = 6;
  function resize() {
    const w = canvas.clientWidth || 360, h = canvas.clientHeight || 360;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.left = -span * Math.max(1, aspect); camera.right = span * Math.max(1, aspect);
    camera.top = span / Math.min(1, aspect); camera.bottom = -span / Math.min(1, aspect);
    camera.updateProjectionMatrix();
  }
  resize();

  const placeCamera = (x: number, z: number) => {
    look.set(x, 0, z);
    camera.position.set(x + 12, 14, z + 12);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    sun.position.set(x - 6, 16, z + 5); sun.target.position.copy(look);
    rain.position.set(x, 0, z);
  };
  placeCamera(MAP_W / 2, MAP_H / 2);

  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function pick(px: number, py: number) {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    ray.setFromCamera(new THREE.Vector2((px / w) * 2 - 1, -(py / h) * 2 + 1), camera);
    if (!ray.ray.intersectPlane(ground, hit)) return null;
    const x = Math.floor(hit.x), y = Math.floor(hit.z);
    return x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? null : { x, y };
  }
  const tmp = new THREE.Vector3();
  function project(x: number, y: number, h: number) {
    tmp.set(x, h, y).project(camera);
    return { px: ((tmp.x + 1) / 2) * (canvas.clientWidth || 1), py: ((1 - tmp.y) / 2) * (canvas.clientHeight || 1) };
  }

  let paletteKey = '';
  let soilDry = '#b45309', soilWet = '#6b2f12';
  const skyColor = new THREE.Color('#fde68a');
  const setPalette = (p: Palette) => {
    const key = JSON.stringify(p);
    if (key === paletteKey) return;
    paletteKey = key;
    mats.grass.color.set(p.grass); mats.path.color.set(p.path); mats.tree.color.set(p.tree); mats.leaf.color.set(p.leaf);
    soilDry = p.soilDry; soilWet = p.soilWet; furrowMat.color.set(p.soilWet);
    skyColor.set(p.sky[1]).lerp(new THREE.Color(p.sky[0]), 0.3);
  };

  const drawBed = (b: BedParts, look: BedLook | undefined, i: number, now: number) => {
    const L = look ?? { wet: 0.3, tilled: false, mulch: false, weeds: 0, plant: null };
    b.soil.color.copy(mix(soilDry, soilWet, L.wet));
    b.furrow.visible = L.tilled && !L.plant && !L.mulch;
    b.mulch.visible = L.mulch;
    b.weeds.visible = L.weeds > 0.25; b.weeds.scale.setScalar(0.5 + L.weeds);
    b.bugs.visible = !!L.pests && !!L.plant; if (b.bugs.visible) b.bugs.rotation.y = now / 700 + i;
    const p = L.plant;
    if (!p) { b.plant.visible = false; return; }
    b.plant.visible = true;
    b.plant.scale.set(1, Math.max(0.08, (0.12 + 0.88 * p.growth) * p.height), 1);
    const colour = p.growth >= 1 ? new THREE.Color(p.ripe) : mix('#a3e635', p.green, p.growth * 1.4).lerp(new THREE.Color('#a16207'), Math.max(0, 1 - p.health));
    if (p.thirsty) colour.lerp(new THREE.Color('#a8a29e'), 0.35);
    b.stalk.color.copy(colour);
    b.plant.rotation.z = p.thirsty ? 0.18 : Math.sin(now / 900 + i) * 0.03;
  };

  function draw(v: View) {
    const now = performance.now();
    setPalette(v.palette);
    if (Math.abs(span - v.zoom) > 0.01) { span = v.zoom; resize(); }
    placeCamera(v.player.x + 0.5, v.player.y + 0.5);
    me.position.set(v.player.x + 0.5, 0, v.player.y + 0.5);
    me.position.y = v.target ? Math.abs(Math.sin(now / 110)) * 0.05 : 0;
    others.forEach((g: any, k: number) => {
      const p = v.people[k];
      g.visible = !!p;
      if (!p) return;
      g.position.set(p.x + 0.5, 0, p.y + 0.5);
      g.userData.body.material.color.set(p.shirt); g.userData.head.material.color.set(p.skin);
      g.userData.hat.visible = !!p.head; if (p.head) g.userData.hat.material.color.set(p.head);
      g.rotation.y = Math.sin(now / 1500 + k) * 0.4;
    });
    ring.visible = !!v.target;
    if (v.target) { ring.position.set(v.target.x + 0.5, 0.02, v.target.y + 0.5); ring.scale.setScalar(1 + Math.sin(now / 200) * 0.08); }
    beds.forEach((b, i) => drawBed(b, v.plot[i], i, now));
    trialBeds.forEach((b, i) => drawBed(b, v.trials[i], i + 40, now));
    if (v.selected >= 0) { bedRing.visible = true; bedRing.position.set(PLOT.x + (v.selected % PLOT.w) + 0.5, 0.03, PLOT.y + Math.floor(v.selected / PLOT.w) + 0.5); } else bedRing.visible = false;
    scene.traverse((o: any) => { if (o.userData?.pond) o.position.y = -0.24 + Math.max(0, Math.min(1, v.pond)) * 0.12; });
    rain.visible = v.rain > 0.02;
    if (rain.visible) {
      const a = rainGeo.attributes.position;
      const n = Math.floor(drops * Math.min(1, v.rain));
      for (let i = 0; i < drops; i++) { let y = a.getY(i) - 0.2; if (y < 0) y = 9; a.setY(i, i < n ? y : -5); }
      a.needsUpdate = true;
    }
    const dusk = 1 - Math.max(0, Math.min(1, v.light));
    (scene.background as any).copy(skyColor).lerp(new THREE.Color('#1e1b4b'), dusk * 0.7).lerp(new THREE.Color('#94a3b8'), Math.min(0.5, v.rain * 0.5));
    hemi.intensity = 1.1 - dusk * 0.55 - v.rain * 0.2; sun.intensity = 1.2 - dusk * 0.85 - v.rain * 0.5;
    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse((o: any) => { o.geometry?.dispose?.(); const mat = o.material; if (Array.isArray(mat)) mat.forEach((x: any) => x.dispose()); else mat?.dispose?.(); });
    renderer.dispose();
  }
  return { draw, pick, project, resize, dispose };
}
