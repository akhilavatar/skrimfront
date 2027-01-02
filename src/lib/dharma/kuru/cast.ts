/**
 * Speaking Krishna round 3: Krishna, Arjuna and the four horses, made in
 * Blender by our own script (tools/gita-models/build_cast.py, all original,
 * see public/dharma/models/CREDITS.md) and loaded as one small file.
 *
 * The file has shapes, bones, poses and face shapes but no pictures: this
 * module paints every material with the app's own textures (silk, gold) and
 * a skin shader that lets light soften into the skin like real skin does
 * (a fake of subsurface scattering, which three.js doesn't have).
 *
 * It places them on the chariot in place of the stand-in figures and moves
 * them: poses blend from one to the next (Krishna holding the reins, then
 * turning to Arjuna to teach; Arjuna ready, in sorrow, listening with
 * folded hands, raising his bow), the horses breathe, swish their tails and
 * flick their ears. Round 4 adds lips, blinking and gaze on top.
 */
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { goldSet, silkSet, type PbrSet } from './textures';

export type KrishnaPose = 'reins' | 'teach' | 'abhaya' | 'point' | 'rest';
export type ArjunaPose = 'ready' | 'sorrow' | 'folded' | 'raise' | 'listen';

export interface Figure {
  root: THREE.Object3D;
  /** Every mesh that has face shapes (aa, oo, ee, mm, smile, blink). */
  faces: THREE.Mesh[];
  head: THREE.Bone | null;
  setPose: (name: string, fade?: number) => void;
  /** Sets a face shape on every part (0..1). */
  setFace: (shape: string, value: number) => void;
  update: (dt: number) => void;
}

export interface Cast {
  krishna: Figure;
  arjuna: Figure;
  horses: Figure[];
  dispose: () => void;
}

/**
 * Skin that glows softly where light wraps round it (ears, nose, fingers),
 * with a warm tint in the wrapped part. Works on any MeshStandardMaterial.
 */
export function softSkin(m: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial, tint: THREE.ColorRepresentation, wrap = 0.45): typeof m {
  const tintColor = new THREE.Color(tint);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWrap = { value: wrap };
    sh.uniforms.uTint = { value: tintColor };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWrap;\nuniform vec3 uTint;')
      .replace(
        'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;',
        `vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
        #if NUM_DIR_LIGHTS > 0
        {
          // Light that reaches just past the edge of the lit side, tinted warm (blood under the skin).
          vec3 sss = vec3(0.0);
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
            float nl = dot(normal, directionalLights[i].direction);
            float w = max(0.0, (nl + uWrap) / (1.0 + uWrap)) - max(0.0, nl);
            sss += directionalLights[i].color * w;
          }
          outgoingLight += sss * diffuseColor.rgb * uTint * 0.6;
        }
        #endif`,
      );
  };
  m.customProgramCacheKey = () => `softSkin-${wrap}`;
  return m;
}

/**
 * A bone by its name in the Blender file. three.js drops dots (hand.L becomes handL) and gives
 * repeated names a number (Arjuna's handL_1), so this matches either.
 */
export function boneOf(root: THREE.Object3D, name: string): THREE.Object3D | null {
  const want = name.replace(/\./g, '');
  let hit: THREE.Object3D | null = null;
  root.traverse((o) => { if (!hit && (o as THREE.Bone).isBone && (o.name === want || new RegExp(`^${want}_\\d+$`).test(o.name))) hit = o; });
  return hit;
}

const hexOf = (m: THREE.Material) => ((m as THREE.MeshStandardMaterial).color ? `#${(m as THREE.MeshStandardMaterial).color.getHexString()}` : '#ffffff');

/** The app's material for each named material in the file. */
function painter(high: boolean) {
  const sets: PbrSet[] = [];
  const made = new Map<string, THREE.Material>();
  const silk = (c: string) => { const s = silkSet(c, high ? 128 : 64, 8); sets.push(s); return s; };
  let gold: PbrSet | null = null;
  const paint = (old: THREE.Material): THREE.Material => {
    const name = old.name || '';
    const hit = made.get(name);
    if (hit) return hit;
    const col = new THREE.Color().copy((old as THREE.MeshStandardMaterial).color ?? new THREE.Color('#ffffff'));
    let m: THREE.Material;
    if (name.startsWith('skin_')) {
      const krishna = name === 'skin_krishna';
      const p = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.52, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(krishna ? '#9fb8ff' : '#ffc7a8'), vertexColors: true, clearcoat: 0.08, clearcoatRoughness: 0.6 });
      m = softSkin(p, krishna ? '#8f7bd6' : '#ff6a4a', 0.5);
    } else if (name.startsWith('silk_')) {
      const s = silk(hexOf(old));
      m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, roughness: 0.9, sheen: 0.7, sheenRoughness: 0.35, sheenColor: col.clone().lerp(new THREE.Color('#ffffff'), 0.5), side: THREE.DoubleSide });
    } else if (name === 'gold') {
      gold = gold ?? goldSet(high ? 256 : 128, 3);
      if (!sets.includes(gold)) sets.push(gold);
      m = new THREE.MeshStandardMaterial({ color: '#ffffff', map: gold.map, normalMap: gold.normalMap, roughnessMap: gold.roughnessMap, metalness: 1, roughness: 1, envMapIntensity: 1.5 });
    } else if (name.startsWith('feather')) {
      m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, iridescence: high ? 0.8 : 0, iridescenceIOR: 1.6, sheen: 0.4, sheenColor: new THREE.Color('#7fffd4'), side: THREE.DoubleSide });
    } else if (name === 'jewel_red') {
      m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.08, clearcoat: 1, emissive: col, emissiveIntensity: 0.25 });
    } else if (name === 'pearl') {
      m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.25, sheen: 0.8, sheenColor: new THREE.Color('#ffe8f0'), clearcoat: 0.6 });
    } else if (name === 'iris' || name === 'eye_white') {
      m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
    } else if (name === 'horse_coat') {
      m = softSkin(new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.55, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff') }), '#ffb59a', 0.35);
    } else if (name === 'hair' || name === 'horse_mane') {
      m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.45, sheen: 0.6, sheenRoughness: 0.3, sheenColor: new THREE.Color(name === 'hair' ? '#5a4a40' : '#ffffff') });
    } else if (name.startsWith('flower') || name === 'leaf') {
      m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 });
    } else {
      m = new THREE.MeshStandardMaterial({ color: col, roughness: (old as THREE.MeshStandardMaterial).roughness ?? 0.6, metalness: (old as THREE.MeshStandardMaterial).metalness ?? 0 });
    }
    m.name = name;
    made.set(name, m);
    return m;
  };
  return { paint, dispose: () => { made.forEach((m) => m.dispose()); sets.forEach((s) => s.dispose()); } };
}

function figure(root: THREE.Object3D, clips: THREE.AnimationClip[], prefix: string, start: string, paint: (m: THREE.Material) => THREE.Material, shadows: boolean): Figure {
  const faces: THREE.Mesh[] = [];
  let head: THREE.Bone | null = null;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(paint) : paint(mesh.material);
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      mesh.frustumCulled = false; // skinned: the box doesn't follow the pose
      if (mesh.morphTargetDictionary && 'blink' in mesh.morphTargetDictionary) faces.push(mesh);
    }
  });
  head = boneOf(root, 'head') as THREE.Bone | null;
  // Extra turns of the head (a glance) are added each frame on top of the pose, so the head starts
  // each frame from its resting turn (the pose may not move it at all).
  const headRest = head ? (head as THREE.Bone).quaternion.clone() : null;
  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map<string, THREE.AnimationAction>();
  for (const c of clips) {
    if (!c.name.startsWith(prefix)) continue;
    const a = mixer.clipAction(c);
    a.setLoop(THREE.LoopRepeat, Infinity);
    actions.set(c.name.slice(prefix.length), a);
  }
  let current: THREE.AnimationAction | null = null;
  const setPose = (name: string, fade = 0.9) => {
    const next = actions.get(name);
    if (!next || next === current) return;
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (current) current.fadeOut(fade);
    current = next;
  };
  setPose(start, 0);
  return {
    root,
    faces,
    head,
    setPose,
    setFace(shape, value) {
      for (const m of faces) {
        const i = m.morphTargetDictionary?.[shape];
        if (i !== undefined && m.morphTargetInfluences) m.morphTargetInfluences[i] = value;
      }
    },
    update(dt) { if (head && headRest) (head as THREE.Bone).quaternion.copy(headRest); mixer.update(dt); },
  };
}

/** Where each figure stands in the chariot group (metres, chariot forward is +Z). */
export const PLACES = {
  krishna: new THREE.Vector3(0, 1.7, 0.55),
  arjuna: new THREE.Vector3(0, 1.7, -0.45),
  horses: [new THREE.Vector3(-0.72, 0, 3.55), new THREE.Vector3(0.72, 0, 3.55), new THREE.Vector3(-0.72, 0, 5.35), new THREE.Vector3(0.72, 0, 5.35)],
};

/**
 * Puts a copy of the loaded cast into the chariot group and hides the stand-ins.
 * Needs WebGL 2 (this three.js skins and morphs on the GPU only with WebGL 2).
 */
export function placeCast(gltf: GLTF, chariot: THREE.Group, o: { high: boolean; shadows: boolean }): Cast {
  const { paint, dispose } = painter(o.high);
  // A copy, so the same loaded file can be placed again next time the Gita opens.
  const src = cloneSkinned(gltf.scene);
  const find = (n: string) => src.getObjectByName(n) ?? null;
  const kRoot = find('Krishna_rig');
  const aRoot = find('Arjuna_rig');
  const hRoot = find('Horse_rig');
  if (!kRoot || !aRoot || !hRoot) throw new Error('cast file is missing a figure');
  const take = (n: THREE.Object3D, at: THREE.Vector3) => {
    n.removeFromParent();
    n.position.copy(at);
    n.rotation.set(0, 0, 0);
    chariot.add(n);
    return n;
  };
  const krishna = figure(take(kRoot, PLACES.krishna), gltf.animations, 'krishna_', 'reins', paint, o.shadows);
  const arjuna = figure(take(aRoot, PLACES.arjuna), gltf.animations, 'arjuna_', 'ready', paint, o.shadows);
  const horses: Figure[] = [];
  PLACES.horses.forEach((at, i) => {
    const n = i === 0 ? hRoot : cloneSkinned(hRoot);
    const f = figure(take(n, at), gltf.animations, 'horse_', 'idle', paint, o.shadows);
    // Each horse breathes in its own time.
    f.update(i * 0.9);
    horses.push(f);
  });
  chariot.children.filter((c) => c.name.startsWith('standin-')).forEach((c) => { c.visible = false; });
  return {
    krishna,
    arjuna,
    horses,
    dispose() {
      // Geometry is shared with the loaded file (kept for the next visit), so only the copies go.
      for (const f of [krishna, arjuna, ...horses]) f.root.removeFromParent();
      chariot.children.filter((c) => c.name.startsWith('standin-')).forEach((c) => { c.visible = true; });
      dispose();
    },
  };
}

/** Which pose each figure takes for a verse (speaker and moment in the Gita). */
export function posesFor(speaker: 'D' | 'S' | 'A' | 'K', chapter: number, verse: number): { krishna: KrishnaPose; arjuna: ArjunaPose; krishnaTurn: number } {
  const sorrow = (chapter === 1 && verse >= 28) || (chapter === 2 && verse <= 10);
  const raised = chapter === 18 && verse >= 73;
  let arjuna: ArjunaPose = sorrow ? 'sorrow' : raised ? 'raise' : speaker === 'K' ? (chapter === 11 ? 'folded' : 'listen') : 'ready';
  if (speaker === 'A' && !sorrow && !raised) arjuna = chapter === 11 ? 'folded' : 'ready';
  let krishna: KrishnaPose = 'reins';
  if (speaker === 'K') {
    if (chapter === 11 || (chapter === 18 && verse >= 66)) krishna = 'abhaya';
    else if (chapter === 1 && verse === 25) krishna = 'point';
    else krishna = 'teach';
  } else if (chapter === 1 && verse < 25) krishna = 'reins';
  else krishna = 'rest';
  // Krishna faces the horses while driving, and turns back to Arjuna to teach (radians about Y).
  const krishnaTurn = speaker === 'K' || (chapter >= 2 && speaker === 'A') ? Math.PI * 0.82 : 0;
  return { krishna, arjuna, krishnaTurn };
}
