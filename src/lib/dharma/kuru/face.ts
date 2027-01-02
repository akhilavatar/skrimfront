/**
 * Speaking Krishna round 4: faces that live. Lips follow the voice (subtle,
 * from the rhythm of the syllables; can be switched off), eyes blink now and
 * then, and whoever speaks glances at the listener, Krishna now and then at
 * you. Krishna keeps a calm, small smile.
 */
import * as THREE from 'three';
import type { Figure } from './cast';

export interface FaceState {
  /** 0..1 from the voice (0 when silent or lips are switched off). */
  mouth: number;
  /** Is this figure the one speaking? */
  speaking: boolean;
  /** Resting smile 0..1. */
  smile: number;
  /** World position to glance at now and then (the camera), or null. */
  glanceAt: THREE.Vector3 | null;
  calm: boolean;
}

const tmp = new THREE.Vector3();
const q = new THREE.Quaternion();
const yAxis = new THREE.Vector3(0, 1, 0);
const xAxis = new THREE.Vector3(1, 0, 0);

/** Pure: a smooth mouth value moving towards a target (opens fast, closes a little slower). */
export function followMouth(current: number, target: number, dt: number): number {
  const rate = target > current ? 28 : 16;
  return current + (target - current) * Math.min(1, dt * rate);
}

/** Pure: the next blink gap in seconds (people blink every 2 to 6 seconds). */
export function nextBlinkGap(r: number): number {
  return 2.2 + r * 4;
}

/** Pure: how closed the eyes are t seconds into a blink (0 open, 1 shut), about a fifth of a second. */
export function blinkAmount(t: number): number {
  if (t < 0 || t > 0.22) return 0;
  return t < 0.08 ? t / 0.08 : 1 - (t - 0.08) / 0.14;
}

export class FaceDriver {
  private open = 0;
  private blinkAt: number;
  private blinkT = -1;
  private glance = 0;
  private glanceIn: number;
  private phase = 0;
  private rand: () => number;

  constructor(seed = 1) {
    let a = seed * 9301 + 49297;
    this.rand = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
    this.blinkAt = nextBlinkGap(this.rand());
    this.glanceIn = 6 + this.rand() * 6;
  }

  /** Call after the figure's pose update each frame. */
  update(f: Figure, s: FaceState, dt: number) {
    // Lips: the voice's openness shared out over open (aa), round (oo) and wide (ee) shapes.
    const target = s.speaking ? s.mouth : 0;
    this.open = followMouth(this.open, target, dt);
    this.phase += dt * (3 + this.open * 4);
    const o = this.open;
    f.setFace('aa', o * 0.75);
    f.setFace('oo', o * 0.35 * (0.5 + 0.5 * Math.sin(this.phase * 1.7)));
    f.setFace('ee', o * 0.3 * (0.5 + 0.5 * Math.cos(this.phase * 1.3)));
    f.setFace('mm', s.speaking && o < 0.12 ? 0.25 : 0);
    f.setFace('smile', s.smile * (1 - o * 0.5));

    // Blinks.
    this.blinkAt -= dt;
    if (this.blinkAt <= 0 && this.blinkT < 0) { this.blinkT = 0; this.blinkAt = nextBlinkGap(this.rand()); }
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      f.setFace('blink', blinkAmount(this.blinkT));
      if (this.blinkT > 0.22) { this.blinkT = -1; f.setFace('blink', 0); }
    }

    // A glance at you now and then (not when the phone asks for less motion).
    if (!s.calm && s.glanceAt && f.head) {
      this.glanceIn -= dt;
      if (this.glanceIn <= 0) { this.glance = 2.4; this.glanceIn = 9 + this.rand() * 8; }
      const want = this.glance > 0 ? 1 : 0;
      this.glance = Math.max(0, this.glance - dt);
      const k = (f.head.userData.glanceMix as number | undefined) ?? 0;
      const mix = k + (want - k) * Math.min(1, dt * 2.5);
      f.head.userData.glanceMix = mix;
      if (mix > 0.001) {
        // Turn the head part of the way towards the point, within a comfortable range.
        f.root.worldToLocal(tmp.copy(s.glanceAt));
        const head = f.head.getWorldPosition(new THREE.Vector3());
        f.root.worldToLocal(head);
        tmp.sub(head);
        const yaw = THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -0.5, 0.5);
        const pitch = THREE.MathUtils.clamp(-Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -0.25, 0.25);
        q.setFromAxisAngle(yAxis, yaw * 0.6 * mix);
        f.head.quaternion.premultiply(q);
        q.setFromAxisAngle(xAxis, pitch * 0.5 * mix);
        f.head.quaternion.multiply(q);
      }
    }
  }
}
