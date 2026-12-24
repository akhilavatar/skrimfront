/**
 * Mitti in 2.5D (Three.js / WebGL): the farm seen from above at a tilt
 * (isometric). It only DRAWS and turns taps into tiles: every rule is in
 * sim.ts. Downloaded only when the game opens.
 */
import * as THREE from 'three';
import { cropOf } from './crops';
import type { SeasonDef, State } from './sim';
import { regionTheme } from './regions';

export interface DrawOptions { selected: number; raining: boolean; night: number }
export interface Renderer {
  draw(s: State, o: DrawOptions): void;
  /** the tile under a point of the canvas (CSS pixels from its top-left), or -1 */
  pick(x: number, y: number): number;
  resize(): void;
  dispose(): void;
}
export interface RenderOptions { quality: 'low' | 'medium' | 'high' }

const lambert = (c: string) => new THREE.MeshLambertMaterial({ color: c });
const mix = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));

export function create3D(canvas: HTMLCanvasElement, season: SeasonDef, opts: RenderOptions): Renderer {
  const th = regionTheme(season.region);
  const low = opts.quality === 'low';
  const W = season.layout[0].length, H = season.layout.length;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : opts.quality === 'medium' ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const skyTop = new THREE.Color(th.sky[0]), skyBottom = new THREE.Color(th.sky[1]);
  scene.background = skyBottom.clone();

  // an isometric camera looking at the middle of the farm
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const centre = new THREE.Vector3(W / 2, 0, H / 2);
  camera.position.set(centre.x + 14, 14, centre.z + 14);
  camera.lookAt(centre);
  const hemi = new THREE.HemisphereLight('#ffffff', '#6b4423', 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff7e0', 1.2); sun.position.set(centre.x - 6, 14, centre.z + 4); sun.target.position.copy(centre); scene.add(sun); scene.add(sun.target);
  if (opts.quality === 'high') {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    const c = sun.shadow.camera; c.left = -W; c.right = W; c.top = H; c.bottom = -H; c.near = 1; c.far = 60;
  }

  // a ground skirt around the farm
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(W + 6, 0.4, H + 6), lambert(th.grass));
  skirt.position.set(W / 2, -0.35, H / 2); skirt.receiveShadow = true; scene.add(skirt);

  const soilMats: THREE.MeshLambertMaterial[] = [];
  const furrowMat = lambert(th.soilWet);
  const tiles = season.layout.flatMap((row, y) => row.split('').map((ch, x) => ({ ch, x, y })));
  const plantGroups: (THREE.Group | null)[] = [];
  const stalkMats: THREE.MeshLambertMaterial[] = [];
  const furrows: (THREE.Group | null)[] = [];
  const mulches: (THREE.Mesh | null)[] = [];
  const bunds: (THREE.Group | null)[] = [];
  const drips: (THREE.Mesh | null)[] = [];
  const ponds: THREE.Mesh[] = [];
  const bugs: (THREE.Points | null)[] = [];
  const perches: THREE.Group[] = [];
  const bugGeo = new THREE.BufferGeometry();
  { const p = new Float32Array(12 * 3); for (let k = 0; k < 12; k++) { p[k * 3] = ((k * 37) % 80) / 100 - 0.4; p[k * 3 + 1] = 0.2 + ((k * 53) % 70) / 100; p[k * 3 + 2] = ((k * 71) % 80) / 100 - 0.4; } bugGeo.setAttribute('position', new THREE.BufferAttribute(p, 3)); }
  const bugMat = new THREE.PointsMaterial({ color: '#1c1917', size: low ? 0.09 : 0.06 });
  const bundMat = lambert(th.soilDry), dripMat = lambert('#1f2937');
  const mulchMat = lambert('#d6b98c');
  const nStalks = low ? 4 : 9;
  const stalkGeo = new THREE.CylinderGeometry(0.025, 0.035, 1, 4);
  const headGeo = new THREE.ConeGeometry(0.06, 0.18, 5);
  const tileGeo = new THREE.BoxGeometry(0.96, 0.2, 0.96);

  tiles.forEach(({ ch, x, y }, i) => {
    const cx = x + 0.5, cz = y + 0.5;
    if (ch === 'F') {
      const m = lambert(th.soilDry); soilMats[i] = m;
      const t = new THREE.Mesh(tileGeo, m); t.position.set(cx, -0.1, cz); t.receiveShadow = true; scene.add(t);
      const fg = new THREE.Group();
      for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.03, 0.08), furrowMat); f.position.set(0, 0.015, -0.3 + k * 0.3); fg.add(f); }
      fg.position.set(cx, 0, cz); fg.visible = false; scene.add(fg); furrows[i] = fg;
      const ml = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.9), mulchMat); ml.position.set(cx, 0.025, cz); ml.visible = false; scene.add(ml); mulches[i] = ml;
      const bg = new THREE.Group();
      for (const [w, d, px, pz] of [[0.98, 0.06, 0, -0.47], [0.98, 0.06, 0, 0.47], [0.06, 0.98, -0.47, 0], [0.06, 0.98, 0.47, 0]] as const) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), bundMat); b.position.set(px, 0.06, pz); bg.add(b); }
      bg.position.set(cx, 0, cz); bg.visible = false; scene.add(bg); bunds[i] = bg;
      const bg2 = new THREE.Points(bugGeo, bugMat); bg2.position.set(cx, 0, cz); bg2.visible = false; scene.add(bg2); bugs[i] = bg2;
      const dp = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.03, 0.03), dripMat); dp.position.set(cx, 0.04, cz + 0.15); dp.visible = false; scene.add(dp); drips[i] = dp;
      const pg = new THREE.Group();
      const sm = lambert('#4d7c0f'); stalkMats[i] = sm;
      for (let k = 0; k < nStalks; k++) {
        const col = k % 3, row = Math.floor(k / 3) % 3;
        const sx = low ? (k % 2 ? 0.2 : -0.2) : -0.28 + col * 0.28, sz = low ? (k < 2 ? -0.2 : 0.2) : -0.28 + row * 0.28;
        const st = new THREE.Mesh(stalkGeo, sm); st.position.set(sx, 0.5, sz); st.castShadow = !low; pg.add(st);
        const hd = new THREE.Mesh(headGeo, sm); hd.position.set(sx, 1.05, sz); pg.add(hd);
      }
      pg.position.set(cx, 0, cz); pg.visible = false; scene.add(pg); plantGroups[i] = pg;
      return;
    }
    plantGroups[i] = null; furrows[i] = null; mulches[i] = null; bunds[i] = null; drips[i] = null; bugs[i] = null;
    if (ch === 'G' || ch === 'P') {
      // a pond can be dug here later (P: an old pond or tank, there from the start)
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.9), new THREE.MeshLambertMaterial({ color: '#0ea5e9', transparent: true, opacity: 0.9 }));
      p.position.set(cx, 0.01, cz); p.visible = false; p.userData.i = i; scene.add(p); ponds.push(p);
    }
    const base = new THREE.Mesh(tileGeo, lambert(ch === '.' ? th.path : th.grass)); base.position.set(cx, -0.1, cz); base.receiveShadow = true; scene.add(base);
    if (ch === 'H') {
      const walls = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), lambert('#f5e6c8')); walls.position.set(cx, 0.3, cz); walls.castShadow = true; scene.add(walls);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.45, 4), lambert('#b45309')); roof.position.set(cx, 0.82, cz); roof.rotation.y = Math.PI / 4; roof.castShadow = true; scene.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.02), lambert('#78350f')); door.position.set(cx, 0.15, cz + 0.41); scene.add(door);
    } else if (ch === 'W') {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.35, 12, 1, true), lambert('#a8a29e')); ring.position.set(cx, 0.17, cz); scene.add(ring);
      const water = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), new THREE.MeshLambertMaterial({ color: '#0ea5e9' })); water.rotation.x = -Math.PI / 2; water.position.set(cx, 0.1, cz); water.name = 'wellwater'; scene.add(water);
      for (const dx of [-0.3, 0.3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), lambert(th.tree)); p.position.set(cx + dx, 0.45, cz); scene.add(p); }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.66, 5), lambert(th.tree)); bar.rotation.z = Math.PI / 2; bar.position.set(cx, 0.72, cz); scene.add(bar);
    } else if (ch === 'T') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.9, 6), lambert(th.tree)); trunk.position.set(cx, 0.45, cz); trunk.castShadow = true; scene.add(trunk);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.45, low ? 6 : 10, low ? 5 : 8), lambert(th.leaf)); crown.position.set(cx, 1.15, cz); crown.castShadow = true; scene.add(crown);
    } else if (ch === 'G' && !low) {
      for (let k = 0; k < 5; k++) { const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), lambert(th.leaf)); tuft.position.set(cx - 0.3 + ((k * 37) % 60) / 100, 0.08, cz - 0.3 + ((k * 53) % 60) / 100); scene.add(tuft); }
    }
  });

  // the farm animals, on the open ground around the house
  {
    const a = season.animals ?? {};
    const spots = tiles.filter(({ ch }) => ch === 'G' || ch === '.').map(({ x, y }) => [x, y] as const);
    const h = tiles.find(({ ch }) => ch === 'H');
    if (h) spots.sort((p, q) => Math.hypot(p[0] - h.x, p[1] - h.y) - Math.hypot(q[0] - h.x, q[1] - h.y));
    let k = 0;
    const put = (g: THREE.Group) => { const sp = spots[k++ % Math.max(1, spots.length)]; if (!sp) return; g.position.set(sp[0] + 0.5, 0, sp[1] + 0.5); g.rotation.y = (k * 1.3) % (Math.PI * 2); scene.add(g); };
    const beast = (body: string, w: number, hgt: number, horns = false) => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, hgt * 0.8), lambert(body)); b.position.y = hgt * 0.9; b.castShadow = true; g.add(b);
      const head = new THREE.Mesh(new THREE.BoxGeometry(hgt * 0.5, hgt * 0.5, hgt * 0.45), lambert(body)); head.position.set(w / 2 + hgt * 0.2, hgt * 1.2, 0); g.add(head);
      for (const dx of [-w / 3, w / 3]) for (const dz of [-hgt * 0.25, hgt * 0.25]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, hgt * 0.6, 0.05), lambert(body)); leg.position.set(dx, hgt * 0.3, dz); g.add(leg); }
      if (horns) for (const dz of [-0.06, 0.06]) { const hn = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.12, 4), lambert('#e7e5e4')); hn.position.set(w / 2 + hgt * 0.2, hgt * 1.5, dz); g.add(hn); }
      return g;
    };
    for (let n = 0; n < (a.cow ?? 0); n++) put(beast('#f5f5f4', 0.5, 0.28, true));
    for (let n = 0; n < (a.bullock ?? 0); n++) { const g = new THREE.Group(); const l = beast('#a16207', 0.5, 0.3, true); l.position.z = -0.15; const r = beast('#a16207', 0.5, 0.3, true); r.position.z = 0.15; g.add(l, r); put(g); }
    for (let n = 0; n < (a.goat ?? 0); n++) { const g = new THREE.Group(); const one = beast('#44403c', 0.3, 0.18, true); one.position.x = -0.15; const two = beast('#d6d3d1', 0.28, 0.17); two.position.x = 0.2; two.position.z = 0.2; g.add(one, two); put(g); }
    if (a.hen) { const g = new THREE.Group(); for (let n = 0; n < Math.min(6, a.hen); n++) { const hen = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), lambert(n % 2 ? '#b45309' : '#fafaf9')); hen.position.set(((n * 37) % 60) / 100 - 0.3, 0.06, ((n * 53) % 60) / 100 - 0.3); g.add(hen); } put(g); }
    for (let n = 0; n < (a.bees ?? 0); n++) { const g = new THREE.Group(); for (let b = 0; b < 2; b++) { const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), lambert('#facc15')); box.position.set(b * 0.28 - 0.14, 0.12, 0); g.add(box); } put(g); }
  }

  // bird perches (shown once put up)
  tiles.forEach(({ x, y }, i) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 5), lambert(th.tree)); pole.position.y = 0.65; g.add(pole);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 5), lambert(th.tree)); bar.rotation.z = Math.PI / 2; bar.position.y = 1.28; g.add(bar);
    const bird = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), lambert('#1f2937')); bird.position.set(0.12, 1.38, 0); g.add(bird);
    g.position.set(x + 0.85, 0, y + 0.15); g.visible = false; g.userData.i = i; scene.add(g); perches.push(g);
  });

  // the selected tile's outline
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.52, 4, 1), new THREE.MeshBasicMaterial({ color: '#fde047', side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.rotation.z = Math.PI / 4; ring.visible = false; scene.add(ring);

  // rain
  const drops = low ? 120 : 400;
  const rainGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(drops * 3);
  for (let i = 0; i < drops; i++) { pos[i * 3] = Math.random() * (W + 4) - 2; pos[i * 3 + 1] = Math.random() * 8; pos[i * 3 + 2] = Math.random() * (H + 4) - 2; }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: '#bae6fd', size: low ? 0.06 : 0.04, transparent: true, opacity: 0.8 }));
  rain.visible = false; scene.add(rain);

  function resize() {
    const w = canvas.clientWidth || 360, h = canvas.clientHeight || 360;
    renderer.setSize(w, h, false);
    const span = Math.max(W, H) * 0.82 + 1.2;
    const aspect = w / h;
    camera.left = -span * Math.max(1, aspect); camera.right = span * Math.max(1, aspect);
    camera.top = span / Math.min(1, aspect); camera.bottom = -span / Math.min(1, aspect);
    camera.updateProjectionMatrix();
  }
  resize();

  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function pick(px: number, py: number): number {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    ray.setFromCamera(new THREE.Vector2((px / w) * 2 - 1, -(py / h) * 2 + 1), camera);
    if (!ray.ray.intersectPlane(ground, hit)) return -1;
    const x = Math.floor(hit.x), y = Math.floor(hit.z);
    return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
  }

  function draw(s: State, o: DrawOptions) {
    s.tiles.forEach((t, i) => {
      if (t.kind !== 'field') return;
      soilMats[i].color.copy(mix(th.soilDry, th.soilWet, t.water / 80));
      furrows[i]!.visible = t.tilled && !t.plant && t.mulch <= 0;
      const ml = mulches[i]!; ml.visible = t.mulch > 0; ml.scale.y = 0.4 + t.mulch / 100;
      bunds[i]!.visible = t.bund; drips[i]!.visible = t.drip;
      const bg = bugs[i]!; bg.visible = t.pest > 0 && !!t.plant; if (bg.visible) { bg.scale.setScalar(0.4 + t.pest / 160); bg.rotation.y = performance.now() / 700 + i; }
      const pg = plantGroups[i]!;
      if (!t.plant) { pg.visible = false; return; }
      const c = cropOf(t.plant.crop);
      pg.visible = true;
      const g = t.plant.growth;
      pg.scale.set(1, (0.12 + 0.88 * g) * c.height, 1);
      const colour = t.withered ? new THREE.Color('#78716c') : g >= 1 ? new THREE.Color(c.ripe) : mix('#a3e635', c.green, g * 1.4).lerp(new THREE.Color('#a16207'), 1 - t.plant.health);
      stalkMats[i].color.copy(colour);
      pg.rotation.z = t.withered ? 0.35 : Math.sin(performance.now() / 900 + i) * 0.03;
    });
    if (o.selected >= 0) { ring.visible = true; ring.position.set((o.selected % W) + 0.5, 0.02, Math.floor(o.selected / W) + 0.5); } else ring.visible = false;
    rain.visible = o.raining;
    if (o.raining) {
      const a = rainGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < drops; i++) { let y = a.getY(i) - 0.18; if (y < 0) y = 8; a.setY(i, y); }
      a.needsUpdate = true;
    }
    const dusk = Math.max(0, Math.min(1, o.night));
    (scene.background as THREE.Color).copy(skyBottom).lerp(skyTop, 0.3).lerp(new THREE.Color('#1e1b4b'), dusk * 0.6);
    hemi.intensity = 1.1 - dusk * 0.5; sun.intensity = 1.2 - dusk * 0.8;
    for (const p of perches) p.visible = s.tiles[p.userData.i].perch;
    for (const p of ponds) { const t = s.tiles[p.userData.i]; p.visible = t.kind === 'pond'; if (p.visible) p.position.y = -0.08 + Math.min(1, s.pond / 100) * 0.08; }
    const ww = scene.getObjectByName('wellwater'); if (ww) ww.position.y = 0.02 + (s.well / 100) * 0.12;
    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose?.(); });
    renderer.dispose();
  }
  return { draw, pick, resize, dispose };
}
