/**
 * Word Chain 3D view (Three.js, downloaded only when used).
 * - Each word is a row of letter blocks; the newest row is at the front,
 *   older rows slide back. New blocks tumble down from the sky and bounce.
 * - The last letter of a word and the first letter of the next one glow,
 *   joined by a light beam (the "chain").
 * - The fuse at the back burns down with the turn timer (sparks, turns red),
 *   explodes and shakes the camera on a timeout.
 * - The next letter floats above the fuse.
 * - Effects: combo/long/rare bursts and a shockwave ring, win confetti and a
 *   slow camera orbit, lose = the blocks crumble.
 * Low-end phones get fewer particles and no shadows.
 */
import * as THREE from 'three';
import type { State, Link } from './engine';
import type { Theme } from './theme';

export interface Chain3D { draw(s: State, now: number): void; dispose(): void }

const ROW_GAP = 1.5, MAX_ROWS = 5;

export function create3D(canvas: HTMLCanvasElement, theme: Theme): Chain3D {
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || /Android [4-8]\b/.test(navigator.userAgent);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !lowEnd;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const bg = document.createElement('canvas'); bg.width = 4; bg.height = 256;
  { const g = bg.getContext('2d')!; const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, theme.top); gr.addColorStop(1, theme.bottom); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); }
  const bgT = new THREE.CanvasTexture(bg); bgT.colorSpace = THREE.SRGBColorSpace; scene.background = bgT;
  scene.fog = new THREE.Fog(theme.fog, 16, 34);
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x332211, theme.night ? 0.6 : 0.95));
  const sun = new THREE.DirectionalLight(theme.night ? 0xb4c6ff : 0xfff1d6, theme.night ? 1.2 : 2.1);
  sun.position.set(4, 12, 7); sun.castShadow = !lowEnd; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  scene.add(sun);
  const disposables: { dispose(): void }[] = [bgT];
  const mat = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o }); disposables.push(m); return m; };
  const geo = <G extends THREE.BufferGeometry>(g: G) => { disposables.push(g); return g; };

  // floor (planks / tiles)
  const floorT = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? theme.floor : theme.floor2; g.fillRect(0, i * 32, 256, 32); } g.strokeStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(((i * 97) % 256), i * 32); g.lineTo(((i * 97) % 256), i * 32 + 32); g.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.colorSpace = THREE.SRGBColorSpace; disposables.push(t); return t; })();
  const floor = new THREE.Mesh(geo(new THREE.PlaneGeometry(60, 60)), mat('#ffffff', { map: floorT, roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  addProps(scene, theme, mat, geo);

  // letter textures (cached)
  const texCache = new Map<string, THREE.CanvasTexture>();
  const letterTex = (ch: string, color: string, glow = false) => {
    const key = ch + color + glow; let t = texCache.get(key); if (t) return t;
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
    g.fillStyle = color; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, 128, 18);
    g.fillStyle = glow ? '#fffbe6' : '#ffffff'; g.font = '900 84px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 6; g.fillText(ch.toUpperCase(), 64, 70);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(key, t); disposables.push(t); return t;
  };
  const blockGeo = geo(new THREE.BoxGeometry(0.9, 0.9, 0.9));

  interface Block { mesh: THREE.Mesh; born: number; x: number; spin: THREE.Euler; vy?: number; vx?: number; vz?: number }
  interface Row { group: THREE.Group; blocks: Block[]; link: Link; index: number; scale: number }
  const rows: Row[] = [];
  let seen = 0;
  const chainGroup = new THREE.Group(); scene.add(chainGroup);

  function makeRow(link: Link, index: number, now: number): Row {
    const group = new THREE.Group();
    const blocks: Block[] = [];
    const palette = link.by === 'bot' || link.by === 'p2' ? theme.bot : theme.you;
    const color = palette[index % palette.length];
    const text = link.broke ? '💔' : link.word;
    if (link.broke) {
      const m = new THREE.Mesh(geo(new THREE.BoxGeometry(2.6, 0.25, 0.9)), mat('#7f1d1d', { roughness: 0.9 }));
      m.position.set(0, 0.13, 0); m.castShadow = true; group.add(m);
      blocks.push({ mesh: m, born: now, x: 0, spin: new THREE.Euler() });
    } else {
      const n = text.length;
      [...text].forEach((ch, i) => {
        const side = mat(color, { roughness: 0.45 });
        const face = new THREE.MeshStandardMaterial({ map: letterTex(ch, color), roughness: 0.45 }); disposables.push(face);
        const m = new THREE.Mesh(blockGeo, [side, side, side, side, face, side]);
        m.castShadow = !lowEnd; m.receiveShadow = true;
        const x = (i - (n - 1) / 2) * 1.0;
        m.position.set(x, 7 + i * 0.4, 0);
        group.add(m);
        blocks.push({ mesh: m, born: now + i * 70, x, spin: new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3) });
      });
    }
    const n = link.broke ? 3 : text.length;
    const scale = Math.min(1, 8.2 / Math.max(1, n));
    group.scale.setScalar(scale);
    chainGroup.add(group);
    return { group, blocks, link, index, scale };
  }

  // beam between last letter of a word and first of the next
  const beamMat = new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.85 }); disposables.push(beamMat);
  const beam = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.06, 0.06, 1, 8)), beamMat); scene.add(beam); beam.visible = false;
  const glowLight = new THREE.PointLight('#fde047', 6, 4); scene.add(glowLight);

  // fuse
  const fuseCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-4.6, 3.2, -6.4), new THREE.Vector3(-2.2, 3.0, -6.9), new THREE.Vector3(0.5, 3.3, -6.3), new THREE.Vector3(2.6, 3.0, -6.8), new THREE.Vector3(4.6, 3.2, -6.4)]);
  const fuse = new THREE.Mesh(geo(new THREE.TubeGeometry(fuseCurve, 80, 0.07, 8)), mat('#d6d3d1', { roughness: 0.9 })); scene.add(fuse);
  const burnt = new THREE.Mesh(geo(new THREE.TubeGeometry(fuseCurve, 80, 0.075, 8)), mat('#1c1917', { roughness: 1 })); scene.add(burnt);
  const sparkMat = new THREE.MeshBasicMaterial({ color: '#fb923c' }); disposables.push(sparkMat);
  const spark = new THREE.Mesh(geo(new THREE.SphereGeometry(0.2, 12, 12)), sparkMat); scene.add(spark);
  const sparkLight = new THREE.PointLight('#fb923c', 10, 5); scene.add(sparkLight);
  for (const x of [-4.6, 4.6]) { const post = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.1, 0.12, 3.3, 8)), mat('#78716c')); post.position.set(x, 1.6, -6.4); scene.add(post); }

  // next letter
  const nextMats: Record<string, THREE.MeshStandardMaterial> = {};
  const nextGeo = geo(new THREE.BoxGeometry(1.5, 1.5, 1.5));
  const nextBlock = new THREE.Mesh(nextGeo, mat('#ffffff')); nextBlock.position.set(0, 4.6, -6.2); nextBlock.castShadow = true; scene.add(nextBlock);
  let nextLetter = '';

  // particles
  const MAXP = lowEnd ? 160 : 420;
  const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3);
  const pVel: THREE.Vector3[] = Array.from({ length: MAXP }, () => new THREE.Vector3());
  const pLife = new Float32Array(MAXP);
  const pGeo = geo(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pMat = new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); disposables.push(pMat);
  const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; scene.add(points);
  let pNext = 0;
  const tmpC = new THREE.Color();
  function burst(at: THREE.Vector3, n: number, colors: string[], speed = 4, up = 3) {
    n = Math.round(n * (lowEnd ? 0.4 : 1));
    for (let i = 0; i < n; i++) {
      const k = pNext++ % MAXP;
      pPos.set([at.x, at.y, at.z], k * 3);
      pVel[k].set((Math.random() - 0.5) * speed, Math.random() * up + 1, (Math.random() - 0.5) * speed);
      tmpC.set(colors[i % colors.length]); pCol.set([tmpC.r, tmpC.g, tmpC.b], k * 3);
      pLife[k] = 1;
    }
  }
  // shockwave ring
  const ringMat = new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0, side: THREE.DoubleSide }); disposables.push(ringMat);
  const ring = new THREE.Mesh(geo(new THREE.RingGeometry(0.8, 1.0, 48)), ringMat); ring.rotation.x = -Math.PI / 2; scene.add(ring);
  let ringT = -1;

  let shake = 0, lastNow = 0, fxSeen = 0, endT = -1;
  let camZ = 9.6;

  function resize() {
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300;
    renderer.setSize(w, h, false); cam.aspect = w / h;
    cam.fov = w / h < 0.8 ? 58 : 50; cam.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(canvas);

  function draw(s: State, now: number) {
    const dt = Math.min(0.05, lastNow ? (now - lastNow) / 1000 : 0.016); lastNow = now;
    // new links
    while (seen < s.chain.length) { const r = makeRow(s.chain[seen], seen, now); rows.push(r); seen++; }
    while (rows.length > MAX_ROWS + 1) { const r = rows.shift()!; chainGroup.remove(r.group); }
    // row positions: newest at front
    const n = rows.length;
    rows.forEach((r, i) => {
      const age = n - 1 - i;
      const tz = 2.2 - age * ROW_GAP;
      r.group.position.z += (tz - r.group.position.z) * Math.min(1, dt * 6);
      const ty = age * 0.75; // older rows step up like stairs, so every word stays readable
      r.group.position.y += (ty - r.group.position.y) * Math.min(1, dt * 6);
      if (r.group.position.z === 0 && age > 0) r.group.position.z = tz;
      const fade = age >= MAX_ROWS ? 0 : 1;
      r.group.visible = fade > 0;
      for (const b of r.blocks) {
        const t = (now - b.born) / 1000;
        if (endT > 0 && s.phase === 'lost') {
          b.vy = (b.vy ?? Math.random() * 3) - 18 * dt; b.vx = b.vx ?? (Math.random() - 0.5) * 4; b.vz = b.vz ?? (Math.random() - 0.5) * 3;
          b.mesh.position.x += b.vx * dt; b.mesh.position.y = Math.max(0.45, b.mesh.position.y + b.vy * dt); b.mesh.position.z += b.vz * dt;
          if (b.mesh.position.y <= 0.45) { b.vy = -b.vy * 0.3; b.vx *= 0.9; }
          b.mesh.rotation.x += b.vx * dt; continue;
        }
        if (t < 0) { b.mesh.visible = false; continue; }
        b.mesh.visible = true;
        // drop with bounce
        const d = 0.55;
        let y: number;
        if (t < d) { const k = t / d; y = 0.45 + 7 * (1 - k * k); }
        else { const k = t - d; y = 0.45 + Math.abs(Math.sin(k * 9)) * 0.6 * Math.exp(-k * 6); }
        b.mesh.position.set(b.x, r.link.broke ? 0.13 : y, 0);
        const sp = Math.max(0, 1 - t / d);
        b.mesh.rotation.set(b.spin.x * sp, b.spin.y * sp, b.spin.z * sp);
        if (t >= d && t < d + dt * 1.5 && !r.link.broke) burst(new THREE.Vector3(b.x * r.scale, 0.1, r.group.position.z), 4, ['#ffffff', '#e5e7eb'], 1.5, 0.6);
      }
    });
    // chain beam: last letter of previous word → first letter of newest word
    const words = rows.filter((r) => !r.link.broke);
    if (words.length >= 2) {
      const a = words[words.length - 2], b = words[words.length - 1];
      const pa = new THREE.Vector3((a.blocks[a.blocks.length - 1].x) * a.scale, a.group.position.y + 0.95 * a.scale, a.group.position.z);
      const pb = new THREE.Vector3(b.blocks[0].x * b.scale, b.group.position.y + 0.95 * b.scale, b.group.position.z);
      const mid = pa.clone().add(pb).multiplyScalar(0.5); const len = pa.distanceTo(pb);
      beam.visible = true; beam.position.copy(mid); beam.scale.set(1, len, 1);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pb.clone().sub(pa).normalize());
      beamMat.opacity = 0.55 + 0.35 * Math.sin(now / 160);
      glowLight.position.copy(pb).add(new THREE.Vector3(0, 0.6, 0));
    } else beam.visible = false;

    // fuse
    const live = s.phase === 'you' || s.phase === 'p2';
    const frac = live ? Math.max(0, 1 - s.turnT / s.cfg.fuse) : s.phase === 'bot' ? 1 : 0;
    const p = fuseCurve.getPointAt(Math.max(0.001, frac));
    spark.position.copy(p); sparkLight.position.copy(p).add(new THREE.Vector3(0, 0.4, 0.3));
    const danger = frac < 0.3;
    sparkMat.color.set(danger ? '#ef4444' : '#fb923c'); sparkLight.color.set(danger ? '#ef4444' : '#fb923c');
    spark.scale.setScalar(0.8 + Math.random() * 0.6 + (danger ? 0.4 : 0));
    spark.visible = sparkLight.visible = live;
    burnt.scale.set(1, 1, 1);
    (burnt.geometry as THREE.TubeGeometry).setDrawRange(Math.floor(frac * 80) * 8 * 6, 1e9);
    if (live && Math.random() < (lowEnd ? 0.4 : 0.9)) burst(p, 1, danger ? ['#ef4444', '#fde047'] : ['#fde047', '#fb923c'], 1.2, 1.2);

    // next letter block
    if (s.letter !== nextLetter) {
      nextLetter = s.letter;
      let m = nextMats[nextLetter];
      if (!m) { m = new THREE.MeshStandardMaterial({ map: letterTex(nextLetter, '#7c3aed', true), emissive: '#7c3aed', emissiveIntensity: 0.35, roughness: 0.3 }); nextMats[nextLetter] = m; disposables.push(m); }
      nextBlock.material = m;
      burst(nextBlock.position, 18, ['#c4b5fd', '#ffffff', '#fde047'], 3, 2);
    }
    nextBlock.rotation.y = Math.sin(now / 900) * 0.4; nextBlock.position.y = 4.6 + Math.sin(now / 500) * 0.12;
    nextBlock.visible = s.phase !== 'won' && s.phase !== 'lost';

    // effects from the engine
    while (fxSeen < s.fx.length) {
      const f = s.fx[fxSeen++];
      const front = new THREE.Vector3(0, 1.2, 2.2);
      if (f.kind === 'word') burst(front, 26, theme.you, 5, 3);
      else if (f.kind === 'combo' || f.kind === 'long' || f.kind === 'rare') { burst(front, 60, ['#fde047', '#f97316', '#ffffff', '#f472b6'], 9, 5); ringT = now; ringMat.color.set(f.kind === 'rare' ? '#22d3ee' : '#fde047'); }
      else if (f.kind === 'timeout') { shake = 0.5; burst(fuseCurve.getPointAt(0.01), 70, ['#ef4444', '#f97316', '#fde047', '#57534e'], 8, 5); }
      else if (f.kind === 'stump') { burst(new THREE.Vector3(0, 2, 0), 50, theme.bot, 7, 4); }
      else if (f.kind === 'won') { endT = now; for (let i = 0; i < 4; i++) burst(new THREE.Vector3((i - 1.5) * 2.5, 3, 0), 60, ['#fde047', '#f472b6', '#22d3ee', '#a3e635', '#ffffff'], 7, 7); }
      else if (f.kind === 'lost') { endT = now; shake = 0.35; }
      else if (f.kind === 'bad') { shake = Math.max(shake, 0.12); }
    }
    if (ringT > 0) { const k = (now - ringT) / 600; if (k > 1) { ringT = -1; ringMat.opacity = 0; } else { ring.position.set(0, 0.05, 2.2); ring.scale.setScalar(1 + k * 7); ringMat.opacity = 1 - k; } }

    // particles
    for (let i = 0; i < MAXP; i++) {
      if (pLife[i] <= 0) { pPos[i * 3 + 1] = -100; continue; }
      pLife[i] -= dt * 0.9; pVel[i].y -= 7 * dt;
      pPos[i * 3] += pVel[i].x * dt; pPos[i * 3 + 1] += pVel[i].y * dt; pPos[i * 3 + 2] += pVel[i].z * dt;
      if (pPos[i * 3 + 1] < 0.02) { pPos[i * 3 + 1] = 0.02; pVel[i].y *= -0.3; }
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;

    // camera: gentle sway; orbit on win; shake
    shake = Math.max(0, shake - dt * 1.2);
    const tWin = endT > 0 && s.phase === 'won' ? (now - endT) / 1000 : 0;
    const ang = tWin ? Math.sin(tWin * 0.6) * 0.5 : Math.sin(now / 4000) * 0.04;
    camZ += ((s.phase === 'won' ? 8.2 : 9.6) - camZ) * dt * 2;
    cam.position.set(Math.sin(ang) * camZ + (Math.random() - 0.5) * shake, 8.2 + (Math.random() - 0.5) * shake, Math.cos(ang) * camZ);
    cam.lookAt(0, 1.6, -1.6);
    renderer.render(scene, cam);
  }

  return {
    draw,
    dispose() { ro.disconnect(); for (const d of disposables) d.dispose(); renderer.dispose(); },
  };
}

function addProps(scene: THREE.Scene, th: Theme, mat: (c: string, o?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, geo: <G extends THREE.BufferGeometry>(g: G) => G) {
  const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo(new THREE.BoxGeometry(w, h, d)), mat(c)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  if (th.place === 'classroom') {
    box(12, 4.2, 0.2, '#14532d', 0, 4.2, -10); box(12.4, 0.25, 0.4, '#8b5a2b', 0, 2.05, -9.9);
    for (const x of [-7, 7]) { box(2.2, 1.2, 1.4, '#a16207', x, 0.6, -3); box(2.2, 0.1, 1.6, '#ca8a04', x, 1.25, -3); }
  } else if (th.place === 'library') {
    const cols = ['#b91c1c', '#1d4ed8', '#15803d', '#a16207', '#7c3aed', '#be185d'];
    for (const x of [-8, 8]) for (let shelf = 0; shelf < 4; shelf++) { box(3, 0.12, 1.2, '#4a2a12', x, 0.6 + shelf * 1.3, -6); for (let b = 0; b < 8; b++) box(0.28, 0.9 + (b % 3) * 0.1, 0.9, cols[(b + shelf) % cols.length], x - 1.2 + b * 0.34, 1.1 + shelf * 1.3, -6); }
  } else if (th.place === 'chai') {
    box(4, 1.4, 1.6, '#92400e', -7, 0.7, -5); box(4.4, 0.15, 2, '#fbbf24', -7, 2.7, -5);
    for (const x of [-8.5, -5.5]) box(0.12, 2.6, 0.12, '#78350f', x, 1.3, -4.2);
    const cup = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.22, 0.17, 0.42, 16)), mat('#fef3c7')); cup.position.set(-6.4, 1.62, -4.8); scene.add(cup);
    const lamp = new THREE.PointLight('#fbbf24', 12, 10); lamp.position.set(-7, 2.4, -4.6); scene.add(lamp);
  } else if (th.place === 'train') {
    for (const x of [-8.5, 8.5]) for (let i = 0; i < 3; i++) { box(0.2, 2.6, 2.2, '#cbd5e1', x, 2.2, -2 - i * 3.5); const win = new THREE.Mesh(geo(new THREE.PlaneGeometry(2, 1.6)), new THREE.MeshBasicMaterial({ color: '#7dd3fc' })); win.position.set(x * 0.985, 2.4, -2 - i * 3.5); win.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2; scene.add(win); }
  } else {
    // stars + lamps for night places
    const n = 220, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(Math.random() - 0.5) * 50, 8 + Math.random() * 14, -12 - Math.random() * 12], i * 3);
    const g = geo(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 0.12 })));
    if (th.place === 'festival') for (let i = 0; i < 10; i++) { const x = (i - 4.5) * 2; const d = new THREE.Mesh(geo(new THREE.SphereGeometry(0.18, 10, 10)), new THREE.MeshBasicMaterial({ color: ['#fbbf24', '#f97316', '#ec4899'][i % 3] })); d.position.set(x, 0.25, -8.5); scene.add(d); if (i % 3 === 0) { const l = new THREE.PointLight('#fbbf24', 4, 5); l.position.set(x, 0.8, -8.3); scene.add(l); } }
  }
}
