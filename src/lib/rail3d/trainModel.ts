/**
 * Skrim Rail live-map round 3 — our own 3D train, built in code: an engine
 * with a pointed nose and matching coaches in SkrimChat's colours (pearl
 * white, an indigo window band, a violet sash and a cyan light line). It isn't a model of any real
 * train, and nothing is downloaded.
 *
 * Every piece points along -z (north), stands on the rails at y = 0 and is
 * centred on its own middle, so it can be placed by position and heading.
 */
import * as THREE from 'three';

export const CAR_M = 24;
const HALF_W = 1.6;
const FLOOR = 1.05;
const TOP = 4.15;

export interface TrainLook { sash: string; line: string }
export const TRAIN_LOOKS: Record<string, TrainLook> = {
  Superfast: { sash: '#FF3D85', line: '#FFD1E3' },
  Express: { sash: '#7A3BFF', line: '#00F0FF' },
  Night: { sash: '#3A2BC9', line: '#B98CFF' },
  Passenger: { sash: '#0E9F6E', line: '#B6FFDD' },
};

/** Half the outline of the body, from the floor up to the roof's middle. */
const OUTLINE: Array<[number, number]> = [[0.86, 0], [0.98, 0.1], [1, 0.32], [1, 0.62], [0.95, 0.8], [0.78, 0.93], [0.45, 0.99], [0, 1]];

/** A body lofted through rings along z; each ring can be narrowed, lowered and lifted (for the nose). */
function loft(rings: Array<{ z: number; w: number; top: number; floor?: number }>): THREE.BufferGeometry {
  const side = OUTLINE.map(([x, y]) => [x, y] as [number, number]);
  const outline = [...side, ...side.slice(0, -1).reverse().map(([x, y]) => [-x, y] as [number, number])];
  const pos: number[] = [];
  const idx: number[] = [];
  const n = outline.length;
  for (const r of rings) {
    const f = r.floor ?? FLOOR;
    for (const [x, y] of outline) pos.push(x * HALF_W * r.w, f + (r.top - f) * y, r.z);
  }
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < n; k++) {
      const a = i * n + k;
      const b = i * n + ((k + 1) % n);
      idx.push(a, a + n, b, b, a + n, b + n);
    }
  }
  for (const [i, flip] of [[0, false], [rings.length - 1, true]] as Array<[number, boolean]>) {
    for (let k = 1; k + 1 < n; k++) idx.push(i * n, i * n + (flip ? k + 1 : k), i * n + (flip ? k : k + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/** The long side of a coach: window glass, doors, the sash and the light line. `glow` is what shines at night. */
function sideTextures(look: TrainLook, engine: boolean) {
  const W = 1024;
  const H = 128;
  const windows = (g: CanvasRenderingContext2D, fill: string) => {
    g.fillStyle = fill;
    const n = engine ? 0 : 9;
    for (let i = 0; i < n; i++) { const x = 150 + i * 82; g.beginPath(); g.roundRect(x, 26, 62, 40, 9); g.fill(); }
    if (!engine) for (const x of [66, 916]) { g.beginPath(); g.roundRect(x, 24, 20, 40, 6); g.fill(); }
  };
  const face = canvas(W, H, (g) => {
    g.fillStyle = '#DCE1F2';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#14173A';
    g.beginPath(); g.roundRect(engine ? 262 : 130, 18, engine ? 500 : 764, 56, 14); g.fill();
    windows(g, '#3E5C8F');
    // The sash rises to the middle and comes back, so it runs on from car to car and looks the same from both sides.
    g.fillStyle = look.sash;
    g.beginPath(); g.moveTo(0, 94); g.bezierCurveTo(260, 94, 330, 80, W / 2, 80); g.bezierCurveTo(W - 330, 80, W - 260, 94, W, 94);
    g.lineTo(W, 114); g.bezierCurveTo(W - 260, 114, W - 330, 106, W / 2, 106); g.bezierCurveTo(330, 106, 260, 114, 0, 114); g.closePath(); g.fill();
    g.fillStyle = look.line;
    g.fillRect(0, 120, W, 3);
    if (!engine) { g.strokeStyle = 'rgba(20,23,58,.45)'; g.lineWidth = 2; for (const x of [52, 902]) g.strokeRect(x, 14, 48, 100); }
    if (engine) { g.fillStyle = '#FFFFFF'; g.font = '800 38px system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('SKRIM RAIL', W / 2, 47); }
  });
  const glow = canvas(W, H, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    windows(g, '#FFE2AE');
    g.fillStyle = look.line;
    g.fillRect(0, 120, W, 3);
  });
  return { face, glow };
}

export interface TrainModel {
  /** The engine first, then the coaches. Each is placed by the caller. */
  cars: THREE.Group[];
  /** 0 by day to 1 at night: lit windows and headlights. */
  setNight(n: number): void;
  dispose(): void;
}

export function createTrain(kind: string | null, coaches: number): TrainModel {
  const look = TRAIN_LOOKS[kind ?? ''] ?? TRAIN_LOOKS.Express;
  const body = new THREE.MeshStandardMaterial({ color: '#DCE1F2', roughness: 0.45, side: THREE.DoubleSide });
  const roof = new THREE.MeshStandardMaterial({ color: '#8E97AE', roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: '#15161C', roughness: 0.8 });
  const steel = new THREE.MeshStandardMaterial({ color: '#7C8494', roughness: 0.5, metalness: 0.2 });
  const glass = new THREE.MeshStandardMaterial({ color: '#14204A', roughness: 0.15 });
  const sash = new THREE.MeshStandardMaterial({ color: look.sash, roughness: 0.4 });
  const lamp = new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FFF3D0', emissiveIntensity: 0.6 });
  const tail = new THREE.MeshStandardMaterial({ color: '#7A0F1C', emissive: '#FF2038', emissiveIntensity: 0.7 });
  const tex = { coach: sideTextures(look, false), engine: sideTextures(look, true) };
  const side = (t: { face: THREE.Texture; glow: THREE.Texture }) => new THREE.MeshStandardMaterial({ map: t.face, emissiveMap: t.glow, emissive: '#FFFFFF', emissiveIntensity: 0, roughness: 0.4 });
  const coachSide = side(tex.coach);
  const engineSide = side(tex.engine);

  const L = CAR_M - 0.8;
  const coachBody = loft([{ z: -L / 2, w: 0.97, top: TOP - 0.05 }, { z: -L / 2 + 0.25, w: 1, top: TOP }, { z: L / 2 - 0.25, w: 1, top: TOP }, { z: L / 2, w: 0.97, top: TOP - 0.05 }]);
  const engineBody = loft([
    { z: -L / 2, w: 0.3, top: 1.75, floor: 0.95 }, { z: -L / 2 + 0.5, w: 0.58, top: 2.2, floor: 0.75 }, { z: -L / 2 + 1.6, w: 0.8, top: 2.85, floor: 0.7 },
    { z: -L / 2 + 3.2, w: 0.94, top: 3.55, floor: 0.75 }, { z: -L / 2 + 5, w: 1, top: 4.02, floor: 0.85 }, { z: -L / 2 + 6.6, w: 1, top: TOP }, { z: L / 2 - 0.25, w: 1, top: TOP }, { z: L / 2, w: 0.97, top: TOP - 0.05 },
  ]);
  const panel = (len: number) => new THREE.PlaneGeometry(len, 2.25);
  const coachPanel = panel(L - 0.5);
  const enginePanel = panel(L - 7.2);
  const roofUnit = new THREE.BoxGeometry(1.7, 0.28, 3.4);
  const under = new THREE.BoxGeometry(2.3, 0.55, 8);
  const frame = new THREE.BoxGeometry(2.4, 0.5, 3.2);
  const wheel = new THREE.CylinderGeometry(0.46, 0.46, 1.9, 14).rotateZ(Math.PI / 2);
  const joint = new THREE.BoxGeometry(2.2, 2.6, 0.9);
  const geos: THREE.BufferGeometry[] = [coachBody, engineBody, coachPanel, enginePanel, roofUnit, under, frame, wheel, joint];
  const own = <G extends THREE.BufferGeometry>(g: G) => { geos.push(g); return g; };
  const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); to.add(o); return o; };

  const chassis = (car: THREE.Group) => {
    put(car, under, dark, 0, 0.82, 0);
    for (const z of [-7.8, 7.8]) {
      put(car, frame, dark, 0, 0.68, z);
      for (const dz of [-1.25, 1.25]) put(car, wheel, steel, 0, 0.46, z + dz);
    }
  };
  const sides = (car: THREE.Group, g: THREE.BufferGeometry, m: THREE.Material, z: number) => {
    // The picture's left end is the front on both sides, so the right side is mirrored.
    const l = put(car, g, m, -HALF_W - 0.012, 2.12, z);
    l.rotation.y = -Math.PI / 2;
    const r = put(car, g, m, HALF_W + 0.012, 2.12, z);
    r.rotation.y = Math.PI / 2;
  };

  const cars: THREE.Group[] = [];
  const engine = new THREE.Group();
  put(engine, engineBody, body);
  sides(engine, enginePanel, engineSide, 3.4);
  // The windscreen: the nose's own shape again, a little proud of it.
  put(engine, own(loft([{ z: -L / 2 + 1.9, w: 0.7, top: 3.02, floor: 2.66 }, { z: -L / 2 + 3.2, w: 0.86, top: 3.62, floor: 2.72 }, { z: -L / 2 + 4.7, w: 0.93, top: 4.03, floor: 2.95 }])), glass);
  put(engine, own(new THREE.TorusGeometry(1.15, 0.07, 8, 28, Math.PI)), sash, 0, 1.55, -L / 2 + 1.5).rotation.x = -0.95;
  for (const x of [-0.62, 0.62]) put(engine, own(new THREE.SphereGeometry(0.17, 14, 10)), lamp, x, 1.72, -L / 2 + 0.82);
  put(engine, roofUnit, roof, 0, TOP + 0.02, 2);
  // the arm that reaches the wire
  const arm = own(new THREE.BoxGeometry(0.08, 0.08, 1.9));
  put(engine, arm, steel, 0, TOP + 0.55, 6).rotation.x = 0.55;
  put(engine, arm, steel, 0, TOP + 1.42, 6.05).rotation.x = -0.5;
  put(engine, own(new THREE.BoxGeometry(1.7, 0.06, 0.18)), steel, 0, TOP + 1.88, 5.2);
  put(engine, joint, dark, 0, 2.4, L / 2 + 0.3);
  chassis(engine);
  cars.push(engine);
  for (let i = 0; i < coaches; i++) {
    const car = new THREE.Group();
    put(car, coachBody, body);
    sides(car, coachPanel, coachSide, 0);
    for (const z of [-7, 0, 7]) put(car, roofUnit, roof, 0, TOP + 0.02, z);
    chassis(car);
    if (i + 1 < coaches) put(car, joint, dark, 0, 2.4, L / 2 + 0.3);
    else for (const x of [-1, 1]) put(car, own(new THREE.BoxGeometry(0.3, 0.3, 0.1)), tail, x, 1.9, L / 2 + 0.04);
    cars.push(car);
  }

  const mats = [body, roof, dark, steel, glass, sash, lamp, tail, coachSide, engineSide];
  return {
    cars,
    setNight(n) {
      coachSide.emissiveIntensity = 0.95 * n;
      engineSide.emissiveIntensity = 0.7 * n;
      lamp.emissiveIntensity = 0.6 + 3 * n;
      tail.emissiveIntensity = 0.7 + 1.6 * n;
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      for (const t of [tex.coach.face, tex.coach.glow, tex.engine.face, tex.engine.glow]) t.dispose();
    },
  };
}
