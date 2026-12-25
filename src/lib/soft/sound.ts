/**
 * Sounds made in code with Web Audio (no files), shared by Shaadi Plate
 * Stack and Local Train Rush. Each game names its own sounds on top of
 * these few building blocks.
 */
export class CodeSound {
  private ctx: AudioContext | null = null;
  constructor(private on: boolean) {}
  setOn(on: boolean) { this.on = on; }
  isOn() { return this.on; }

  protected ensure(): AudioContext | null {
    if (!this.on) return null;
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch { return null; }
  }
  /** a note: frequency, start (s from now), length, wave, loudness, and a pitch slide */
  tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 0.15, slide = 0) {
    const ctx = this.ensure(); if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  /** a burst of filtered noise: crunches, thuds, crowds */
  noise(at: number, dur: number, vol: number, freq: number, q = 1) {
    const ctx = this.ensure(); if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(ctx.destination); src.start(ctx.currentTime + at);
  }
  /** a bouncy "boing" for soft things */
  boing(at = 0, base = 220, vol = 0.1) { this.tone(base, at, 0.18, 'sine', vol, base * 0.9); this.tone(base * 2, at + 0.02, 0.12, 'sine', vol * 0.4, base); }
  /** a little tune: a list of notes, one after another */
  tune(notes: number[], gap = 0.12, type: OscillatorType = 'triangle', vol = 0.1) { notes.forEach((f, i) => this.tone(f, i * gap, gap * 2, type, vol)); }
  dispose() { try { void this.ctx?.close(); } catch { /* ignore */ } this.ctx = null; }
}

export function loadOn(key: string): boolean { try { return localStorage.getItem(key) !== '0'; } catch { return true; } }
export function saveOn(key: string, on: boolean) { try { localStorage.setItem(key, on ? '1' : '0'); } catch { /* ignore */ } }
