/**
 * Chai Tapri Tycoon — sounds made in code (no files): the stove's hiss, the
 * kettle bubbling when a drink is ready, tea poured from a height, the glass
 * clink when you hand it over, a chime for a perfect cup, a little bell when
 * someone joins the line, and a soft knock for a tap that was too early.
 */
import { CodeSound } from '../soft/sound';

export class ChaiSound extends CodeSound {
  light() { this.noise(0, 0.25, 0.04, 2400, 0.7); }
  ready() { for (let i = 0; i < 4; i++) this.tone(300 + i * 70, i * 0.05, 0.06, 'sine', 0.05, 80); }
  pour() { this.noise(0, 0.45, 0.07, 1400, 2); }
  clink() { this.tone(2637, 0.4, 0.08, 'triangle', 0.08); this.tone(3520, 0.43, 0.06, 'triangle', 0.05); }
  perfect() { this.tune([784, 988, 1175], 0.09, 'triangle', 0.08); }
  bell() { this.tone(1568, 0, 0.18, 'sine', 0.05); }
  miss() { this.tone(160, 0, 0.12, 'square', 0.05); }
  done(good: boolean) { this.tune(good ? [523, 659, 784, 1047] : [523, 494, 440], 0.12, 'triangle', 0.1); }
}
