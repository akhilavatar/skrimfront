/**
 * Gully Cricket Super Over — sounds, all made in code with Web Audio (no
 * files): the bowler's footsteps, the bounce, the crack of the bat, the
 * thud of a wall, the clatter of the stumps, breaking glass, and the kids
 * cheering a six.
 */
const KEY = 'gully_sound_v1';
export function loadSound(): boolean { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } }
export function saveSound(on: boolean) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* ignore */ } }

export class GullySound {
  private ctx: AudioContext | null = null;
  constructor(private on: boolean) {}
  setOn(on: boolean) { this.on = on; }

  private ensure(): AudioContext | null {
    if (!this.on) return null;
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch { return null; }
  }
  private tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 0.15, slide = 0) {
    const ctx = this.ensure(); if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  private noise(at: number, dur: number, vol: number, freq: number, q = 1) {
    const ctx = this.ensure(); if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(ctx.destination); src.start(ctx.currentTime + at);
  }

  step() { this.noise(0, 0.05, 0.08, 400, 2); }
  bounce() { this.tone(180, 0, 0.08, 'sine', 0.12, -80); }
  bat(q: number) { this.noise(0, 0.07, 0.2 + q * 0.25, 1800 + q * 1200, 3); this.tone(900 + q * 500, 0, 0.06, 'triangle', 0.08); }
  wall() { this.noise(0, 0.12, 0.25, 220, 1.5); }
  stumps() { this.noise(0, 0.18, 0.3, 900, 1); this.tone(320, 0.02, 0.15, 'square', 0.04, -150); }
  glass() { for (let i = 0; i < 5; i++) this.tone(2600 + i * 420, i * 0.03, 0.12, 'triangle', 0.05); this.noise(0, 0.3, 0.2, 5000, 0.7); }
  cheer(big: boolean) { this.noise(0, big ? 1.2 : 0.6, big ? 0.18 : 0.1, 1200, 0.5); if (big) [660, 880, 990].forEach((f, i) => this.tone(f, 0.1 + i * 0.1, 0.18, 'triangle', 0.06)); }
  out() { this.tone(330, 0, 0.18, 'sawtooth', 0.06); this.tone(220, 0.15, 0.3, 'sawtooth', 0.05); }
  end(stars: number) {
    const notes = stars >= 3 ? [523, 659, 784, 1047] : stars > 0 ? [523, 659, 784] : [392, 330];
    notes.forEach((f, i) => this.tone(f, i * 0.12, 0.25, 'triangle', 0.12));
  }
  dispose() { try { void this.ctx?.close(); } catch { /* ignore */ } this.ctx = null; }
}
