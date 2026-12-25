/**
 * Chandrayaan Rover Run — sounds made in code (no files). There is no air on
 * the Moon, so these are what the rover's own body would carry: the soft
 * hum of the wheel motors, a click when a sample goes into the box, a low
 * warning when the battery or the slope needs care, a calm chime when the
 * rover is home, and a slow, soft "try again" when it tips or stops.
 */
import { CodeSound } from '../soft/sound';

export class RoverSound extends CodeSound {
  hum() { this.tone(90, 0, 0.18, 'sawtooth', 0.025, 10); }
  pick(ice: boolean) { this.tone(ice ? 1320 : 880, 0, 0.08, 'triangle', 0.08); this.tone(ice ? 1760 : 1175, 0.08, 0.1, 'triangle', 0.07); }
  warn() { this.tone(440, 0, 0.15, 'square', 0.04); this.tone(330, 0.18, 0.15, 'square', 0.04); }
  home() { this.tune([523, 659, 784, 1047], 0.13, 'triangle', 0.09); }
  soft() { this.tone(140, 0, 0.35, 'sine', 0.12, -50); this.tune([440, 392], 0.22, 'sine', 0.06); }
}
