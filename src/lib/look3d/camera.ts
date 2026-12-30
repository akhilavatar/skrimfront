/**
 * The shared look kit, part 6: camera feel. A small shake on bumps and
 * pushes that dies away, and a wider view at speed. Both switch off when the
 * phone asks for less motion. Only the picture moves; no rule depends on it.
 */
import * as THREE from 'three';
import { reducedMotion } from './base';

export class CameraFeel {
  private amp = 0;
  private t = 0;
  private fovNow: number;
  private readonly calm: boolean;
  constructor(private baseFov: number) { this.fovNow = baseFov; this.calm = reducedMotion(); }
  /** A shake of `strength` (0.05 small … 0.4 big). */
  shake(strength: number) { if (!this.calm) this.amp = Math.max(this.amp, strength); }
  /**
   * Applies shake and speed widening after the game has placed the camera.
   * `speed01` is 0 (still) … 1 (top speed); `widen` is the most extra degrees.
   */
  apply(cam: THREE.PerspectiveCamera, dt: number, speed01 = 0, widen = 8) {
    this.t += dt;
    if (this.amp > 0.001) {
      cam.position.x += Math.sin(this.t * 53) * this.amp * 0.3;
      cam.position.y += Math.sin(this.t * 71 + 1) * this.amp * 0.3;
      this.amp *= Math.max(0, 1 - dt * 6);
    }
    const want = this.baseFov + (this.calm ? 0 : Math.max(0, Math.min(1, speed01)) * widen);
    this.fovNow += (want - this.fovNow) * Math.min(1, dt * 3);
    if (Math.abs(cam.fov - this.fovNow) > 0.01) { cam.fov = this.fovNow; cam.updateProjectionMatrix(); }
  }
}
