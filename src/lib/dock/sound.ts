/**
 * Gaganyaan Docking — sounds made in code (no files), and only the ones you
 * would hear inside the capsule, since there is no sound in space: the soft
 * thump of a thruster through the hull, the docking computer's beeps that
 * quicken as the port gets close, a warning tone when you come in too fast,
 * the latches' clunk at soft capture, and a calm two-note "try again".
 */
import { CodeSound } from '../soft/sound';

export class DockSound extends CodeSound {
  thump() { this.tone(70, 0, 0.12, 'sine', 0.12, -20); this.noise(0, 0.08, 0.03, 300, 1); }
  beep(close: boolean) { this.tone(close ? 1400 : 1000, 0, 0.05, 'sine', 0.04); }
  warn() { this.tone(660, 0, 0.12, 'square', 0.05); this.tone(520, 0.14, 0.12, 'square', 0.05); }
  capture() { this.tone(90, 0, 0.3, 'sine', 0.2, -30); this.noise(0, 0.12, 0.08, 600, 1); this.tune([523, 659, 784, 1047], 0.12, 'triangle', 0.09); }
  bounce() { this.tone(120, 0, 0.2, 'sine', 0.12, -40); this.tune([440, 392], 0.2, 'sine', 0.06); }
}
