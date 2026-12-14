/**
 * Bluff Quiz 3D table (Three.js, downloaded only when used).
 * - A round card table with a felt top and a wooden rim under a hanging lamp;
 *   players sit around it (you at the front) as floating avatars with name
 *   plates; a ✍️ pops up as each one writes their bluff.
 * - VOTE: the cards are dealt from the centre and fan out across the table.
 * - REVEAL: every voter's token flies to the card they picked, then the
 *   cards flip one by one — fakes show who wrote them ("by Ravi 😈" or
 *   "house fake"), the truth glows green and lifts; fooled players' tokens
 *   puff, the bluffer's plate flashes gold.
 * - The winner rises under confetti. Low-end phones: fewer particles.
 * The question itself is drawn sharp on top of the canvas (BluffStage).
 */
import * as THREE from 'three';
import type { Ev, State } from './engine';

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
  scene.background = new THREE.Color().setHSL(hue / 360, 0.45, 0.04);
  scene.fog = new THREE.Fog(scene.background as THREE.Color, 12, 30);
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xfff1dd, 0x1a1020, 0.55));
  const lamp = new THREE.SpotLight(0xffe2b0, 60, 22, 0.75, 0.45, 1.4);
  lamp.position.set(0, 9, 0.5); lamp.castShadow = !lowEnd; lamp.shadow.mapSize.set(1024, 1024);
  const lampT = new THREE.Object3D(); scene.add(lampT); lamp.target = lampT; scene.add(lamp);
  const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
    const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return { t, c };
  };
  const std = (o: THREE.MeshStandardMaterialParameters) => keep(new THREE.MeshStandardMaterial(o));
  const emojiTex = (e: string, size = 256) => canvasTex(size, size, (g) => { g.font = `${Math.round(size * 0.78)}px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, size / 2, size * 0.55); });

  // table
  const felt = canvasTex(512, 512, (g) => {
    const gr = g.createRadialGradient(256, 256, 30, 256, 256, 260);
    gr.addColorStop(0, `hsl(${hue},55%,30%)`); gr.addColorStop(1, `hsl(${hue},60%,13%)`);
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    g.globalAlpha = 0.07; for (let i = 0; i < 6000; i++) { g.fillStyle = Math.random() < 0.5 ? '#000' : '#fff'; g.fillRect(Math.random() * 512, Math.random() * 512, 1, 1); }
    g.globalAlpha = 0.18; g.strokeStyle = '#fde68a'; g.lineWidth = 3; g.beginPath(); g.arc(256, 256, 150, 0, 7); g.stroke();
    g.font = '900 34px system-ui, sans-serif'; g.fillStyle = '#fde68a'; g.textAlign = 'center'; g.fillText('BLUFF', 256, 268);
  });
  const top = new THREE.Mesh(keep(new THREE.CylinderGeometry(5.2, 5.2, 0.3, 72)), [std({ color: '#3b1d0f', roughness: 0.5 }), std({ map: felt.t, roughness: 0.95 }), std({ color: '#3b1d0f' })]);
  top.position.y = 0.85; top.receiveShadow = true; scene.add(top);
  const rim = new THREE.Mesh(keep(new THREE.TorusGeometry(5.25, 0.32, 16, 96)), std({ color: '#6b2f12', roughness: 0.35, metalness: 0.15 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 1.02; rim.castShadow = true; scene.add(rim);
  const leg = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.7, 1.4, 0.85, 24)), std({ color: '#241008' })); leg.position.y = 0.42; scene.add(leg);
  const floor = new THREE.Mesh(keep(new THREE.CircleGeometry(16, 48)), std({ color: '#120a10', roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const shade = new THREE.Mesh(keep(new THREE.ConeGeometry(1.1, 0.8, 32, 1, true)), std({ color: '#1f2937', emissive: '#ffcf70', emissiveIntensity: 0.15, side: THREE.DoubleSide }));
  shade.position.set(0, 7.4, 0.5); scene.add(shade);
  const bulb = new THREE.Mesh(keep(new THREE.SphereGeometry(0.22, 16, 12)), keep(new THREE.MeshBasicMaterial({ color: '#fff4d6' }))); bulb.position.set(0, 7.15, 0.5); scene.add(bulb);
  const TOP_Y = 1.01;

  // seats
  const n = s0.players.length;
  const seatAngle = (i: number) => Math.PI / 2 + (i * Math.PI * 2) / Math.max(n, 3) * (n <= 2 ? 1.5 : 1);
  const seats = s0.players.map((_, i) => {
    const a = seatAngle(i), R = 5.9;
    const grp = new THREE.Group(); grp.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); scene.add(grp);
    const col = new THREE.Color(COLORS[i % 8]);
    const av = emojiTex(avatars[i] ?? '🙂');
    const sprite = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: av.t, transparent: true }))); sprite.scale.set(1.4, 1.4, 1); sprite.position.y = 2.1; grp.add(sprite);
    const plate = canvasTex(256, 96, () => {});
    const plateSp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: plate.t, transparent: true }))); plateSp.scale.set(1.6, 0.6, 1); plateSp.position.y = 1.15; grp.add(plateSp);
    const pen = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: emojiTex('✍️', 128).t, transparent: true, opacity: 0 }))); pen.scale.set(0.7, 0.7, 1); pen.position.set(0.7, 2.9, 0); grp.add(pen);
    const glow = new THREE.PointLight(col, 0, 4); glow.position.y = 2; grp.add(glow);
    return { grp, col, sprite, plate, plateSp, pen, glow, key: '', flash: 0, flashCol: new THREE.Color(), rise: 0, penT: 0, angle: a };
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

  // cards
  type CardObj = { mesh: THREE.Mesh; front: { t: THREE.CanvasTexture; c: HTMLCanvasElement }; back: { t: THREE.CanvasTexture; c: HTMLCanvasElement }; home: THREE.Vector3; flip: number; flipTo: number; lift: number; dealt: number; dim: number; key: string; frontMat: THREE.MeshStandardMaterial };
  let cards: CardObj[] = [];
  let cardsKey = '';
  const cardGeo = keep(new THREE.BoxGeometry(1.7, 0.03, 2.3));
  const edgeMat = std({ color: '#f5f5f4' });
  const drawFront = (c: HTMLCanvasElement, text: string, sub: string, kind: 'plain' | 'truth' | 'bluff' | 'house') => {
    const g = c.getContext('2d')!;
    g.fillStyle = kind === 'truth' ? '#16a34a' : kind === 'bluff' ? '#fde68a' : '#f8fafc'; g.fillRect(0, 0, 256, 358);
    g.strokeStyle = kind === 'truth' ? '#bbf7d0' : '#0f172a'; g.lineWidth = 8; g.strokeRect(10, 10, 236, 338);
    g.fillStyle = kind === 'truth' ? '#fff' : '#111827'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const words = text.split(' '); const lines: string[] = []; let cur = '';
    let size = 44; g.font = `900 ${size}px system-ui, sans-serif`;
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > 210 && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    while (lines.some((l) => g.measureText(l).width > 220) && size > 22) { size -= 4; g.font = `900 ${size}px system-ui, sans-serif`; }
    lines.slice(0, 4).forEach((l, i, a) => g.fillText(l, 128, 170 + (i - (a.length - 1) / 2) * (size + 6), 225));
    if (sub) { g.font = '700 26px system-ui, sans-serif'; g.fillStyle = kind === 'truth' ? '#dcfce7' : '#7c2d12'; g.fillText(sub, 128, 310, 225); }
  };
  const drawBack = (c: HTMLCanvasElement) => {
    const g = c.getContext('2d')!;
    g.fillStyle = `hsl(${(hue + 180) % 360},55%,28%)`; g.fillRect(0, 0, 256, 358);
    g.strokeStyle = '#fde68a'; g.lineWidth = 6; g.strokeRect(14, 14, 228, 330);
    g.font = '120px ' + EMOJI_FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🃏', 128, 185);
  };
  const buildCards = (s: State) => {
    for (const c of cards) scene.remove(c.mesh);
    cards = s.cards.map((cd, k) => {
      const front = canvasTex(256, 358, (g) => drawFront(g.canvas, cd.text, '', 'plain'));
      const back = canvasTex(256, 358, (g) => drawBack(g.canvas));
      const frontMat = std({ map: front.t, roughness: 0.6 });
      const mesh = new THREE.Mesh(cardGeo, [edgeMat, edgeMat, frontMat, std({ map: back.t, roughness: 0.6 }), edgeMat, edgeMat]);
      mesh.castShadow = true;
      const m = s.cards.length, cols = m <= 4 ? m : Math.ceil(m / 2), row = m <= 4 ? 0 : Math.floor(k / cols), col = m <= 4 ? k : k % cols;
      const rowCount = m <= 4 ? m : row === 0 ? cols : m - cols;
      const x = (col - (rowCount - 1) / 2) * 1.95, z = m <= 4 ? 0.4 : row === 0 ? -1.05 : 1.55;
      const home = new THREE.Vector3(x, TOP_Y + 0.02, z);
      mesh.position.set(0, TOP_Y + 0.3, -0.5); scene.add(mesh);
      return { mesh, front, back, home, flip: 0, flipTo: 0, lift: 0, dealt: -k * 0.12, dim: 0, key: '', frontMat };
    });
  };

  // voter tokens
  const tokens: { sp: THREE.Sprite; from: THREE.Vector3; to: THREE.Vector3; t: number; delay: number; puff: boolean }[] = [];
  const clearTokens = () => { for (const t of tokens) { scene.remove(t.sp); t.sp.material.map?.dispose(); t.sp.material.dispose(); } tokens.length = 0; };

  // particles
  const MAXP = lowEnd ? 240 : 600;
  const pGeo = keep(new THREE.BufferGeometry());
  const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  scene.add(new THREE.Points(pGeo, keep(new THREE.PointsMaterial({ size: 0.13, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))));
  const parts: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; c: THREE.Color; g: number }[] = [];
  const burst = (x: number, y: number, z: number, c: THREE.Color, count: number, speed = 3, grav = 6) => {
    for (let k = 0; k < count && parts.length < MAXP; k++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, sp = speed * (0.4 + Math.random());
      parts.push({ x, y, z, vx: Math.cos(a) * Math.sqrt(1 - u * u) * sp, vy: Math.abs(u) * sp + 1, vz: Math.sin(a) * Math.sqrt(1 - u * u) * sp, life: 0.7 + Math.random() * 0.8, c, g: grav });
    }
  };
  const CONFETTI = ['#f43f5e', '#facc15', '#22d3ee', '#a3e635', '#c084fc', '#fb923c'].map((c) => new THREE.Color(c));
  let last = 0, endTime = -1, revealAt = -1, revealInfo: Extract<Ev, { k: 'reveal' }> | null = null;
  const tmp = new THREE.Vector3();

  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = cam.aspect < 1.2 ? 56 : 45; cam.updateProjectionMatrix();
  }

  function draw({ s, evs, now }: StageIn) {
    const dt = Math.min(0.1, Math.max(0, now - last)); last = now;
    resize();
    for (const e of evs) {
      if (e.k === 'ask') { for (const c of cards) scene.remove(c.mesh); cards = []; cardsKey = ''; clearTokens(); revealAt = -1; revealInfo = null; }
      else if (e.k === 'wrote') { const st = seats[e.p]; if (st) st.penT = 1.4; }
      else if (e.k === 'voted') { const st = seats[e.p]; if (st) { st.flash = 0.5; st.flashCol.set('#38bdf8'); } }
      else if (e.k === 'reveal') {
        revealAt = now; revealInfo = e;
        e.votes.forEach((v, i) => {
          if (v < 0 || !cards[v] || !seats[i]) return;
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(avatars[i] ?? '🙂', 128).t, transparent: true, depthWrite: false }));
          sp.scale.set(0.55, 0.55, 1); scene.add(sp);
          const from = seats[i].grp.position.clone().setY(2.1);
          const same = e.votes.slice(0, i).filter((x) => x === v).length;
          const to = cards[v].home.clone().add(new THREE.Vector3(-0.4 + (same % 3) * 0.4, 0.45 + Math.floor(same / 3) * 0.35, 0.95));
          tokens.push({ sp, from, to, t: 0, delay: i * 0.1, puff: false });
        });
      }
      else if (e.k === 'elim' || e.k === 'half') { const st = seats[0]; st.flash = 0.8; st.flashCol.set('#38bdf8'); }
      else if (e.k === 'won' || e.k === 'lost' || e.k === 'over') endTime = now;
    }
    const key = s.cards.map((c) => c.text).join('|') + '#' + s.qi;
    if ((s.phase === 'vote' || s.phase === 'reveal') && s.cards.length && key !== cardsKey) { cardsKey = key; buildCards(s); }
    // cards: deal, dim removed ones, flip on reveal
    cards.forEach((c, k) => {
      const cd = s.cards[k]; if (!cd) return;
      c.dealt = Math.min(1, c.dealt + dt * 2.2);
      const d = Math.max(0, c.dealt), e = 1 - Math.pow(1 - d, 3);
      const removed = s.gone[k] && s.phase === 'vote';
      c.dim += ((removed ? 1 : 0) - c.dim) * Math.min(1, dt * 6);
      let fk = 'plain', sub = '';
      if (revealAt >= 0) {
        const at = revealAt + 0.9 + k * 0.35;
        if (now >= at) {
          c.flipTo = 1;
          fk = cd.truth ? 'truth' : cd.house ? 'house' : 'bluff';
          sub = cd.truth ? '✅ TRUE' : cd.house ? 'house fake' : `by ${cd.by.map((b) => (b === 0 && !s.cfg.friends ? 'You' : s.players[b]?.name ?? '?')).join(', ')} 😈`.slice(0, 24);
        }
      }
      const fkey = fk + sub;
      if (fkey !== c.key) {
        c.key = fkey;
        drawFront(c.front.c, cd.text, sub, fk === 'plain' ? 'plain' : fk === 'truth' ? 'truth' : fk === 'bluff' ? 'bluff' : 'house'); c.front.t.needsUpdate = true;
        if (fk === 'truth') burst(c.home.x, TOP_Y + 0.6, c.home.z, new THREE.Color('#4ade80'), lowEnd ? 25 : 60, 3);
        if (fk === 'bluff') { const votedFor = revealInfo?.votes.filter((v) => v === k).length ?? 0; if (votedFor) for (const b of cd.by) { const st = seats[b]; if (st) { st.flash = 1.4; st.flashCol.set('#facc15'); burst(st.grp.position.x, 2.4, st.grp.position.z, new THREE.Color('#facc15'), 25, 2.5); } } }
      }
      c.lift += ((fk === 'truth' ? 0.55 : 0) - c.lift) * Math.min(1, dt * 4);
      // cards lie face-up (front on +y); "flip" here is a little hop + spin as the reveal stamps them
      c.flip += (c.flipTo - c.flip) * Math.min(1, dt * 7);
      const hop = Math.sin(Math.min(1, c.flip) * Math.PI) * 0.5;
      tmp.set(0, TOP_Y + 0.3, -0.5).lerp(c.home, e);
      c.mesh.position.set(tmp.x, tmp.y + c.lift + hop + Math.sin(d * Math.PI) * 0.6, tmp.z);
      c.mesh.rotation.set(-0.15 * (1 - c.dim) + c.lift * 0.3, (1 - e) * Math.PI * 2, Math.sin(c.flip * Math.PI) * 0.4);
      c.frontMat.opacity = 1 - c.dim * 0.8; c.frontMat.transparent = c.dim > 0.01;
      c.mesh.scale.setScalar(1 - c.dim * 0.25);
    });
    tokens.forEach((t) => {
      t.t = Math.min(1, t.t + dt * 1.4 * (now - revealAt > t.delay ? 1 : 0));
      const e = 1 - Math.pow(1 - t.t, 3);
      t.sp.position.lerpVectors(t.from, t.to, e); t.sp.position.y += Math.sin(t.t * Math.PI) * 1.4;
      if (t.t >= 1 && !t.puff) t.puff = true;
    });
    const pl = places(s);
    seats.forEach((st, i) => {
      drawPlate(i, s);
      const p = s.players[i]; if (!p) return;
      st.flash = Math.max(0, st.flash - dt);
      st.glow.intensity = st.flash * 7;
      st.glow.color.copy(st.flash > 0 ? st.flashCol : st.col);
      st.penT = Math.max(0, st.penT - dt);
      st.pen.material.opacity = Math.min(1, st.penT * 2);
      st.pen.position.y = 2.9 + Math.sin(now * 8) * 0.06;
      const winner = endTime >= 0 && ((s.phase === 'won' && i === 0) || (s.phase === 'lost' && i > 0 && pl[i] === 1) || (s.phase === 'over' && pl[i] === 1));
      st.rise += ((winner ? 0.9 : 0) - st.rise) * Math.min(1, dt * 3);
      st.sprite.position.y = 2.1 + st.rise + Math.sin(now * 2 + i) * 0.07;
      st.sprite.material.opacity = p.left ? 0.3 : 1;
      const voted = s.phase === 'vote' && p.vote >= 0;
      st.sprite.scale.setScalar(1.4 * (voted ? 1.08 : 1) + st.flash * 0.15);
    });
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
    lamp.intensity = 60 + Math.sin(now * 1.7) * 3;
    const wide = cam.aspect < 1.2;
    const push = s.phase === 'vote' || s.phase === 'reveal' ? 1 : 0;
    // high, steep view so the cards are readable; looking a little behind the centre keeps the table below the question banner
    cam.position.set(Math.sin(now * 0.15) * 0.5, (wide ? 14.5 : 12.5) - push * 1.5, (wide ? 9.5 : 8.2) - push * 1.2);
    cam.lookAt(0, 1, -1.6 + push * 0.3);
    renderer.render(scene, cam);
  }

  return { draw, dispose() { clearTokens(); for (const c of cards) scene.remove(c.mesh); disposables.forEach((d) => d.dispose()); renderer.dispose(); } };
}
