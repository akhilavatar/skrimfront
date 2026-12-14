/**
 * Quiz Battle 3D game-show stage (Three.js, downloaded only when used).
 * - A dark studio with a glowing round stage, a curved LED wall showing the
 *   theme and question number, and sweeping spotlights.
 * - One podium per player (you first): a glowing ring that lights up when
 *   they lock an answer, a name/score screen, and a floating avatar.
 * - Reveal: right answers burst green with sparks and the spotlights swing
 *   to them; wrong ones flash red and shake. A streak of 3+ sets your podium
 *   on fire. At the end the winner's podium rises and confetti rains down.
 * Low-end phones get fewer particles and no shadows.
 */
import * as THREE from 'three';
import type { Ev, State } from './engine';
import { places } from './engine';

export interface StageIn { s: State; evs: Ev[]; now: number }
export interface Stage3D { draw(v: StageIn): void; dispose(): void }

const COLORS = ['#22d3ee', '#c084fc', '#fb923c', '#4ade80', '#f472b6', '#facc15', '#60a5fa', '#f87171'];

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
  const accent = new THREE.Color().setHSL(hue / 360, 0.8, 0.55);
  scene.background = new THREE.Color().setHSL(hue / 360, 0.5, 0.04);
  scene.fog = new THREE.Fog(scene.background as THREE.Color, 14, 34);

  const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0x99aaff, 0x221830, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.3); key.position.set(3, 9, 6); key.castShadow = !lowEnd; key.shadow.mapSize.set(1024, 1024); scene.add(key);

  const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
    const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return { t, c };
  };
  const std = (o: THREE.MeshStandardMaterialParameters) => keep(new THREE.MeshStandardMaterial(o));

  // stage floor: dark disc with glowing rings
  const floor = new THREE.Mesh(keep(new THREE.CylinderGeometry(9, 9.4, 0.4, 64)), std({ color: '#0d0b18', roughness: 0.35, metalness: 0.5 }));
  floor.position.y = -0.2; floor.receiveShadow = true; scene.add(floor);
  const ringMats: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const m = std({ color: accent, emissive: accent, emissiveIntensity: 0.9 - i * 0.25 }); ringMats.push(m);
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(3 + i * 2.6, 0.04, 8, 96)), m);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; scene.add(ring);
  }

  // LED wall
  const wall = canvasTex(1024, 384, () => {});
  wall.t.wrapS = THREE.RepeatWrapping; wall.t.repeat.x = -1; // seen from inside the curve
  const wallMat = keep(new THREE.MeshBasicMaterial({ map: wall.t, side: THREE.DoubleSide, fog: false }));
  const wallMesh = new THREE.Mesh(keep(new THREE.CylinderGeometry(12, 12, 6, 48, 1, true, -0.55, 1.1)), wallMat);
  wallMesh.position.set(0, 3, 1.5); wallMesh.rotation.y = Math.PI; scene.add(wallMesh);
  let wallKey = '';
  const drawWall = (s: State, now: number) => {
    const q = s.qs[s.qi]; const k = `${s.asked}/${s.cfg.n}/${s.phase}/${q?.cat}`;
    if (k === wallKey) return; wallKey = k;
    const g = wall.c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 1024, 384);
    gr.addColorStop(0, `hsl(${hue},70%,14%)`); gr.addColorStop(1, `hsl(${(hue + 60) % 360},70%,10%)`);
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 384);
    g.strokeStyle = `hsla(${hue},90%,60%,0.25)`; g.lineWidth = 2;
    for (let x = 0; x < 1024; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 384); g.stroke(); }
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 110px system-ui, sans-serif';
    const label = s.phase === 'won' ? 'WINNER!' : s.phase === 'lost' ? 'GAME OVER' : s.phase === 'over' ? 'FINAL SCORES' : `Q ${Math.min(s.phase === 'reveal' ? s.asked : s.asked + 1, s.cfg.n)} / ${s.cfg.n}`;
    g.fillText(label, 512, 170);
    g.font = '700 46px system-ui, sans-serif'; g.fillStyle = `hsl(${hue},90%,75%)`;
    g.fillText(s.cfg.friends ? 'QUIZ NIGHT · FRIENDS' : s.cfg.goal === 'boss' ? '👑 BOSS BATTLE' : `LEVEL ${s.level.toLocaleString('en-IN')}`, 512, 290);
    wall.t.needsUpdate = true; void now;
  };

  // spotlights
  const spots: { l: THREE.SpotLight; tgt: THREE.Object3D; cone: THREE.Mesh }[] = [];
  for (let i = 0; i < 2; i++) {
    const l = new THREE.SpotLight(i ? 0xffe4b5 : 0xffffff, 18, 30, 0.32, 0.5, 1.2);
    l.position.set(i ? 5 : -5, 9, 3); const tgt = new THREE.Object3D(); scene.add(tgt); l.target = tgt; scene.add(l);
    const coneMat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide }));
    const cone = new THREE.Mesh(keep(new THREE.ConeGeometry(1.6, 9, 24, 1, true)), coneMat);
    scene.add(cone); spots.push({ l, tgt, cone });
  }

  // podiums
  const n = s0.players.length;
  const span = Math.min(7.5, 2.4 * (n - 1));
  const pods = s0.players.map((p, i) => {
    const x = n === 1 ? 0 : -span / 2 + (span / (n - 1)) * i;
    const z = -1.2 + Math.abs(x) * 0.18;
    const grp = new THREE.Group(); grp.position.set(x, 0, z); scene.add(grp);
    const col = new THREE.Color(i === 0 ? COLORS[0] : p.bot ? COLORS[1 + ((i - 1) % 7)] : COLORS[i % 8]);
    const base = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.75, 0.9, 1.1, 32)), std({ color: '#2a2550', roughness: 0.35, metalness: 0.5 }));
    base.position.y = 0.55; base.castShadow = true; base.receiveShadow = true; grp.add(base);
    const ringMat = std({ color: col, emissive: col, emissiveIntensity: 0.4 });
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(0.8, 0.06, 10, 48)), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 1.12; grp.add(ring);
    const screen = canvasTex(256, 128, () => {});
    const panel = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.25, 0.62)), keep(new THREE.MeshBasicMaterial({ map: screen.t, transparent: true })));
    panel.position.set(0, 0.55, 0.92); grp.add(panel);
    const av = canvasTex(256, 256, (g) => { g.font = '200px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(avatars[i] ?? '🙂', 128, 140); });
    const sprite = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: av.t, transparent: true }))); sprite.scale.set(1.15, 1.15, 1); sprite.position.y = 1.9; grp.add(sprite);
    const glow = new THREE.PointLight(col, 0, 4); glow.position.y = 1.6; grp.add(glow);
    return { grp, ring, ringMat, col, screen, sprite, glow, key: '', flash: 0, flashCol: new THREE.Color(), shake: 0, rise: 0, fire: 0 };
  });
  const drawScreen = (i: number, s: State) => {
    const p = s.players[i], pod = pods[i]; if (!p || !pod) return;
    const k = `${p.name}/${p.score}/${p.pick !== -1}/${p.lives}/${p.streak}/${p.left}`;
    if (k === pod.key) return; pod.key = k;
    const g = pod.screen.c.getContext('2d')!;
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = 'rgba(8,8,20,0.85)'; g.beginPath(); g.roundRect(4, 4, 248, 120, 18); g.fill();
    g.strokeStyle = `#${pod.col.getHexString()}`; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = '700 26px system-ui, sans-serif'; g.fillText((i === 0 && !s.cfg.friends ? 'YOU' : p.name).slice(0, 14).toUpperCase(), 128, 40);
    g.font = '900 48px system-ui, sans-serif'; g.fillStyle = p.left ? '#888' : `#${pod.col.getHexString()}`; g.fillText(p.left ? 'LEFT' : p.score.toLocaleString('en-IN'), 128, 96);
    pod.screen.t.needsUpdate = true;
  };

  // particles (sparks / confetti / fire)
  const MAXP = lowEnd ? 260 : 700;
  const pGeo = keep(new THREE.BufferGeometry());
  const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pMat = keep(new THREE.PointsMaterial({ size: 0.14, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(new THREE.Points(pGeo, pMat));
  const parts: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; c: THREE.Color; g: number }[] = [];
  const burst = (x: number, y: number, z: number, c: THREE.Color, count: number, speed = 3, grav = 6) => {
    for (let k = 0; k < count && parts.length < MAXP; k++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, sp = speed * (0.4 + Math.random());
      parts.push({ x, y, z, vx: Math.cos(a) * Math.sqrt(1 - u * u) * sp, vy: Math.abs(u) * sp + 1, vz: Math.sin(a) * Math.sqrt(1 - u * u) * sp, life: 0.8 + Math.random() * 0.8, c, g: grav });
    }
  };
  const CONFETTI = ['#f43f5e', '#facc15', '#22d3ee', '#a3e635', '#c084fc', '#fb923c'].map((c) => new THREE.Color(c));

  let last = 0, shakeCam = 0, endTime = -1, spotFocus: number[] = [];
  const W = new THREE.Vector3();

  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = cam.aspect < 1.2 ? 50 : 42; cam.updateProjectionMatrix();
  }

  function draw({ s, evs, now }: StageIn) {
    const dt = Math.min(0.1, Math.max(0, now - last)); last = now;
    resize();
    for (const e of evs) {
      if (e.k === 'lock') { const pod = pods[e.p]; if (pod) { pod.flash = 0.5; pod.flashCol.set('#ffffff'); burst(pod.grp.position.x, 1.2, pod.grp.position.z, pod.col, lowEnd ? 8 : 18, 1.6, 3); } }
      else if (e.k === 'reveal') {
        spotFocus = [];
        e.right.forEach((ok, i) => {
          const pod = pods[i]; if (!pod) return;
          pod.flash = 1.4; pod.flashCol.set(ok ? '#22c55e' : '#ef4444');
          if (ok) { spotFocus.push(i); burst(pod.grp.position.x, 1.6, pod.grp.position.z, new THREE.Color('#4ade80'), lowEnd ? 25 : 60, 3.5); }
          else pod.shake = 0.6;
        });
        if (!e.right[0] && !s.cfg.friends) shakeCam = 0.25;
      } else if (e.k === 'streak' && pods[e.p]) pods[e.p].fire = 2.2;
      else if (e.k === 'fifty' || e.k === 'freeze' || e.k === 'skip') { const pod = pods[0]; pod.flash = 0.8; pod.flashCol.set(e.k === 'freeze' ? '#38bdf8' : '#facc15'); burst(pod.grp.position.x, 2, pod.grp.position.z, pod.flashCol.clone(), 24, 2); }
      else if (e.k === 'won' || e.k === 'lost' || e.k === 'over') endTime = now;
    }
    drawWall(s, now);
    const pl = places(s);
    pods.forEach((pod, i) => {
      drawScreen(i, s);
      const p = s.players[i]; if (!p) return;
      const locked = p.pick !== -1 && s.phase === 'ask';
      pod.flash = Math.max(0, pod.flash - dt);
      const baseI = locked ? 1.6 : 0.45 + 0.15 * Math.sin(now * 3 + i);
      pod.ringMat.emissive.copy(pod.flash > 0 ? pod.flashCol : pod.col);
      pod.ringMat.emissiveIntensity = baseI + pod.flash * 2.2;
      pod.glow.intensity = pod.flash * 6 + (locked ? 1.5 : 0);
      pod.glow.color.copy(pod.flash > 0 ? pod.flashCol : pod.col);
      pod.shake = Math.max(0, pod.shake - dt);
      const winner = endTime >= 0 && ((s.phase === 'won' && i === 0) || (s.phase === 'lost' && i > 0 && pl[i] === 1) || (s.phase === 'over' && pl[i] === 1));
      pod.rise += ((winner ? 0.9 : 0) - pod.rise) * Math.min(1, dt * 3);
      pod.grp.position.y = pod.rise;
      pod.sprite.position.x = pod.shake > 0 ? Math.sin(now * 60) * 0.12 * pod.shake : 0;
      pod.sprite.position.y = 1.9 + Math.sin(now * 2.2 + i * 1.3) * 0.08 + (winner ? Math.abs(Math.sin(now * 5)) * 0.25 : 0);
      if (p.left) pod.sprite.material.opacity = 0.3;
      if (pod.fire > 0 || (p.streak >= 3 && s.phase !== 'over')) {
        pod.fire = Math.max(0, pod.fire - dt);
        if (Math.random() < (lowEnd ? 0.35 : 0.8)) burst(pod.grp.position.x + (Math.random() - 0.5) * 1.2, 1.1 + pod.rise, pod.grp.position.z + (Math.random() - 0.5) * 0.8, new THREE.Color(Math.random() < 0.5 ? '#fb923c' : '#facc15'), 1, 0.8, -1.5);
      }
    });
    if (endTime >= 0 && now - endTime < 4 && (s.phase === 'won' || s.phase === 'over') && Math.random() < 0.9) {
      for (let k = 0; k < (lowEnd ? 2 : 5); k++) parts.length < MAXP && parts.push({ x: (Math.random() - 0.5) * 12, y: 7, z: (Math.random() - 0.5) * 6 - 1, vx: (Math.random() - 0.5), vy: -1.5 - Math.random(), vz: (Math.random() - 0.5), life: 4, c: CONFETTI[Math.floor(Math.random() * CONFETTI.length)], g: 0.3 });
    }

    // spotlights sweep, or point at the right answerers after a reveal
    spots.forEach((sp, k) => {
      let tx = Math.sin(now * 0.7 + k * 2.4) * 4, tz = -1 + Math.cos(now * 0.5 + k) * 1.5;
      const focus = s.phase === 'reveal' || s.phase === 'won' || s.phase === 'over' ? (s.phase === 'reveal' ? spotFocus : [pl.indexOf(1)]) : [];
      if (focus.length) { const pod = pods[focus[k % focus.length]]; if (pod) { tx = pod.grp.position.x; tz = pod.grp.position.z; } }
      sp.tgt.position.x += (tx - sp.tgt.position.x) * Math.min(1, dt * 4); sp.tgt.position.z += (tz - sp.tgt.position.z) * Math.min(1, dt * 4);
      W.set(sp.tgt.position.x, 0, sp.tgt.position.z);
      sp.cone.position.copy(sp.l.position).lerp(W, 0.5); sp.cone.lookAt(W); sp.cone.rotateX(-Math.PI / 2);
    });
    ringMats.forEach((m, i) => { m.emissiveIntensity = 0.5 + 0.4 * Math.sin(now * 2 - i) + (s.phase === 'reveal' ? 0.4 : 0); });

    // particles
    let w = 0;
    for (let k = 0; k < parts.length; k++) {
      const p = parts[k]; p.life -= dt; if (p.life <= 0) continue;
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3; }
      parts[w++] = p;
      const j = (w - 1) * 3; pPos[j] = p.x; pPos[j + 1] = p.y; pPos[j + 2] = p.z;
      const f = Math.min(1, p.life * 1.4); pCol[j] = p.c.r * f; pCol[j + 1] = p.c.g * f; pCol[j + 2] = p.c.b * f;
    }
    parts.length = w;
    pGeo.setDrawRange(0, w); pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;

    // camera: slow sway, closer on reveals, a jolt on a wrong answer
    shakeCam = Math.max(0, shakeCam - dt);
    const push = s.phase === 'reveal' ? 0.8 : endTime >= 0 ? 1.4 : 0;
    const wide = Math.max(1, (n - 1) / 2);
    const back = (cam.aspect < 1.2 ? 10.5 : 7.4) + wide * 0.7;
    cam.position.set(Math.sin(now * 0.18) * 1.2 + (shakeCam ? (Math.random() - 0.5) * shakeCam : 0), 3.4 - push * 0.3, back - push);
    cam.lookAt(0, 1.7, -2);
    renderer.render(scene, cam);
  }

  return {
    draw,
    dispose() { disposables.forEach((d) => d.dispose()); renderer.dispose(); },
  };
}
