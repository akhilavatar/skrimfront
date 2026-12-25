/**
 * Auto Wala — sounds made in code (no files): the auto's putt-putt engine
 * that speeds up with the auto, a short two-note horn, the meter's tick as
 * the fare goes up, a bell as a passenger gets in, coins at the drop, brakes,
 * a thud for a pothole, and a tune at the end of the shift.
 */
import { CodeSound } from '../soft/sound';

export class AutoSound extends CodeSound {
  engine(kmh: number, gas: boolean) {
    const f = 34 + kmh * 1.3;
    this.tone(f, 0, 0.22, 'square', gas ? 0.026 : 0.012);
    this.tone(f * 2, 0.05, 0.12, 'sawtooth', gas ? 0.01 : 0.004);
  }
  horn() { this.tone(620, 0, 0.12, 'square', 0.06); this.tone(620, 0.16, 0.14, 'square', 0.06); }
  tick() { this.tone(1800, 0, 0.03, 'square', 0.025); }
  bell() { this.tune([988, 1319], 0.09, 'sine', 0.07); }
  coins() { this.tune([1568, 2093, 1760], 0.06, 'triangle', 0.06); }
  brake() { this.noise(0, 0.25, 0.03, 2400, 1.2); }
  jolt() { this.tone(90, 0, 0.18, 'sine', 0.16, -40); this.noise(0, 0.12, 0.08, 400, 1); }
  done(perfect: boolean) { this.tune(perfect ? [523, 659, 784, 1047, 1319] : [523, 659, 784], 0.11, 'triangle', 0.1); }
  fail() { this.tune([392, 330, 262], 0.15, 'triangle', 0.07); }
}
