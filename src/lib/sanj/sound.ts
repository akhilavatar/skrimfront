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
  /** calm mode: softer, and no screams */
  calm = false;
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
    const v = this.calm ? vol * 0.55 : vol;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  private noise(at: number, dur: number, vol: number, freq: number, q = 1) {
    const ctx = this.ensure(); if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = this.calm ? vol * 0.55 : vol;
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
  /** the Sanjeevani mist: a soft rising chime */
  mist() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.08, 0.6, 'sine', 0.06)); }
  restore() { this.tone(880, 0, 0.3, 'triangle', 0.05); }
  shoot() { this.tone(900, 0, 0.08, 'triangle', 0.06, -500); }
  /** a light hit on a steel pot: a clang */
  block() { this.tone(1400, 0, 0.25, 'square', 0.04, -200); this.tone(2100, 0, 0.18, 'sine', 0.04); }
  burst() { this.noise(0, 0.6, 0.12, 200, 0.4); }
  /** a screamer: a thin rising wail (kept soft, not a jump scare) */
  scream() { if (this.calm) { this.tone(420, 0, 0.3, 'sine', 0.03, 80); return; } this.tone(500, 0, 0.6, 'sawtooth', 0.035, 500); }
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

/**
 * Background music, made in code: a tabla keeps a gentle eight-beat cycle and
 * a bansuri (bamboo flute) wanders over five notes. A dhol joins when a horde
 * comes (the horde sound). Calm mode plays slower and softer, with no tabla
 * accents.
 */
export class SanjMusic {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private beat = 0;
  private note = 2;
  private nextAt = 0;
  constructor(private on: boolean, private calm: boolean) {}
  start() {
    if (!this.on || this.timer !== null) return;
    try { this.ctx = this.ctx ?? new (window.AudioContext || (window as any).webkitAudioContext)(); if (this.ctx.state === 'suspended') void this.ctx.resume(); } catch { return; }
    this.nextAt = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 120);
  }
  stop() { if (this.timer !== null) { window.clearInterval(this.timer); this.timer = null; } }
  dispose() { this.stop(); try { void this.ctx?.close(); } catch { /* ignore */ } this.ctx = null; }
  private schedule() {
    const ctx = this.ctx; if (!ctx) return;
    const step = 60 / (this.calm ? 68 : 88) / 2;
    while (this.nextAt < ctx.currentTime + 0.4) { this.play(this.nextAt, this.beat); this.nextAt += step; this.beat = (this.beat + 1) % 16; }
  }
  private play(t: number, b: number) {
    const ctx = this.ctx!; const vol = this.calm ? 0.025 : 0.04;
    // tabla: "dha" on 1 and 5, "na" between (a low thump and a ringing tap)
    if (b % 2 === 0) {
      const strong = b % 8 === 0 && !this.calm;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(strong ? 110 : 300, t); o.frequency.exponentialRampToValueAtTime(strong ? 70 : 260, t + 0.15);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * (strong ? 1.6 : 0.8), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.3);
    }
    // bansuri: a soft note every bar's half, walking over Sa Re Ga Pa Dha
    if (b % 4 === 0) {
      const scale = [293.66, 329.63, 369.99, 440, 493.88, 587.33];
      this.note = Math.max(0, Math.min(scale.length - 1, this.note + [-1, 0, 1, 1, -1][Math.floor(Math.random() * 5)]));
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sine'; o.frequency.value = scale[this.note];
      lfo.frequency.value = 5; lg.gain.value = 4; lfo.connect(lg).connect(o.frequency);
      const len = (60 / (this.calm ? 68 : 88)) * 1.8;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * 0.9, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(ctx.destination); o.start(t); lfo.start(t); o.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
    }
  }
}
