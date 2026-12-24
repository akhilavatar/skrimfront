/**
 * Swayamvar Teer in 3D (Three.js / WebGL): a courtyard seen from where the
 * archer stands, looking down into the water bowl. Only the reflection of the
 * turning fish is drawn, as the archer sees it. Downloaded only when the game
 * opens. It only DRAWS and turns taps into bowl points: every rule is in
 * sim.ts.
 */
import * as THREE from 'three';
import { fishPose, type LevelDef } from './sim';
import { arenaTheme } from './theme';

export interface Mark { x: number; y: number; hit: string; at: number }
export interface View {
  t: number;
  aim: { x: number; y: number } | null;
  /** how far the bow is drawn, 0 to 1 */
  draw: number;
  /** arrows in the air: where they will land and when */
  flying: { x: number; y: number; from: number; land: number }[];
  /** arrows that have landed */
  marks: Mark[];
  /** the colour of your arrows (from the gear you carry) */
  arrowColour?: string;
}
export interface Renderer {
  render(v: View): void;
  /** the bowl point under a point of the page (client pixels), or null off the water */
  toBowl(clientX: number, clientY: number): { x: number; y: number } | null;
  resize(): void;
  dispose(): void;
}
export interface RenderOptions { quality: 'low' | 'medium' | 'high' }

const lambert = (c: string) => new THREE.MeshLambertMaterial({ color: c });
/** bowl point -> world point on the water */
const W = (x: number, y: number, h = 0) => new THREE.Vector3(x, h, -y);

function makeFish(colour: string): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhongMaterial({ color: colour, shininess: 60 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 12), bodyMat);
  body.scale.set(1, 0.18, 0.32); g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.3, 3), bodyMat);
  tail.rotation.z = Math.PI / 2; tail.position.x = -0.6; tail.scale.set(1, 0.4, 1.6); g.add(tail);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 3), bodyMat);
  fin.position.set(-0.05, 0.08, 0); fin.rotation.z = -Math.PI / 2.4; g.add(fin);
  const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshBasicMaterial({ color: '#fffdf0' }));
  eyeWhite.position.set(0.3, 0.07, 0); g.add(eyeWhite);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: '#111111' }));
  eye.position.set(0.33, 0.1, 0); g.add(eye);
  return g;
}

export function create3D(canvas: HTMLCanvasElement, level: LevelDef, opts: RenderOptions): Renderer {
  const th = arenaTheme(level.arena);
  const low = opts.quality === 'low';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : opts.quality === 'medium' ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(th.sky[0]);
  scene.fog = new THREE.Fog(th.sky[0], 6, 14);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
  camera.position.set(0, 3.1, 1.9);
  camera.lookAt(0, 0, -0.1);
  scene.add(new THREE.HemisphereLight('#ffffff', th.ground, 1.1));
  const sun = new THREE.DirectionalLight(th.light, 1.1); sun.position.set(2, 5, 3); scene.add(sun);

  // the courtyard floor, with a pattern of stones
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), lambert(th.ground));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.32; scene.add(floor);
  const stoneMat = lambert(th.stone);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.24), stoneMat);
    s.position.set(Math.cos(a) * 1.75, -0.3, Math.sin(a) * 1.75); s.rotation.y = -a; scene.add(s);
  }
  // pillars around the courtyard
  const pillarMat = lambert(th.pillar);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3, low ? 8 : 16), pillarMat);
    p.position.set(Math.cos(a) * 3.6, 1.2, Math.sin(a) * 3.6 - 0.6); scene.add(p);
  }

  // the brass bowl and the water
  const bowlMat = new THREE.MeshPhongMaterial({ color: '#b98a2f', shininess: 90, specular: '#ffe6a0', side: THREE.DoubleSide });
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.85, 0.34, low ? 24 : 48, 1, true), bowlMat);
  bowl.position.y = -0.15; scene.add(bowl);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.045, 8, low ? 32 : 64), bowlMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.02; scene.add(rim);
  const water = new THREE.Mesh(new THREE.CircleGeometry(1.08, low ? 32 : 64), new THREE.MeshPhongMaterial({ color: th.water, shininess: 120, specular: '#ffffff', transparent: true, opacity: 0.95 }));
  water.rotation.x = -Math.PI / 2; scene.add(water);
  // the sky and the pole seen in the water
  const skyGlow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 48), new THREE.MeshBasicMaterial({ color: th.sky[1], transparent: true, opacity: 0.35 }));
  skyGlow.rotation.x = -Math.PI / 2; skyGlow.position.y = 0.002; scene.add(skyGlow);
  const pole = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), new THREE.MeshBasicMaterial({ color: '#4a3424' }));
  pole.rotation.x = -Math.PI / 2; pole.position.y = 0.004; scene.add(pole);

  // the wheel's ring and each fish, as reflections
  const wheels: THREE.Mesh[] = [];
  const fishes: THREE.Group[] = [];
  level.fish.forEach((f, i) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(f.radius - 0.006, f.radius + 0.006, 64), new THREE.MeshBasicMaterial({ color: '#6b4e2e', transparent: true, opacity: 0.45 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.005; scene.add(ring); wheels.push(ring);
    const g = makeFish(th.fish[i % th.fish.length]);
    g.scale.setScalar(f.length); g.position.y = 0.02; scene.add(g); fishes.push(g);
  });

  // aim ring
  const aimMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false });
  const aim = new THREE.Mesh(new THREE.RingGeometry(0.045, 0.06, 32), aimMat);
  aim.rotation.x = -Math.PI / 2; aim.renderOrder = 10; scene.add(aim);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.012, 12), aimMat);
  dot.rotation.x = -Math.PI / 2; dot.renderOrder = 10; scene.add(dot);

  // arrows in flight and arrows landed
  const arrowMat = new THREE.MeshBasicMaterial({ color: '#f5e6c4' });
  const arrowPool: THREE.Mesh[] = [];
  const markPool: THREE.Mesh[] = [];
  const markMats: Record<string, THREE.MeshBasicMaterial> = {
    eye: new THREE.MeshBasicMaterial({ color: '#ffd54a', transparent: true }),
    head: new THREE.MeshBasicMaterial({ color: '#ff9f43', transparent: true }),
    fish: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }),
    miss: new THREE.MeshBasicMaterial({ color: '#9fb4c4', transparent: true }),
  };
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.98, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 }));
    r.rotation.x = -Math.PI / 2; r.position.y = 0.006; scene.add(r); ripples.push(r);
  }

  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  function render(v: View) {
    // the reflection wobbles with the ripples (the fish itself does not)
    const wob = level.ripple * 0.014;
    level.fish.forEach((f, i) => {
      const p = fishPose(f, v.t);
      const jx = wob * Math.sin(v.t * 3.1 + i), jy = wob * Math.cos(v.t * 2.7 + i * 2);
      const g = fishes[i];
      const cx = (p.head.x + p.tail.x) / 2 + jx, cy = (p.head.y + p.tail.y) / 2 + jy;
      g.position.set(cx, 0.02, -cy);
      g.rotation.y = Math.atan2(p.head.y - p.tail.y, p.head.x - p.tail.x);
      wheels[i].scale.setScalar(p.radius / f.radius);
    });
    ripples.forEach((r, i) => {
      const k = ((v.t * 0.35 + i / 3) % 1);
      r.scale.setScalar(0.15 + k * 0.9);
      (r.material as THREE.MeshBasicMaterial).opacity = level.ripple * 0.35 * (1 - k);
    });
    if (v.aim) {
      aim.visible = dot.visible = true;
      aim.position.copy(W(v.aim.x, v.aim.y, 0.03)); dot.position.copy(W(v.aim.x, v.aim.y, 0.031));
      const s = 1.6 - v.draw * 0.6; aim.scale.setScalar(s);
      aimMat.color.set(v.draw >= 1 ? '#ffd54a' : '#ffffff');
    } else aim.visible = dot.visible = false;
    // arrows in the air: a shaft travelling from the archer to the water point
    while (arrowPool.length < v.flying.length) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), arrowMat);
      scene.add(m); arrowPool.push(m);
    }
    if (v.arrowColour) arrowMat.color.set(v.arrowColour);
    arrowPool.forEach((m, i) => {
      const a = v.flying[i];
      if (!a) { m.visible = false; return; }
      const k = Math.max(0, Math.min(1, (v.t - a.from) / Math.max(0.05, a.land - a.from)));
      const start = new THREE.Vector3(0, 2.4, 1.6), end = W(a.x, a.y, 0.02);
      m.visible = true; m.position.lerpVectors(start, end, k);
      m.lookAt(end); m.rotateX(Math.PI / 2);
    });
    while (markPool.length < v.marks.length) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), markMats.miss);
      m.rotation.x = -Math.PI / 2; m.renderOrder = 5; scene.add(m); markPool.push(m);
    }
    markPool.forEach((m, i) => {
      const k = v.marks[i];
      if (!k) { m.visible = false; return; }
      m.visible = true; m.material = markMats[k.hit] ?? markMats.miss;
      m.position.copy(W(k.x, k.y, 0.025));
      const age = v.t - k.at;
      m.scale.setScalar(1 + Math.max(0, 0.6 - age) * 2);
    });
    renderer.render(scene, camera);
  }

  function toBowl(clientX: number, clientY: number) {
    const r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(plane, hit)) return null;
    const p = { x: hit.x, y: -hit.z };
    return Math.hypot(p.x, p.y) <= 1.08 ? p : null;
  }

  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the whole bowl in view on tall phones
    camera.fov = w / h < 0.8 ? 62 : 45;
    camera.updateProjectionMatrix();
  }
  resize();

  function dispose() {
    scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose?.(); });
    Object.values(markMats).forEach((m) => m.dispose());
    renderer.dispose();
  }
  return { render, toBowl, resize, dispose };
}
