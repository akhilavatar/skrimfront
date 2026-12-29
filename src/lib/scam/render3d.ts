/**
 * UPI Scam Buster — the 3D picture for good phones (round 6, 3D and 3D best).
 *
 * The same room as the painted picture (round 5), built in three.js:
 * - a wooden desk with a painted normal map and roughness map (the grain catches
 *   the light, the varnish shines in places), a plaster wall with soft bumps;
 * - the window as the key light: warm, from the side, with soft shadows (3D best);
 * - light beams from the window with dust floating in them (volumetric look);
 * - the phone: a rounded body with a clear coat, a glass front that reflects the
 *   room, and the screen drawn by the same 2D code as the other pictures, glowing;
 * - the hand: soft skin that lets warm light through at the thin edges
 *   (the subsurface look, made with three.js's sheen);
 * - soft dark patches under everything that stands on the desk (ambient occlusion);
 * - the phone's reflection in the varnished desk: an exact mirror copy on 3D best,
 *   a faint streak on 3D;
 * - glow (bloom) around the window, lamp, diya and bright screen;
 * - depth of field on 3D best: the room behind goes soft, the phone stays sharp;
 * - the filmic colours (ACES) at the end.
 *
 * Effects are switched off one by one when the phone is slow (picture.ts).
 * Only three.js and its own helpers are used, so no new package is needed.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { paintSurface } from '../awaaz/hqTextures';
import { reducedMotion } from '../threeD';
import { drawScreen, type PhoneView } from './draw';
import { roomFor, type Prop } from './scene2d';
import type { World } from './theme';
import { cameraDistance, scamEffectsFor, scamNextLighter, screenTexture, type ScamEffects } from './picture';

export type Fly = 'scam' | 'safe' | 'check' | null;
export interface Pose {
  /** How far the player drags the phone, in CSS pixels. */
  x: number; y: number;
  /** After a right answer the phone flies off the way it was swiped. */
  fly: Fly;
  /** After a wrong answer the phone shakes. */
  shake: boolean;
}

export interface ScamScene3D {
  /** A new message (or the same one with clues marked) on the phone's screen. */
  setView(v: PhoneView, theme: World, big: boolean): void;
  setPose(p: Pose): void;
  resize(w: number, h: number): void;
  frame(dt: number): void;
  /** Switches off the heaviest effect still on; its name, or null when nothing is left. */
  lighter(): string | null;
  stats(): { calls: number; triangles: number; picture: 'medium' | 'high'; effects: string[] };
  dispose(): void;
}

/** The phone's size in metres-ish units, and where it is held. */
const PHONE = { w: 0.72, h: 1.4, d: 0.075 };
// held a little above the desk, so its reflection shows in the varnish; the camera looks down a little
const HOLD = new THREE.Vector3(0, 1.0, 0);
const FOV = 32;
// only things brighter than white glow (the window, lamp, diya), so the words on the screen stay crisp
const BLOOM = { high: { strength: 0.5, radius: 0.4, threshold: 1.2 }, medium: { strength: 0.38, radius: 0.35, threshold: 1.2 } };
const DOF = { aperture: 0.0022, maxblur: 0.007 };
const SKIN = '#c98b62';

type Tracker = <T extends { dispose(): void }>(x: T) => T;

/** A soft round spot (white in the middle, clear at the edge) for dust, glows and dark patches. */
function spotTex(track: Tracker, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return track(new THREE.CanvasTexture(c));
}

/** A beam of light: bright at the top, fading down and at both sides. */
function beamTex(track: Tracker) {
  const c = document.createElement('canvas'); c.width = 32; c.height = 128;
  const g = c.getContext('2d')!;
  const img = g.createImageData(32, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 32; x++) {
    const side = Math.sin((x / 31) * Math.PI);
    const a = Math.pow(side, 1.6) * (1 - y / 127) * 255;
    img.data.set([255, 255, 255, a], (y * 32 + x) * 4);
  }
  g.putImageData(img, 0, 0);
  return track(new THREE.CanvasTexture(c));
}

export function create3D(canvas: HTMLCanvasElement, opts: { quality: 'medium' | 'high'; world: number; deskProp?: Prop; still?: boolean }): ScamScene3D {
  const q = opts.quality, hq = q === 'high';
  const still = reducedMotion() || !!opts.still;
  const room = roomFor(opts.world);
  let fx: ScamEffects = scamEffectsFor(q);
  const owned: { dispose(): void }[] = [];
  const track: Tracker = (x) => { owned.push(x); return x; };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let broken = false;
  renderer.debug.onShaderError = () => { broken = true; };
  renderer.info.autoReset = false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, hq ? 2 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; // filmic: the window rolls off softly, the darks keep their colour
  renderer.toneMappingExposure = 1.05;
  if (fx.shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(room.desk[1]);
  scene.fog = new THREE.Fog(room.wall[1], 4.5, 10);
  const camera = new THREE.PerspectiveCamera(FOV, 9 / 16, 0.1, 40);

  // shiny things (phone glass, clear coat, varnish) reflect a soft room
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(renderer), 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const left = room.window === 'left';
  const side = left ? -1 : 1;

  // ---- wall (plaster with soft bumps) and the window
  const wallTex = paintSurface('mud', opts.world * 31 + 5);
  [wallTex.map, wallTex.normalMap, wallTex.roughnessMap].forEach((t) => { track(t); t.repeat.set(4, 2); });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), track(new THREE.MeshStandardMaterial({
    color: room.wall[0], map: wallTex.map, normalMap: wallTex.normalMap, roughnessMap: wallTex.roughnessMap, roughness: 1, metalness: 0,
  })));
  wall.position.set(0, 3.2, -2.6); wall.receiveShadow = true; scene.add(wall);
  const winX = side * 1.55;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.35), track(new THREE.MeshBasicMaterial({ color: new THREE.Color(room.light).multiplyScalar(2.4), fog: false })));
  glass.position.set(winX, 2.15, -2.58); scene.add(glass);
  const barMat = track(new THREE.MeshStandardMaterial({ color: '#2a2420', roughness: 0.7 }));
  const bar = (w: number, h: number, x: number, y: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), barMat); m.position.set(x, y, -2.56); scene.add(m); };
  bar(0.05, 1.4, winX, 2.15); bar(1.2, 0.05, winX, 2.15); bar(1.25, 0.08, winX, 2.83); bar(1.25, 0.08, winX, 1.47);

  // ---- the desk: varnished wood with grain (normal map) and shine in places (roughness map)
  const wood = paintSurface('wood', opts.world * 17 + 3, hq ? 256 : 128);
  [wood.map, wood.normalMap, wood.roughnessMap].forEach((t) => { track(t); t.repeat.set(2.5, 1.2); });
  const deskMat = track(new THREE.MeshPhysicalMaterial({
    color: room.desk[0], map: wood.map, normalMap: wood.normalMap, roughnessMap: wood.roughnessMap,
    roughness: 0.75, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.25,
  }));
  deskMat.normalScale = new THREE.Vector2(0.6, 0.6);
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.6), deskMat);
  desk.rotation.x = -Math.PI / 2; desk.position.set(0, 0, -0.3); desk.receiveShadow = true; scene.add(desk);

  // ---- soft dark patches where things meet the desk (ambient occlusion)
  const aoTex = spotTex(track, 'rgba(0,0,0,1)', 'rgba(0,0,0,0)');
  const aoMat = (o: number) => track(new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: o, depthWrite: false }));
  const ao = (x: number, z: number, sx: number, sz: number, o: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), aoMat(o));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.003, z); m.scale.set(sx, sz, 1); m.renderOrder = 1; scene.add(m); return m;
  };

  // ---- things on the desk and the wall, the same ones as the painted room
  const glows: THREE.PointLight[] = [];
  const std = (color: string, rough = 0.7, metal = 0) => track(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  const put = (m: THREE.Mesh, x: number, y: number, z: number) => { m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const prop = (p: Prop, x: number, z: number) => {
    switch (p) {
      case 'plant': {
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.28, 20), std('#7c4a2c', 0.8)), x, 0.14, z);
        const leaf = std('#2f6b3a', 0.6);
        for (let i = 0; i < 6; i++) { const m = put(new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), leaf), x + Math.cos(i) * 0.1, 0.42 + (i % 3) * 0.1, z + Math.sin(i) * 0.08); m.scale.set(0.7, 1.6, 0.7); m.rotation.z = (i - 2.5) * 0.3; }
        ao(x, z, 0.6, 0.5, 0.55); break;
      }
      case 'lamp': {
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.04, 20), std('#2b2b2b', 0.4, 0.6)), x, 0.02, z);
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 8), std('#2b2b2b', 0.4, 0.6)), x, 0.42, z);
        const shade = put(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 0.26, 20, 1, true), track(new THREE.MeshStandardMaterial({ color: room.light, emissive: room.light, emissiveIntensity: 1.6, side: THREE.DoubleSide }))), x, 0.88, z);
        shade.castShadow = false;
        const l = new THREE.PointLight('#ffd9a0', 1.2, 3, 2); l.position.set(x, 0.8, z); scene.add(l); glows.push(l);
        ao(x, z, 0.5, 0.5, 0.5); break;
      }
      case 'cup': {
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.2, 20), track(new THREE.MeshPhysicalMaterial({ color: '#ececec', roughness: 0.25, clearcoat: 1 }))), x, 0.1, z);
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.01, 20), std('#8a4b1d', 0.2)), x, 0.19, z);
        ao(x, z, 0.32, 0.32, 0.6); break;
      }
      case 'shelf': {
        put(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.25), std('#4a3324')), x, 1.9, -2.47);
        ['#b45309', '#1d4ed8', '#be123c', '#15803d', '#a16207'].forEach((c, i) => put(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34 - (i % 2) * 0.05, 0.2), std(c, 0.85)), x - 0.36 + i * 0.13, 2.09 - (i % 2) * 0.025, -2.47));
        break;
      }
      case 'jars': {
        const glassMat = track(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, transmission: hq ? 0.8 : 0, opacity: hq ? 1 : 0.35, transparent: !hq, thickness: 0.2 }));
        ['#d97706', '#65a30d', '#dc2626'].forEach((c, i) => {
          put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 20), glassMat), x - 0.24 + i * 0.24, 0.17, z);
          put(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.2, 20), std(c, 0.9)), x - 0.24 + i * 0.24, 0.11, z);
        });
        ao(x, z, 0.9, 0.4, 0.5); break;
      }
      case 'scale': {
        put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.3), std('#9ca3af', 0.35, 0.7)), x, 0.03, z);
        const d = put(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.02), track(new THREE.MeshStandardMaterial({ color: '#111827', emissive: '#22c55e', emissiveIntensity: 0.9 }))), x, 0.12, z - 0.1);
        d.rotation.x = -0.3; ao(x, z, 0.6, 0.45, 0.5); break;
      }
      case 'calendar': {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52), std('#f5f5f4', 0.9)); m.position.set(-side * 1.2, 2.3, -2.585); scene.add(m);
        const r = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.12), std('#dc2626', 0.9)); r.position.set(-side * 1.2, 2.5, -2.58); scene.add(r);
        break;
      }
      case 'boxes': {
        const card = std('#b08455', 0.95);
        put(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.4), card), x, 0.175, z);
        put(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.25, 0.3), std('#c69c6d', 0.95)), x + 0.04, 0.475, z).rotation.y = 0.2;
        ao(x, z, 0.9, 0.7, 0.6); break;
      }
      case 'diya': {
        put(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std('#b45309', 0.6)), x, 0.11, z).rotation.x = Math.PI;
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), track(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb347').multiplyScalar(3) })));
        flame.scale.set(1, 1.8, 1); flame.position.set(x, 0.16, z); scene.add(flame);
        const l = new THREE.PointLight('#ff9a3c', 0.9, 2, 2); l.position.set(x, 0.25, z); scene.add(l); glows.push(l);
        ao(x, z, 0.4, 0.4, 0.5); break;
      }
      case 'fan': {
        // the ceiling fan is out of view in 3D; a cup of chai stands in for it
        prop('cup', x, z); break;
      }
    }
  };
  // across the room from the window first, like the painted room
  room.props.forEach((p, i) => prop(p, -side * [1.6, -1.65, 0.75][i], [-1.6, -1.9, -2.15][i]));
  // the desk item picked with shield points (round 9), at the front, beside the phone
  if (opts.deskProp) prop(opts.deskProp, side * 1.15, 0.2);

  // ---- lights: the window is the key light (warm, from the side, soft shadows on 3D best)
  scene.add(new THREE.HemisphereLight(room.light, room.desk[1], 0.45));
  const key = new THREE.DirectionalLight(room.light, 2.4);
  key.position.set(winX * 2.2, 3.6, -1.2); key.target.position.set(0, 0.8, 0.2); scene.add(key); scene.add(key.target);
  if (fx.shadows) {
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
    const sc = key.shadow.camera; sc.left = -3.5; sc.right = 3.5; sc.top = 3.5; sc.bottom = -3.5; sc.near = 0.5; sc.far = 12;
  }
  // a soft fill from the player's side, so the hand isn't a dark shape
  const fill = new THREE.DirectionalLight('#dfe6ff', 0.55); fill.position.set(-side * 2, 2.2, 4); scene.add(fill);

  // ---- light beams from the window, with dust floating in them (the volumetric look)
  const beams = new THREE.Group();
  const bTex = beamTex(track);
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.55 + i * 0.12, 3.6), track(new THREE.MeshBasicMaterial({ map: bTex, color: room.light, transparent: true, opacity: 0.1 - i * 0.02, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })));
    m.geometry.translate(0, -1.8, 0); // the top edge sits at the window
    m.position.set(winX + (i - 1) * 0.28, 2.6, -2.5);
    m.rotation.set(0.55, 0, -side * (0.62 + i * 0.05));
    beams.add(m);
  }
  const dustN = hq ? 160 : 80;
  const dustPos = new Float32Array(dustN * 3);
  const dr = (() => { let s = 12345; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; })();
  for (let i = 0; i < dustN; i++) { dustPos[i * 3] = winX - side * dr() * 1.6; dustPos[i * 3 + 1] = 0.3 + dr() * 2.4; dustPos[i * 3 + 2] = -2.4 + dr() * 1.8; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, track(new THREE.PointsMaterial({ map: spotTex(track), color: room.light, size: 0.03, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })));
  beams.add(dust);
  scene.add(beams);
  const setBeams = () => { beams.visible = fx.beams; };
  setBeams();

  // ---- the phone, held in a hand
  const held = new THREE.Group();
  const phone = new THREE.Group(); held.add(phone);
  const body = new THREE.Mesh(new RoundedBoxGeometry(PHONE.w, PHONE.h, PHONE.d, 4, 0.06), track(new THREE.MeshPhysicalMaterial({
    color: '#16171c', metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06,
  })));
  body.castShadow = true; phone.add(body);
  const sc = screenTexture(q, window.devicePixelRatio || 1);
  const scrCanvas = document.createElement('canvas');
  scrCanvas.width = Math.round(sc.w * sc.scale); scrCanvas.height = Math.round(sc.h * sc.scale);
  const scrTex = track(new THREE.CanvasTexture(scrCanvas));
  scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = 4;
  const sw = PHONE.w - 0.06, shh = sw * (sc.h / sc.w);
  // the screen glows by itself (emission), so the window light doesn't wash it out
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, shh), track(new THREE.MeshStandardMaterial({
    color: '#000000', emissive: '#ffffff', emissiveMap: scrTex, emissiveIntensity: 1.1, map: scrTex, roughness: 0.2, metalness: 0, transparent: true, alphaTest: 0.4,
  })));
  screen.position.z = PHONE.d / 2 + 0.001; phone.add(screen);
  // the glass over it catches the room in a faint reflection
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(sw, shh), track(new THREE.MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.04, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.06, depthWrite: false,
  })));
  cover.position.z = PHONE.d / 2 + 0.003; phone.add(cover);
  // the screen's own light on the thumb and fingers
  const screenLight = new THREE.PointLight('#bcd8ff', 0.25, 1.4, 2); screenLight.position.set(0, -0.2, 0.35); phone.add(screenLight);

  // the hand: soft skin, warm where light passes through the thin edges (sheen)
  const skin = track(new THREE.MeshPhysicalMaterial({ color: SKIN, roughness: 0.55, metalness: 0, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color('#ff6b4a'), clearcoat: 0.08 }));
  const part = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rx: number, rz: number, s?: [number, number, number]) => {
    const m = new THREE.Mesh(geo, skin); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); if (s) m.scale.set(...s); m.castShadow = true; held.add(m); return m;
  };
  const hw = PHONE.w / 2, hb = -PHONE.h / 2;
  part(new THREE.SphereGeometry(0.3, 24, 16), 0.08, hb + 0.05, -0.12, 0, 0, [1.35, 1, 0.5]); // palm, behind the phone
  part(new THREE.CapsuleGeometry(0.13, 0.7, 6, 16), 0.3, hb - 0.15, 0.45, -1.25, -0.3); // forearm, resting on the desk toward the player
  for (let i = 0; i < 3; i++) part(new THREE.CapsuleGeometry(0.042, 0.13, 4, 12), hw + 0.05, hb + 0.28 + i * 0.13, -0.005, 0, Math.PI / 2 - 0.25, [1, 1, 1.15]); // fingers round the right edge
  part(new THREE.CapsuleGeometry(0.05, 0.2, 4, 12), -hw - 0.01, hb + 0.3, 0.055, 0.2, -0.75); // thumb on the left, in front

  held.position.copy(HOLD);
  scene.add(held);

  // the phone's reflection in the desk: an exact mirror copy (3D best) or a faint streak (3D)
  const mirror = held.clone(true);
  mirror.traverse((o) => { o.castShadow = false; if ((o as THREE.PointLight).isPointLight) (o as THREE.PointLight).intensity = 0; });
  scene.add(mirror);
  const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.6), track(new THREE.MeshBasicMaterial({ map: spotTex(track), color: '#bcd8ff', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })));
  streak.rotation.x = -Math.PI / 2; streak.position.set(0, 0.004, 0.75); scene.add(streak);
  const contact = ao(0.15, 0.25, 1.5, 1.1, 0.32);
  const setReflection = () => {
    const real = fx.reflection === 'real';
    mirror.visible = real; streak.visible = !real;
    deskMat.transparent = real; deskMat.opacity = real ? 0.86 : 1; deskMat.needsUpdate = true;
  };
  setReflection();

  // ---- after-effects: depth of field (3D best), glow, filmic colours
  let composer: EffectComposer | null = null, bloom: UnrealBloomPass | null = null, bokeh: BokehPass | null = null;
  const W = { w: 360, h: 640 };
  const buildPost = () => {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(W.w, W.h);
    composer.addPass(new RenderPass(scene, camera));
    if (fx.dof) { bokeh = new BokehPass(scene, camera, { focus: 3, aperture: DOF.aperture, maxblur: DOF.maxblur }); composer.addPass(bokeh); }
    const b = BLOOM[q];
    bloom = new UnrealBloomPass(new THREE.Vector2(Math.max(1, W.w / 2), Math.max(1, W.h / 2)), b.strength, b.radius, b.threshold);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  };
  buildPost();

  // ---- motion
  const pose: Pose = { x: 0, y: 0, fly: null, shake: false };
  const now = { x: 0, y: 0, rz: 0, t: 0, shakeT: 0, flyT: 0, enterFrom: 0 };
  let pxPerUnit = 300;

  function setView(v: PhoneView, theme: World, big: boolean) {
    const g = scrCanvas.getContext('2d');
    if (!g) return;
    g.setTransform(sc.scale, 0, 0, sc.scale, 0, 0);
    g.clearRect(0, 0, sc.w, sc.h);
    drawScreen(g, { sx: 0, sy: 0, sw: sc.w, sh: sc.h }, v, theme, { big });
    scrTex.needsUpdate = true;
    (body.material as THREE.MeshPhysicalMaterial).color.set(v.caseColor ?? '#16171c');
    const glow = theme.accent;
    screenLight.color.set(glow);
  }

  function setPose(p: Pose) {
    // a new message after a fly-off: the phone comes back in from the side
    if (pose.fly && !p.fly) { now.enterFrom = now.x > 0 ? -2.2 : 2.2; now.x = now.enterFrom; now.y = 0; now.flyT = 0; }
    if (p.shake && !pose.shake) now.shakeT = 0.35;
    Object.assign(pose, p);
  }

  function resize(w: number, h: number) {
    W.w = Math.max(1, w); W.h = Math.max(1, h);
    renderer.setSize(W.w, W.h, false);
    camera.aspect = W.w / W.h;
    const dist = cameraDistance(camera.aspect, FOV, { w: PHONE.w + 0.3, h: PHONE.h + 0.1 });
    camera.position.set(0, HOLD.y + 0.55, dist);
    camera.lookAt(0, HOLD.y - 0.02, 0);
    camera.updateProjectionMatrix();
    pxPerUnit = W.h / (2 * dist * Math.tan((FOV * Math.PI) / 360));
    composer?.setPixelRatio(renderer.getPixelRatio());
    composer?.setSize(W.w, W.h);
    bloom?.setSize(Math.max(1, W.w / 2), Math.max(1, W.h / 2));
  }

  const ease = (a: number, b: number, k: number) => a + (b - a) * k;
  function frame(dt: number) {
    if (broken) throw new Error('shader');
    renderer.info.reset();
    now.t += dt;
    const k = Math.min(1, dt * 12);
    let tx = pose.x / pxPerUnit, ty = -Math.min(0, pose.y) / pxPerUnit, trz = -pose.x / pxPerUnit * 0.35;
    if (pose.fly) {
      now.flyT += dt;
      if (now.flyT > 0.15) { // a short pause for the stamp, then away
        if (pose.fly === 'check') ty = 3.2; else { tx = pose.fly === 'scam' ? -3.2 : 3.2; trz = pose.fly === 'scam' ? 0.5 : -0.5; }
      }
    }
    const kk = pose.fly && now.flyT > 0.15 ? Math.min(1, dt * 7) : k;
    now.x = still ? tx : ease(now.x, tx, kk); now.y = still ? ty : ease(now.y, ty, kk); now.rz = still ? trz : ease(now.rz, trz, kk);
    let shakeX = 0;
    if (now.shakeT > 0) { now.shakeT = Math.max(0, now.shakeT - dt); shakeX = still ? 0 : Math.sin(now.shakeT * 60) * 0.035 * (now.shakeT / 0.35); }
    const sway = still ? 0 : Math.sin(now.t * 0.9) * 0.012;
    held.position.set(HOLD.x + now.x + shakeX, HOLD.y + now.y + sway * 0.6, HOLD.z);
    held.rotation.set(-0.07 + sway * 0.4, sway, now.rz);
    // the mirror copy below the desk (the desk is at height 0)
    mirror.position.set(held.position.x, -held.position.y, held.position.z);
    mirror.rotation.set(-held.rotation.x, held.rotation.y, -held.rotation.z);
    mirror.scale.set(1, -1, 1);
    contact.position.x = 0.15 + now.x; contact.visible = now.y < 0.5;
    streak.position.x = now.x;
    if (beams.visible && !still) {
      for (let i = 0; i < dustN; i++) {
        dustPos[i * 3 + 1] += Math.sin(now.t * 0.7 + i) * 0.0008;
        dustPos[i * 3] += Math.cos(now.t * 0.5 + i * 1.7) * 0.0006;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }
    for (const l of glows) l.intensity = (l.userData.base ??= l.intensity) * (still ? 1 : 0.92 + Math.sin(now.t * 9 + l.position.x * 7) * 0.05);
    if (bokeh) (bokeh.uniforms as Record<string, { value: number }>).focus.value = camera.position.distanceTo(held.position);
    if (composer && (bloom?.enabled || bokeh?.enabled)) composer.render();
    else renderer.render(scene, camera);
  }

  function lighter(): string | null {
    const n = scamNextLighter(fx);
    if (!n) return null;
    fx = n.after;
    switch (n.drop) {
      case 'dof': if (bokeh) bokeh.enabled = false; break;
      case 'beams': setBeams(); break;
      case 'reflection': setReflection(); break;
      case 'shadows': {
        renderer.shadowMap.enabled = false; key.castShadow = false;
        scene.traverse((o) => { const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(mat)) mat.forEach((x) => { x.needsUpdate = true; }); else if (mat) mat.needsUpdate = true; });
        break;
      }
      case 'bloom': if (bloom) bloom.enabled = false; break;
    }
    return n.drop;
  }

  function stats() {
    const on: string[] = [];
    if (fx.dof) on.push('dof');
    if (fx.beams) on.push('beams');
    on.push(fx.reflection === 'real' ? 'mirror' : 'streak');
    if (fx.shadows) on.push('shadows');
    if (fx.bloom) on.push('bloom');
    return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, picture: q, effects: on };
  }

  function dispose() {
    bloom?.dispose(); bokeh?.dispose(); composer?.dispose();
    envRT.dispose();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && o.parent !== mirror && !isInMirror(o)) m.geometry.dispose();
    });
    owned.forEach((x) => x.dispose());
    renderer.dispose();
  }
  const isInMirror = (o: THREE.Object3D) => { let p: THREE.Object3D | null = o; while (p) { if (p === mirror) return true; p = p.parent; } return false; };

  return { setView, setPose, resize, frame, lighter, stats, dispose };
}
