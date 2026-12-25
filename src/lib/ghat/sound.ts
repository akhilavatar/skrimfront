/**
 * Ghat Road Rider — sounds made in code (no files): the engine's thump that
 * climbs through the gears with speed, the brakes, a bus's two-note horn as
 * it goes by, a thud for a pothole, tyres skidding on a bend taken too fast,
 * a beep at a blind bend, goats bleating, and a little tune at the top.
 */
import { CodeSound } from '../soft/sound';

export class RideSound extends CodeSound {
  /** a short slice of the engine; called a few times a second */
  engine(kmh: number, gas: boolean) {
    const gear = kmh < 15 ? 0 : kmh < 30 ? 1 : kmh < 45 ? 2 : kmh < 60 ? 3 : 4;
    const inGear = gear === 0 ? kmh / 15 : ((kmh - [0, 15, 30, 45, 60][gear]) / 15);
    const f = 48 + gear * 6 + inGear * 34;
    this.tone(f, 0, 0.24, 'sawtooth', gas ? 0.03 : 0.014);
    this.tone(f / 2, 0, 0.24, 'square', gas ? 0.012 : 0.005);
    if (kmh > 35) this.noise(0, 0.24, 0.008 + kmh / 12000, 700, 0.5);
  }
  brake() { this.noise(0, 0.3, 0.035, 2600, 1.2); }
  horn() { this.tone(392, 0, 0.35, 'square', 0.05); this.tone(494, 0.02, 0.35, 'square', 0.04); }
  jolt() { this.tone(90, 0, 0.18, 'sine', 0.16, -40); this.noise(0, 0.12, 0.08, 400, 1); }
  skid() { this.noise(0, 0.5, 0.07, 1800, 3); }
  beep() { this.tune([880, 880], 0.1, 'square', 0.04); }
  bleat() { this.tone(520, 0, 0.35, 'sawtooth', 0.04, 120); this.tone(480, 0.4, 0.3, 'sawtooth', 0.035, 100); }
  top(perfect: boolean) { this.tune(perfect ? [392, 523, 659, 784, 1047] : [392, 523, 659], 0.12, 'triangle', 0.1); }
  fail() { this.tune([392, 330, 262], 0.15, 'triangle', 0.07); }
}
