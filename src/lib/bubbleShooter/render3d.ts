/**
 * Bubble Shooter in 3D (Three.js / WebGL): glossy glass marbles with the
 * level's designs printed on them, a turning cannon, sparkles when bubbles
 * pop, falling bubbles, and a background for the design pack.
 * Only downloaded when the 3D view is used. It only DRAWS — rules stay in
 * engine.ts. The board fills the canvas exactly (camera straight on), so
 * finger/mouse aiming maps 1:1 to board coordinates, same as the 2D view.
 */
import * as THREE from 'three';
import {
  BOMB, cellX, cellY, COLS, EMPTY, H, ICE, LOSE_ROW, MAX_ROWS, PALETTE, R, RAINBOW, rowWidth, SHOOTER, STONE, W, colourOf, type State, type Trace,
} from './engine';
import { labelFor, type LevelTheme } from './theme';

export interface Particle3D { x: number; y: number; vx: number; vy: number; color: string; life: number; fall: boolean; v?: number; label?: string }
export interface Frame3D {
  s: State;
  shot: { x: number; y: number; colour: number } | null;
  aim: Trace | null;
  angle: number;
  particles: Particle3D[];
  now: number;
}
export interface Bubble3D { draw(f: Frame3D): void; resize(): void; dispose(): void }

const U = 1 / R; // board px → world units (1 unit = one bubble radius)
const wx = (x: number) => (x - W / 2) * U;
const wy = (y: number) => (H / 2 - y) * U;

function tex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function create3D(canvas: HTMLCanvasElement, th: LevelTheme): Bubble3D {
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || ((navigator as any).deviceMemory || 4) <= 3;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  const FOV = 30, dist = (H * U) / 2 / Math.tan((FOV * Math.PI) / 360);
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.1, dist * 3);
  camera.position.set(0, 0, dist); camera.lookAt(0, 0, 0);

  // background for the design pack
  const [b0, b1, b2] = th.pack.bg;
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  scene.background = tex(256, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, b0); gr.addColorStop(0.6, b1); gr.addColorStop(1, b2);
    g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
    const d = th.pack.deco;
    if (d === 'stars') for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${rnd()})`; g.beginPath(); g.arc(rnd() * 256, rnd() * 320, rnd() * 1.3, 0, 7); g.fill(); }
    if (d === 'skyline') { g.fillStyle = 'rgba(0,0,0,0.55)'; for (let i = 0; i < 14; i++) { const bw = 12 + rnd() * 20, bh = 40 + rnd() * 140; g.fillRect(i * 19 - 6, 512 - bh, bw, bh); } }
    if (d === 'hills') { g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 256; x += 8) g.lineTo(x, 430 - Math.sin(x / 30) * 25 - Math.sin(x / 11) * 8); g.lineTo(256, 512); g.fill(); }
    if (d === 'waves') { g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 3; for (let y = 300; y < 512; y += 22) { g.beginPath(); for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin(x / 18 + y) * 5); g.stroke(); } }
    if (d === 'lanterns') for (let i = 0; i < 18; i++) { g.fillStyle = ['#fde047', '#f97316', '#f472b6'][i % 3]; g.globalAlpha = 0.5; g.beginPath(); g.arc(rnd() * 256, rnd() * 300, 3 + rnd() * 4, 0, 7); g.fill(); g.globalAlpha = 1; }
    if (d === 'confetti') for (let i = 0; i < 60; i++) { g.fillStyle = ['#fde047', '#22d3ee', '#a3e635', '#f472b6'][i % 4]; g.globalAlpha = 0.35; g.fillRect(rnd() * 256, rnd() * 512, 3, 6); g.globalAlpha = 1; }
  });

  // shiny reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envTex = tex(256, 128, (g) => { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#8899bb'); gr.addColorStop(1, '#111122'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); g.fillStyle = '#ffffff'; g.fillRect(40, 20, 60, 20); g.fillRect(160, 30, 40, 14); });
  envTex.mapping = THREE.EquirectangularReflectionMapping; envScene.background = envTex;
  const envMap = pmrem.fromScene(envScene, 0.04).texture; scene.environment = envMap;
  scene.add(new THREE.HemisphereLight('#ffffff', '#334155', 0.9));
  const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(-6, 10, 14); scene.add(key);

  // board frame + danger line
  const frameMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.9, roughness: 0.25 });
  for (const sx of [-1, 1]) { const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, H * U, 12), frameMat); rail.position.set(sx * (W * U) / 2, 0, 0); scene.add(rail); }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(W * U, H * U), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.3 })); glass.position.z = -1.3; scene.add(glass);
  const dangerY = wy(cellY(LOSE_ROW) - R);
  for (let i = 0; i < 22; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.06), new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.75 })); d.position.set(-W * U / 2 + 0.5 + i * (W * U / 22), dangerY, 0.2); scene.add(d); }

  // materials
  const sphere = new THREE.SphereGeometry(0.93, lowEnd ? 24 : 32, lowEnd ? 16 : 22);
  const colourMats = PALETTE.map((p) => lowEnd
    ? new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.15, metalness: 0.1, envMapIntensity: 1.3 })
    : new THREE.MeshPhysicalMaterial({ color: p.color, roughness: 0.12, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 }));
  const rainbowMat = new THREE.MeshPhysicalMaterial({
    map: tex(256, 64, (g) => { const gr = g.createLinearGradient(0, 0, 256, 0); ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ef4444'].forEach((c, i) => gr.addColorStop(i / 6, c)); g.fillStyle = gr; g.fillRect(0, 0, 256, 64); }),
    roughness: 0.1, clearcoat: 1,
  });
  const bombMat = new THREE.MeshPhysicalMaterial({ color: '#111827', roughness: 0.3, clearcoat: 1 });
  const stoneGeo = new THREE.DodecahedronGeometry(0.88, 0);
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.9, flatShading: true });
  const iceGeo = new THREE.IcosahedronGeometry(0.98, 1);
  const iceMat = new THREE.MeshPhysicalMaterial({ color: '#e0f2fe', roughness: 0.05, transparent: true, opacity: 0.5, flatShading: true });
  const stickerGeo = new THREE.CircleGeometry(0.72, 32);
  const stickerMats = new Map<string, THREE.MeshBasicMaterial>();
  function stickerMat(label: string, emoji: boolean) {
    const k = (emoji ? 'e:' : 't:') + label;
    let m = stickerMats.get(k);
    if (!m) {
      const t = tex(128, 128, (g) => {
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (emoji) { g.font = '78px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.fillText(label, 64, 70); return; }
        const n = label.length, size = n <= 1 ? 82 : n <= 2 ? 62 : n <= 3 ? 48 : n <= 4 ? 38 : n <= 5 ? 31 : 26;
        g.font = `900 ${size}px system-ui,sans-serif`; g.lineWidth = size / 6; g.strokeStyle = 'rgba(0,0,0,0.45)'; g.strokeText(label, 64, 68);
        g.fillStyle = '#ffffff'; g.fillText(label, 64, 68);
      });
      m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
      stickerMats.set(k, m);
    }
    return m;
  }
  const highlight = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5 });
  const hlGeo = new THREE.CircleGeometry(0.2, 16);

  /** One drawable bubble (reused). */
  class Item {
    g = new THREE.Group(); ball = new THREE.Mesh(sphere, colourMats[0]); sticker = new THREE.Mesh(stickerGeo, stickerMat('', false));
    ice = new THREE.Mesh(iceGeo, iceMat); stone = new THREE.Mesh(stoneGeo, stoneMat); hl = new THREE.Mesh(hlGeo, highlight);
    constructor() {
      this.sticker.position.z = 0.95; this.hl.position.set(-0.35, 0.4, 0.97); // in front of the sphere (r = 0.93) so the text is never cut
      this.g.add(this.ball, this.sticker, this.ice, this.stone, this.hl); scene.add(this.g); this.g.visible = false;
    }
    show(v: number, x: number, y: number, label: string, scale = 1) {
      this.g.visible = true; this.g.position.set(wx(x), wy(y), 0); this.g.scale.setScalar(scale);
      const isStone = v === STONE;
      this.stone.visible = isStone; this.ball.visible = !isStone; this.hl.visible = !isStone;
      this.ice.visible = v >= ICE;
      if (isStone) { this.sticker.visible = true; this.sticker.material = stickerMat('✕', false); this.stone.rotation.set(x * 0.1, y * 0.07, 0); return; }
      if (v === BOMB) { this.ball.material = bombMat; this.sticker.material = stickerMat('💣', true); this.sticker.visible = true; return; }
      if (v === RAINBOW) { this.ball.material = rainbowMat; this.sticker.material = stickerMat('★', false); this.sticker.visible = true; return; }
      const c = colourOf(v);
      this.ball.material = colourMats[Math.max(0, c)];
      this.sticker.visible = !!label; if (label) this.sticker.material = stickerMat(label, th.pack.emoji);
    }
  }
  const board = Array.from({ length: MAX_ROWS * COLS }, () => new Item());
  const shotItem = new Item(), current = new Item(), next = new Item(), ghost = new Item();
  ghost.g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = (m.material as THREE.Material).clone(); (m.material as THREE.Material).transparent = true; (m.material as THREE.Material).opacity = 0.3; } });
  const fallers = Array.from({ length: 60 }, () => new Item());

  // cannon
  const cannon = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.8, 32), new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.3 })); base.rotation.x = Math.PI / 2; cannon.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.1, 10, 40), new THREE.MeshBasicMaterial({ color: '#22d3ee' })); cannon.add(ring);
  const barrelPivot = new THREE.Group(); const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 2.3, 24), new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.85, roughness: 0.25 }));
  barrel.position.y = 1.35; barrelPivot.add(barrel); cannon.add(barrelPivot);
  cannon.position.set(wx(SHOOTER.x), wy(SHOOTER.y), -0.9); scene.add(cannon);

  // aim dots + sparkles
  const dotGeo = new THREE.CircleGeometry(0.11, 10), dotMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 });
  const dots = Array.from({ length: 70 }, () => { const d = new THREE.Mesh(dotGeo, dotMat); d.visible = false; d.position.z = 0.5; scene.add(d); return d; });
  const sparkGeo = new THREE.CircleGeometry(0.13, 8);
  const sparkMats = new Map<string, THREE.MeshBasicMaterial>();
  const sparkMat = (c: string) => { let m = sparkMats.get(c); if (!m) { m = new THREE.MeshBasicMaterial({ color: c }); sparkMats.set(c, m); } return m; };
  interface Spark { m: THREE.Mesh; vx: number; vy: number; life: number }
  const sparks: Spark[] = [];
  const seen = new WeakSet<object>();

  let lastW = 0, lastH = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === lastW && h === lastH)) return;
    lastW = w; lastH = h; renderer.setSize(w, h, false);
  }

  function draw(f: Frame3D) {
    resize();
    const s = f.s;
    // board
    for (let r = 0; r < MAX_ROWS; r++) for (let c = 0; c < COLS; c++) {
      const it = board[r * COLS + c];
      const v = c < rowWidth(r, s.parity) ? s.grid[r * COLS + c] : EMPTY;
      if (v === EMPTY) { it.g.visible = false; continue; }
      const col = colourOf(v);
      it.show(v, cellX(c, r, s.parity), cellY(r), col >= 0 ? labelFor(th, col, (r - s.pushes) * 31 + c * 7) : '');
      it.g.rotation.set(Math.sin(f.now / 1400 + r + c) * 0.08, Math.cos(f.now / 1700 + c) * 0.12, 0);
    }
    // aim guide + landing ghost
    dots.forEach((d) => { d.visible = false; });
    ghost.g.visible = false;
    if (f.aim) {
      let k = 0;
      for (let i = 1; i < f.aim.path.length && k < dots.length; i++) {
        const a = f.aim.path[i - 1], b = f.aim.path[i], len = Math.hypot(b.x - a.x, b.y - a.y);
        for (let t = 0; t < len && k < dots.length; t += 16) { const d = dots[k++]; d.visible = true; d.position.set(wx(a.x + (b.x - a.x) * (t / len)), wy(a.y + (b.y - a.y) * (t / len)), 0.5); }
      }
      const [gc, gr] = f.aim.cell;
      ghost.show(s.current, cellX(gc, gr, s.parity), cellY(gr), '');
    }
    barrelPivot.rotation.z = -f.angle;
    // shot in flight, shooter, next
    shotItem.g.visible = false; current.g.visible = false; next.g.visible = false;
    if (f.shot) { shotItem.show(f.shot.colour, f.shot.x, f.shot.y, labelFor(th, f.shot.colour, 0)); shotItem.g.rotation.z += 0.3; }
    if (s.status === 'playing') {
      if (!f.shot) current.show(s.current, SHOOTER.x, SHOOTER.y, labelFor(th, s.current, 0));
      next.show(s.next, SHOOTER.x + R * 3.2, SHOOTER.y + 4, labelFor(th, s.next, 0), 0.8);
    }
    // pops (sparkles) and falling bubbles
    let fi = 0;
    for (const p of f.particles) {
      if (!seen.has(p)) {
        seen.add(p);
        if (!p.fall) for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
          const m = new THREE.Mesh(sparkGeo, sparkMat(p.color)); m.position.set(wx(p.x), wy(p.y), 0.6); scene.add(m);
          sparks.push({ m, vx: Math.cos(a) * (0.08 + Math.random() * 0.08), vy: Math.sin(a) * (0.08 + Math.random() * 0.08), life: 1 });
        }
      }
      if (fi < fallers.length) {
        const it = fallers[fi++];
        if (p.fall) { it.show(p.v ?? 0, p.x, p.y, p.label ?? ''); it.g.rotation.z = p.y * 0.05; }
        else it.show(p.v ?? 0, p.x, p.y, p.label ?? '', p.life > 0.5 ? 1 + (1 - p.life) * 0.5 : p.life * 2.5);
      }
    }
    for (; fi < fallers.length; fi++) fallers[fi].g.visible = false;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i]; sp.life -= 0.04; sp.m.position.x += sp.vx; sp.m.position.y += sp.vy; sp.vy -= 0.004; sp.m.scale.setScalar(Math.max(0.01, sp.life));
      if (sp.life <= 0) { scene.remove(sp.m); sparks.splice(i, 1); }
    }
    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); });
    for (const m of [...colourMats, rainbowMat, bombMat, stoneMat, iceMat, highlight, dotMat, frameMat, ...stickerMats.values(), ...sparkMats.values()]) { (m as THREE.MeshBasicMaterial).map?.dispose(); m.dispose(); }
    (scene.background as THREE.Texture)?.dispose(); envTex.dispose(); envMap.dispose(); pmrem.dispose();
    renderer.dispose();
  }
  return { draw, resize, dispose };
}
