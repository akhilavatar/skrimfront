/**
 * Jyotish Mitra round 45 — shared set-up for the 3D views: a night-sky scene,
 * a camera that fits the canvas, soft lights, a star field, drag to turn,
 * text drawn onto textures, and one clean-up for everything.
 */
import * as THREE from 'three';

export interface Stage {
  THREE: typeof THREE;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  /** Things to dispose of with the stage. */
  keep<T extends { dispose(): void }>(x: T): T;
  /** Called every frame with seconds since start and since the last frame. */
  onFrame(fn: (t: number, dt: number) => void): void;
  /** A group that turns when the person drags across the canvas. */
  turntable(group: THREE.Object3D, opts?: { tilt?: boolean; auto?: number }): void;
  /** A texture with text or a drawing on it. */
  canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture;
  /** A flat label that always faces the camera. */
  label(text: string, opts?: { size?: number; color?: string; bg?: string }): THREE.Sprite;
  lowEnd: boolean;
  dispose(): void;
}

export function createStage(canvas: HTMLCanvasElement, opts: { fov?: number; camera?: [number, number, number]; look?: [number, number, number]; stars?: boolean } = {}): Stage {
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#070a1f');
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 42, 1, 0.1, 200);
  const [cx, cy, cz] = opts.camera ?? [0, 4, 9];
  camera.position.set(cx, cy, cz);
  const look = new THREE.Vector3(...(opts.look ?? [0, 0, 0]));
  camera.lookAt(look);

  const disposables: Array<{ dispose(): void }> = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };

  scene.add(new THREE.HemisphereLight(0xc7d2fe, 0x1e1b4b, 0.9));
  const key = new THREE.DirectionalLight(0xfff1d6, 1.4);
  key.position.set(4, 8, 6);
  scene.add(key);
  const rim = new THREE.PointLight(0x8b5cf6, 1.2, 30);
  rim.position.set(-5, 3, -4);
  scene.add(rim);

  if (opts.stars !== false) {
    const n = lowEnd ? 250 : 600;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 40 + Math.random() * 30;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.8 + 2;
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, keep(new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, transparent: true, opacity: 0.8 }))));
  }

  const frames: Array<(t: number, dt: number) => void> = [];
  const resize = () => {
    const w = canvas.clientWidth || 300;
    const h = canvas.clientHeight || 300;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  ro?.observe(canvas);

  // Drag to turn.
  const turning: Array<{ g: THREE.Object3D; tilt: boolean; auto: number; vy: number; vx: number; held: boolean }> = [];
  let lastX = 0;
  let lastY = 0;
  let down = false;
  const onDown = (e: PointerEvent) => { down = true; lastX = e.clientX; lastY = e.clientY; turning.forEach((x) => { x.held = true; }); };
  const onMove = (e: PointerEvent) => {
    if (!down) return;
    const dx = (e.clientX - lastX) / (canvas.clientWidth || 300);
    const dy = (e.clientY - lastY) / (canvas.clientHeight || 300);
    lastX = e.clientX;
    lastY = e.clientY;
    for (const x of turning) {
      x.g.rotation.y += dx * Math.PI * 1.6;
      x.vy = dx * 40;
      if (x.tilt) x.g.rotation.x = Math.max(-0.6, Math.min(0.6, x.g.rotation.x + dy * Math.PI));
    }
  };
  const onUp = () => { down = false; turning.forEach((x) => { x.held = false; }); };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  let raf = 0;
  const start = performance.now();
  let last = start;
  const loop = (now: number) => {
    const t = (now - start) / 1000;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (const x of turning) {
      if (!x.held) {
        x.g.rotation.y += (x.vy + x.auto) * dt;
        x.vy *= 0.92;
      }
    }
    for (const f of frames) f(t, dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  const canvasTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d')!);
    const t = keep(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  const label = (text: string, o: { size?: number; color?: string; bg?: string } = {}) => {
    const fs = 64;
    const tex = canvasTexture(512, 128, (g) => {
      if (o.bg) { g.fillStyle = o.bg; g.beginPath(); g.roundRect?.(8, 16, 496, 96, 40); g.fill(); }
      g.font = `bold ${fs}px "Noto Sans", "Nirmala UI", sans-serif`;
      g.fillStyle = o.color ?? '#f1f2ff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 256, 66, 480);
    });
    const sp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })));
    const s = o.size ?? 1;
    sp.scale.set(s * 4, s, 1);
    return sp;
  };

  return {
    THREE,
    scene,
    camera,
    renderer,
    keep,
    onFrame: (fn) => { frames.push(fn); },
    turntable: (g, o = {}) => { turning.push({ g, tilt: !!o.tilt, auto: o.auto ?? 0, vy: 0, vx: 0, held: false }); },
    canvasTexture,
    label,
    lowEnd,
    dispose: () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      disposables.forEach((d) => { try { d.dispose(); } catch { /* already gone */ } });
      renderer.dispose();
    },
  };
}

/** Ease out with a little overshoot. */
export const easeOutBack = (x: number) => { const c1 = 1.70158; const c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
export const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
