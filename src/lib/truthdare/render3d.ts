/**
 * Truth or Dare 3D room (Three.js, downloaded only when used).
 * - A cosy room: a round patterned rug, fairy-light string overhead, warm
 *   lamp light; players sit around the rug (you at the front) as floating
 *   avatars with name/score plates.
 * - A glass bottle in the middle spins (ease-out, 3–5 turns) and stops
 *   pointing at the chosen player; their seat gets a spotlight.
 * - Truth = a blue halo, dare = a ring of fire; done = confetti from their
 *   seat + gold flash; failed = red flash + camera shake; chicken out = a
 *   🐔 floats up; winner rises under confetti. Low-end phones: fewer particles.
 */
import * as THREE from 'three';
import type { Ev, State } from './engine';
import { SPIN_TIME } from './engine';

export interface StageIn { s: State; evs: Ev[]; now: number }
export interface Stage3D { draw(v: StageIn): void; dispose(): void }

const COLORS = ['#22d3ee', '#f472b6', '#fb923c', '#4ade80', '#c084fc', '#facc15', '#60a5fa', '#f87171'];
const EMOJI_FONT = 'system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const places = (s: State) => s.players.map((p) => 1 + s.players.filter((o) => o.score > p.score).length);

export function create3D(canvas: HTMLCanvasElement, s0: State, avatars: string[], hue: number): Stage3D {
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || /Android [4-8]\b/.test(navigator.userAgent);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !lowEnd;
  const scene = new THREE.Scene();
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  scene.background = new THREE.Color().setHSL(hue / 360, 0.4, 0.05);
  scene.fog = new THREE.Fog(scene.background as THREE.Color, 14, 32);
  const cam = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffe7cc, 0x1b1024, 0.7));
  const lamp = new THREE.PointLight(0xffc88a, 40, 26, 1.6); lamp.position.set(0, 8, 1); lamp.castShadow = !lowEnd; scene.add(lamp);
  const spot = new THREE.SpotLight(0xffffff, 0, 20, 0.35, 0.5, 1.2); spot.position.set(0, 9, 0); const spotT = new THREE.Object3D(); scene.add(spotT); spot.target = spotT; scene.add(spot);
  const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
    const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return { t, c };
  };
  const std = (o: THREE.MeshStandardMaterialParameters) => keep(new THREE.MeshStandardMaterial(o));
  const emojiTex = (e: string, size = 256) => canvasTex(size, size, (g) => { g.font = `${Math.round(size * 0.78)}px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, size / 2, size * 0.55); });

  // floor + rug
  const floor = new THREE.Mesh(keep(new THREE.CircleGeometry(18, 48)), std({ color: '#2a1a14', roughness: 0.85 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const rugTex = canvasTex(512, 512, (g) => {
    const cx = 256;
    const cols = [`hsl(${hue},65%,35%)`, '#7c2d12', `hsl(${(hue + 40) % 360},70%,45%)`, '#fde68a', `hsl(${hue},60%,25%)`];
    for (let r = 250, k = 0; r > 10; r -= 22, k++) { g.fillStyle = cols[k % cols.length]; g.beginPath(); g.arc(cx, cx, r, 0, 7); g.fill(); }
    g.strokeStyle = '#fde68a'; g.lineWidth = 3;
    for (let a = 0; a < 16; a++) { const x = cx + Math.cos((a / 16) * Math.PI * 2) * 200, y = cx + Math.sin((a / 16) * Math.PI * 2) * 200; g.beginPath(); g.arc(x, y, 14, 0, 7); g.stroke(); }
  });
  const rug = new THREE.Mesh(keep(new THREE.CircleGeometry(5.2, 64)), std({ map: rugTex.t, roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.01; rug.receiveShadow = true; scene.add(rug);
  // fairy lights
  const bulbs: THREE.Mesh[] = [];
  for (let i = 0; i < (lowEnd ? 14 : 26); i++) {
    const a = (i / (lowEnd ? 14 : 26)) * Math.PI * 2;
    const m = new THREE.Mesh(keep(new THREE.SphereGeometry(0.09, 8, 6)), keep(new THREE.MeshBasicMaterial({ color: COLORS[i % COLORS.length] })));
    m.position.set(Math.cos(a) * 8, 6.2 + Math.sin(a * 3) * 0.35, Math.sin(a) * 8 - 1); scene.add(m); bulbs.push(m);
  }

  // bottle
  const bottle = new THREE.Group(); bottle.position.y = 0.32; scene.add(bottle);
  const glass = std({ color: '#16a34a', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85, emissive: '#052e16', emissiveIntensity: 0.4 });
  const body = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.32, 0.32, 1.3, 24)), glass); body.rotation.x = Math.PI / 2; body.castShadow = true; bottle.add(body);
  const shoulder = new THREE.Mesh(keep(new THREE.ConeGeometry(0.32, 0.45, 24)), glass); shoulder.rotation.x = Math.PI / 2; shoulder.position.z = 0.87; bottle.add(shoulder);
  const neck = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.1, 0.12, 0.6, 16)), glass); neck.rotation.x = Math.PI / 2; neck.position.z = 1.28; bottle.add(neck);
  const cap = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 16)), std({ color: '#facc15', metalness: 0.7, roughness: 0.3 })); cap.rotation.x = Math.PI / 2; cap.position.z = 1.6; bottle.add(cap);
  const label = canvasTex(256, 128, (g) => { g.fillStyle = '#fef3c7'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#7c2d12'; g.font = '900 54px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('T or D', 128, 84); });
  const lbl = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.33, 0.33, 0.55, 24, 1, true)), std({ map: label.t })); lbl.rotation.x = Math.PI / 2; bottle.add(lbl);
  let spinFrom = 0, spinTo = 0, spinAt = -10;

  // seats
  const n = s0.players.length;
  const seatAngle = (i: number) => Math.PI / 2 + (i * Math.PI * 2) / n;
  const seats = s0.players.map((_, i) => {
    const a = seatAngle(i), R = 4.4;
    const grp = new THREE.Group(); grp.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); scene.add(grp);
    const col = new THREE.Color(COLORS[i % 8]);
    const cushion = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.75, 0.8, 0.3, 24)), std({ color: col, roughness: 0.8 })); cushion.position.y = 0.15; cushion.castShadow = true; grp.add(cushion);
    const sprite = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: emojiTex(avatars[i] ?? '🙂').t, transparent: true }))); sprite.scale.set(1.5, 1.5, 1); sprite.position.y = 1.2; grp.add(sprite);
    const plate = canvasTex(256, 96, () => {});
    const plateSp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: plate.t, transparent: true }))); plateSp.scale.set(1.7, 0.64, 1); plateSp.position.y = 2.3; grp.add(plateSp);
    const halo = new THREE.Mesh(keep(new THREE.TorusGeometry(0.95, 0.07, 10, 48)), std({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.5, transparent: true, opacity: 0 })); halo.rotation.x = Math.PI / 2; halo.position.y = 0.35; grp.add(halo);
    const glow = new THREE.PointLight(col, 0, 5); glow.position.y = 1.6; grp.add(glow);
    return { grp, col, sprite, plate, halo, glow, key: '', flash: 0, flashCol: new THREE.Color(), shake: 0, rise: 0, fire: 0, mode: '' as '' | 'T' | 'D' };
  });
  const drawPlate = (i: number, s: State) => {
    const p = s.players[i], st = seats[i]; if (!p || !st) return;
    const k = `${p.name}/${p.score}/${p.left}`;
    if (k === st.key) return; st.key = k;
    const g = st.plate.c.getContext('2d')!;
    g.clearRect(0, 0, 256, 96);
    g.fillStyle = 'rgba(10,8,18,0.85)'; g.beginPath(); g.roundRect(4, 4, 248, 88, 16); g.fill();
    g.strokeStyle = `#${st.col.getHexString()}`; g.lineWidth = 4; g.stroke();
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '700 24px system-ui, sans-serif';
    g.fillText((i === 0 && !s.cfg.friends ? 'YOU' : p.name).slice(0, 15).toUpperCase(), 128, 38);
    g.font = '900 34px system-ui, sans-serif'; g.fillStyle = p.left ? '#888' : '#fde68a'; g.fillText(p.left ? 'LEFT' : p.score.toLocaleString('en-IN'), 128, 78);
    st.plate.t.needsUpdate = true;
  };

  // particles + floating emoji
  const MAXP = lowEnd ? 260 : 700;
  const pGeo = keep(new THREE.BufferGeometry());
  const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  scene.add(new THREE.Points(pGeo, keep(new THREE.PointsMaterial({ size: 0.14, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))));
  const parts: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; c: THREE.Color; g: number }[] = [];
  const burst = (x: number, y: number, z: number, c: THREE.Color | null, count: number, speed = 3, grav = 6) => {
    for (let k = 0; k < count && parts.length < MAXP; k++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, sp = speed * (0.4 + Math.random());
      parts.push({ x, y, z, vx: Math.cos(a) * Math.sqrt(1 - u * u) * sp, vy: Math.abs(u) * sp + 1, vz: Math.sin(a) * Math.sqrt(1 - u * u) * sp, life: 0.8 + Math.random() * 0.8, c: c ?? CONFETTI[k % CONFETTI.length], g: grav });
    }
  };
  const floaters: { sp: THREE.Sprite; vy: number; life: number }[] = [];
  const floatEmoji = (e: string, x: number, z: number) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(e, 128).t, transparent: true, depthWrite: false }));
    sp.position.set(x, 2.2, z); sp.scale.set(0.9, 0.9, 1); scene.add(sp); floaters.push({ sp, vy: 1.3, life: 2 });
  };
  const CONFETTI = ['#f43f5e', '#facc15', '#22d3ee', '#a3e635', '#c084fc', '#fb923c'].map((c) => new THREE.Color(c));
  let last = 0, endTime = -1, shakeCam = 0;

  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = cam.aspect < 1.2 ? 58 : 48; cam.updateProjectionMatrix();
  }

  function draw({ s, evs, now }: StageIn) {
    const dt = Math.min(0.1, Math.max(0, now - last)); last = now;
    resize();
    for (const e of evs) {
      const st = 'who' in e ? seats[e.who] : undefined;
      if (e.k === 'spin') {
        const a = seatAngle(e.who), target = Math.atan2(Math.cos(a), Math.sin(a));
        spinFrom = bottle.rotation.y % (Math.PI * 2);
        let to = target; while (to < spinFrom) to += Math.PI * 2;
        spinTo = to + Math.PI * 2 * (3 + Math.floor(Math.random() * 3)); spinAt = now;
        seats.forEach((x) => { x.mode = ''; });
      } else if (e.k === 'chose' && st) { st.mode = e.kind; st.flash = 0.8; st.flashCol.set(e.kind === 'D' ? '#f97316' : '#38bdf8'); }
      else if (e.k === 'result' && st) {
        const p = st.grp.position;
        if (e.chicken) { floatEmoji('🐔', p.x, p.z); st.flash = 1; st.flashCol.set('#a3a3a3'); }
        else if (e.ok) { st.flash = 1.4; st.flashCol.set('#facc15'); burst(p.x, 1.6, p.z, null, lowEnd ? 40 : 90, 4); floatEmoji(e.kind === 'D' ? '🔥' : '💬', p.x, p.z); }
        else { st.flash = 1.2; st.flashCol.set('#ef4444'); st.shake = 0.7; shakeCam = 0.25; floatEmoji('💥', p.x, p.z); }
        st.mode = '';
      } else if (e.k === 'heart') shakeCam = 0.35;
      else if (e.k === 'vote' && seats[e.p]) { seats[e.p].flash = 0.4; seats[e.p].flashCol.set('#a78bfa'); }
      else if (e.k === 'won' || e.k === 'lost' || e.k === 'over') endTime = now;
    }
    // bottle spin
    const st = Math.min(1, (now - spinAt) / (SPIN_TIME * 0.95));
    if (st < 1) { const e = 1 - Math.pow(1 - st, 3); bottle.rotation.y = spinFrom + (spinTo - spinFrom) * e; }
    else if (spinAt > 0) bottle.rotation.y = spinTo;
    bottle.position.y = 0.32 + (st < 1 ? Math.sin(st * Math.PI) * 0.15 : 0);
    // spotlight on the chosen seat once the bottle stops
    const chosen = s.who >= 0 && st >= 1 && (s.phase !== 'spin') ? seats[s.who] : null;
    spot.intensity += ((chosen ? 70 : 0) - spot.intensity) * Math.min(1, dt * 4);
    if (chosen) spotT.position.lerp(chosen.grp.position, Math.min(1, dt * 5));
    const pl = places(s);
    seats.forEach((x, i) => {
      drawPlate(i, s);
      const p = s.players[i]; if (!p) return;
      x.flash = Math.max(0, x.flash - dt); x.shake = Math.max(0, x.shake - dt);
      x.glow.intensity = x.flash * 8; x.glow.color.copy(x.flashCol);
      const haloMat = x.halo.material as THREE.MeshStandardMaterial;
      haloMat.opacity += ((x.mode ? 0.95 : 0) - haloMat.opacity) * Math.min(1, dt * 6);
      haloMat.color.set(x.mode === 'D' ? '#f97316' : '#38bdf8'); haloMat.emissive.copy(haloMat.color);
      x.halo.rotation.z += dt * 2;
      if (x.mode === 'D' && Math.random() < (lowEnd ? 0.4 : 0.9)) { const a = Math.random() * Math.PI * 2; burst(x.grp.position.x + Math.cos(a) * 0.95, 0.35, x.grp.position.z + Math.sin(a) * 0.95, new THREE.Color(Math.random() < 0.5 ? '#fb923c' : '#facc15'), 1, 0.6, -1.8); }
      const winner = endTime >= 0 && ((s.phase === 'won' && i === 0) || (s.phase === 'lost' && i > 0 && pl[i] === 1) || (s.phase === 'over' && pl[i] === 1));
      x.rise += ((winner ? 0.9 : 0) - x.rise) * Math.min(1, dt * 3);
      x.sprite.position.set(x.shake > 0 ? Math.sin(now * 60) * 0.15 * x.shake : 0, 1.2 + x.rise + Math.sin(now * 2 + i) * 0.07, 0);
      x.sprite.material.opacity = p.left ? 0.3 : 1;
    });
    bulbs.forEach((b, i) => { (b.material as THREE.MeshBasicMaterial).color.setHSL(((i * 37 + now * 40) % 360) / 360, 0.9, 0.6 + 0.15 * Math.sin(now * 4 + i)); });
    for (let k = floaters.length - 1; k >= 0; k--) {
      const f = floaters[k]; f.life -= dt; f.sp.position.y += f.vy * dt; f.sp.material.opacity = Math.min(1, f.life);
      if (f.life <= 0) { scene.remove(f.sp); f.sp.material.map?.dispose(); f.sp.material.dispose(); floaters.splice(k, 1); }
    }
    if (endTime >= 0 && now - endTime < 4 && (s.phase === 'won' || s.phase === 'over') && Math.random() < 0.9) {
      for (let k = 0; k < (lowEnd ? 2 : 5); k++) parts.length < MAXP && parts.push({ x: (Math.random() - 0.5) * 10, y: 7, z: (Math.random() - 0.5) * 8, vx: Math.random() - 0.5, vy: -1.5 - Math.random(), vz: Math.random() - 0.5, life: 4, c: CONFETTI[Math.floor(Math.random() * CONFETTI.length)], g: 0.3 });
    }
    let w = 0;
    for (let k = 0; k < parts.length; k++) {
      const p = parts[k]; p.life -= dt; if (p.life <= 0) continue;
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3; }
      parts[w++] = p;
      const j = (w - 1) * 3; pPos[j] = p.x; pPos[j + 1] = p.y; pPos[j + 2] = p.z;
      const fa = Math.min(1, p.life * 1.4); pCol[j] = p.c.r * fa; pCol[j + 1] = p.c.g * fa; pCol[j + 2] = p.c.b * fa;
    }
    parts.length = w;
    pGeo.setDrawRange(0, w); pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
    shakeCam = Math.max(0, shakeCam - dt);
    const wide = cam.aspect < 1.2;
    cam.position.set(Math.sin(now * 0.15) * 0.6 + (shakeCam ? (Math.random() - 0.5) * shakeCam : 0), wide ? 11.5 : 9.5, wide ? 10 : 8.5);
    cam.lookAt(0, 0.6, -0.9);
    renderer.render(scene, cam);
  }

  return { draw, dispose() { for (const f of floaters) { f.sp.material.map?.dispose(); f.sp.material.dispose(); } disposables.forEach((d) => d.dispose()); renderer.dispose(); } };
}
