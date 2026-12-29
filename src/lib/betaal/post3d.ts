/**
 * Vikram aur Betaal 3D — the after-effects (three.js's own helpers, no new
 * package), in the same chain as Vanara Veer's post.ts:
 * - the scene itself;
 * - bloom: a soft glow around the brightest things (the moon, the lantern,
 *   fireflies, Betaal's eyes), worked out at half size;
 * - the mood grade: cool blue while Betaal asks, warm gold when you are right,
 *   a sickly green-violet when you are wrong (with a soft dark edge);
 * - depth of field (High only): focused on Betaal, so he stays sharp while
 *   the far hills and the tree go a little soft;
 * - the filmic colours (ACES) and the screen's colour space, at the end.
 * Depth of field and bloom can each be switched off when the phone is slow.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** Glow strength, spread and how bright a thing must be to glow (Medium is softer). */
export const BLOOM = { high: { strength: 0.32, radius: 0.35, threshold: 0.95 }, medium: { strength: 0.24, radius: 0.3, threshold: 0.95 } };
/** The glow is worked out at this fraction of the screen size. */
export const BLOOM_SCALE = 0.5;
/** Depth of field: a small blur away from Betaal. */
export const DOF = { aperture: 0.0016, maxblur: 0.006 };

export type GradeMood = 'walk' | 'right' | 'wrong';
/** The colour grade per mood: colour multiplier, lift in the darks, saturation. */
export const MOOD_GRADE: Record<GradeMood, { tint: [number, number, number]; lift: [number, number, number]; sat: number }> = {
  walk: { tint: [0.9, 0.97, 1.12], lift: [0, 0.004, 0.014], sat: 0.95 },
  right: { tint: [1.16, 1.04, 0.84], lift: [0.012, 0.006, 0], sat: 1.08 },
  wrong: { tint: [0.9, 1.1, 0.96], lift: [0.014, 0, 0.02], sat: 0.85 },
};

/** The small grade pass: colour times tint plus lift, saturation, a soft dark edge. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uLift: { value: new THREE.Vector3(0, 0, 0) },
    uSat: { value: 1 },
    uVig: { value: 0.32 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec3 uTint; uniform vec3 uLift; uniform float uSat; uniform float uVig;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * uTint + uLift;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col *= 1.0 - uVig * smoothstep(0.35, 0.85, distance(vUv, vec2(0.5)));
      gl_FragColor = vec4(max(col, 0.0), c.a);
    }`,
};

export interface Post3D {
  render(): void;
  setSize(w: number, h: number): void;
  /** Where Betaal is (distance from the camera), so depth of field keeps him sharp. */
  setFocus(distance: number): void;
  /** The grade now (render3d eases between moods and passes the blend in). */
  setGrade(tint: [number, number, number], lift: [number, number, number], sat: number): void;
  /** Switches one effect off: depth of field first, then bloom; false when none is left. */
  dropOne(): boolean;
  has(): { dof: boolean; bloom: boolean };
  dispose(): void;
}

export function createPost3D(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, w: number, h: number, level: 'high' | 'medium'): Post3D {
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  const b = BLOOM[level];
  const bloom = new UnrealBloomPass(new THREE.Vector2(Math.max(1, w * BLOOM_SCALE), Math.max(1, h * BLOOM_SCALE)), b.strength, b.radius, b.threshold);
  composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  let bokeh: BokehPass | null = null;
  if (level === 'high') {
    bokeh = new BokehPass(scene, camera, { focus: 9, aperture: DOF.aperture, maxblur: DOF.maxblur });
    composer.addPass(bokeh);
  }
  composer.addPass(new OutputPass());
  const gu = grade.uniforms as Record<string, { value: any }>;
  return {
    render() { composer.render(); },
    setSize(nw, nh) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(nw, nh);
      bloom.setSize(Math.max(1, nw * BLOOM_SCALE), Math.max(1, nh * BLOOM_SCALE));
    },
    setFocus(d) { if (bokeh) (bokeh.uniforms as Record<string, { value: number }>).focus.value = d; },
    setGrade(tint, lift, sat) {
      gu.uTint.value.set(tint[0], tint[1], tint[2]);
      gu.uLift.value.set(lift[0], lift[1], lift[2]);
      gu.uSat.value = sat;
    },
    dropOne() {
      if (bokeh && bokeh.enabled) { bokeh.enabled = false; return true; }
      if (bloom.enabled) { bloom.enabled = false; return true; }
      return false;
    },
    has() { return { dof: !!bokeh && bokeh.enabled, bloom: bloom.enabled }; },
    dispose() { bloom.dispose(); bokeh?.dispose(); grade.dispose?.(); composer.dispose(); },
  };
}
