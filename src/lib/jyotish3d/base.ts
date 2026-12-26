/**
 * Jyotish Mitra round 45 — shared set-up for the 3D views: a night-sky scene,
 * a camera that fits the canvas, soft lights, a star field, drag to turn,
 * text drawn onto textures, and one clean-up for everything.
 *
 * 3D round J1 (battery and taps):
 *   - The picture is drawn only while something moves. A frame function may
 *     return `false` to say "nothing changed"; when every frame function says
 *     so and nothing is turning, the loop sleeps until a drag, a resize,
 *     `invalidate()` or new data wakes it. (Older views return nothing and so
 *     keep drawing, as before.)
 *   - Drawing pauses while the canvas is scrolled off screen or the app is in
 *     the background, and runs at most 30 times a second on low-end phones.
 *   - `pickable(object, id)` + `onPick(fn)`: a tap (not a drag) on an object
 *     reports its id, so 3D views can open the same explanations as 2D.
 *   - `resetView()` puts every turntable back where it started.
 */
import * as THREE from 'three';

export interface Stage {
  THREE: typeof THREE;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  /** Things to dispose of with the stage. */
  keep<T extends { dispose(): void }>(x: T): T;
  /**
   * Called every frame with seconds since start and since the last frame.
   * Return `false` when nothing changed, so the loop can sleep.
   */
  onFrame(fn: (t: number, dt: number) => boolean | void): void;
  /** Ask for one more drawing (after changing the scene from outside a frame). */
  invalidate(): void;
  /** Tapping this object (or anything inside it) reports `id` to onPick. */
  pickable(obj: THREE.Object3D, id: string): void;
  onPick(fn: (id: string) => void): void;
  /** Turn every turntable back to where it started. */
  resetView(): void;
  /** A group that turns when the person drags across the canvas. */
  turntable(group: THREE.Object3D, opts?: { tilt?: boolean; auto?: number }): void;
  /** A texture with text or a drawing on it. */
  canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture;
  /** A flat label that always faces the camera. */
  label(text: string, opts?: { size?: number; color?: string; bg?: string }): THREE.Sprite;
  lowEnd: boolean;
  dispose(): void;
}

export function createStage(canvas: HTMLCanvasElement, opts: { fov?: number; camera?: [number, number, number]; look?: [number, number, number]; stars?: boolean; bg?: string; preserveDrawingBuffer?: boolean; /** 3D round S1: see-through canvas over a photo (no background, no stars). */ transparent?: boolean } = {}): Stage {
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd, alpha: !!opts.transparent, powerPreference: 'low-power', preserveDrawingBuffer: !!opts.preserveDrawingBuffer });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  if (opts.transparent) renderer.setClearColor(0x000000, 0);
  else scene.background = new THREE.Color(opts.bg ?? '#070a1f');
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 42, 1, 0.1, 200);
  const [cx, cy, cz] = opts.camera ?? [0, 4, 9];
  camera.position.set(cx, cy, cz);
  const look = new THREE.Vector3(...(opts.look ?? [0, 0, 0]));
  camera.lookAt(look);

  const disposables: Array<{ dispose(): void }> = [];
  // Drawing-loop state (J1). Declared first: resize() and wake() use it.
  let raf = 0;
  const start = performance.now();
  let last = start;
  let dirty = true;
  let onScreen = true;
  let pageShown = typeof document === 'undefined' || document.visibilityState !== 'hidden';
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };

  scene.add(new THREE.HemisphereLight(0xc7d2fe, 0x1e1b4b, 0.9));
  const key = new THREE.DirectionalLight(0xfff1d6, 1.4);
  key.position.set(4, 8, 6);
  scene.add(key);
  const rim = new THREE.PointLight(0x8b5cf6, 1.2, 30);
  rim.position.set(-5, 3, -4);
  scene.add(rim);

  if (opts.stars !== false && !opts.transparent) {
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

  const frames: Array<(t: number, dt: number) => boolean | void> = [];
  const resize = () => {
    const w = canvas.clientWidth || 300;
    const h = canvas.clientHeight || 300;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    wake();
  };
  resize();
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  ro?.observe(canvas);

  // Drag to turn.
  const turning: Array<{ g: THREE.Object3D; tilt: boolean; auto: number; vy: number; vx: number; held: boolean; rx: number; ry: number }> = [];
  let lastX = 0;
  let lastY = 0;
  let downX = 0;
  let downY = 0;
  let down = false;
  const onDown = (e: PointerEvent) => {
    down = true;
    lastX = downX = e.clientX;
    lastY = downY = e.clientY;
    turning.forEach((x) => { x.held = true; });
    wake();
  };
  const onMove = (e: PointerEvent) => {
    if (!down) return;
    wake();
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
  // Tap picking: a press that moved less than 8 px is a tap, not a turn.
  const pickables: THREE.Object3D[] = [];
  const pickFns: Array<(id: string) => void> = [];
  const ray = new THREE.Raycaster();
  const tapAt = (clientX: number, clientY: number) => {
    if (!pickables.length || !pickFns.length) return;
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, true)[0];
    let o: THREE.Object3D | null = hit ? hit.object : null;
    while (o && typeof o.userData.pickId !== 'string') o = o.parent;
    if (o) { const id = o.userData.pickId as string; pickFns.forEach((f) => f(id)); }
  };
  const onUp = (e?: PointerEvent) => {
    const wasDown = down;
    down = false;
    turning.forEach((x) => { x.held = false; });
    if (wasDown && e && Math.hypot(e.clientX - downX, e.clientY - downY) < 8 && e.target === canvas) tapAt(e.clientX, e.clientY);
    wake();
  };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  const minGap = lowEnd ? 1000 / 30 - 2 : 0;
  const loop = (now: number) => {
    raf = 0;
    if (!onScreen || !pageShown) return;
    if (minGap && now - last < minGap) { raf = requestAnimationFrame(loop); return; }
    const t = (now - start) / 1000;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    let busy = dirty || down;
    dirty = false;
    for (const x of turning) {
      if (!x.held) {
        x.g.rotation.y += (x.vy + x.auto) * dt;
        x.vy *= 0.92;
        if (Math.abs(x.vy) < 0.002) x.vy = 0;
      }
      if (x.held || x.vy !== 0 || x.auto !== 0) busy = true;
    }
    for (const f of frames) if (f(t, dt) !== false) busy = true;
    renderer.render(scene, camera);
    if (busy) raf = requestAnimationFrame(loop);
  };
  function wake() {
    dirty = true;
    if (!raf && onScreen && pageShown) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }
  raf = requestAnimationFrame(loop);

  const io = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((entries) => {
        onScreen = entries.some((en) => en.isIntersecting);
        if (onScreen) wake(); else if (raf) { cancelAnimationFrame(raf); raf = 0; }
      })
    : null;
  io?.observe(canvas);
  const onVis = () => {
    pageShown = document.visibilityState !== 'hidden';
    if (pageShown) wake(); else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  document.addEventListener('visibilitychange', onVis);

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
    onFrame: (fn) => { frames.push(fn); wake(); },
    invalidate: wake,
    pickable: (obj, id) => { obj.userData.pickId = id; pickables.push(obj); },
    onPick: (fn) => { pickFns.push(fn); },
    resetView: () => {
      for (const x of turning) { x.g.rotation.x = x.rx; x.g.rotation.y = x.ry; x.vy = 0; }
      wake();
    },
    turntable: (g, o = {}) => { turning.push({ g, tilt: !!o.tilt, auto: o.auto ?? 0, vy: 0, vx: 0, held: false, rx: g.rotation.x, ry: g.rotation.y }); wake(); },
    canvasTexture,
    label,
    lowEnd,
    dispose: () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      onScreen = false;
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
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
