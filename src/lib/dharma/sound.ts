/**
 * Dharmakshetra — sounds, all made in code with Web Audio (no files): the
 * whoosh of a swing, the thud of the gada, a wooden block on a shield, a
 * soft bell when a foe kneels, a conch for a new wave, and a short tune at
 * the end. Music comes in a later round.
 */
const KEY = 'dharma_sound_v1';
export function loadSound(): boolean { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } }
export function saveSound(on: boolean) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* ignore */ } }

export class DharmaSound {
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
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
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
  swing() { this.noise(0, 0.15, 0.12, 700, 0.8); }
  hit() { this.tone(110, 0, 0.15, 'sine', 0.25, -40); this.noise(0, 0.08, 0.15, 400, 1); }
  block() { this.tone(520, 0, 0.08, 'square', 0.06); this.noise(0, 0.05, 0.1, 1500, 2); }
  defeat() { [880, 1320].forEach((f, i) => this.tone(f, i * 0.08, 0.5, 'sine', 0.07)); }
  hurt() { this.tone(220, 0, 0.2, 'sawtooth', 0.06, -80); }
  smash() { this.tone(70, 0, 0.35, 'sine', 0.3, -30); this.noise(0, 0.3, 0.25, 200, 0.7); }
  /** the twang of a bowstring */
  shoot() { this.tone(330, 0, 0.12, 'triangle', 0.1, -120); this.noise(0, 0.1, 0.06, 2500, 2); }
  dodge() { this.noise(0, 0.12, 0.08, 1200, 1); }
  special() { this.tone(60, 0, 0.6, 'sine', 0.3, -20); this.noise(0, 0.5, 0.3, 150, 0.6); }
  /** a conch for a new wave */
  wave() { this.tone(233, 0, 0.9, 'sawtooth', 0.05, 8); this.tone(466, 0, 0.9, 'sine', 0.04, 15); }
  end(stars: number) {
    const notes = stars >= 3 ? [523, 659, 784, 1047] : stars > 0 ? [523, 659, 784] : [392, 330];
    notes.forEach((f, i) => this.tone(f, i * 0.12, 0.3, 'triangle', 0.12));
  }
  /**
   * Battle music made in code: a soft tanpura drone (Sa and Pa) and a slow
   * drum pattern, until stopped.
   */
  private musicTimer: number | null = null;
  private drone: OscillatorNode[] = [];
  music(on: boolean) {
    const ctx = on ? this.ensure() : this.ctx;
    if (!ctx) return;
    if (!on) {
      if (this.musicTimer !== null) { window.clearInterval(this.musicTimer); this.musicTimer = null; }
      for (const o of this.drone) { try { o.stop(); } catch { /* ignore */ } }
      this.drone = [];
      return;
    }
    if (this.musicTimer !== null) return;
    const g = ctx.createGain(); g.gain.value = 0.025; g.connect(ctx.destination);
    for (const f of [130.81, 196.0, 261.63]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; o.connect(lp).connect(g); o.start(); this.drone.push(o); }
    let beat = 0;
    const pattern = [1, 0, 0.5, 0, 1, 0.5, 0, 0.5];
    this.musicTimer = window.setInterval(() => {
      const v = pattern[beat++ % pattern.length];
      if (v) { this.tone(v > 0.7 ? 75 : 160, 0, 0.18, 'sine', 0.08 * v, -30); }
    }, 300);
  }
  dispose() {
    this.music(false); try { void this.ctx?.close(); } catch { /* ignore */ } this.ctx = null; }
}
