/**
 * Vanara Veer in 2.5D (Three.js / WebGL), seen from the side. It only DRAWS:
 * every rule is in engine.ts. Downloaded only when the game opens.
 */
import * as THREE from 'three';
import { ATTACK_T, type GameEvent, grabRadius, HERO_H, HERO_W, hookInReach, SPIN_R, SPIN_T, solidAt, type Level, type State } from './engine';
import { kingdomTheme } from './theme';
import { addOutline, addSmile, buildAlert, buildLockStone, buildCage, buildCrackWall, buildFriend, buildFlag, buildFruit, buildGate, buildHeldWeapon, buildHook, buildProjectile, buildVeer, lambert, setCalmed } from './models';
import { fruitOf } from './fruits';
import { createParticles } from './particles';
import { shakeFor } from './feel';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { paintSurface } from '../awaaz/hqTextures';
import type { Post } from './post';
import { mergeStatic } from './merge';
import { aoBox, contactShadow, farLayer, glowThrough, gradeOf, surfaceTextures, swayAll, tileBox, markSway } from './look';
import { BASE_SIZE, bossBaseSize, buildBoss, buildCreature, buildHazard, lookOf } from './looks';
import { buildScenery } from './scenery';
import { ELEMENT_COLORS, WEAPONS } from './weapons';
import { SEED_R, WAVE_H, WAVE_W } from './boss';

export interface Renderer {
  draw(s: State): void; resize(): void; dispose(): void;
  /** How much the phone draws each frame (for the ?vvdebug=1 corner). */
  stats(): { calls: number; triangles: number; quality: string };
  /** Effects for what just happened (dust, sparkles, shake…); called for every step's events, before they are cleared. */
  fx(events: readonly GameEvent[], s: State): void;
  /**
   * Makes the picture lighter by one step (after a slow speed check): first
   * the High extras one by one (depth of field, real reflections), then down
   * a level. Returns the level now, or null if it is already as light as it goes.
   */
  lighter(): 'high' | 'medium' | 'low' | null;
}
export interface RenderOptions { quality: 'low' | 'medium' | 'high'; outfit?: { band: string; glow: string; scarf?: string } }

function canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function create3D(canvas: HTMLCanvasElement, level: Level, opts: RenderOptions): Renderer {
  const th = kingdomTheme(level.kingdom);
  const low = opts.quality === 'low';
  let qNow = opts.quality;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.info.autoReset = false; // reset once a frame in draw(), so the debug corner counts every pass
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : opts.quality === 'medium' ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // filmic colours: bright things roll off softly instead of clipping, darks keep their colour
  const grade = gradeOf(level.kingdom);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = grade.exposure * 0.93; // a touch darker: less wash-out with the glow on
  const scene = new THREE.Scene();
  scene.background = canvasTex(4, 256, (c) => { const gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, th.sky[0]); gr.addColorStop(1, th.sky[1]); c.fillStyle = gr; c.fillRect(0, 0, 4, 256); });
  scene.fog = new THREE.Fog(th.fog, 34, low ? 55 : 95);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  // the kingdom's light: sky fill, the sun (key light) and a cool light from behind (rim)
  scene.add(new THREE.HemisphereLight(grade.hemi[0], grade.hemi[1], grade.hemi[2]));
  const sun = new THREE.DirectionalLight(grade.sun[0], grade.sun[1]); sun.position.set(-8, 14, 10); scene.add(sun); scene.add(sun.target);
  // a cool light from behind: a soft bright edge on Veer and the creatures, so they stand out from the ground
  const rim = new THREE.DirectionalLight(grade.rim[0], grade.rim[1]); rim.position.set(6, 5, -12); scene.add(rim);
  let shadows = opts.quality === 'high';
  if (shadows) {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    const c = sun.shadow.camera; c.left = -14; c.right = 14; c.top = 10; c.bottom = -6; c.near = 1; c.far = 50;
  }

  // ground, rocks, branches, logs
  // small textures drawn in code; colours live in the textures, shading in the vertex colours (baked AO)
  const tx = surfaceTextures(th, grade.surface, low ? 64 : 128);
  const hq = opts.quality === 'high';
  // High: the same colours, plus normal maps (small bumps that catch the light) and roughness maps (where it shines)
  const bumpy = (map: THREE.Texture, kind: 'soil' | 'top' | 'wood', seed: number, vertexColors = false) => {
    const p = paintSurface(kind, seed + level.kingdom * 13, 128); p.map.dispose();
    return new THREE.MeshStandardMaterial({ map, normalMap: p.normalMap, roughnessMap: p.roughnessMap, roughness: 1, metalness: 0, vertexColors });
  };
  const sideMat: THREE.Material = hq ? bumpy(tx.side, 'soil', 1, true) : new THREE.MeshLambertMaterial({ map: tx.side, vertexColors: true });
  const topMat: THREE.Material = hq ? bumpy(tx.top, 'top', 2) : new THREE.MeshLambertMaterial({ map: tx.top });
  const rockMat: THREE.Material = hq ? bumpy(tx.rock, 'soil', 3) : new THREE.MeshLambertMaterial({ map: tx.rock });
  const woodMat: THREE.Material = hq ? bumpy(tx.bark, 'wood', 4) : new THREE.MeshLambertMaterial({ map: tx.bark });
  const swaying: THREE.Object3D[] = [];
  const solidMeshes = level.solids.map((sd) => {
    const grp = new THREE.Group();
    if (sd.skin === 'bridge') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sd.w, 0.25, 1.4), woodMat); m.position.set(sd.w / 2, sd.h - 0.12, 0); grp.add(m);
      for (const x of [0.15, sd.w - 0.15]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 6, 4), lambert('#52525b')); ch.position.set(x, sd.h + 3, -0.6); grp.add(ch); }
    } else if (sd.skin === 'boat') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(sd.w, 0.45, 1.3), lambert('#b45309')); hull.position.set(sd.w / 2, sd.h - 0.22, 0); grp.add(hull);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(sd.w + 0.02, 0.1, 1.32), lambert('#0ea5e9')); stripe.position.set(sd.w / 2, sd.h - 0.35, 0); grp.add(stripe);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2, 5), woodMat); mast.position.set(sd.w / 2, sd.h + 1, -0.5); grp.add(mast);
    } else if (sd.skin === 'train') {
      const car = new THREE.Mesh(new THREE.BoxGeometry(sd.w, 0.55, 1.5), lambert('#e2e8f0')); car.position.set(sd.w / 2, sd.h - 0.28, 0); grp.add(car);
      const band = new THREE.Mesh(new THREE.BoxGeometry(sd.w + 0.02, 0.14, 1.52), new THREE.MeshBasicMaterial({ color: '#22d3ee' })); band.position.set(sd.w / 2, sd.h - 0.3, 0); grp.add(band);
    } else if (sd.skin === 'island') {
      const rock = new THREE.Mesh(new THREE.ConeGeometry(sd.w * 0.55, 1.4, 7), lambert('#78716c')); rock.rotation.x = Math.PI; rock.position.set(sd.w / 2, sd.h - 0.75, 0); grp.add(rock);
      const grass = new THREE.Mesh(new THREE.CylinderGeometry(sd.w * 0.55, sd.w * 0.55, 0.2, 10), lambert('#4ade80')); grass.position.set(sd.w / 2, sd.h - 0.1, 0); grp.add(grass);
    } else if (sd.skin === 'kite') {
      const k = new THREE.Mesh(new THREE.BoxGeometry(sd.w, 0.12, 1.3), lambert('#f472b6')); k.position.set(sd.w / 2, sd.h - 0.06, 0); grp.add(k);
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 4), lambert('#fde047')); tail.rotation.z = 1.2; tail.position.set(sd.w + 0.5, sd.h - 0.4, 0); grp.add(tail);
    } else if (sd.skin === 'cart') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sd.w, 0.4, 1.4), woodMat); m.position.set(sd.w / 2, sd.h - 0.2, 0); grp.add(m);
      for (const x of [0.4, sd.w - 0.4]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.06, 6, 14), lambert('#78350f')); wh.position.set(x, sd.h - 0.6, 0.75); grp.add(wh); }
    } else if (sd.skin === 'branch' || sd.skin === 'log') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(sd.h * 0.6, sd.h * 0.6, sd.w, 8), woodMat); m.rotation.z = Math.PI / 2; m.position.set(sd.w / 2, sd.h / 2, 0); grp.add(m);
      if (sd.skin === 'branch') for (let x = 0.3; x < sd.w; x += 0.8) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), lambert(th.leaf)); l.position.set(x, sd.h + 0.08, -0.25); grp.add(l); }
    } else if (sd.skin === 'lockstone') {
      grp.add(buildLockStone());
    } else if (sd.skin === 'crackwall') {
      grp.add(buildCrackWall(sd.w, sd.h));
    } else if (sd.skin === 'rock' || sd.skin === 'hay' || sd.skin === 'crate') {
      const mat = sd.skin === 'hay' ? lambert('#eab308') : sd.skin === 'crate' ? lambert('#a16207') : rockMat;
      const rg = new THREE.BoxGeometry(sd.w, sd.h, 1.6); if (sd.skin === 'rock') tileBox(rg, sd.w, sd.h, 1.6, 1.5);
      const m = new THREE.Mesh(rg, mat); m.position.set(sd.w / 2, sd.h / 2, 0); grp.add(m);
      const cs = contactShadow(sd.w * 1.5, 0.3); cs.position.set(sd.w / 2, 0.02, 0.3); grp.add(cs);
      if (sd.skin === 'hay') for (let y = 0.3; y < sd.h; y += 0.45) { const band = new THREE.Mesh(new THREE.BoxGeometry(sd.w + 0.02, 0.05, 1.62), lambert('#a16207')); band.position.set(sd.w / 2, y, 0); grp.add(band); }
    } else {
      const sideGeo = new THREE.BoxGeometry(sd.w, sd.h, 3); tileBox(sideGeo, sd.w, sd.h, 3, 2); aoBox(sideGeo, 0.42);
      const m = new THREE.Mesh(sideGeo, sideMat); m.position.set(sd.w / 2, sd.h / 2, 0); grp.add(m);
      const topGeo = new THREE.BoxGeometry(sd.w, 0.16, 3.02); tileBox(topGeo, sd.w, 0.16, 3.02, 2);
      const top = new THREE.Mesh(topGeo, sd.skin === 'quicksand' ? lambert('#b45309') : sd.skin === 'ice' ? new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.15, metalness: 0.1 }) : topMat); top.position.set(sd.w / 2, sd.h - 0.07, 0); grp.add(top);
      if (!low) for (let x = 0.4; x < sd.w; x += 1.1) { const g = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 4), topMat); g.position.set(x, sd.h + 0.1, 1.2 - (x % 2)); grp.add(g); markSway(g, 0.18); swaying.push(g); }
    }
    grp.position.set(sd.x, sd.y, 0);
    if (shadows) grp.traverse((o) => { o.receiveShadow = true; });
    scene.add(grp);
    return grp;
  });
  // Medium and High: the sky as a soft reflection on shiny things (ice, water, fruit), made once per level
  let envRT: THREE.WebGLRenderTarget | null = null;
  if (!low) {
    const skyScene = new THREE.Scene();
    const skyTex = scene.background as THREE.Texture;
    skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 16, 8), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide })));
    const pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(skyScene, 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose(); skyScene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
  }
  // the bottom of the gaps: water, mist or a dark chasm, so a gap reads as a fall
  const pitW = level.finish.x + 80;
  const pitY = th.pit.kind === 'chasm' ? -3.5 : -2.7;
  const water = th.pit.kind === 'water';
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(pitW, 40),
    th.pit.kind === 'mist' ? lambert(th.deep)
      : water && !low ? new THREE.MeshStandardMaterial({ color: th.pit.color, roughness: 0.18, metalness: 0.05, envMapIntensity: 1.1 }) // Medium: a shine that reflects the sky
        : new THREE.MeshLambertMaterial({ color: th.pit.color }));
  deep.rotation.x = -Math.PI / 2; deep.position.set(level.finish.x / 2, th.pit.kind === 'mist' ? -4 : pitY, 0); scene.add(deep);
  // High: a real mirror on the water (the level is drawn a second time, at half size)
  let mirror: Reflector | null = null;
  if (water && hq) {
    mirror = new Reflector(new THREE.PlaneGeometry(pitW, 40), { color: new THREE.Color(th.pit.color).lerp(new THREE.Color('#ffffff'), 0.35), textureWidth: Math.round((canvas.clientWidth || 640) * 0.5), textureHeight: Math.round((canvas.clientHeight || 360) * 0.5), clipBias: 0.003 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(level.finish.x / 2, pitY + 0.005, 0); scene.add(mirror);
    deep.visible = false;
  }
  // light shafts through the trees and temple towers (Medium and High): see-through strips, no extra pass
  const shafts: THREE.Mesh[] = [];
  if (!low && (level.kingdom === 1 || level.kingdom === 7 || level.kingdom === 2)) {
    const shaftTex = canvasTex(64, 4, (c) => { const gr = c.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 4); });
    const shaftMat = new THREE.MeshBasicMaterial({ map: shaftTex, color: grade.sun[0], transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    for (let x = 6; x < level.finish.x + 10; x += 11 + ((x * 7) % 5)) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + (x % 3) * 0.5, 16), shaftMat.clone());
      m.position.set(x, 5, -2.5 - (x % 4)); m.rotation.z = -0.38; m.userData.phase = x; shafts.push(m); scene.add(m);
    }
  }
  let ripples: THREE.Texture | null = null;
  if (th.pit.kind === 'water' && !low) {
    ripples = canvasTex(128, 128, (c) => { c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2; for (let i = 0; i < 14; i++) { const y = (i * 37) % 128, x = (i * 53) % 128; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 10, y - 4, x + 22, y); c.stroke(); } });
    ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping; ripples.repeat.set(pitW / 6, 40 / 6);
    const sheen = new THREE.Mesh(new THREE.PlaneGeometry(pitW, 40), new THREE.MeshBasicMaterial({ map: ripples, transparent: true, opacity: 0.55, depthWrite: false }));
    sheen.rotation.x = -Math.PI / 2; sheen.position.set(level.finish.x / 2, pitY + 0.02, 0); scene.add(sheen);
  }
  if (th.pit.kind === 'mist') {
    const mistTex = canvasTex(4, 64, (c) => { const gr = c.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = gr; c.fillRect(0, 0, 4, 64); });
    for (const [y, z, op] of [[-1.2, 1.5, 0.75], [-2.2, -2, 0.9]] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(pitW, 3), new THREE.MeshBasicMaterial({ map: mistTex, color: th.pit.color, transparent: true, opacity: op, depthWrite: false }));
      m.position.set(level.finish.x / 2, y, z); scene.add(m);
    }
  }
  // a bright lip on every edge that drops into a gap
  // kept below the glow threshold, so it marks the edge without glaring
  const lipMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(th.pit.edge).multiplyScalar(0.72) });
  const groundy = (sd: typeof level.solids[number]) => !sd.oneWay && !sd.move && !['rock', 'hay', 'crate', 'crackwall', 'lockstone'].includes(sd.skin);
  const coveredAt = (x: number) => level.solids.some((o) => !o.oneWay && !o.move && x > o.x && x < o.x + o.w);
  for (const sd of level.solids) {
    if (!groundy(sd)) continue;
    for (const [ex, side] of [[sd.x, -1], [sd.x + sd.w, 1]] as const) {
      if (coveredAt(ex + side * 0.15)) continue;
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.2, 3.04), lipMat);
      lip.position.set(ex - side * 0.045, sd.y + sd.h - 0.09, 0); scene.add(lip);
    }
  }

  level.hazards.forEach((hz) => { const m = buildHazard(hz.skin, hz.w, hz.h); m.position.set(hz.x, hz.y, 0); scene.add(m); });
  level.hooks.forEach((k) => { const m = buildHook(k.skin, th.trunk, th.leaf); m.position.set(k.x, k.y, 0); scene.add(m); });
  // a glow on the hook the tail can reach (bright when a held jump would grab it)
  const grabR = grabRadius(level);
  const hookGlow = level.hooks.map((k) => {
    const glowMat = new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0, depthWrite: false });
    if (!low) glowMat.color.multiplyScalar(1.8); // bright enough to bloom
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 24), glowMat);
    m.position.set(k.x, k.y, 0.2); m.visible = false; scene.add(m); return m;
  });
  const creatures = level.creatures.map((c) => {
    const m = buildCreature(c.kind); addSmile(m);
    if (shadows) m.traverse((o) => { o.castShadow = true; });
    scene.add(m); return m;
  });
  // a soft contact shadow under each creature on the ground
  const creatureShadows = level.creatures.map((c) => { if (c.fly || low) return null; const cs = contactShadow(c.w * 1.4, 0.32); scene.add(cs); return cs; });
  // a "!" over a creature that is about to run at Veer
  const alerts = level.creatures.map((c) => { const a = buildAlert(); a.visible = false; scene.add(a); return a; });
  const calmShown = level.creatures.map(() => false);

  // the kingdom's fruit (the rules call them kaudi): one model, cloned
  const fruitModel = buildFruit(fruitOf(level.kingdom));
  const shells = level.kaudi.map((k) => { const m = fruitModel.clone(); m.position.set(k.x, k.y, 0); scene.add(m); return m; });
  const shellGone = level.kaudi.map(() => -1);
  const fruitMat = new THREE.MeshStandardMaterial({ color: '#581c87', roughness: 0.35, emissive: '#1e0730' });
  const fruits = level.jamun.map((k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), fruitMat); m.scale.set(0.8, 1, 0.8); m.position.set(k.x, k.y, 0); scene.add(m); return m; });

  const flags = level.checkpoints.map((cp) => { const f = buildFlag(); f.group.position.set(cp.x, cp.y, -1.1); scene.add(f.group); return f; });
  const gate = buildGate(); gate.group.position.set(level.finish.x, level.finish.y, 0); scene.add(gate.group);
  // the bell glows softly, so the goal catches the eye (and blooms on good phones)
  gate.bell.traverse((o) => { const mat = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined; if (mat && 'emissive' in mat && mat.color.getHex() === 0xca8a04) { mat.emissive.set('#b45309'); mat.emissiveIntensity = low ? 0.3 : 0.9; } });
  const beforeScenery = scene.children.length;
  buildScenery(scene, level.kingdom, level.finish.x + 30, level.id * 31 + 7, low);
  const sceneryParts = scene.children.slice(beforeScenery);
  // light through leaves, and the wind in the tree tops (parts the scenery marked)
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (o.userData.sway !== undefined && !swaying.includes(o)) swaying.push(o);
    if (o.userData.leaf && mesh.material) glowThrough(mesh.material as THREE.Material);
  });
  const far = farLayer(th, grade); scene.add(far.mesh);
  // fewer draw calls: join the scenery that never moves, and the ground blocks that never move, one shape per material
  mergeStatic(scene, sceneryParts, () => true);
  const fixedGround = level.solids.map((sd, i) => (sd.move || sd.breakable || sd.skin === 'lockstone' ? null : solidMeshes[i])).filter((g): g is THREE.Group => !!g);
  mergeStatic(scene, fixedGround, () => true, { receiveShadow: shadows });

  // little flying bits (one draw call); fewer on lighter pictures
  const particles = createParticles(scene, low ? 30 : opts.quality === 'medium' ? 60 : 100);
  const fruitTint = fruitOf(level.kingdom).color;
  let shakeAmp = 0, squash = 0, squashV = 0, lastDrawX = level.start.x;
  const pitTop = th.pit.kind === 'chasm' ? -3.4 : -2.6;

  const veer = buildVeer(opts.outfit);
  if (!low) addOutline(veer.group);
  if (shadows) veer.group.traverse((o) => { if (o.name !== 'outline') o.castShadow = true; });
  scene.add(veer.group);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.32, 16), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.25 }));
  shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
  // the tail line while swinging
  const tailLine = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5), lambert('#8b5a2b'));
  tailLine.visible = false; scene.add(tailLine);
  // the spin: a ring of air around Veer; the dash: a streak behind him
  const spinRing = new THREE.Mesh(new THREE.TorusGeometry(SPIN_R * 0.8, 0.06, 6, 28), new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.7 }));
  spinRing.visible = false; scene.add(spinRing);
  const streak = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
  streak.visible = false; scene.add(streak);

  // the boss, its shockwaves and seeds, and the bracelet power's flash
  const bossDef = level.boss;
  const bossMesh = bossDef ? buildBoss(bossDef.kind) : null;
  if (bossMesh && bossDef) {
    const base = bossBaseSize(bossDef.kind);
    bossMesh.scale.set(bossDef.w / base.w, bossDef.h / base.h, bossDef.w / base.w * 0.8);
    scene.add(bossMesh);
  }
  const waveMeshes: THREE.Mesh[] = [];
  const seedMeshes: THREE.Mesh[] = [];
  const waveMat = new THREE.MeshLambertMaterial({ color: '#a16207', transparent: true, opacity: 0.85 });
  const seedMat = lambert('#3f6212');
  const powerRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 28), new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.6 }));
  powerRing.visible = false; scene.add(powerRing);
  let bossCalmShown = false;

  // cages with friends inside, and friends trotting behind Veer
  const cages = (level.cages ?? []).map((cg) => {
    const cage = buildCage(); cage.position.set(cg.x, cg.y, 0); scene.add(cage);
    const pet = buildFriend(cg.friend); pet.position.set(cg.x, cg.y, 0); pet.scale.setScalar(0.8); scene.add(pet);
    return { cage, pet, openedAt: -1, friend: cg.friend };
  });
  const trail: { x: number; y: number }[] = [];

  // the weapon in hand, and thrown things (made when first needed, kept for reuse)
  let heldId = '';
  const projMeshes = new Map<string, THREE.Group[]>();
  const tintFor = (s: State, id: string) => ((s.tiers as Record<string, number>)[id] ?? 0) > 0 ? ELEMENT_COLORS[Math.max(0, Math.min(9, level.kingdom - 1))] || undefined : undefined;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
  dome.visible = false; scene.add(dome);
  let quakeAt = -1;

  let camX = level.start.x + 3.5, camY = 2.4, lastT = -1, rangAt = -1;

  function groundBelow(x: number, y: number, t: number): number | null {
    let best: number | null = null;
    for (const sd of level.solids) { const p = solidAt(sd, t); const top = p.y + sd.h; if (x + HERO_W / 2 >= p.x && x + HERO_W / 2 <= p.x + sd.w && top <= y + 0.01 && (best === null || top > best)) best = top; }
    return best;
  }

  // after-effects (bloom; depth of field on High): a separate small download, Medium and High only
  let post: Post | null = null, gone = false, hqDof = hq;
  function resize() {
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // close enough that Veer reads well on a phone, far enough to see what's coming
    camera.position.z = camera.aspect < 1 ? 13.5 : 10.5;
    camera.updateProjectionMatrix();
    post?.setSize(w, h); post?.setFocus(camera.position.z);
  }
  resize();
  if (!low) {
    import('./post').then((m) => {
      if (gone) return;
      const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
      post = m.createPost(renderer, scene, camera, w, h, qNow === 'high' ? 'high' : 'medium');
      post.setFocus(camera.position.z);
    }).catch(() => { /* no after-effects: the plain picture is fine */ });
  }

  function draw(s: State) {
    const t = s.t;
    const h = s.hero;
    level.solids.forEach((sd, i) => { if (sd.move) { const p = solidAt(sd, t); solidMeshes[i].position.set(p.x, p.y, 0); } });
    level.creatures.forEach((def, i) => {
      const c = s.creatures[i], m = creatures[i];
      m.position.set(c.x + def.w / 2, c.y, 0);
      { const bs = BASE_SIZE[lookOf(def.kind).base]; m.scale.set(def.w / bs.w, def.h / bs.h, 1); }
      m.rotation.y = c.dir > 0 ? Math.PI : 0;
      if (c.calmed !== calmShown[i]) { setCalmed(m, c.calmed); calmShown[i] = c.calmed; if (c.calmed && lastT >= 0) particles.burst('petals', c.x + def.w / 2, c.y + def.h * 0.8); }
      const walk = c.calmed ? 0 : Math.sin(t * 12 + i);
      m.traverse((o) => {
        if (o.name === 'leg') o.rotation.z = walk * 0.5 * (o.position.x > 0 ? 1 : -1);
        else if (o.userData.seg !== undefined) o.position.y = 0.17 + (c.calmed ? 0 : Math.sin(t * 8 + o.userData.seg) * 0.05);
        else if (o.name === 'bug') { const k = o.userData.i as number; o.position.set(Math.sin(t * 9 + k * 2.1) * 0.25, def.h / 2 + Math.cos(t * 11 + k) * 0.18, Math.cos(t * 7 + k) * 0.2); }
        else if (o.name === 'wing') o.rotation.y = Math.sin(t * 60) * 0.8;
      });
      m.position.y += c.stunT > 0 ? Math.abs(Math.sin(t * 40)) * 0.08 : 0;
      if (c.calmed && def.fly) m.position.y = def.y - 1.3 + 0.1; // calmed hornets settle down on the ground
      // about to run at Veer: leans in, with a "!" overhead
      const dx = h.x + HERO_W / 2 - (c.x + def.w / 2);
      const alert = !c.calmed && c.stunT <= 0 && !def.fly && Math.abs(dx) < 3.5 && Math.abs(h.y - c.y) < 1.2 && Math.sign(dx) === c.dir;
      alerts[i].visible = alert;
      const cs = creatureShadows[i]; if (cs) cs.position.set(c.x + def.w / 2, c.y + 0.02, 0);
      if (alert) { alerts[i].position.set(c.x + def.w / 2, c.y + def.h + 0.35 + Math.abs(Math.sin(t * 8)) * 0.06, 0.2); }
      // calmed: sits down, gives a little hop now and then, and waves a front leg
      if (c.calmed) {
        m.position.y += Math.max(0, Math.sin(t * 3 + i * 1.7)) * 0.07;
        let first = true;
        m.traverse((o) => { if (o.name === 'leg' && first) { first = false; o.rotation.z = Math.sin(t * 9 + i) * 0.6; } });
      }
      m.rotation.z = c.calmed && !def.fly ? 0.12 : alert ? 0.14 : 0; // sits down, or leans in (the models face their own way)
    });
    shells.forEach((m, i) => {
      if (s.kaudi[i]) {
        if (shellGone[i] < 0) shellGone[i] = t;
        const k = (t - shellGone[i]) / 0.3;
        if (k >= 1) m.visible = false; else { m.position.y = level.kaudi[i].y + k * 0.8; m.scale.setScalar(1 + k); }
      } else { m.visible = true; m.rotation.y = Math.sin(t * 2 + i) * 0.8; m.position.y = level.kaudi[i].y + Math.sin(t * 2.5 + i * 0.7) * 0.05; if (shellGone[i] >= 0) { shellGone[i] = -1; m.scale.setScalar(1); } }
    });
    fruits.forEach((m, i) => { m.visible = !s.jamun[i]; m.position.y = level.jamun[i].y + Math.sin(t * 2 + i) * 0.06; });
    const reach = hookInReach(s, level);
    const hcx = h.x + HERO_W / 2, hcy = h.y + HERO_H / 2;
    hookGlow.forEach((m, i) => {
      const k = level.hooks[i];
      const near = !h.swing && k.y >= hcy + 0.5 && Math.hypot(k.x - hcx, k.y - hcy) < grabR + 2.5;
      const want = i === reach ? 1 : near ? 0.3 : 0;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity += (want - mat.opacity) * 0.25;
      m.visible = mat.opacity > 0.02;
      if (m.visible) { const pulse = i === reach ? 1.15 + Math.sin(t * 14) * 0.15 : 1; m.scale.setScalar(pulse); }
    });
    if (ripples) ripples.offset.x = t * 0.02;
    flags.forEach((f, i) => { const reached = s.checkpoint.x >= level.checkpoints[i].x; (f.cloth.material as THREE.MeshLambertMaterial).color.set(reached ? '#f97316' : '#a855f7'); f.cloth.rotation.y = Math.sin(t * 3 + i) * 0.3; });
    if (s.status === 'won' && rangAt < 0) rangAt = t;
    gate.bell.rotation.z = rangAt >= 0 ? Math.sin((t - rangAt) * 14) * 0.5 * Math.exp(-(t - rangAt) * 1.5) : Math.sin(t) * 0.03;

    // the boss
    if (bossMesh && bossDef && s.boss) {
      const b = s.boss;
      bossMesh.position.set(b.x + bossDef.w / 2, b.y + (b.phase === 'stomp' && b.phaseT < 0.2 ? Math.sin(b.phaseT * 15) * 0.6 : 0), 0);
      bossMesh.rotation.y = b.dir > 0 ? Math.PI : 0;
      bossMesh.position.x += b.phase === 'wind' ? Math.sin(t * 50) * 0.05 : 0;
      const stars = bossMesh.getObjectByName('stars');
      if (stars) { stars.visible = b.phase === 'dizzy'; stars.position.y = bossBaseSize(bossDef.kind).h + 0.3; stars.rotation.y = t * 6; }
      bossMesh.visible = !(b.flashT > 0 && Math.floor(t * 20) % 2 === 0);
      if (b.phase === 'calm' && !bossCalmShown) { setCalmed(bossMesh, true); bossCalmShown = true; bossMesh.rotation.z = 0.15; particles.burst('petals', b.x + bossDef.w / 2, b.y + bossDef.h); particles.burst('gold', b.x + bossDef.w / 2, b.y + bossDef.h * 0.6); }
      bossMesh.traverse((o) => { if (o.name === 'leg') o.rotation.z = b.phase === 'walk' || b.phase === 'charge' ? Math.sin(t * (b.phase === 'charge' ? 24 : 10)) * 0.5 : 0; });
    }
    s.waves.forEach((w, i) => {
      if (!waveMeshes[i]) { const m = new THREE.Mesh(new THREE.ConeGeometry(WAVE_W / 2, WAVE_H, 6), waveMat); scene.add(m); waveMeshes[i] = m; }
      waveMeshes[i].visible = true; waveMeshes[i].position.set(w.x + WAVE_W / 2, w.y + WAVE_H / 2, 0); waveMeshes[i].scale.set(1, 1 + Math.sin(t * 20 + i) * 0.15, 3);
    });
    for (let i = s.waves.length; i < waveMeshes.length; i++) waveMeshes[i].visible = false;
    s.seeds.forEach((sd, i) => {
      if (!seedMeshes[i]) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(SEED_R, 0), seedMat); scene.add(m); seedMeshes[i] = m; }
      seedMeshes[i].visible = true; seedMeshes[i].position.set(sd.x, sd.y, 0); seedMeshes[i].rotation.set(t * 5, t * 3, 0);
    });
    for (let i = s.seeds.length; i < seedMeshes.length; i++) seedMeshes[i].visible = false;
    powerRing.visible = s.powerT > 0;
    if (s.powerT > 0) { const k = 1 - s.powerT / 0.5; powerRing.position.set(h.x + HERO_W / 2 + h.facing * k * 2, h.y + HERO_H / 2, 0); powerRing.rotation.y = Math.PI / 2; powerRing.scale.setScalar(0.5 + k * 1.5); (powerRing.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - k); }

    // smashed walls fall away
    level.solids.forEach((sd, i) => {
      if (sd.breakable) solidMeshes[i].visible = !s.broken.includes(i);
      if (sd.skin === 'lockstone' && s.broken.includes(i)) { const m = solidMeshes[i]; m.position.y = Math.max(sd.y - 8, m.position.y - 0.08); }
    });
    // cages: bars fly apart when opened; freed friends follow Veer's path
    trail.unshift({ x: h.x + HERO_W / 2, y: h.y }); if (trail.length > 120) trail.pop();
    cages.forEach((c, i) => {
      if (s.cagesOpen[i] && c.openedAt < 0) c.openedAt = t;
      if (c.openedAt >= 0) {
        const k = (t - c.openedAt) / 0.5;
        c.cage.visible = k < 1; c.cage.children.forEach((b, j) => { b.position.y += 0.02 * (j % 2 ? 1 : 2); b.rotation.x += 0.1; });
        const order = s.friends.indexOf(c.friend);
        const p = trail[Math.min(trail.length - 1, 25 + order * 22)];
        if (p) { c.pet.position.x += (p.x - c.pet.position.x) * 0.2; c.pet.position.y += (p.y - c.pet.position.y) * 0.2; c.pet.position.z = -0.6; }
        c.pet.rotation.y = h.facing > 0 ? 0 : Math.PI;
        const walk = Math.sin(t * 16 + i);
        c.pet.traverse((o) => { if (o.name === 'leg') o.rotation.z = walk * 0.5; if (o.name === 'wing') o.rotation.x = Math.sin(t * 12) * 0.6 * (o.userData.z > 0 ? 1 : -1); if (o.name === 'fan') o.scale.setScalar(!h.onGround && c.friend === 'mor' ? 1.3 : 0.6); });
      } else c.pet.position.y = c.cage.position.y + Math.abs(Math.sin(t * 2 + i)) * 0.05;
    });

    // the weapon in hand
    if (heldId !== s.weapon) {
      veer.lathi.clear();
      veer.lathi.add(buildHeldWeapon(s.weapon, tintFor(s, s.weapon)));
      heldId = s.weapon;
    }
    // thrown things
    const used = new Map<string, number>();
    for (const p of s.projectiles) {
      const list = projMeshes.get(p.weapon) ?? []; projMeshes.set(p.weapon, list);
      const n = used.get(p.weapon) ?? 0; used.set(p.weapon, n + 1);
      if (!list[n]) { const m = buildProjectile(p.weapon, tintFor(s, p.weapon)); scene.add(m); list[n] = m; }
      const m = list[n]; m.visible = true; m.position.set(p.x, p.y, 0.1);
      m.traverse((o) => { if (o.name === 'spin') o.rotation.z = t * (p.weapon === 'lattu' ? 0 : 20); if (p.weapon === 'lattu' && o.name === 'spin') o.rotation.y = t * 25; if (o.name === 'note') o.position.y = Math.sin(t * 10 + o.position.x * 9) * 0.12; });
    }
    projMeshes.forEach((list, id) => { const n = used.get(id) ?? 0; for (let i = n; i < list.length; i++) list[i].visible = false; });
    // dhol: a ring of dust on the ground; dhaal: a glow while the shield is up
    if (s.weapon === 'dhol' && h.attackT > 0 && quakeAt < 0) quakeAt = t;
    if (quakeAt >= 0) {
      const k = (t - quakeAt) / 0.4;
      if (k > 1 || h.attackT <= 0) quakeAt = -1;
      dome.visible = quakeAt >= 0; dome.position.set(h.x + HERO_W / 2, h.y, 0); dome.rotation.x = -Math.PI / 2;
      dome.scale.set(WEAPONS.dhol.range * (0.4 + k), WEAPONS.dhol.range * (0.4 + k), 0.4);
    } else dome.visible = false;

    // Veer
    veer.group.position.set(h.x + HERO_W / 2, h.y, 0);
    veer.group.rotation.y = h.facing > 0 ? 0 : Math.PI;
    const moving = h.onGround && Math.abs(h.vx) > 0.3;
    const run = moving ? Math.sin(t * 20) : 0;
    veer.legs[0].rotation.z = run * 0.8; veer.legs[1].rotation.z = -run * 0.8;
    veer.body.position.y = moving ? Math.abs(run) * 0.05 : 0;
    // arms: swing while running, up while swinging, lathi swing while attacking
    const atk = h.attackT > 0 ? 1 - h.attackT / ATTACK_T : -1;
    if (s.blocking) veer.arms[0].rotation.z = 1.5;
    else if (atk >= 0) veer.arms[0].rotation.z = 2.4 - atk * 3.6;
    else if (h.swing) veer.arms[0].rotation.z = 2.6;
    else veer.arms[0].rotation.z = -run * 0.7 + (h.onGround ? 0 : 1.2);
    veer.arms[1].rotation.z = h.swing ? 2.6 : run * 0.7 + (h.onGround ? 0 : 1.2);
    veer.body.rotation.z = h.swing ? -h.swing.ang * (h.facing > 0 ? 1 : -1) : !h.onGround ? Math.max(-0.35, Math.min(0.25, h.vy * 0.025)) : 0;
    // tail: curls behind, or reaches up to the hook
    let i = 0;
    veer.tail.traverse((o) => { if (o.name === 'tailseg') { o.rotation.z = h.swing ? 0 : 0.35 + Math.sin(t * 4 + i) * 0.08; i++; } });
    veer.tail.rotation.z = h.swing ? -Math.PI / 2 - 0.2 : 0.6;
    veer.group.visible = !(h.invulnT > 0 && Math.floor(t * 12) % 2 === 0);
    if (h.swing) {
      const k = level.hooks[h.swing.hook];
      const cx = h.x + HERO_W / 2, cy = h.y + HERO_H / 2;
      const dx = k.x - cx, dy = k.y - cy, len = Math.hypot(dx, dy);
      tailLine.visible = true; tailLine.scale.y = len; tailLine.position.set(cx + dx / 2, cy + dy / 2, -0.05);
      tailLine.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
    } else tailLine.visible = false;
    spinRing.visible = h.spinT > 0;
    if (h.spinT > 0) { const k = 1 - h.spinT / SPIN_T; spinRing.position.set(h.x + HERO_W / 2, h.y + HERO_H / 2, 0); spinRing.scale.setScalar(0.6 + k * 0.5); spinRing.rotation.x = Math.PI / 2 - 0.3; (spinRing.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k); veer.body.rotation.y = k * Math.PI * 4; }
    else veer.body.rotation.y = 0;
    streak.visible = h.dashT > 0;
    if (h.dashT > 0) streak.position.set(h.x + HERO_W / 2 - h.facing * 1.0, h.y + 0.5, -0.1);
    const gtop = groundBelow(h.x, h.y, t);
    shadow.visible = gtop !== null && !shadows;
    if (gtop !== null) { shadow.position.set(h.x + HERO_W / 2, gtop + 0.02, 0); shadow.scale.setScalar(Math.max(0.3, 1 - (h.y - gtop) * 0.2)); }

    const dt = lastT < 0 ? 1 : Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
    const fdt = dt === 1 ? 0 : dt;
    particles.update(fdt);
    // squash and stretch: stretched going up, squashed on landing, springing back
    squashV += (-squash * 180 - squashV * 16) * fdt; squash += squashV * fdt;
    const sy = 1 + squash, sxz = 1 / Math.sqrt(Math.max(0.5, sy));
    veer.group.scale.set(sxz, sy, sxz);
    lastDrawX = h.x + HERO_W / 2;
    const kk = 1 - Math.pow(0.002, dt);
    camX += (h.x + 3 * h.facing + 0.5 - camX) * (dt === 1 ? 1 : kk * 0.8);
    camY += (Math.max(2.4, h.y + 1.6) - camY) * (dt === 1 ? 1 : kk * 0.6);
    shakeAmp *= Math.pow(0.0015, fdt);
    const shx = shakeAmp > 0.005 ? Math.sin(t * 97) * shakeAmp : 0, shy = shakeAmp > 0.005 ? Math.cos(t * 83) * shakeAmp : 0;
    camera.position.x = camX + shx; camera.position.y = camY + 0.8 + shy;
    far.update(camX, camY);
    if (fdt > 0) swayAll(swaying, t);
    camera.lookAt(camX + shx * 0.5, camY - 0.5 + shy * 0.5, 0);
    if (shadows) { sun.position.set(camX - 8, 14, 10); sun.target.position.set(camX, 0, 0); }
    if (shafts.length) for (const m of shafts) (m.material as THREE.MeshBasicMaterial).opacity = 0.07 + Math.sin(t * 0.6 + m.userData.phase) * 0.03;
    // count every pass of a frame (the glow passes would otherwise reset the counts to the last one)
    renderer.info.reset();
    if (post) post.render(); else renderer.render(scene, camera);
  }

  function dispose() {
    gone = true; post?.dispose(); post = null; envRT?.dispose(); mirror?.dispose();
    scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose(); });
    (scene.background as THREE.Texture | null)?.dispose?.();
    renderer.dispose();
  }
  function fx(events: readonly GameEvent[], s: State) {
    if (!events.length) return;
    const h = s.hero, cx = h.x + HERO_W / 2;
    shakeAmp = Math.max(shakeAmp, shakeFor(events));
    for (const e of events) {
      switch (e) {
        case 'land': particles.burst('dust', cx, h.y + 0.05); squash = -0.22; squashV = 0; break;
        case 'jump': particles.burst('dust', cx, h.y + 0.05); squash = 0.2; squashV = 0; break;
        case 'jump2': case 'jump3': particles.burst('mist', cx, h.y + 0.1); squash = 0.16; squashV = 0; break;
        case 'dash': particles.burst('dust', cx - h.facing * 0.3, h.y + 0.2); break;
        case 'kaudi': particles.burst('sparkle', cx, h.y + 0.6, fruitTint); break;
        case 'jamun': particles.burst('heart', cx, h.y + 0.8); break;
        case 'hitCreature': case 'clang': particles.burst('hit', cx + h.facing * 1.0, h.y + 0.5); break;
        case 'combo3': particles.burst('hit', cx + h.facing * 1.1, h.y + 0.5); particles.burst('sparkle', cx + h.facing * 1.1, h.y + 0.5); break;
        case 'smash': particles.burst('dust', cx + h.facing * 1.2, h.y + 0.8); particles.burst('dust', cx + h.facing * 1.4, h.y + 0.3); break;
        case 'fall': particles.burst(th.pit.kind === 'water' ? 'splash' : 'mist', lastDrawX, pitTop); break;
        case 'hit': particles.burst('hit', cx, h.y + 0.6); break;
        case 'checkpoint': particles.burst('sparkle', cx, h.y + 1.2, '#f97316'); break;
        case 'win': particles.burst('gold', level.finish.x + 0.65, level.finish.y + 2.3); particles.burst('petals', level.finish.x + 0.65, level.finish.y + 2.6); break;
        case 'free': particles.burst('sparkle', cx + h.facing, h.y + 0.8, '#fde68a'); break;
        default: break;
      }
    }
  }

  function stats() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, quality: qNow }; }

  function lighter(): 'high' | 'medium' | 'low' | null {
    // High extras first, heaviest first: depth of field, then the water mirror
    if (qNow === 'high' && post && hqDof) { hqDof = false; post.dropOne(); return 'high'; }
    if (qNow === 'high' && mirror && mirror.visible) { mirror.visible = false; deep.visible = true; return 'high'; }
    if (qNow === 'high') {
      shadows = false; renderer.shadowMap.enabled = false; sun.castShadow = false;
      scene.traverse((o) => { const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(mat)) mat.forEach((x) => { x.needsUpdate = true; }); else if (mat) mat.needsUpdate = true; });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); resize();
      qNow = 'medium'; return 'medium';
    }
    if (qNow === 'medium') {
      post?.dropOne(); post?.dropOne(); // no glow on Low
      for (const m of shafts) m.visible = false;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25)); resize();
      (scene.fog as THREE.Fog).far = 55;
      qNow = 'low'; return 'low';
    }
    return null;
  }
  return { draw, resize, dispose: () => { particles.dispose(); dispose(); }, lighter, fx, stats };
}
