/**
 * Speaking Krishna round 2: the finishing of the picture, like a film.
 *
 * Best phones and laptops: sun rays through the dust (god rays), bloom on
 * only the brightest things (halo, jewels, sun), depth of field for
 * close-ups (round 4 turns it on), a warm dawn grade with a soft vignette
 * and fine grain, AgX filmic tone mapping, and smooth edges.
 * Normal phones: the grade, tone mapping and smooth edges only.
 *
 * Only three.js's own helpers (MIT), no new package.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';

export type PostTier = 'high' | 'medium';

/** Light shafts: each pixel gathers bright light along the line to the sun. */
export const GodRaysShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    sun: { value: new THREE.Vector2(0.5, 0.5) },
    strength: { value: 0.0 },
    threshold: { value: 1.4 },
    density: { value: 0.85 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec2 sun; uniform float strength; uniform float threshold; uniform float density;
    varying vec2 vUv;
    const int N = 36;
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (strength <= 0.001) { gl_FragColor = base; return; }
      vec2 step = (vUv - sun) * density / float(N);
      vec2 uv = vUv;
      float decay = 1.0;
      vec3 acc = vec3(0.0);
      for (int i = 0; i < N; i++) {
        uv -= step;
        vec3 s = texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).rgb;
        float l = min(3.0, max(0.0, dot(s, vec3(0.2126, 0.7152, 0.0722)) - threshold));
        acc += min(s, vec3(4.0)) * l * decay;
        decay *= 0.96;
      }
      gl_FragColor = vec4(base.rgb + acc * strength / float(N), base.a);
    }`,
};

/** Warm dawn grade, soft vignette and fine film grain (before tone mapping). */
export const DawnGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    warmth: { value: new THREE.Vector3(1.06, 1.0, 0.9) },
    lift: { value: new THREE.Vector3(0.012, 0.006, 0.02) },
    saturation: { value: 1.06 },
    vignette: { value: 0.32 },
    grain: { value: 0.018 },
    time: { value: 0 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec3 warmth; uniform vec3 lift; uniform float saturation; uniform float vignette; uniform float grain; uniform float time;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * warmth + lift;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, saturation);
      vec2 d = vUv - 0.5;
      col *= 1.0 - vignette * smoothstep(0.25, 0.85, dot(d, d) * 2.2);
      col += (hash(vUv * 1000.0) - 0.5) * grain * (0.5 + l);
      gl_FragColor = vec4(max(col, 0.0), c.a);
    }`,
};

export interface KuruPost {
  render: (t: number) => void;
  setSize: (w: number, h: number) => void;
  /** Depth of field: focus distance in metres and how much blur (0 = off). */
  setFocus: (distance: number, amount: number) => void;
  /** 0..1, how strong the sun rays are (they fade when the sun is off screen). */
  setRays: (strength: number) => void;
  readonly tier: PostTier;
  dispose: () => void;
}

const sunScreen = new THREE.Vector3();

export function createKuruPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, tier: PostTier, sunDir: THREE.Vector3): KuruPost {
  const size = new THREE.Vector2();
  renderer.getSize(size);
  const w = Math.max(1, size.x);
  const h = Math.max(1, size.y);
  const webgl2 = renderer.capabilities.isWebGL2;
  // Hardware smoothing of edges in the off-screen picture where the phone has it; SMAA otherwise.
  // Light above white (sun, halo) survives until tone mapping where the phone can store it.
  const halfFloat = webgl2 || renderer.extensions.has('EXT_color_buffer_half_float');
  const target = new THREE.WebGLRenderTarget(w * renderer.getPixelRatio(), h * renderer.getPixelRatio(), {
    type: halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    samples: webgl2 ? (tier === 'high' ? 4 : 2) : 0,
  });
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));

  let rays: ShaderPass | null = null;
  let bloom: UnrealBloomPass | null = null;
  let bokeh: BokehPass | null = null;
  if (tier === 'high') {
    rays = new ShaderPass(GodRaysShader);
    composer.addPass(rays);
    bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.32, 0.55, 1.1);
    composer.addPass(bloom);
    bokeh = new BokehPass(scene, camera, { focus: 6, aperture: 0.0, maxblur: 0.006 });
    bokeh.enabled = false;
    composer.addPass(bokeh);
  }
  const grade = new ShaderPass(DawnGradeShader);
  if (tier !== 'high') grade.uniforms.grain.value = 0;
  composer.addPass(grade);
  composer.addPass(new OutputPass());
  let smaa: SMAAPass | null = null;
  if (!webgl2) {
    smaa = new SMAAPass(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
    composer.addPass(smaa);
  }

  let raysWanted = 1;

  return {
    tier,
    render(t) {
      grade.uniforms.time.value = t % 100;
      if (rays) {
        sunScreen.copy(sunDir).multiplyScalar(400).add(camera.position).project(camera);
        const inFront = sunScreen.z < 1;
        const x = sunScreen.x * 0.5 + 0.5;
        const y = sunScreen.y * 0.5 + 0.5;
        rays.uniforms.sun.value.set(x, y);
        // Fade out as the sun leaves the frame, so rays never come from nowhere.
        const edge = Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5));
        const on = inFront ? THREE.MathUtils.clamp(1.4 - edge * 1.6, 0, 1) : 0;
        rays.uniforms.strength.value = 1.15 * on * raysWanted;
      }
      composer.render();
    },
    setSize(nw, nh) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(Math.max(1, nw), Math.max(1, nh));
      bloom?.setSize(Math.max(1, nw / 2), Math.max(1, nh / 2));
      smaa?.setSize(nw * renderer.getPixelRatio(), nh * renderer.getPixelRatio());
    },
    setFocus(distance, amount) {
      if (!bokeh) return;
      bokeh.enabled = amount > 0.001;
      const u = (bokeh as unknown as { uniforms: Record<string, { value: number }> }).uniforms;
      u.focus.value = distance;
      u.aperture.value = amount * 0.00035;
    },
    setRays(s) { raysWanted = THREE.MathUtils.clamp(s, 0, 1); },
    dispose() {
      bloom?.dispose();
      bokeh?.dispose?.();
      smaa?.dispose?.();
      composer.dispose();
      target.dispose();
    },
  };
}
