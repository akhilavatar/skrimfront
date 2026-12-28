/**
 * Vanara Veer — the after-effects for good phones (a separate small
 * download, loaded only on Medium or High pictures; three.js's own helpers,
 * no new package):
 * - bloom: a soft glow around the brightest things (fruit, the bell, glows,
 *   bracelet powers), worked out at half size;
 * - depth of field (High only): the far background goes a little soft while
 *   Veer's lane stays sharp;
 * - the filmic colours and the screen's colour space, applied at the end.
 * Each can be switched off on its own when the speed check finds the phone slow.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** Glow strength, spread and how bright a thing must be to glow (Medium is softer). */
export const BLOOM = { high: { strength: 0.3, radius: 0.35, threshold: 0.95 }, medium: { strength: 0.2, radius: 0.3, threshold: 0.96 } };
/** The glow is worked out at this fraction of the screen size. */
export const BLOOM_SCALE = 0.5;
/** Depth of field: focus on Veer's lane (camera distance), a small blur for the far background. */
export const DOF = { aperture: 0.00012, maxblur: 0.005 };

export interface Post {
  render(): void; setSize(w: number, h: number): void; dispose(): void;
  /** Switches one effect off (the heaviest still on first); false when none is left. */
  dropOne(): boolean;
  setFocus(distance: number): void;
}

export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, w: number, h: number, level: 'high' | 'medium'): Post {
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  const b = BLOOM[level];
  const bloom = new UnrealBloomPass(new THREE.Vector2(Math.max(1, w * BLOOM_SCALE), Math.max(1, h * BLOOM_SCALE)), b.strength, b.radius, b.threshold);
  composer.addPass(bloom);
  let bokeh: BokehPass | null = null;
  if (level === 'high') {
    bokeh = new BokehPass(scene, camera, { focus: camera.position.z, aperture: DOF.aperture, maxblur: DOF.maxblur });
    composer.addPass(bokeh);
  }
  composer.addPass(new OutputPass());
  return {
    render() { composer.render(); },
    setSize(nw, nh) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(nw, nh);
      bloom.setSize(Math.max(1, nw * BLOOM_SCALE), Math.max(1, nh * BLOOM_SCALE));
    },
    setFocus(d) { if (bokeh) (bokeh.uniforms as Record<string, { value: number }>).focus.value = d; },
    dropOne() {
      if (bokeh && bokeh.enabled) { bokeh.enabled = false; return true; }
      if (bloom.enabled) { bloom.enabled = false; return true; }
      return false;
    },
    dispose() { bloom.dispose(); bokeh?.dispose(); composer.dispose(); },
  };
}
