/**
 * Sanatana Dharma round 4, made realistic in Speaking Krishna round 2: the
 * Kurukshetra scene for the Bhagavad Gita. Everything is built in code here
 * (no downloaded models or pictures, nothing to license); round 3 swaps the
 * stand-in figures for the Blender-made Krishna, Arjuna and horses.
 *
 * Dawn: a physical sky with a low sun behind the chariot, the sky lighting
 * everything (environment map), warm haze, a golden key light with soft
 * real shadows, a fill light from the front and a rim of sun on every edge.
 * Surfaces have colour, normal and roughness maps painted in code: dusty
 * earth, oiled wood, hammered gold, silk. The two armies stretch away on
 * both sides with banners moving in the wind, elephants and chariots among
 * them, and dust drifts through the light.
 *
 * Whoever speaks gets a soft light; in chapter 11 a golden radiance rises
 * behind Krishna for the universal form (slow, never flashing).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GitaSpeaker } from './gita/types';
import { createDawnSky } from './kuru/sky';
import { goldSet, groundSet, silkSet, softDot, tileNoise, woodSet, type PbrSet } from './kuru/textures';
import { boneOf, posesFor, PLACES, type Cast } from './kuru/cast';
import { FaceDriver } from './kuru/face';
import type { SpeakingNow } from './speakingBus';

const PLACE_ARJUNA = PLACES.arjuna;

export type SceneTier = 'high' | 'medium';

export interface ChariotScene {
  scene: THREE.Scene;
  /** Point the camera looks at. */
  look: THREE.Vector3;
  /** Direction towards the sun (for the light shafts). */
  sunDir: THREE.Vector3;
  /** The chariot group; round 3 puts the models in it. */
  chariot: THREE.Group;
  /** Set who is speaking and where we are in the Gita. */
  setMoment: (speaker: GitaSpeaker, chapter: number, verse: number) => void;
  /** Move things a little each frame (t in seconds). */
  tick: (t: number, dt: number, calm: boolean) => void;
  /** Round 3: the Blender-made figures take over from the stand-ins. */
  setCast: (cast: Cast | null) => void;
  /** The figures, once loaded. */
  readonly cast: Cast | null;
  /** Round 4: who is speaking now and how open the mouth is (from the voice). */
  setVoice: (now: SpeakingNow) => void;
  /** Round 4: where the viewer (camera) is, for the glance now and then. */
  setViewer: (pos: THREE.Vector3) => void;
  /** World positions of Krishna's and Arjuna's heads (for the camera's shots). */
  heads: (k: THREE.Vector3, a: THREE.Vector3) => void;
  dispose: () => void;
}

export function createChariotScene(renderer: THREE.WebGLRenderer, tier: SceneTier = 'high'): ChariotScene {
  const scene = new THREE.Scene();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texes: THREE.Texture[] = [];
  const sets: PbrSet[] = [];
  const disposers: (() => void)[] = [];
  const high = tier === 'high';
  const G = <T extends THREE.BufferGeometry>(g: T) => { geos.push(g); return g; };
  const M = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
    mats.push(m);
    return m;
  };
  const S = (s: PbrSet) => { sets.push(s); return s; };
  const shadowy = <T extends THREE.Object3D>(o: T) => { o.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

  // --- Sky, haze and light -------------------------------------------------
  const sky = createDawnSky(scene, renderer, high ? 'large' : 'small');
  disposers.push(sky.dispose);
  const sunDir = sky.sunDir;

  const sun = new THREE.DirectionalLight('#ffb877', 6);
  sun.position.copy(sunDir).multiplyScalar(40);
  sun.target.position.set(0, 1, 0.5);
  scene.add(sun, sun.target);
  if (renderer.shadowMap.enabled) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024);
    const c = sun.shadow.camera;
    c.left = -9; c.right = 9; c.top = 9; c.bottom = -9; c.near = 5; c.far = 90;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
  }
  // Fill from the front (soft sky bounce), so faces in the sun's shadow aren't lost.
  const fill = new THREE.DirectionalLight('#ffd9c2', 1.3);
  fill.position.set(6, 5, 14);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight('#ffd6b0', '#4a3424', 0.8));

  // --- The field -----------------------------------------------------------
  const groundTex = S(groundSet(high ? 512 : 256, 80));
  const groundGeo = G(new THREE.PlaneGeometry(260, 260, 96, 96).rotateX(-Math.PI / 2));
  {
    // Gentle swells in the earth, flat near the chariot.
    const h = tileNoise(64, 3, 5, 2);
    const p = groundGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i); const z = p.getZ(i);
      const d = Math.hypot(x, z);
      const k = THREE.MathUtils.smoothstep(d, 10, 40);
      const hx = Math.min(63, Math.floor(((x / 260) + 0.5) * 63)); const hz = Math.min(63, Math.floor(((z / 260) + 0.5) * 63));
      p.setY(i, (h[hz * 64 + hx] - 0.5) * 3.2 * k);
    }
    groundGeo.computeVertexNormals();
  }
  const ground = new THREE.Mesh(groundGeo, M('#ffffff', { map: groundTex.map, normalMap: groundTex.normalMap, roughnessMap: groundTex.roughnessMap, roughness: 1, normalScale: new THREE.Vector2(0.7, 0.7) }));
  ground.receiveShadow = true;
  scene.add(ground);
  // Wheel ruts and hoof-churned dust under the chariot: a darker, softer patch.
  const patchTex = softDot(64); texes.push(patchTex);
  const patchMat = new THREE.MeshBasicMaterial({ color: '#2a1c10', transparent: true, opacity: 0.28, depthWrite: false, map: patchTex });
  mats.push(patchMat);
  const patch = new THREE.Mesh(G(new THREE.PlaneGeometry(7, 11).rotateX(-Math.PI / 2)), patchMat);
  patch.position.set(0, 0.02, 1.8);
  scene.add(patch);

  // --- The two armies ------------------------------------------------------
  const soldierGeo = G(mergeGeometries([
    new THREE.CylinderGeometry(0.24, 0.32, 1.15, 7).translate(0, 0.58, 0),
    new THREE.SphereGeometry(0.15, 7, 5).translate(0, 1.33, 0),
    new THREE.ConeGeometry(0.17, 0.26, 7).translate(0, 1.52, 0),
    new THREE.CylinderGeometry(0.3, 0.3, 0.05, 10).rotateZ(Math.PI / 2).translate(0.3, 0.85, 0.05),
    new THREE.CylinderGeometry(0.018, 0.018, 2.7, 4).translate(-0.3, 1.2, 0),
  ])!);
  const elephantGeo = G(mergeGeometries([
    new THREE.SphereGeometry(1, 10, 8).scale(1.0, 0.9, 1.5).translate(0, 2.2, 0),
    new THREE.SphereGeometry(0.6, 8, 6).translate(0, 2.7, 1.5),
    new THREE.CylinderGeometry(0.16, 0.08, 1.6, 6).rotateX(0.35).translate(0, 1.9, 2.0),
    ...[[-0.55, 0.9], [0.55, 0.9], [-0.55, -0.9], [0.55, -0.9]].map(([x, z]) => new THREE.CylinderGeometry(0.28, 0.26, 1.6, 7).translate(x, 0.8, z)),
    new THREE.BoxGeometry(1.1, 0.6, 1.2).translate(0, 3.2, -0.1),
  ])!);
  const smallChariotGeo = G(mergeGeometries([
    new THREE.BoxGeometry(1.4, 0.7, 1.6).translate(0, 1.0, 0),
    new THREE.TorusGeometry(0.6, 0.06, 5, 14).rotateY(Math.PI / 2).translate(0.78, 0.6, 0),
    new THREE.TorusGeometry(0.6, 0.06, 5, 14).rotateY(Math.PI / 2).translate(-0.78, 0.6, 0),
    new THREE.CylinderGeometry(0.03, 0.03, 3.2, 4).translate(0, 2.4, -0.6),
  ])!);
  const flagGeo = G(new THREE.PlaneGeometry(0.9, 0.6, 6, 1).translate(0.45, 0, 0));
  const poleGeo = G(new THREE.CylinderGeometry(0.03, 0.03, 3.4, 4).translate(0, 1.7, 0));

  // Banners ripple in the wind (a small change to three's own material shader).
  const windTime = { value: 0 };
  const windy = (m: THREE.MeshStandardMaterial) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uWind = windTime;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWind;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.71;
          #else
            float ph = 0.0;
          #endif
          float reach = clamp(position.x / 0.9, 0.0, 1.0);
          transformed.z += sin(uWind * 3.1 + position.x * 6.0 + ph) * 0.13 * reach;
          transformed.y += sin(uWind * 2.3 + position.x * 4.0 + ph) * 0.03 * reach;`);
    };
    return m;
  };

  const armies: THREE.InstancedMesh[] = [];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const r = (() => { let a = 12345; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  const army = (side: -1 | 1, tunic: string, flag: string) => {
    const rows = high ? 12 : 7;
    const cols = high ? 110 : 60;
    const men = new THREE.InstancedMesh(soldierGeo, M('#ffffff', { roughness: 0.85 }), rows * cols);
    const flagMat = windy(M(flag, { side: THREE.DoubleSide, roughness: 0.7 }));
    const flagsN = Math.ceil((rows * cols) / 18) + 40;
    const flags = new THREE.InstancedMesh(flagGeo, flagMat, flagsN);
    const poles = new THREE.InstancedMesh(poleGeo, M('#4a3520'), flagsN);
    const base = new THREE.Color(tunic);
    let k = 0;
    let f = 0;
    const addFlag = (x: number, y: number, z: number) => {
      if (f >= flagsN) return;
      dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
      poles.setMatrixAt(f, dummy.matrix);
      dummy.position.set(x, y + 2.9, z); dummy.rotation.set(0, side > 0 ? Math.PI : 0, 0); dummy.updateMatrix();
      flags.setMatrixAt(f, dummy.matrix);
      f++;
    };
    for (let row = 0; row < rows; row++) {
      for (let c = 0; c < cols; c++) {
        const x = side * (17 + row * 1.9 + r() * 0.6);
        const z = (c - cols / 2) * 1.25 + r() * 0.5;
        dummy.position.set(x, 0, z);
        dummy.rotation.set(0, (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (r() - 0.5) * 0.4, 0);
        dummy.scale.setScalar(0.9 + r() * 0.2);
        dummy.updateMatrix();
        men.setMatrixAt(k, dummy.matrix);
        col.copy(base).offsetHSL((r() - 0.5) * 0.04, (r() - 0.5) * 0.15, (r() - 0.5) * 0.12);
        men.setColorAt(k, col);
        k++;
        if ((c + row * 5) % 18 === 0) addFlag(x, 0, z);
      }
    }
    const extras: THREE.InstancedMesh[] = [];
    const elephants = new THREE.InstancedMesh(elephantGeo, M('#7d766f', { roughness: 0.95 }), high ? 14 : 8);
    for (let i = 0; i < elephants.count; i++) {
      const x = side * (17 + rows * 1.9 + 3 + r() * 4);
      const z = (i - elephants.count / 2) * 9 + r() * 3;
      dummy.position.set(x, 0, z); dummy.rotation.set(0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0); dummy.scale.setScalar(0.9 + r() * 0.2); dummy.updateMatrix();
      elephants.setMatrixAt(i, dummy.matrix);
      addFlag(x, 3.4, z);
    }
    extras.push(elephants);
    const chariots = new THREE.InstancedMesh(smallChariotGeo, M('#6b3c1a'), high ? 16 : 8);
    for (let i = 0; i < chariots.count; i++) {
      const x = side * (15 + r() * 1.5);
      const z = (i - chariots.count / 2) * 7 + r() * 2;
      dummy.position.set(x, 0, z); dummy.rotation.set(0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
      chariots.setMatrixAt(i, dummy.matrix);
      addFlag(x, 0.8, z - 0.6);
    }
    extras.push(chariots);
    flags.count = f; poles.count = f;
    for (const m of [men, flags, poles, ...extras]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.receiveShadow = false; m.castShadow = false;
      scene.add(m); armies.push(m);
    }
  };
  army(-1, '#7a2e2e', '#b91c1c'); // Kauravas
  army(1, '#6b5a2e', '#f59e0b'); // Pandavas

  // Dust hanging over the armies, lit by the low sun.
  const hazeTex = softDot(128); texes.push(hazeTex);
  const hazeMat = new THREE.SpriteMaterial({ map: hazeTex, color: '#e7b48a', transparent: true, opacity: 0.22, depthWrite: false, fog: true });
  mats.push(hazeMat);
  for (const side of [-1, 1]) {
    for (let i = 0; i < (high ? 14 : 8); i++) {
      const s = new THREE.Sprite(hazeMat);
      s.position.set(side * (22 + r() * 14), 1.5 + r() * 2, (r() - 0.5) * 120);
      s.scale.set(18 + r() * 14, 5 + r() * 3, 1);
      scene.add(s);
    }
  }

  // --- The chariot ---------------------------------------------------------
  const chariot = new THREE.Group();
  scene.add(chariot);
  const woodTex = S(woodSet(high ? 256 : 128));
  const goldTex = S(goldSet(high ? 256 : 128));
  const wood = M('#ffffff', { map: woodTex.map, normalMap: woodTex.normalMap, roughnessMap: woodTex.roughnessMap, roughness: 1 });
  const gold = M('#ffffff', { map: goldTex.map, normalMap: goldTex.normalMap, roughnessMap: goldTex.roughnessMap, metalness: 1, roughness: 1, envMapIntensity: 1.4 });
  const body = new THREE.Mesh(G(new THREE.BoxGeometry(1.9, 0.9, 2.2)), wood);
  body.position.set(0, 1.25, 0);
  chariot.add(body);
  // Carved front panel: a raised band of gold lotus petals.
  const petalGeo = G(new THREE.SphereGeometry(0.09, 10, 8).scale(1, 1.6, 0.4));
  for (let i = 0; i < 9; i++) {
    const petal = new THREE.Mesh(petalGeo, gold);
    petal.position.set(-0.8 + i * 0.2, 1.3, 1.11);
    chariot.add(petal);
  }
  const rim = new THREE.Mesh(G(new THREE.BoxGeometry(2.0, 0.1, 2.3)), gold);
  rim.position.set(0, 1.72, 0);
  chariot.add(rim);
  const wheelGeo = G(new THREE.TorusGeometry(0.78, 0.08, 10, 36));
  const hubGeo = G(new THREE.CylinderGeometry(0.14, 0.14, 0.25, 12).rotateX(Math.PI / 2));
  const spokeGeo = G(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6));
  for (const x of [-1.05, 1.05]) {
    const w = new THREE.Group();
    w.add(new THREE.Mesh(wheelGeo, gold));
    w.add(new THREE.Mesh(hubGeo, gold));
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Mesh(spokeGeo, wood);
      s.rotation.z = (i / 12) * Math.PI;
      w.add(s);
    }
    w.rotation.y = Math.PI / 2;
    w.position.set(x, 0.8, -0.2);
    chariot.add(w);
  }
  const shaft = new THREE.Mesh(G(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 8)), wood);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, 1.0, 3.2);
  chariot.add(shaft);
  const yoke = new THREE.Mesh(G(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8)), wood);
  yoke.rotation.z = Math.PI / 2;
  yoke.position.set(0, 1.55, 4.3);
  chariot.add(yoke);
  // Banner at the back (saffron, as Arjuna's banner bore Hanuman), silk that moves in the wind.
  const mast = new THREE.Mesh(G(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 8)), gold);
  mast.position.set(0, 3.2, -1.0);
  chariot.add(mast);
  const silk = S(silkSet('#f97316'));
  const banner = new THREE.Mesh(G(new THREE.PlaneGeometry(1.1, 0.7, 12, 2)), M('#ffffff', { map: silk.map, normalMap: silk.normalMap, roughnessMap: silk.roughnessMap, side: THREE.DoubleSide, roughness: 1 }));
  banner.position.set(0.55, 4.4, -1.0);
  chariot.add(banner);
  const bannerPos = (banner.geometry as THREE.PlaneGeometry).attributes.position as THREE.BufferAttribute;
  const bannerBase = Float32Array.from(bannerPos.array as ArrayLike<number>);

  // Four white horses (stand-ins until round 3's models load)
  const white = M('#f4f1ea', { roughness: 0.6 });
  const mane = M('#d6cfc2', { roughness: 0.7 });
  const horseBody = G(new THREE.CapsuleGeometry(0.3, 1.0, 4, 10).rotateX(Math.PI / 2));
  const horseNeck = G(new THREE.CapsuleGeometry(0.16, 0.55, 4, 8));
  const horseHead = G(new THREE.CapsuleGeometry(0.13, 0.4, 4, 8).rotateX(Math.PI / 2));
  const horseLeg = G(new THREE.CylinderGeometry(0.06, 0.05, 0.9, 6));
  const horses: THREE.Group[] = [];
  for (const [x, z] of [[-0.75, 3.4], [0.75, 3.4], [-0.75, 5.2], [0.75, 5.2]]) {
    const h = new THREE.Group();
    const b = new THREE.Mesh(horseBody, white); b.position.y = 1.35; h.add(b);
    const n = new THREE.Mesh(horseNeck, mane); n.position.set(0, 1.85, 0.75); n.rotation.x = 0.6; h.add(n);
    const hd = new THREE.Mesh(horseHead, white); hd.position.set(0, 2.2, 1.05); hd.rotation.x = 0.5; h.add(hd);
    for (const [lx, lz] of [[-0.18, 0.6], [0.18, 0.6], [-0.18, -0.6], [0.18, -0.6]]) {
      const l = new THREE.Mesh(horseLeg, white); l.position.set(lx, 0.6, lz); h.add(l);
    }
    h.position.set(x, 0, z);
    h.name = 'standin-horse';
    chariot.add(h);
    horses.push(h);
  }

  // Figures: dignified stand-ins with no faces, until round 3's models load.
  const figure = (robe: string, skin: string, sash: string) => {
    const g = new THREE.Group();
    const robeSilk = S(silkSet(robe, 64, 3));
    const lower = new THREE.Mesh(G(new THREE.CylinderGeometry(0.26, 0.42, 1.0, 16)), M('#ffffff', { map: robeSilk.map, normalMap: robeSilk.normalMap, roughness: 0.6 }));
    lower.position.y = 0.5;
    const skinMat = M(skin, { roughness: 0.55 });
    const upper = new THREE.Mesh(G(new THREE.CylinderGeometry(0.2, 0.26, 0.6, 16)), skinMat);
    upper.position.y = 1.3;
    const band = new THREE.Mesh(G(new THREE.TorusGeometry(0.24, 0.05, 8, 20)), M(sash, { roughness: 0.5 }));
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.02;
    const head = new THREE.Mesh(G(new THREE.SphereGeometry(0.2, 20, 16)), skinMat);
    head.position.y = 1.8;
    const crown = new THREE.Mesh(G(new THREE.CylinderGeometry(0.13, 0.17, 0.24, 12)), gold);
    crown.position.y = 2.02;
    const armGeo = G(new THREE.CylinderGeometry(0.06, 0.05, 0.6, 8));
    const armL = new THREE.Group();
    const armR = new THREE.Group();
    for (const [arm, x] of [[armL, -0.26], [armR, 0.26]] as const) {
      const a = new THREE.Mesh(armGeo, skinMat);
      a.position.y = -0.28;
      arm.add(a);
      arm.position.set(x, 1.55, 0);
      g.add(arm);
    }
    g.add(lower, upper, band, head, crown);
    return { g, head, armL, armR };
  };
  const krishna = figure('#facc15', '#2f5fb3', '#f59e0b');
  krishna.g.position.set(0, 1.7, 0.6);
  krishna.g.name = 'standin-krishna';
  chariot.add(krishna.g);
  const feather = new THREE.Group();
  const quill = new THREE.Mesh(G(new THREE.ConeGeometry(0.07, 0.42, 10)), M('#0f766e', { roughness: 0.4 }));
  quill.position.y = 0.2;
  const eye = new THREE.Mesh(G(new THREE.SphereGeometry(0.05, 10, 8)), M('#1d4ed8', { emissive: '#1d4ed8', emissiveIntensity: 0.3 }));
  eye.position.set(0, 0.34, 0.02);
  feather.add(quill, eye);
  feather.position.set(0.06, 2.12, -0.05);
  feather.rotation.z = -0.25;
  krishna.g.add(feather);

  const arjuna = figure('#f8fafc', '#c98b5e', '#b91c1c');
  arjuna.g.position.set(0, 1.7, -0.5);
  arjuna.g.rotation.y = Math.PI * 0.08;
  arjuna.g.name = 'standin-arjuna';
  chariot.add(arjuna.g);
  const bow = new THREE.Mesh(G(new THREE.TorusGeometry(0.7, 0.03, 8, 28, Math.PI)), M('#7c4a1e', { roughness: 0.5 }));
  arjuna.g.add(bow);
  shadowy(chariot);

  // Light for whoever speaks, and the radiance of the universal form
  const kLight = new THREE.PointLight('#ffd27a', 0, 6);
  kLight.position.set(0, 2.2, 1.4);
  krishna.g.add(kLight);
  const aLight = new THREE.PointLight('#cfe3ff', 0, 5);
  aLight.position.set(0, 2.2, 0.8);
  arjuna.g.add(aLight);
  // The halo (prabhamandala) behind Krishna's head: a soft disc of light that always faces you,
  // growing slowly into the radiance of the universal form in chapter 11.
  const haloTex = softDot(128); texes.push(haloTex);
  const haloMat = new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color('#ffd27a').multiplyScalar(2.2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  mats.push(haloMat);
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(0, 2.0, -0.12);
  krishna.g.add(halo);

  // Dust motes drifting through the sunlight around the chariot.
  const motesN = high ? 900 : 350;
  const motePos = new Float32Array(motesN * 3);
  const moteSeed = new Float32Array(motesN);
  for (let i = 0; i < motesN; i++) {
    motePos[i * 3] = (r() - 0.5) * 16;
    motePos[i * 3 + 1] = r() * 5;
    motePos[i * 3 + 2] = (r() - 0.5) * 16 + 1;
    moteSeed[i] = r() * 100;
  }
  const moteGeo = G(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const dotTex = softDot(32); texes.push(dotTex);
  const moteMat = new THREE.PointsMaterial({ map: dotTex, color: '#ffdcae', size: 0.05, sizeAttenuation: true, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
  mats.push(moteMat);
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  let speaker: GitaSpeaker = 'D';
  let chapter = 1;
  let verse = 1;
  let cast: Cast | null = null;
  let voice: SpeakingNow = { speaker: null, kind: null, mouth: 0 };
  const viewer = new THREE.Vector3(6, 4, 8);
  const kFace = new FaceDriver(3);
  const aFace = new FaceDriver(7);
  let turn = 0;
  let snortIn = 6;
  // Gandiva for the cast: a recurved bow of dark wood with a gold grip, placed each frame.
  const gandiva = new THREE.Group();
  {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * 2 - 1;
      pts.push(new THREE.Vector3(0, 0.75 * t, -0.05 * (1 - t * t) + 0.025 * t ** 4));
    }
    const limb = new THREE.Mesh(G(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.014, 8)), M('#4b2a14', { roughness: 0.45 }));
    const grip = new THREE.Mesh(G(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 10)), gold);
    grip.position.z = -0.05;
    const str = new THREE.Mesh(G(new THREE.CylinderGeometry(0.0015, 0.0015, 1.5, 4)), M('#e9dfc4', { roughness: 0.6 }));
    str.position.z = 0.025;
    gandiva.add(limb, grip, str);
    gandiva.visible = false;
    shadowy(gandiva);
    chariot.add(gandiva);
  }
  const handPos = new THREE.Vector3();
  const placeBow = () => {
    if (!cast) return;
    const raised = chapter === 18 && verse >= 73;
    const dropped = (chapter === 1 && verse >= 47) || (chapter === 2 && verse <= 10);
    const inHand = raised || (!dropped && (speaker !== 'K' || chapter === 1));
    if (dropped) {
      // Laid down at his feet (1.47: he sank down, casting aside his bow).
      gandiva.position.set(PLACE_ARJUNA.x + 0.3, 1.72, PLACE_ARJUNA.z + 0.35);
      gandiva.rotation.set(Math.PI / 2, 0, 0.5);
    } else if (inHand) {
      const hand = boneOf(cast.arjuna.root, 'hand.L');
      if (hand) {
        hand.getWorldPosition(handPos);
        chariot.worldToLocal(handPos);
        gandiva.position.copy(handPos);
      }
      gandiva.rotation.set(raised ? -0.35 : 0.1, 0, raised ? 0.2 : 0.05);
    } else {
      // Resting against the chariot's side while he listens with folded hands.
      gandiva.position.set(0.9, 2.35, PLACE_ARJUNA.z - 0.1);
      gandiva.rotation.set(0, 0, -0.18);
    }
  };
  // Reins: from Krishna's hands to the front horses' bridles.
  const reinMat = M('#5a3420', { roughness: 0.7 });
  const reinGeo = G(new THREE.CylinderGeometry(0.006, 0.006, 1, 5).translate(0, 0.5, 0));
  const reins = [new THREE.Mesh(reinGeo, reinMat), new THREE.Mesh(reinGeo, reinMat)];
  reins.forEach((r) => { r.visible = false; r.castShadow = true; chariot.add(r); });
  const ra = new THREE.Vector3();
  const rb = new THREE.Vector3();
  const upY = new THREE.Vector3(0, 1, 0);
  const placeReins = () => {
    if (!cast) return;
    const p = posesFor(speaker, chapter, verse);
    const hands = p.krishna === 'reins' ? ['hand.L', 'hand.R'] : p.krishna === 'teach' ? ['hand.L'] : [];
    reins.forEach((r, i) => {
      const hand = hands[i] ? boneOf(cast!.krishna.root, hands[i]) : null;
      const horse = cast!.horses[i]?.head;
      r.visible = !!hand && !!horse && Math.abs(turn - p.krishnaTurn) < 0.3;
      if (!r.visible || !hand || !horse) return;
      hand.getWorldPosition(ra); chariot.worldToLocal(ra);
      horse.getWorldPosition(rb); chariot.worldToLocal(rb);
      rb.z += 0.25; rb.y -= 0.15;
      const len = ra.distanceTo(rb);
      r.position.copy(ra);
      r.scale.set(1, len, 1);
      r.quaternion.setFromUnitVectors(upY, rb.sub(ra).normalize());
    });
  };
  const applyPoses = () => {
    if (!cast) return;
    const p = posesFor(speaker, chapter, verse);
    cast.krishna.setPose(p.krishna);
    cast.arjuna.setPose(p.arjuna);
  };
  let kGlow = 0;
  let aGlow = 0;
  let cosmic = 0;

  const setBow = () => {
    // Bow lies at his feet in sorrow (1.47 to 2.10) and is raised again once his doubts are gone (18.73 on).
    const raised = chapter === 18 && verse >= 73;
    const down = (chapter === 1 && verse >= 47) || (chapter === 2 && verse <= 10);
    if (raised) { bow.position.set(0.45, 1.5, 0.1); bow.rotation.set(0, Math.PI / 2, Math.PI / 2); }
    else if (down) { bow.position.set(0.2, 0.08, 0.5); bow.rotation.set(-Math.PI / 2, 0, 0.4); }
    else { bow.position.set(0.5, 0.8, 0); bow.rotation.set(0, Math.PI / 2, Math.PI / 2 + 0.25); }
    arjuna.head.position.z = down ? 0.08 : 0;
    arjuna.head.position.y = down ? 1.74 : 1.8;
  };
  setBow();

  return {
    scene,
    look: new THREE.Vector3(0, 2.2, 1.2),
    sunDir,
    chariot,
    get cast() { return cast; },
    setVoice(now) { voice = now; },
    setViewer(pos) { viewer.copy(pos); },
    heads(k, a) {
      const kh = cast ? cast.krishna.head : krishna.head;
      const ah = cast ? cast.arjuna.head : arjuna.head;
      if (kh) kh.getWorldPosition(k); else k.set(0, 3.5, 0.6);
      if (ah) ah.getWorldPosition(a); else a.set(0, 3.5, -0.5);
      if (cast) { k.y += 0.1; a.y += 0.1; }
    },
    setCast(c) {
      cast = c;
      halo.removeFromParent(); kLight.removeFromParent();
      (c ? c.krishna.root : krishna.g).add(halo, kLight);
      // Arjuna's light follows whichever Arjuna is showing.
      aLight.removeFromParent();
      (c ? c.arjuna.root : arjuna.g).add(aLight);
      gandiva.visible = !!c;
      applyPoses();
    },
    setMoment(sp, ch, v) {
      speaker = sp; chapter = ch; verse = v;
      setBow();
      applyPoses();
    },
    tick(t, dt, calm) {
      const kTarget = speaker === 'K' ? 1 : 0;
      const aTarget = speaker === 'A' ? 1 : 0;
      const cTarget = chapter === 11 && verse >= 9 && verse <= 50 ? 1 : 0;
      const k = Math.min(1, dt * 2.5);
      kGlow += (kTarget - kGlow) * k;
      aGlow += (aTarget - aGlow) * k;
      cosmic += (cTarget - cosmic) * Math.min(1, dt * 0.8);
      kLight.intensity = 0.4 + kGlow * 2.2 + cosmic * 6;
      aLight.intensity = aGlow * 1.6;
      halo.scale.setScalar(0.9 + kGlow * 0.15 + cosmic * (9 + (calm ? 0 : Math.sin(t * 0.8) * 0.6)));
      haloMat.opacity = 0.12 + kGlow * 0.12 + cosmic * 0.5;
      // Krishna's right hand lifts a little as he teaches
      krishna.armR.rotation.x = -kGlow * (0.9 + (calm ? 0 : Math.sin(t * 1.3) * 0.08));
      krishna.armL.rotation.x = -0.6; // holding the reins
      arjuna.armL.rotation.x = aGlow * -0.5;
      if (cast) {
        // Krishna turns back to Arjuna to teach, and to the horses to drive (slowly, over a second or two).
        const want = posesFor(speaker, chapter, verse).krishnaTurn;
        turn += (want - turn) * Math.min(1, dt * (calm ? 6 : 1.6));
        cast.krishna.root.rotation.y = turn;
        cast.krishna.update(dt);
        cast.arjuna.update(dt);
        const sorrow = (chapter === 1 && verse >= 28) || (chapter === 2 && verse <= 10);
        kFace.update(cast.krishna, { mouth: voice.mouth, speaking: voice.speaker === 'K' && speaker === 'K', smile: 0.35, glanceAt: speaker === 'K' ? viewer : null, calm }, dt);
        aFace.update(cast.arjuna, { mouth: voice.mouth, speaking: voice.speaker === 'A' && speaker === 'A', smile: sorrow ? 0 : 0.08, glanceAt: null, calm }, dt);
        placeBow();
        placeReins();
        if (!calm) {
          snortIn -= dt;
          if (snortIn <= 0) {
            // Now and then a horse tosses its head, then settles again.
            const h = cast.horses[Math.floor((t * 7) % cast.horses.length)];
            h.setPose('snort', 0.3);
            setTimeout(() => h.setPose('idle', 0.6), 1300);
            snortIn = 9 + ((t * 13) % 8);
          }
        }
        for (const h of cast.horses) h.update(calm ? 0 : dt);
      }
      if (!calm) {
        windTime.value = t;
        const pos = bannerPos.array as Float32Array;
        for (let i = 0; i < pos.length; i += 3) {
          const x = bannerBase[i];
          pos[i + 2] = bannerBase[i + 2] + Math.sin(t * 3 + x * 5) * 0.08 * (x + 0.55);
        }
        bannerPos.needsUpdate = true;
        horses.forEach((h, i) => { h.position.y = Math.sin(t * 1.5 + i) * 0.015; });
        const p = moteGeo.attributes.position as THREE.BufferAttribute;
        const a = p.array as Float32Array;
        for (let i = 0; i < motesN; i++) {
          const s = moteSeed[i];
          a[i * 3] += Math.sin(t * 0.3 + s) * dt * 0.08 + dt * 0.05;
          a[i * 3 + 1] += Math.cos(t * 0.25 + s) * dt * 0.05;
          if (a[i * 3] > 8) a[i * 3] = -8;
          if (a[i * 3 + 1] > 5) a[i * 3 + 1] = 0; else if (a[i * 3 + 1] < 0) a[i * 3 + 1] = 5;
        }
        p.needsUpdate = true;
      }
    },
    dispose() {
      cast?.dispose();
      cast = null;
      for (const d of disposers) d();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const x of texes) x.dispose();
      for (const s of sets) s.dispose();
      for (const a of armies) a.dispose();
    },
  };
}
