/**
 * Sanatana Dharma round 4: the Kurukshetra scene for the Bhagavad Gita, built
 * entirely in code (no downloaded models, nothing to license). Dawn over the
 * field, the two armies far off on either side, and between them the chariot
 * with four white horses, Krishna as the charioteer and Arjuna behind him.
 *
 * The figures are simple, dignified shapes with no faces: Krishna in yellow
 * with a blue head, gold crown and a peacock feather; Arjuna in white with a
 * red sash and his bow. Whoever speaks gets a soft light; in chapter 11 a
 * golden radiance rises behind Krishna for the universal form.
 */
import * as THREE from 'three';
import type { GitaSpeaker } from './gita/types';

export interface ChariotScene {
  scene: THREE.Scene;
  /** Point the camera looks at. */
  look: THREE.Vector3;
  /** Set who is speaking and where we are in the Gita. */
  setMoment: (speaker: GitaSpeaker, chapter: number, verse: number) => void;
  /** Move things a little each frame (t in seconds). */
  tick: (t: number, dt: number, calm: boolean) => void;
  dispose: () => void;
}

export function createChariotScene(): ChariotScene {
  const scene = new THREE.Scene();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texes: THREE.Texture[] = [];
  const G = <T extends THREE.BufferGeometry>(g: T) => { geos.push(g); return g; };
  const M = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
    mats.push(m);
    return m;
  };

  // Dawn sky
  const sky = document.createElement('canvas');
  sky.width = 2; sky.height = 256;
  const sctx = sky.getContext('2d');
  if (sctx) {
    const gr = sctx.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#1b1538');
    gr.addColorStop(0.45, '#6b3d6e');
    gr.addColorStop(0.75, '#e58a5a');
    gr.addColorStop(1, '#ffd59a');
    sctx.fillStyle = gr;
    sctx.fillRect(0, 0, 2, 256);
  }
  const skyTex = new THREE.CanvasTexture(sky);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  texes.push(skyTex);
  scene.background = skyTex;
  scene.fog = new THREE.Fog('#d9906a', 30, 90);

  scene.add(new THREE.HemisphereLight('#ffd9b0', '#5a3b22', 0.9));
  const sun = new THREE.DirectionalLight('#ffc48a', 1.6);
  sun.position.set(-20, 12, 30);
  scene.add(sun);

  // The field
  const ground = new THREE.Mesh(G(new THREE.CircleGeometry(120, 48).rotateX(-Math.PI / 2)), M('#8a6a3e', { roughness: 1 }));
  scene.add(ground);

  // The two armies, far off to the left and right
  const soldierGeo = G(new THREE.ConeGeometry(0.35, 1.6, 6));
  const flagGeo = G(new THREE.PlaneGeometry(0.9, 0.6));
  const poleGeo = G(new THREE.CylinderGeometry(0.03, 0.03, 3.2, 5));
  const armies: THREE.InstancedMesh[] = [];
  const dummy = new THREE.Object3D();
  const army = (side: -1 | 1, color: string, flag: string) => {
    const rows = 6;
    const cols = 40;
    const men = new THREE.InstancedMesh(soldierGeo, M(color), rows * cols);
    const flags = new THREE.InstancedMesh(flagGeo, M(flag, { side: THREE.DoubleSide }), rows * 5);
    const poles = new THREE.InstancedMesh(poleGeo, M('#4a3520'), rows * 5);
    let k = 0;
    let f = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        dummy.position.set(side * (18 + r * 2.2 + ((c * 7) % 3) * 0.3), 0.8, (c - cols / 2) * 1.6);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        men.setMatrixAt(k++, dummy.matrix);
        if (c % 8 === 3) {
          dummy.position.set(side * (18 + r * 2.2), 1.6, (c - cols / 2) * 1.6);
          dummy.updateMatrix();
          poles.setMatrixAt(f, dummy.matrix);
          dummy.position.set(side * (18 + r * 2.2) + 0.45 * -side, 2.9, (c - cols / 2) * 1.6);
          dummy.rotation.set(0, Math.PI / 2, 0);
          dummy.updateMatrix();
          flags.setMatrixAt(f, dummy.matrix);
          f++;
        }
      }
    }
    flags.count = f;
    poles.count = f;
    for (const m of [men, flags, poles]) { scene.add(m); armies.push(m); }
  };
  army(-1, '#7a2e2e', '#b91c1c');
  army(1, '#6b5a2e', '#f59e0b');

  // The chariot
  const chariot = new THREE.Group();
  scene.add(chariot);
  const wood = M('#8b4a1f');
  const gold = M('#e0b44c', { metalness: 0.6, roughness: 0.35 });
  const body = new THREE.Mesh(G(new THREE.BoxGeometry(1.9, 0.9, 2.2)), wood);
  body.position.set(0, 1.25, 0);
  chariot.add(body);
  const rim = new THREE.Mesh(G(new THREE.BoxGeometry(2.0, 0.1, 2.3)), gold);
  rim.position.set(0, 1.72, 0);
  chariot.add(rim);
  const wheelGeo = G(new THREE.TorusGeometry(0.78, 0.08, 8, 28));
  const spokeGeo = G(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5));
  const wheels: THREE.Group[] = [];
  for (const x of [-1.05, 1.05]) {
    const w = new THREE.Group();
    w.add(new THREE.Mesh(wheelGeo, gold));
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(spokeGeo, wood);
      s.rotation.z = (i / 8) * Math.PI;
      w.add(s);
    }
    w.rotation.y = Math.PI / 2;
    w.position.set(x, 0.8, -0.2);
    chariot.add(w);
    wheels.push(w);
  }
  const shaft = new THREE.Mesh(G(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 6)), wood);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, 1.0, 3.2);
  chariot.add(shaft);
  // Banner at the back (saffron, as Arjuna's banner bore Hanuman)
  const mast = new THREE.Mesh(G(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 6)), gold);
  mast.position.set(0, 3.2, -1.0);
  chariot.add(mast);
  const banner = new THREE.Mesh(G(new THREE.PlaneGeometry(1.1, 0.7, 8, 1)), M('#f97316', { side: THREE.DoubleSide }));
  banner.position.set(0.55, 4.4, -1.0);
  chariot.add(banner);
  const bannerPos = (banner.geometry as THREE.PlaneGeometry).attributes.position as THREE.BufferAttribute;
  const bannerBase = Float32Array.from(bannerPos.array as ArrayLike<number>);

  // Four white horses
  const white = M('#f4f1ea');
  const mane = M('#d6cfc2');
  const horseBody = G(new THREE.BoxGeometry(0.55, 0.6, 1.6));
  const horseNeck = G(new THREE.BoxGeometry(0.3, 0.8, 0.35));
  const horseHead = G(new THREE.BoxGeometry(0.28, 0.3, 0.6));
  const horseLeg = G(new THREE.CylinderGeometry(0.06, 0.05, 0.9, 5));
  const horses: THREE.Group[] = [];
  for (const [x, z] of [[-0.75, 3.4], [0.75, 3.4], [-0.75, 5.2], [0.75, 5.2]]) {
    const h = new THREE.Group();
    const b = new THREE.Mesh(horseBody, white); b.position.y = 1.35; h.add(b);
    const n = new THREE.Mesh(horseNeck, mane); n.position.set(0, 1.85, 0.75); n.rotation.x = -0.5; h.add(n);
    const hd = new THREE.Mesh(horseHead, white); hd.position.set(0, 2.2, 1.05); h.add(hd);
    for (const [lx, lz] of [[-0.18, 0.6], [0.18, 0.6], [-0.18, -0.6], [0.18, -0.6]]) {
      const l = new THREE.Mesh(horseLeg, white); l.position.set(lx, 0.6, lz); h.add(l);
    }
    h.position.set(x, 0, z);
    chariot.add(h);
    horses.push(h);
  }

  // Figures: dignified shapes, no faces
  const figure = (robe: string, skin: string, sash: string) => {
    const g = new THREE.Group();
    const lower = new THREE.Mesh(G(new THREE.CylinderGeometry(0.26, 0.42, 1.0, 12)), M(robe));
    lower.position.y = 0.5;
    const upper = new THREE.Mesh(G(new THREE.CylinderGeometry(0.2, 0.26, 0.6, 12)), M(skin));
    upper.position.y = 1.3;
    const band = new THREE.Mesh(G(new THREE.TorusGeometry(0.24, 0.05, 6, 16)), M(sash));
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.02;
    const head = new THREE.Mesh(G(new THREE.SphereGeometry(0.2, 16, 12)), M(skin));
    head.position.y = 1.8;
    const crown = new THREE.Mesh(G(new THREE.CylinderGeometry(0.13, 0.17, 0.24, 10)), gold);
    crown.position.y = 2.02;
    const armGeo = G(new THREE.CylinderGeometry(0.06, 0.05, 0.6, 6));
    const armL = new THREE.Group();
    const armR = new THREE.Group();
    for (const [arm, x] of [[armL, -0.26], [armR, 0.26]] as const) {
      const a = new THREE.Mesh(armGeo, M(skin));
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
  chariot.add(krishna.g);
  const feather = new THREE.Group();
  const quill = new THREE.Mesh(G(new THREE.ConeGeometry(0.07, 0.42, 8)), M('#0f766e'));
  quill.position.y = 0.2;
  const eye = new THREE.Mesh(G(new THREE.SphereGeometry(0.05, 8, 6)), M('#1d4ed8', { emissive: '#1d4ed8', emissiveIntensity: 0.3 }));
  eye.position.set(0, 0.34, 0.02);
  feather.add(quill, eye);
  feather.position.set(0.06, 2.12, -0.05);
  feather.rotation.z = -0.25;
  krishna.g.add(feather);

  const arjuna = figure('#f8fafc', '#c98b5e', '#b91c1c');
  arjuna.g.position.set(0, 1.7, -0.5);
  arjuna.g.rotation.y = Math.PI * 0.08;
  chariot.add(arjuna.g);
  const bow = new THREE.Mesh(G(new THREE.TorusGeometry(0.7, 0.03, 6, 24, Math.PI)), M('#7c4a1e'));
  arjuna.g.add(bow);

  // Light for whoever speaks, and the radiance of the universal form
  const kLight = new THREE.PointLight('#ffd27a', 0, 6);
  kLight.position.set(0, 2.2, 1.4);
  krishna.g.add(kLight);
  const aLight = new THREE.PointLight('#cfe3ff', 0, 5);
  aLight.position.set(0, 2.2, 0.8);
  arjuna.g.add(aLight);
  const haloMat = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  mats.push(haloMat);
  const halo = new THREE.Mesh(G(new THREE.SphereGeometry(1, 24, 16)), haloMat);
  halo.position.set(0, 2.0, -0.2);
  krishna.g.add(halo);

  let speaker: GitaSpeaker = 'D';
  let chapter = 1;
  let verse = 1;
  let kGlow = 0;
  let aGlow = 0;
  let cosmic = 0;

  const setBow = () => {
    // Bow lies at his feet in sorrow (chapters 1 and 2) and is raised again once his doubts are gone (18.73 on).
    const raised = chapter === 18 && verse >= 73;
    const down = chapter <= 2 && !(chapter === 2 && verse > 10);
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
    setMoment(sp, ch, v) {
      speaker = sp; chapter = ch; verse = v;
      setBow();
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
      halo.scale.setScalar(0.6 + cosmic * (5 + (calm ? 0 : Math.sin(t * 0.8) * 0.4)));
      haloMat.opacity = 0.05 + kGlow * 0.08 + cosmic * 0.35;
      // Krishna's right hand lifts a little as he teaches
      krishna.armR.rotation.x = -kGlow * (0.9 + (calm ? 0 : Math.sin(t * 1.3) * 0.08));
      krishna.armL.rotation.x = -0.6; // holding the reins
      arjuna.armL.rotation.x = aGlow * -0.5;
      if (!calm) {
        const pos = bannerPos.array as Float32Array;
        for (let i = 0; i < pos.length; i += 3) {
          const x = bannerBase[i];
          pos[i + 2] = bannerBase[i + 2] + Math.sin(t * 3 + x * 5) * 0.08 * (x + 0.55);
        }
        bannerPos.needsUpdate = true;
        horses.forEach((h, i) => { h.position.y = Math.sin(t * 1.5 + i) * 0.015; });
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const x of texes) x.dispose();
      for (const a of armies) a.dispose();
    },
  };
}
