/**
 * Shaadi Plate Stack — sounds made in code: each dish lands with its own
 * sound (a soft plop for rice, a crunch for papad, a boing for idli), the
 * clatter of a spill, the "oof" of a bump and the shehnai-like tune at the
 * table.
 */
import { CodeSound, loadOn, saveOn } from '../soft/sound';
import { dishOf, type DishKind } from './dishes';

const KEY = 'plate_sound_v1';
export const loadSound = () => loadOn(KEY);
export const saveSound = (on: boolean) => saveOn(KEY, on);

export class PlateSound extends CodeSound {
  land(kind: DishKind) {
    const d = dishOf(kind);
    if (kind === 'papad') { this.noise(0, 0.12, 0.25, 3200, 2); return; }
    if (d.bounce > 0.1) { this.boing(0, 260 + d.bounce * 200, 0.08); return; }
    if (d.shape === 'bowl') { this.tone(520, 0, 0.12, 'triangle', 0.07, -120); this.noise(0, 0.06, 0.08, 1500, 2); return; }
    if (d.shape === 'mound') { this.noise(0, 0.1, 0.14, 500, 1); return; }
    this.noise(0, 0.07, 0.12 + d.mass * 0.05, 300 + 400 / (0.5 + d.mass), 1.5);
  }
  crack() { this.noise(0, 0.18, 0.3, 2600, 1.2); this.noise(0.05, 0.1, 0.2, 4200, 2); }
  spill(big: boolean) { this.noise(0, big ? 0.5 : 0.25, big ? 0.3 : 0.18, 260, 0.8); this.tone(180, 0.05, 0.2, 'sine', 0.08, -90); }
  miss() { this.tone(300, 0, 0.12, 'sine', 0.04, -60); }
  bump() { this.tone(200, 0, 0.12, 'sawtooth', 0.04, -60); this.noise(0, 0.08, 0.1, 600, 1); }
  wobble(amount: number) { this.tone(140 + amount * 120, 0, 0.1, 'sine', 0.03 * amount); }
  /** a shehnai-like little tune when you reach the table */
  table(stars: number) {
    const notes = stars >= 3 ? [587, 659, 740, 880, 988] : stars > 0 ? [587, 659, 740, 880] : [440, 392];
    notes.forEach((f, i) => { this.tone(f, i * 0.13, 0.3, 'sawtooth', 0.035); this.tone(f * 2, i * 0.13, 0.25, 'triangle', 0.03); });
  }
  justMadeIt() { this.tune([523, 784, 1047], 0.09, 'triangle', 0.09); }
}
