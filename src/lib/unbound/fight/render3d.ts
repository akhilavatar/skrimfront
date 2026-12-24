/**
 * India Unbound — the fight drawn in 3D: a side-on street corner in the
 * district's colours, the officer and the foes as the same low-poly people as
 * the city, posed by what they're doing (a raised arm is a tell, with a red
 * mark over the head). Hits throw a few drops: red when blood is on, dust
 * when it's off, and small marks on the ground that fade. No gore: nobody is
 * cut open, nothing is shown that a hit "does" beyond a stagger and a fall.
 */
import * as THREE from 'three';
import { DISTRICTS } from '../districts';
import { figure, type Figure } from '../city/render3d';
import type { Fight, FightEvent, Foe } from './sim';

export interface FightRenderer {
  update(f: Fight, ev: FightEvent[]): void;
  render(dt: number): void;
  resize(): void;
  setBlood(on: boolean): void;
  dispose(): void;
}

interface Drop { m: THREE.Mesh; vx: number; vy: number; vz: number; life: number }
interface Mark { m: THREE.Mesh; life: number }

export function createFight(canvas: HTMLCanvasElement, district: number, o: { quality: 'low' | 'medium' | 'high'; blood: boolean }): FightRenderer {
  const D = DISTRICTS[district - 1] ?? DISTRICTS[0];
  const low = o.quality === 'low';
  let blood = o.blood;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1b1f2a');
  scene.fog = new THREE.Fog('#1b1f2a', 18, 40);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight('#fff2dd', D.ground, 1.0));
  const sun = new THREE.DirectionalLight('#ffe7c2', 1.2); sun.position.set(-6, 12, 8); scene.add(sun);
  const disposables: { dispose(): void }[] = [];
  const mat = (c: string, extra: THREE.MeshLambertMaterialParameters = {}) => { const x = new THREE.MeshLambertMaterial({ color: c, ...extra }); disposables.push(x); return x; };
  const geo = <G extends THREE.BufferGeometry>(g: G) => { disposables.push(g); return g; };

  // the street corner: ground, a back wall with shutters, crates, a lamp
  const ground = new THREE.Mesh(geo(new THREE.PlaneGeometry(80, 16)), mat(D.road)); ground.rotation.x = -Math.PI / 2; ground.position.set(6, 0, 0); scene.add(ground);
  const pave = new THREE.Mesh(geo(new THREE.BoxGeometry(80, 0.15, 3)), mat(D.ground)); pave.position.set(6, 0.07, -4); scene.add(pave);
  const wall = new THREE.Mesh(geo(new THREE.BoxGeometry(80, 6, 0.4)), mat(D.roofs[0])); wall.position.set(6, 3, -5.6); scene.add(wall);
  for (let i = -6; i < 20; i += 4) {
    const sh = new THREE.Mesh(geo(new THREE.BoxGeometry(2.6, 2.4, 0.1)), mat(i % 8 === 0 ? '#6b7280' : D.roofs[1])); sh.position.set(i, 1.3, -5.35); scene.add(sh);
  }
  const crate = (x: number, z: number, s: number) => { const c = new THREE.Mesh(geo(new THREE.BoxGeometry(s, s, s)), mat('#8b5a2b')); c.position.set(x, s / 2, z); scene.add(c); };
  crate(-4, -3.6, 0.9); crate(-3, -3.8, 0.7); crate(15, -3.5, 1.0);
  const lamp = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.06, 0.06, 4.5, 6)), mat('#374151')); lamp.position.set(4, 2.25, -3.2); scene.add(lamp);
  const bulb = new THREE.Mesh(geo(new THREE.SphereGeometry(0.18, 8, 6)), new THREE.MeshBasicMaterial({ color: '#fde68a' })); bulb.position.set(4, 4.5, -3.2); scene.add(bulb);

  // people
  const officer = figure('officer', 0, low, mat, geo); scene.add(officer.g);
  const foes = new Map<number, { fig: Figure; tell: THREE.Sprite; cuffs: THREE.Mesh; weapon: THREE.Mesh | null }>();
  const tellTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!;
    x.fillStyle = '#ef4444'; x.beginPath(); x.arc(32, 32, 28, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff'; x.font = 'bold 44px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', 32, 34);
    const t = new THREE.CanvasTexture(c); disposables.push(t); return t;
  })();
  const addFoe = (foe: Foe) => {
    const fig = figure('foe', foe.id * 3 + 1, low, mat, geo);
    const sc = foe.kind === 'bruiser' ? 1.2 : foe.kind === 'boss' ? 1.25 : foe.kind === 'runner' ? 0.92 : 1;
    fig.g.scale.setScalar(sc);
    if (foe.kind === 'boss') { const scarf = new THREE.Mesh(geo(new THREE.TorusGeometry(0.2, 0.05, 5, 10)), mat('#b91c1c')); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.62; fig.body.add(scarf); }
    let weapon: THREE.Mesh | null = null;
    if (foe.kind === 'knife') { weapon = new THREE.Mesh(geo(new THREE.BoxGeometry(0.03, 0.28, 0.06)), mat('#d1d5db')); weapon.position.set(0, -0.7, 0.05); fig.armR.add(weapon); }
    if (foe.kind === 'armed') { weapon = new THREE.Mesh(geo(new THREE.BoxGeometry(0.06, 0.12, 0.26)), mat('#111827')); weapon.position.set(0, -0.68, 0.1); fig.armR.add(weapon); }
    const tell = new THREE.Sprite(new THREE.SpriteMaterial({ map: tellTex, depthTest: false })); tell.scale.set(0.5, 0.5, 1); tell.position.y = 2.4; tell.visible = false; fig.g.add(tell);
    disposables.push(tell.material);
    const cuffs = new THREE.Mesh(geo(new THREE.TorusGeometry(0.09, 0.025, 5, 12)), mat('#e5e7eb')); cuffs.visible = false; fig.g.add(cuffs);
    scene.add(fig.g);
    foes.set(foe.id, { fig, tell, cuffs, weapon });
  };

  const drops: Drop[] = [], marks: Mark[] = [];
  const dropGeo = geo(new THREE.SphereGeometry(0.035, 4, 3));
  const markGeo = geo(new THREE.CircleGeometry(0.16, 10));
  const redMat = mat('#9b1c1c'), dustMat = mat('#d6d3d1'), markMat = new THREE.MeshBasicMaterial({ color: '#7f1d1d', transparent: true, opacity: 0.7, depthWrite: false });
  disposables.push(markMat);
  const splash = (x: number, y: number, dir: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(dropGeo, blood ? redMat : dustMat); m.position.set(x, y, (Math.random() - 0.5) * 0.3); scene.add(m);
      drops.push({ m, vx: dir * (0.8 + Math.random() * 1.6), vy: 0.8 + Math.random() * 1.8, vz: (Math.random() - 0.5) * 1.2, life: 0.7 });
    }
    if (blood && marks.length < 14) {
      const m = new THREE.Mesh(markGeo, markMat.clone()); disposables.push(m.material as THREE.Material);
      m.rotation.x = -Math.PI / 2; m.position.set(x + dir * (0.3 + Math.random() * 0.6), 0.01, (Math.random() - 0.5) * 0.8); m.scale.setScalar(0.5 + Math.random() * 0.7); scene.add(m);
      marks.push({ m, life: 9 });
    }
  };

  let last: Fight | null = null, shake = 0, camX = 2.5;
  const pose = (fg: Figure, st: string, face: number, t: number) => {
    const { body, armL, armR, legL, legR } = fg;
    body.rotation.set(0, 0, 0); body.position.set(0, 0, 0);
    armL.rotation.set(0, 0, 0); armR.rotation.set(0, 0, 0); legL.rotation.set(0, 0, 0); legR.rotation.set(0, 0, 0);
    const bob = Math.sin(t * 6) * 0.08;
    switch (st) {
      case 'close': case 'idle': case 'circle': legL.rotation.x = bob * 3; legR.rotation.x = -bob * 3; armL.rotation.x = -0.9; armR.rotation.x = -0.9; break;
      case 'block': armL.rotation.x = -2.3; armR.rotation.x = -2.3; armL.rotation.z = 0.5; armR.rotation.z = -0.5; body.rotation.x = 0.1; break;
      case 'dodge': body.rotation.z = 0.35 * face; body.position.y = -0.15; break;
      case 'strike': case 'attack': armR.rotation.x = -1.6; body.rotation.y = -0.3 * face; break;
      case 'windup': armR.rotation.x = -2.6; armR.rotation.z = 0.4; body.rotation.y = 0.35 * face; break;
      case 'push': armL.rotation.x = -1.5; armR.rotation.x = -1.5; body.rotation.x = 0.2; break;
      case 'takedown': body.rotation.x = 0.5; body.position.y = -0.3; armL.rotation.x = -1.2; armR.rotation.x = -1.2; break;
      case 'cuff': body.position.y = -0.55; legL.rotation.x = -1.4; legR.rotation.x = 0.3; armL.rotation.x = -0.9; armR.rotation.x = -0.9; break;
      case 'hurt': case 'stagger': case 'recover': body.rotation.z = -0.3 * face; armL.rotation.x = -0.4; armR.rotation.x = 0.4; break;
      case 'flee': legL.rotation.x = Math.sin(t * 14) * 0.9; legR.rotation.x = -Math.sin(t * 14) * 0.9; armL.rotation.x = -Math.sin(t * 14) * 0.7; armR.rotation.x = Math.sin(t * 14) * 0.7; break;
      case 'down': case 'cuffed': body.rotation.x = Math.PI / 2; body.position.set(0, 0.22, -0.9); armL.rotation.x = st === 'cuffed' ? 2.9 : -2.6; armR.rotation.x = st === 'cuffed' ? 2.9 : -2.6; break;
    }
  };

  const resize = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();

  return {
    update(f, ev) {
      last = f;
      for (const foe of f.foes) if (!foes.has(foe.id)) addFoe(foe);
      for (const e of ev) {
        if (e.t === 'hit') { shake = e.blocked ? 0.08 : 0.2; splash(f.off.x, 1.5, -1, e.blocked ? 2 : 6); }
        if (e.t === 'struck') { const fo = f.foes[e.foe]; splash(fo.x, 1.55, Math.sign(fo.x - f.off.x) || 1, e.big ? 7 : 4); }
        if (e.t === 'disarmed') { const w = foes.get(e.foe)?.weapon; if (w) w.visible = false; }
      }
    },
    render(dt) {
      const f = last;
      if (f) {
        const t = f.time;
        officer.g.position.set(f.off.x, 0, f.off.st === 'dodge' ? 0.6 : 0);
        const tg = f.foes[f.target];
        const face = tg && tg.x < f.off.x ? -1 : 1;
        officer.g.rotation.y = face > 0 ? Math.PI / 2 : -Math.PI / 2;
        pose(officer, f.off.st, face, t);
        let minX = f.off.x, maxX = f.off.x;
        for (const foe of f.foes) {
          const v = foes.get(foe.id); if (!v) continue;
          const side = foe.x >= f.off.x ? -1 : 1;
          v.fig.g.position.set(foe.x, 0, foe.st === 'circle' ? -0.4 + Math.sin(t + foe.id) * 0.3 : 0);
          v.fig.g.rotation.y = foe.st === 'flee' ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : side > 0 ? Math.PI / 2 : -Math.PI / 2;
          pose(v.fig, foe.st, side, t + foe.id);
          v.tell.visible = foe.st === 'windup';
          if (v.tell.visible) v.tell.scale.setScalar(0.45 + 0.15 * (1 - foe.t / Math.max(0.01, foe.tellLen)));
          v.cuffs.visible = foe.st === 'cuffed';
          if (v.cuffs.visible) v.cuffs.position.set(0, 0.45, -1.05);
          if (foe.st !== 'cuffed' && foe.st !== 'flee') { minX = Math.min(minX, foe.x); maxX = Math.max(maxX, foe.x); }
        }
        const want = (minX + maxX) / 2;
        camX += (want - camX) * Math.min(1, dt * 3);
        const spread = Math.min(12, Math.max(4, maxX - minX));
        camera.position.set(camX + (Math.random() - 0.5) * shake, 2.6 + spread * 0.12, 6 + spread * 0.55);
        camera.lookAt(camX, 1.1, 0);
        shake = Math.max(0, shake - dt * 0.8);
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]; d.life -= dt; d.vy -= 9 * dt;
        d.m.position.x += d.vx * dt; d.m.position.y = Math.max(0.02, d.m.position.y + d.vy * dt); d.m.position.z += d.vz * dt;
        if (d.life <= 0) { scene.remove(d.m); drops.splice(i, 1); }
      }
      for (let i = marks.length - 1; i >= 0; i--) {
        const m = marks[i]; m.life -= dt; (m.m.material as THREE.MeshBasicMaterial).opacity = Math.min(0.7, m.life / 4);
        if (m.life <= 0) { scene.remove(m.m); marks.splice(i, 1); }
      }
      renderer.render(scene, camera);
    },
    resize,
    setBlood(on) { blood = on; if (!on) { for (const m of marks) scene.remove(m.m); marks.length = 0; } },
    dispose() { for (const d of disposables) d.dispose(); renderer.dispose(); },
  };
}
