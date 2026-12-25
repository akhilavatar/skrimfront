/**
 * Indus Seal Decoder — sounds made in code (no files): a soft clay thud for
 * a stamp, a dry scrape for clearing, a gentle bell for a hint, a low knock
 * when a seal clashes, and a rising tune of clay flutes when the board is
 * solved.
 */
import { CodeSound } from '../soft/sound';

export class IndusSound extends CodeSound {
  stamp() { this.tone(140, 0, 0.12, 'sine', 0.14, -50); this.noise(0, 0.06, 0.05, 800, 1); }
  clear() { this.noise(0, 0.12, 0.04, 2500, 0.6); }
  hint() { this.tone(988, 0, 0.3, 'sine', 0.06); this.tone(1319, 0.08, 0.3, 'sine', 0.04); }
  clash() { this.tone(110, 0, 0.1, 'square', 0.05); }
  solved() { this.tune([392, 440, 523, 587, 659, 784], 0.11, 'triangle', 0.09); }
}
