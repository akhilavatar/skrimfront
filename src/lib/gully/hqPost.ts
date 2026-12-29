/**
 * Gully Cricket Super Over — the after-effects of the High picture (a separate
 * small download, loaded only when High is picked; three.js's own helpers, no
 * new package):
 * - bloom: a soft glow around the brightest things (lamps, bulbs, diyas, the
 *   low sun, lit windows, the six trail), worked out at half size;
 * - depth of field: only on the six camera and the replay, the far lane goes
 *   soft while the ball stays sharp;
 * - the filmic colours and the screen's colour space, applied at the end.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** Glow strength, spread and how bright a thing must be to glow. */
export const BLOOM = { strength: 0.5, radius: 0.4, threshold: 0.9 };
/** The glow is worked out at this fraction of the screen size. */
export const BLOOM_SCALE = 0.5;
/** Depth of field: how quickly things blur away from the focus, and the most blur. */
export const DOF = { aperture: 0.0004, maxblur: 0.006 };

export interface Post {
  render(): void; setSize(w: number, h: number): void; dispose(): void;
  /** Depth of field on (focused this many metres from the camera) or off. */
  focus(distance: number | null): void;
  bloomOff(): void; dofOff(): void;
}

export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, w: number, h: number): Post {
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(Math.max(1, w * BLOOM_SCALE), Math.max(1, h * BLOOM_SCALE)), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  composer.addPass(bloom);
  const bokeh = new BokehPass(scene, camera, { focus: 10, aperture: DOF.aperture, maxblur: DOF.maxblur });
  bokeh.enabled = false;
  composer.addPass(bokeh);
  composer.addPass(new OutputPass());
  let dofAllowed = true;
  return {
    render() { composer.render(); },
    setSize(nw, nh) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(nw, nh);
      bloom.setSize(Math.max(1, nw * BLOOM_SCALE), Math.max(1, nh * BLOOM_SCALE));
    },
    focus(d) {
      bokeh.enabled = dofAllowed && d !== null;
      if (d !== null) (bokeh.uniforms as Record<string, { value: number }>).focus.value = d;
    },
    bloomOff() { bloom.enabled = false; },
    dofOff() { dofAllowed = false; bokeh.enabled = false; },
    dispose() { bloom.dispose(); bokeh.dispose(); composer.dispose(); },
  };
}
