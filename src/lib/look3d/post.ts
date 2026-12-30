/**
 * The shared look kit, part 5: glow (bloom) for Best phones. Bright things
 * (headlights, signals, glowing signs, ice) get a soft halo, worked out at
 * half size. Only three.js's own helpers, no new package. Normal and Light
 * draw straight to the screen (bright things are simply bright there).
 * Depth of field is only for photo moments (see camera.ts photo mode), never
 * while playing.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { Tier } from './base';

export interface Glow { render(): void; setSize(w: number, h: number): void; dispose(): void; off(): void }

/** Glow for Best, or null (draw with renderer.render as usual). */
export function createGlow(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, tier: Tier, o: { strength?: number; radius?: number; threshold?: number } = {}): Glow | null {
  if (tier !== 'high') return null;
  const size = new THREE.Vector2(); renderer.getSize(size);
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(Math.max(1, size.x), Math.max(1, size.y));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(Math.max(1, size.x / 2), Math.max(1, size.y / 2)), o.strength ?? 0.45, o.radius ?? 0.4, o.threshold ?? 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let on = true;
  return {
    render() { if (on) composer.render(); else renderer.render(scene, camera); },
    setSize(w, h) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); bloom.setSize(Math.max(1, w / 2), Math.max(1, h / 2)); },
    off() { on = false; },
    dispose() { bloom.dispose(); composer.dispose(); },
  };
}
