/**
 * The archery shot (kept from the removed Swayamvar Teer game because Dharmakshetra's fish-eye levels use it), drawn in 3D (Three.js / WebGL): a courtyard seen from where the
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
  const hemi = new THREE.HemisphereLight('#ffffff', th.ground, 1.1 - th.night * 0.75); scene.add(hemi);
  const sun = new THREE.DirectionalLight(th.light, 1.1 - th.night * 0.6); sun.position.set(2, 5, 3); scene.add(sun);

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

  // ---------------------------------------------------------------- the arena's weather and decorations
  const fx = th.fx;
  const n = (hi: number) => Math.round(low ? hi * 0.35 : opts.quality === 'medium' ? hi * 0.7 : hi);
  const tick: ((t: number) => void)[] = [];
  const rnd = (() => { let x = level.arena * 9301 + 49297; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280; }; })();
  if (fx.mist) {
    scene.fog = new THREE.Fog(th.sky[1], 2.2, 7.5 - fx.mist * 3.5);
    const veil = new THREE.Mesh(new THREE.CircleGeometry(1.08, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
    veil.rotation.x = -Math.PI / 2; veil.position.y = 0.04; veil.renderOrder = 4; scene.add(veil);
    tick.push((t) => { (veil.material as THREE.MeshBasicMaterial).opacity = fx.mist! * (0.18 + 0.12 * Math.sin(t * 0.5)); });
    // stone steps of the ghat in front, the river beyond
    const stepMat = lambert(th.stone);
    for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(8, 0.12, 0.5), stepMat); st.position.set(0, -0.3 - i * 0.12, 2.2 + i * 0.5); scene.add(st); }
    const river = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), new THREE.MeshPhongMaterial({ color: th.water, shininess: 80 }));
    river.rotation.x = -Math.PI / 2; river.position.set(0, -0.6, -7); scene.add(river);
  }
  if (fx.lamps) {
    const flameMat = new THREE.MeshBasicMaterial({ color: '#ffcf6b' });
    const lampMat = lambert('#b98a2f');
    const flames: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.05, 10), lampMat); base.position.set(Math.cos(a) * 1.55, -0.26, Math.sin(a) * 1.55); scene.add(base);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), flameMat); fl.scale.set(1, 1.8, 1); fl.position.set(base.position.x, -0.19, base.position.z); scene.add(fl); flames.push(fl);
    }
    const glow = new THREE.PointLight('#ffb86b', 2.2, 6); glow.position.set(0, 0.6, 0); scene.add(glow);
    // the lamps' flames seen in the water: bright dots near the rim that dance
    const dots: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.03, 10), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true }));
      d.rotation.x = -Math.PI / 2; d.position.set(Math.cos(a) * 0.86, 0.008, Math.sin(a) * 0.86); scene.add(d); dots.push(d);
    }
    tick.push((t) => {
      flames.forEach((f, i) => { f.scale.y = 1.6 + 0.4 * Math.sin(t * 9 + i); });
      dots.forEach((d, i) => { (d.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * Math.sin(t * 7 + i * 1.7); d.scale.setScalar(0.8 + 0.4 * Math.sin(t * 5 + i)); });
      glow.intensity = 2 + 0.3 * Math.sin(t * 6);
    });
  }
  if (fx.rain) {
    const count = n(500);
    const pos = new Float32Array(count * 6);
    const seeds = Array.from({ length: count }, () => [rnd() * 8 - 4, rnd() * 4, rnd() * 8 - 5]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#dbe6ee', transparent: true, opacity: 0.55 }));
    scene.add(lines);
    const drops: THREE.Mesh[] = [];
    for (let i = 0; i < n(10); i++) {
      const d = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.028, 16), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 }));
      d.rotation.x = -Math.PI / 2; d.position.y = 0.01; scene.add(d); drops.push(d);
    }
    tick.push((t) => {
      for (let i = 0; i < count; i++) {
        const [x, y0, z] = seeds[i];
        const y = 3.5 - ((y0 + t * 5) % 4);
        pos.set([x, y, z, x - 0.02, y + 0.18, z], i * 6);
      }
      geo.attributes.position.needsUpdate = true;
      drops.forEach((d, i) => {
        const k = (t * 1.6 + i * 0.37) % 1, cyc = Math.floor(t * 1.6 + i * 0.37);
        if (k < 0.02) { const a = (cyc * 2.39 + i) % (Math.PI * 2), r = ((cyc * 0.61 + i * 0.13) % 1) * 0.95; d.position.set(Math.cos(a) * r, 0.01, Math.sin(a) * r); }
        d.scale.setScalar(1 + k * 4); (d.material as THREE.MeshBasicMaterial).opacity = fx.rain! * 0.7 * (1 - k);
      });
    });
  }
  if (fx.sand || fx.snow || fx.fireflies) {
    const kind = fx.sand ? 'sand' : fx.snow ? 'snow' : 'fire';
    const count = n(kind === 'fire' ? 60 : 400);
    const pos = new Float32Array(count * 3);
    const seeds = Array.from({ length: count }, () => [rnd() * 8 - 4, rnd() * 3, rnd() * 8 - 5, rnd()]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: kind === 'sand' ? '#e6c38a' : kind === 'snow' ? '#ffffff' : '#f7ff8a', size: kind === 'fire' ? 0.06 : 0.035, transparent: true, opacity: kind === 'fire' ? 0.9 : 0.8, depthWrite: false });
    const pts = new THREE.Points(geo, mat); scene.add(pts);
    const wx = level.wind.x || 0.1, wz = -(level.wind.y || 0);
    tick.push((t) => {
      for (let i = 0; i < count; i++) {
        const [x0, y0, z0, ph] = seeds[i];
        let x = x0, y = y0, z = z0;
        if (kind === 'sand') { x = ((x0 + t * (1.5 + wx * 8) + 4) % 8) - 4; y = 0.05 + y0 * 0.4 + 0.05 * Math.sin(t * 3 + ph * 9); z = z0 + wz * t * 0.5 % 1; }
        else if (kind === 'snow') { y = 3 - ((y0 + t * 0.4) % 3.3); x = x0 + 0.15 * Math.sin(t + ph * 6); }
        else { x = x0 * 0.4 + 0.3 * Math.sin(t * 0.7 + ph * 9); z = z0 * 0.35 + 0.3 * Math.cos(t * 0.6 + ph * 7); y = 0.05 + (y0 / 3) * 1.2; }
        pos.set([x, y, z], i * 3);
      }
      geo.attributes.position.needsUpdate = true;
      if (kind === 'fire') mat.opacity = 0.6 + 0.35 * Math.sin(t * 4);
    });
  }
  if (fx.sand) {
    // the fort's walls with battlements behind the courtyard
    const wallMat = lambert('#c49a5a');
    for (let i = -3; i <= 3; i++) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 0.4), wallMat); w.position.set(i * 1.2, 0.5, -4.2); scene.add(w);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.4), wallMat); c.position.set(i * 1.2 - 0.3, 1.45, -4.2); scene.add(c);
    }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), lambert('#e8d2a8')); dome.position.set(2.4, 1.3, -4.4); scene.add(dome);
  }
  if (fx.snow) {
    const pineMat = lambert('#2f5a3a'), trunkMat = lambert('#5a3a24');
    for (let i = 0; i < n(10); i++) {
      const a = Math.PI * 1.1 + (i / 10) * Math.PI * 0.8, r = 3.8 + (i % 2) * 0.8;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 6), trunkMat); tr.position.set(Math.cos(a) * r, -0.05, Math.sin(a) * r); scene.add(tr);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.3, 8), pineMat); top.position.set(tr.position.x, 0.8, tr.position.z); scene.add(top);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.45, 8), lambert('#ffffff')); cap.position.set(tr.position.x, 1.35, tr.position.z); scene.add(cap);
    }
  }
  if (fx.fireflies) {
    // a ring of dark forest trees around the clearing
    const trunkMat = lambert('#3a2a1a'), leafMat = lambert('#24402c');
    for (let i = 0; i < n(14); i++) {
      const a = (i / 14) * Math.PI * 2, r = 3.6 + (i % 3) * 0.5;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.6, 6), trunkMat); tr.position.set(Math.cos(a) * r, 0.5, Math.sin(a) * r - 0.5); scene.add(tr);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), leafMat); crown.position.set(tr.position.x, 1.7, tr.position.z); scene.add(crown);
    }
  }
  if (fx.grand) {
    // banners on the hall's pillars
    const banner = ['#9e1b1b', '#e0b23a', '#1f4e8c'];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.9), new THREE.MeshLambertMaterial({ color: banner[i % 3], side: THREE.DoubleSide }));
      b.position.set(Math.cos(a) * 3.35, 1.6, Math.sin(a) * 3.35 - 0.6); b.lookAt(0, 1.6, -0.6); scene.add(b);
    }
  }
  if (fx.kites) {
    const kites: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const sh = new THREE.Mesh(new THREE.CircleGeometry(0.16, 4), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.28, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; sh.position.y = 0.012; sh.renderOrder = 3; scene.add(sh); kites.push(sh);
    }
    tick.push((t) => kites.forEach((k, i) => { const p = ((t * 0.12 + i * 0.5) % 1) * 3 - 1.5; k.position.x = p; k.position.z = 0.4 * Math.sin(t * 0.8 + i * 2) - 0.2 + i * 0.3; k.rotation.z = t * 0.5 + i; }));
  }
  if (fx.crowd) {
    const colours = ['#d9534f', '#f2c230', '#3fae49', '#1f8a8c', '#c2185b'];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 3), new THREE.MeshBasicMaterial({ color: colours[i % colours.length] }));
      flag.position.set(Math.cos(a) * 3, 2.1 - 0.15 * Math.abs(Math.sin(a * 3)), Math.sin(a) * 3 - 0.6); flag.rotation.x = Math.PI; scene.add(flag);
    }
    // the crowd: rows of simple figures beyond the pillars
    const people = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.12, 0.3, 3, 6), new THREE.MeshLambertMaterial({ color: '#ffffff' }), n(90));
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    for (let i = 0; i < people.count; i++) {
      const a = Math.PI * 1.05 + (i / people.count) * Math.PI * 0.9, r = 4.6 + (i % 3) * 0.45;
      m4.makeTranslation(Math.cos(a) * r, -0.05 + (i % 3) * 0.12, Math.sin(a) * r);
      people.setMatrixAt(i, m4); people.setColorAt(i, col.set(colours[i % colours.length]));
    }
    scene.add(people);
  }
  if (fx.rock) {
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshPhongMaterial({ color: th.water, shininess: 90 }));
    lake.rotation.x = -Math.PI / 2; lake.position.y = -0.55; scene.add(lake);
    floor.visible = false;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.3, 4.4), lambert('#7a4a26')); hull.position.y = -0.45; scene.add(hull);
    tick.push((t) => { hull.rotation.z = 0.03 * Math.sin(t * 1.1); bowl.rotation.z = 0.02 * Math.sin(t * 1.1); });
  }
  if (fx.grand) {
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 8), lambert('#9e1b1b')); carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, -0.31, 3.5); scene.add(carpet);
    pillarMat.color.set('#d9b45a');
  }
  if (th.night > 0.5) { scene.background = new THREE.Color(th.sky[0]); }

  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  function render(v: View) {
    // the reflection wobbles with the ripples (the fish itself does not)
    const wob = level.ripple * 0.014;
    const rock = fx.rock ?? 0;
    const rx = rock * Math.sin(v.t * 1.1), ry = rock * 0.6 * Math.sin(v.t * 0.9 + 1);
    tick.forEach((f) => f(v.t));
    level.fish.forEach((f, i) => {
      const p = fishPose(f, v.t);
      const jx = wob * Math.sin(v.t * 3.1 + i) + rx, jy = wob * Math.cos(v.t * 2.7 + i * 2) + ry;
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
