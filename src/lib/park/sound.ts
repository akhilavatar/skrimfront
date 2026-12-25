/**
 * Gaadi Park Karo — sounds made in code (no files): the engine ticking over,
 * a clunk for each gear change, the reversing beeper, parking-sensor beeps
 * that speed up as you get close to something, the handbrake click, a soft
 * bump when you touch something, and a chime for a park.
 */
import { CodeSound } from '../soft/sound';

export class ParkSound extends CodeSound {
  idle(speed: number, gas: boolean) { this.tone(42 + speed * 18, 0, 0.22, 'sawtooth', gas ? 0.018 : 0.008); }
  clunk() { this.tone(110, 0, 0.08, 'square', 0.06, -40); }
  reverse() { this.tone(1000, 0, 0.12, 'sine', 0.03); }
  sensor(close: boolean) { this.tone(close ? 1760 : 1320, 0, 0.06, 'square', 0.04); }
  click() { this.tone(2400, 0, 0.03, 'square', 0.03); }
  bump() { this.tone(80, 0, 0.25, 'sine', 0.16, -30); this.noise(0, 0.15, 0.06, 500, 1); }
  park(perfect: boolean) { this.tune(perfect ? [659, 784, 988, 1319] : [659, 784, 988], 0.11, 'triangle', 0.1); }
}
