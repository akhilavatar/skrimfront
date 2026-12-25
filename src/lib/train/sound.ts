/**
 * Local Train Rush — sounds made in code: the train's horn as it pulls in,
 * the door chime, the beeps as the doors close, the crowd's murmur, a squeak
 * when you squeeze, an "oof" for a hard push, a soft boing for a squish at
 * the door and a happy ding for a kind moment.
 */
import { CodeSound, loadOn, saveOn } from '../soft/sound';

const KEY = 'train_sound_v1';
export const loadSound = () => loadOn(KEY);
export const saveSound = (on: boolean) => saveOn(KEY, on);

export class TrainSound extends CodeSound {
  horn() { this.tone(311, 0, 0.6, 'sawtooth', 0.05); this.tone(392, 0, 0.6, 'sawtooth', 0.04); this.noise(0, 1.2, 0.08, 120, 0.6); }
  chime() { this.tune([659, 523, 784], 0.16, 'sine', 0.09); }
  closing() { [0, 0.25, 0.5].forEach((t) => this.tone(1100, t, 0.12, 'square', 0.04)); }
  murmur() { this.noise(0, 1.5, 0.05, 700, 0.4); }
  squeeze() { this.tone(900, 0, 0.12, 'sine', 0.06, 500); }
  oof() { this.tone(220, 0, 0.15, 'sawtooth', 0.05, -90); this.noise(0, 0.08, 0.1, 500, 1); }
  squish() { this.boing(0, 180, 0.12); }
  kind() { this.tune([784, 988, 1175], 0.08, 'triangle', 0.08); }
  snag() { this.noise(0, 0.12, 0.12, 1800, 3); }
  inside(stars: number) { this.tune(stars >= 3 ? [523, 659, 784, 1047] : [523, 659, 784], 0.11, 'triangle', 0.1); }
  missed() { this.tune([392, 330, 262], 0.15, 'triangle', 0.07); }
  justMadeIt() { this.tune([523, 784, 1047, 1319], 0.08, 'triangle', 0.1); }
}
