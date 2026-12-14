/**
 * Emoji Guess 3D stage (Three.js, downloaded only when used).
 * - A neon puzzle studio: a curved LED wall shows the round (the clue itself
 *   is drawn sharp on top of the canvas by EmojiStage), the clue's emoji
 *   float around the stage, spotlights sweep.
 * - One podium per player (you first; the rival or friends after): a ring
 *   that glows, a name/score screen and a floating avatar.
 * - A solve bursts the solver's podium with sparks and sends the clue's
 *   emoji flying; a wrong answer shakes your podium; streaks set it on fire;
 *   the winner's podium rises under confetti.
 * Low-end phones get fewer particles and no shadows.
 */
import * as THREE from 'three';
import type { Ev, State } from './engine';

export interface StageIn { s: State; evs: Ev[]; now: number }
export interface Stage3D { draw(v: StageIn): void; dispose(): void }

const COLORS = ['#22d3ee', '#f472b6', '#fb923c', '#4ade80', '#c084fc', '#facc15', '#60a5fa', '#f87171'];
const EMOJI_FONT = 'system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
/** Splits an emoji string into its pictures (keeps ZWJ sequences and keycaps together). */
export function emojiParts(e: string): string[] {
  try {
    const Seg = (Intl as any).Segmenter;
    if (Seg) return [...new Seg(undefined, { granularity: 'grapheme' }).segment(e)].map((x: any) => x.segment).filter((x: string) => x.trim());
  } catch { /* fall through */ }
  return Array.from(e).filter((x) => x.trim() && !/[‍️]/.test(x));
}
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
  const accent = new THREE.Color().setHSL(hue / 360, 0.85, 0.55);
  scene.background = new THREE.Color().setHSL(hue / 360, 0.5, 0.045);
  scene.fog = new THREE.Fog(scene.background as THREE.Color, 14, 34);
  const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffeedd, 0x201828, 0.95));
  const key = new THREE.DirectionalLight(0xffffff, 1.3); key.position.set(3, 9, 6); key.castShadow = !lowEnd; key.shadow.mapSize.set(1024, 1024); scene.add(key);

  const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
    const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return { t, c };
  };
  const std = (o: THREE.MeshStandardMaterialParameters) => keep(new THREE.MeshStandardMaterial(o));
  const emojiTex = (e: string, size = 256) => canvasTex(size, size, (g) => { g.font = `${Math.round(size * 0.78)}px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, size / 2, size * 0.55); });

  // floor + glowing rings
  const floor = new THREE.Mesh(keep(new THREE.CylinderGeometry(9, 9.4, 0.4, 64)), std({ color: '#100c1c', roughness: 0.35, metalness: 0.5 }));
  floor.position.y = -0.2; floor.receiveShadow = true; scene.add(floor);
  const ringMats: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const m = std({ color: accent, emissive: accent, emissiveIntensity: 0.9 - i * 0.25 }); ringMats.push(m);
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(3 + i * 2.6, 0.04, 8, 96)), m);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; scene.add(ring);
  }

  // LED wall with the clue
  const wall = canvasTex(1536, 512, () => {});
  wall.t.wrapS = THREE.RepeatWrapping; wall.t.repeat.x = -1; // seen from inside the curve
  const wallMesh = new THREE.Mesh(keep(new THREE.CylinderGeometry(12, 12, 6, 64, 1, true, -0.62, 1.24)), keep(new THREE.MeshBasicMaterial({ map: wall.t, side: THREE.DoubleSide, fog: false })));
  wallMesh.position.set(0, 3.2, 1.5); wallMesh.rotation.y = Math.PI; scene.add(wallMesh);
  let wallKey = '', wallPulse = 0;
  const drawWall = (s: State) => {
    const p = s.ps[s.pi];
    const showAns = s.phase !== 'ask';
    const k = `${s.pi}/${s.phase}/${showAns}`;
    if (k === wallKey) return; wallKey = k; wallPulse = 1;
    const g = wall.c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 1536, 512);
    gr.addColorStop(0, `hsl(${hue},70%,13%)`); gr.addColorStop(1, `hsl(${(hue + 70) % 360},70%,10%)`);
    g.fillStyle = gr; g.fillRect(0, 0, 1536, 512);
    g.fillStyle = `hsla(${hue},90%,60%,0.12)`;
    for (let x = 0; x < 1536; x += 24) for (let y = 0; y < 512; y += 24) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (s.phase === 'won' || s.phase === 'lost' || s.phase === 'over') {
      g.fillStyle = '#fff'; g.font = '900 150px system-ui, sans-serif';
      g.fillText(s.phase === 'won' ? 'YOU WIN!' : s.phase === 'lost' ? 'GAME OVER' : 'FINAL SCORES', 768, 256);
    } else if (p) {
      // the clue itself is drawn sharp on top of the canvas (EmojiStage); the wall shows the round
      g.fillStyle = '#fff'; g.font = '900 84px system-ui, sans-serif';
      g.fillText(showAns ? (s.players.some((x) => x.at >= 0) ? 'SOLVED!' : "TIME'S UP") : `PUZZLE ${s.pi + 1} / ${s.ps.length}`, 768, 400);
      g.font = '700 44px system-ui, sans-serif'; g.fillStyle = `hsl(${hue},90%,75%)`;
      g.fillText(s.cfg.friends ? 'EMOJI NIGHT · FRIENDS' : s.cfg.goal === 'boss' ? 'BOSS BATTLE' : `LEVEL ${s.level.toLocaleString('en-IN')}`, 768, 475);
    }
    wall.t.needsUpdate = true;
  };

  // floating emoji around the stage
  const floaters: { sp: THREE.Sprite; a: number; r: number; y: number; sp0: number }[] = [];
  let floatKey = '';
  const setFloaters = (e: string) => {
    if (e === floatKey) return; floatKey = e;
    for (const f of floaters) { scene.remove(f.sp); f.sp.material.map?.dispose(); f.sp.material.dispose(); }
    floaters.length = 0;
    const parts = emojiParts(e);
    const n = lowEnd ? 6 : 12;
    for (let i = 0; i < n; i++) {
      const tx = emojiTex(parts[i % parts.length], 128);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx.t, transparent: true, opacity: 0.55, depthWrite: false }));
      sp.scale.set(0.8, 0.8, 1); scene.add(sp);
      floaters.push({ sp, a: (i / n) * Math.PI * 2, r: 6 + (i % 3), y: 1.5 + (i % 4) * 0.9, sp0: 0.08 + (i % 5) * 0.02 });
    }
  };

  // spotlights
  const spots: { l: THREE.SpotLight; tgt: THREE.Object3D; cone: THREE.Mesh }[] = [];
  for (let i = 0; i < 2; i++) {
    const l = new THREE.SpotLight(i ? 0xffd6f0 : 0xffffff, 18, 30, 0.32, 0.5, 1.2);
    l.position.set(i ? 5 : -5, 9, 3); const tgt = new THREE.Object3D(); scene.add(tgt); l.target = tgt; scene.add(l);
    const cone = new THREE.Mesh(keep(new THREE.ConeGeometry(1.6, 9, 24, 1, true)), keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide })));
    scene.add(cone); spots.push({ l, tgt, cone });
  }

  // podiums
  const n = s0.players.length;
  const span = Math.min(8, 2.4 * (n - 1));
  const pods = s0.players.map((p, i) => {
    const x = n === 1 ? 0 : -span / 2 + (span / (n - 1)) * i;
    const z = -1.2 + Math.abs(x) * 0.18;
    const grp = new THREE.Group(); grp.position.set(x, 0, z); scene.add(grp);
    const col = new THREE.Color(COLORS[i % 8]);
    const base = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.75, 0.9, 1.1, 32)), std({ color: '#2b2140', roughness: 0.35, metalness: 0.5 }));
    base.position.y = 0.55; base.castShadow = true; base.receiveShadow = true; grp.add(base);
    const ringMat = std({ color: col, emissive: col, emissiveIntensity: 0.4 });
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(0.8, 0.06, 10, 48)), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 1.12; grp.add(ring);
    const screen = canvasTex(256, 128, () => {});
    const panel = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.25, 0.62)), keep(new THREE.MeshBasicMaterial({ map: screen.t, transparent: true })));
    panel.position.set(0, 0.55, 0.92); grp.add(panel);
    const av = emojiTex(avatars[i] ?? '🙂');
    const sprite = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: av.t, transparent: true }))); sprite.scale.set(1.15, 1.15, 1); sprite.position.y = 1.9; grp.add(sprite);
    const glow = new THREE.PointLight(col, 0, 4); glow.position.y = 1.6; grp.add(glow);
    void p;
    return { grp, ringMat, col, screen, sprite, glow, key: '', flash: 0, flashCol: new THREE.Color(), shake: 0, rise: 0, fire: 0 };
  });
  const drawScreen = (i: number, s: State) => {
    const p = s.players[i], pod = pods[i]; if (!p || !pod) return;
    const k = `${p.name}/${p.score}/${p.at >= 0}/${p.left}`;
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

  // particles
  const MAXP = lowEnd ? 260 : 700;
  const pGeo = keep(new THREE.BufferGeometry());
  const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  scene.add(new THREE.Points(pGeo, keep(new THREE.PointsMaterial({ size: 0.14, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }))));
  const parts: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; c: THREE.Color; g: number }[] = [];
  const burst = (x: number, y: number, z: number, c: THREE.Color, count: number, speed = 3, grav = 6) => {
    for (let k = 0; k < count && parts.length < MAXP; k++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, sp = speed * (0.4 + Math.random());
      parts.push({ x, y, z, vx: Math.cos(a) * Math.sqrt(1 - u * u) * sp, vy: Math.abs(u) * sp + 1, vz: Math.sin(a) * Math.sqrt(1 - u * u) * sp, life: 0.8 + Math.random() * 0.8, c, g: grav });
    }
  };
  // flying emoji (solve celebration)
  const flyers: { sp: THREE.Sprite; vx: number; vy: number; vz: number; life: number }[] = [];
  const flyEmoji = (e: string, x: number, z: number) => {
    const list = emojiParts(e);
    for (let k = 0; k < (lowEnd ? 4 : 9); k++) {
      const tx = emojiTex(list[k % list.length], 128);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx.t, transparent: true, depthWrite: false }));
      sp.position.set(x, 2, z); sp.scale.set(0.7, 0.7, 1); scene.add(sp);
      flyers.push({ sp, vx: (Math.random() - 0.5) * 4, vy: 3 + Math.random() * 3, vz: (Math.random() - 0.5) * 2, life: 1.6 });
    }
  };
  const CONFETTI = ['#f43f5e', '#facc15', '#22d3ee', '#a3e635', '#c084fc', '#fb923c'].map((c) => new THREE.Color(c));
  let last = 0, shakeCam = 0, endTime = -1, focus = -1;
  const W = new THREE.Vector3();

  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = cam.aspect < 1.2 ? 50 : 42; cam.updateProjectionMatrix();
  }

  function draw({ s, evs, now }: StageIn) {
    const dt = Math.min(0.1, Math.max(0, now - last)); last = now;
    resize();
    const cur = s.ps[s.pi];
    for (const e of evs) {
      if (e.k === 'solved') {
        const pod = pods[e.p]; if (!pod) continue;
        pod.flash = 1.4; pod.flashCol.set('#22c55e'); focus = e.p;
        burst(pod.grp.position.x, 1.6, pod.grp.position.z, new THREE.Color('#4ade80'), lowEnd ? 25 : 60, 3.5);
        if (cur) flyEmoji(cur.e, pod.grp.position.x, pod.grp.position.z);
      } else if (e.k === 'wrong') { const pod = pods[0]; pod.shake = 0.6; pod.flash = 0.6; pod.flashCol.set('#ef4444'); shakeCam = 0.15; }
      else if (e.k === 'reveal') { if (e.by < 0) { focus = -1; shakeCam = s.cfg.friends ? 0 : 0.2; } }
      else if (e.k === 'ask') focus = -1;
      else if (e.k === 'streak') pods[0].fire = 2.2;
      else if (e.k === 'hint' || e.k === 'letter' || e.k === 'decoys') { const pod = pods[0]; pod.flash = 0.8; pod.flashCol.set(e.k === 'hint' ? '#facc15' : '#38bdf8'); burst(pod.grp.position.x, 2, pod.grp.position.z, pod.flashCol.clone(), 24, 2); }
      else if (e.k === 'won' || e.k === 'lost' || e.k === 'over') endTime = now;
    }
    drawWall(s);
    if (cur) setFloaters(cur.e);
    wallPulse = Math.max(0, wallPulse - dt * 2);
    wallMesh.scale.setScalar(1 + wallPulse * 0.03);
    floaters.forEach((f, i) => {
      f.a += f.sp0 * dt;
      f.sp.position.set(Math.cos(f.a) * f.r, f.y + Math.sin(now * 1.3 + i) * 0.3, -3 + Math.sin(f.a) * 3);
      f.sp.material.rotation = Math.sin(now + i) * 0.3;
    });
    const pl = places(s);
    pods.forEach((pod, i) => {
      drawScreen(i, s);
      const p = s.players[i]; if (!p) return;
      const done = p.at >= 0 && s.phase === 'ask';
      pod.flash = Math.max(0, pod.flash - dt);
      pod.ringMat.emissive.copy(pod.flash > 0 ? pod.flashCol : pod.col);
      pod.ringMat.emissiveIntensity = (done ? 1.6 : 0.45 + 0.15 * Math.sin(now * 3 + i)) + pod.flash * 2.2;
      pod.glow.intensity = pod.flash * 6 + (done ? 1.5 : 0);
      pod.glow.color.copy(pod.flash > 0 ? pod.flashCol : pod.col);
      pod.shake = Math.max(0, pod.shake - dt);
      const winner = endTime >= 0 && ((s.phase === 'won' && i === 0) || (s.phase === 'lost' && i > 0 && pl[i] === 1) || (s.phase === 'over' && pl[i] === 1));
      pod.rise += ((winner ? 0.9 : 0) - pod.rise) * Math.min(1, dt * 3);
      pod.grp.position.y = pod.rise;
      pod.sprite.position.x = pod.shake > 0 ? Math.sin(now * 60) * 0.12 * pod.shake : 0;
      pod.sprite.position.y = 1.9 + Math.sin(now * 2.2 + i * 1.3) * 0.08 + (winner ? Math.abs(Math.sin(now * 5)) * 0.25 : 0);
      if (p.left) pod.sprite.material.opacity = 0.3;
      if (pod.fire > 0 || (i === 0 && !s.cfg.friends && p.streak >= 3 && s.phase !== 'over')) {
        pod.fire = Math.max(0, pod.fire - dt);
        if (Math.random() < (lowEnd ? 0.35 : 0.8)) burst(pod.grp.position.x + (Math.random() - 0.5) * 1.2, 1.1 + pod.rise, pod.grp.position.z + (Math.random() - 0.5) * 0.8, new THREE.Color(Math.random() < 0.5 ? '#fb923c' : '#facc15'), 1, 0.8, -1.5);
      }
    });
    if (endTime >= 0 && now - endTime < 4 && (s.phase === 'won' || s.phase === 'over') && Math.random() < 0.9) {
      for (let k = 0; k < (lowEnd ? 2 : 5); k++) parts.length < MAXP && parts.push({ x: (Math.random() - 0.5) * 12, y: 7, z: (Math.random() - 0.5) * 6 - 1, vx: (Math.random() - 0.5), vy: -1.5 - Math.random(), vz: (Math.random() - 0.5), life: 4, c: CONFETTI[Math.floor(Math.random() * CONFETTI.length)], g: 0.3 });
    }
    spots.forEach((sp, k) => {
      let tx = Math.sin(now * 0.7 + k * 2.4) * 4, tz = -1 + Math.cos(now * 0.5 + k) * 1.5;
      const f = s.phase === 'reveal' ? focus : s.phase === 'won' || s.phase === 'over' ? pl.indexOf(1) : -1;
      if (f >= 0 && pods[f]) { tx = pods[f].grp.position.x; tz = pods[f].grp.position.z; }
      sp.tgt.position.x += (tx - sp.tgt.position.x) * Math.min(1, dt * 4); sp.tgt.position.z += (tz - sp.tgt.position.z) * Math.min(1, dt * 4);
      W.set(sp.tgt.position.x, 0, sp.tgt.position.z);
      sp.cone.position.copy(sp.l.position).lerp(W, 0.5); sp.cone.lookAt(W); sp.cone.rotateX(-Math.PI / 2);
    });
    ringMats.forEach((m, i) => { m.emissiveIntensity = 0.5 + 0.4 * Math.sin(now * 2 - i) + (s.phase === 'reveal' ? 0.4 : 0); });
    for (let k = flyers.length - 1; k >= 0; k--) {
      const f = flyers[k]; f.life -= dt; f.vy -= 5 * dt;
      f.sp.position.x += f.vx * dt; f.sp.position.y += f.vy * dt; f.sp.position.z += f.vz * dt;
      f.sp.material.opacity = Math.min(1, f.life);
      if (f.life <= 0) { scene.remove(f.sp); f.sp.material.map?.dispose(); f.sp.material.dispose(); flyers.splice(k, 1); }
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
    const push = s.phase === 'reveal' ? 0.6 : endTime >= 0 ? 1.4 : 0;
    const wide = Math.max(1, (n - 1) / 2);
    const back = (cam.aspect < 1.2 ? 11 : 7.6) + wide * 0.7;
    cam.position.set(Math.sin(now * 0.18) * 1.1 + (shakeCam ? (Math.random() - 0.5) * shakeCam : 0), 3.3 - push * 0.3, back - push);
    cam.lookAt(0, 2.1, -2);
    renderer.render(scene, cam);
  }

  return {
    draw,
    dispose() {
      for (const f of [...floaters, ...flyers]) { f.sp.material.map?.dispose(); f.sp.material.dispose(); }
      disposables.forEach((d) => d.dispose()); renderer.dispose();
    },
  };
}
