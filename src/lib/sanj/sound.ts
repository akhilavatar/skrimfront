/**
 * Sanjeevani — sounds, all made in code with Web Audio (no files): the swish
 * of the lathi, a dull thud, a soft crumble when a Khokhla turns to dust, a
 * bright two-note call when someone joins, a little bell when they are safe,
 * a dhol beat when more Khokhle come, and a short tune at the end. No sudden
 * loud sounds. Music comes in a later round.
 */
const KEY = 'sanj_sound_v1';
export function loadSound(): boolean { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } }
export function saveSound(on: boolean) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* ignore */ } }

export class SanjSound {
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
  private tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 0.12, slide = 0) {
    const ctx = this.ensure(); if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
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
  swing() { this.noise(0, 0.14, 0.1, 900, 0.8); }
  hit() { this.tone(120, 0, 0.12, 'sine', 0.18, -40); this.noise(0, 0.06, 0.1, 500, 1); }
  crumble() { this.noise(0, 0.5, 0.12, 300, 0.5); this.noise(0.1, 0.4, 0.06, 1200, 0.6); }
  hurt() { this.tone(200, 0, 0.2, 'triangle', 0.08, -60); }
  smash() { this.tone(80, 0, 0.3, 'sine', 0.2, -25); this.noise(0, 0.25, 0.15, 250, 0.7); }
  dodge() { this.noise(0, 0.12, 0.07, 1300, 1); }
  special() { [0, 0.06, 0.12].forEach((t) => this.noise(t, 0.12, 0.1, 800 + t * 3000, 0.9)); }
  heal() { [523, 659, 784].forEach((f, i) => this.tone(f, i * 0.07, 0.4, 'sine', 0.07)); }
  swap() { this.tone(440, 0, 0.08, 'triangle', 0.06); }
  join() { this.tone(660, 0, 0.15, 'triangle', 0.1); this.tone(880, 0.12, 0.2, 'triangle', 0.1); }
  safe() { [988, 1319].forEach((f, i) => this.tone(f, i * 0.09, 0.45, 'sine', 0.08)); }
  crate() { this.tone(520, 0, 0.1, 'square', 0.05); this.tone(780, 0.07, 0.12, 'square', 0.05); }
  /** an engine starting (an auto's put-put, a tractor's chug) */
  ride() { [0, 0.09, 0.18, 0.27].forEach((t) => this.tone(70, t, 0.08, 'square', 0.05)); }
  bump() { this.tone(110, 0, 0.12, 'sine', 0.12, -40); }
  shoot() { this.tone(900, 0, 0.08, 'triangle', 0.06, -500); }
  /** a light hit on a steel pot: a clang */
  block() { this.tone(1400, 0, 0.25, 'square', 0.04, -200); this.tone(2100, 0, 0.18, 'sine', 0.04); }
  burst() { this.noise(0, 0.6, 0.12, 200, 0.4); }
  /** a screamer: a thin rising wail (kept soft, not a jump scare) */
  scream() { this.tone(500, 0, 0.6, 'sawtooth', 0.035, 500); }
  throw() { this.noise(0, 0.5, 0.04, 3000, 2); }
  pop() { this.noise(0, 0.18, 0.18, 1500, 0.6); this.tone(200, 0, 0.15, 'sine', 0.12, -100); }
  trap() { this.tone(300, 0, 0.1, 'triangle', 0.08); }
  snare() { this.tone(180, 0, 0.12, 'square', 0.08, -60); this.noise(0, 0.15, 0.08, 700, 1); }
  scared() { this.tone(500, 0, 0.18, 'sine', 0.06, 200); }
  /** a dhol beat: more Khokhle are coming */
  horde() { [0, 0.18, 0.36].forEach((t, i) => { this.tone(i === 2 ? 70 : 95, t, 0.25, 'sine', 0.2, -30); this.noise(t, 0.08, 0.06, 2000, 1); }); }
  end(stars: number) {
    const notes = stars >= 3 ? [523, 659, 784, 1047] : stars > 0 ? [523, 659, 784] : [392, 330];
    notes.forEach((f, i) => this.tone(f, i * 0.12, 0.3, 'triangle', 0.1));
  }
  dispose() { try { void this.ctx?.close(); } catch { /* ignore */ } this.ctx = null; }
}
