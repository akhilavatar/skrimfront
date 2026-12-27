/**
 * Awaaz Uchhal high quality picture: soft glow (bloom) around the brightest
 * things, like shells, lamps and sparkles, and the filmic colours at the end.
 *
 * Only loaded when high quality is on (a separate small download), and only
 * three.js's own helpers are used, so no new package is needed.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** How strong the glow is, how far it spreads, and how bright a thing must be to glow. */
export const BLOOM = { strength: 0.55, radius: 0.35, threshold: 0.92 };
/** The glow is worked out at this fraction of the screen size (it is soft anyway, and this saves time). */
export const BLOOM_SCALE = 0.5;

export interface Post { render(): void; setSize(w: number, h: number): void; dispose(): void }

export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, w: number, h: number): Post {
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(Math.max(1, w * BLOOM_SCALE), Math.max(1, h * BLOOM_SCALE)), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  composer.addPass(bloom);
  // the filmic colours and the screen's colour space are applied here, after the glow
  composer.addPass(new OutputPass());
  return {
    render() { composer.render(); },
    setSize(nw: number, nh: number) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(nw, nh);
      bloom.setSize(Math.max(1, nw * BLOOM_SCALE), Math.max(1, nh * BLOOM_SCALE));
    },
    dispose() { bloom.dispose(); composer.dispose(); },
  };
}
