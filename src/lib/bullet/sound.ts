/**
 * Bullet Train Sprint — sounds made in code (no files): the motor's hum that
 * rises with speed, the brake's hiss, a two-note chime when a signal turns
 * green, a ding as you pass a speed board, a splash for spilt chai, the door
 * chime at a platform and a little tune for a perfect stop.
 */
import { CodeSound } from '../soft/sound';

export class BulletSound extends CodeSound {
  /** a short slice of the motor's hum; called a few times a second */
  hum(kmh: number, power: boolean) {
    if (kmh < 1 && !power) return;
    const f = 70 + kmh * 1.4;
    this.tone(f, 0, 0.28, 'sawtooth', power ? 0.022 : 0.012);
    this.tone(f * 1.5, 0, 0.28, 'sine', power ? 0.012 : 0.006);
    if (kmh > 120) this.noise(0, 0.28, 0.02 + Math.min(0.04, kmh / 9000), 900, 0.5);
  }
  hiss() { this.noise(0, 0.35, 0.06, 3000, 0.8); }
  green() { this.tune([660, 880], 0.12, 'sine', 0.07); }
  board() { this.tone(1200, 0, 0.12, 'triangle', 0.05); }
  spill() { this.noise(0, 0.25, 0.12, 1400, 2); this.tone(400, 0.05, 0.2, 'sine', 0.05, -200); }
  doors() { this.tune([784, 659, 523], 0.18, 'sine', 0.08); }
  stop(perfect: boolean) { this.tune(perfect ? [523, 659, 784, 1047, 1319] : [523, 659, 784], 0.1, 'triangle', 0.1); }
  fail() { this.tune([392, 330, 262], 0.15, 'triangle', 0.07); this.noise(0, 0.6, 0.06, 2500, 0.7); }
}
