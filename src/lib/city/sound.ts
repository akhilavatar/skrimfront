/**
 * Bharat 2047 City Builder — sounds made in code (no files): a soft wooden
 * tap when a block is placed, a lighter one when it is picked up, a rising
 * chime when the city's score beats the score to beat, and a short tune
 * when the city is finished.
 */
import { CodeSound } from '../soft/sound';

export class CitySound extends CodeSound {
  place() { this.tone(220, 0, 0.08, 'triangle', 0.1, 40); this.noise(0, 0.04, 0.03, 900, 1); }
  lift() { this.tone(330, 0, 0.06, 'triangle', 0.06, -40); }
  beat() { this.tune([659, 784, 988], 0.09, 'triangle', 0.07); }
  done(best: boolean) { this.tune(best ? [523, 659, 784, 1047, 1319] : [523, 659, 784], 0.12, 'triangle', 0.09); }
}
