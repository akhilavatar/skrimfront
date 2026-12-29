/**
 * UPI Scam Buster — sounds, all made in code with Web Audio (no files): a
 * phone "ping" when a message arrives, a bright chime for a right answer, a
 * soft low buzz for a wrong one, a tick in the last 5 seconds, and a short
 * tune at the end of a round. Round 10 adds each app's own message sound,
 * a call ring, a stamp thump and a shredder for a caught scam.
 */
const KEY = 'scam_sound_v1';
export function loadSound(): boolean { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } }
export function saveSound(on: boolean) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* ignore */ } }

export class ScamSound {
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

  private tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 0.15) {
    const ctx = this.ensure(); if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
  }

  /** A burst of soft noise through a band filter (paper, a thump's body), made in code. */
  private noise(at: number, dur: number, vol: number, freq: number, q = 1) {
    const ctx = this.ensure(); if (!ctx) return;
    const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
    src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(ctx.destination); src.start(t); src.stop(t + dur + 0.02);
  }

  /** Round 10: each app's own message sound (text, chat, payment, call, browser, prize, parcel). */
  notify(screen: string) {
    switch (screen) {
      case 'chat': this.tone(1046, 0, 0.06, 'sine', 0.08); this.tone(1318, 0.07, 0.08, 'sine', 0.07); break;
      case 'pay': case 'qr': this.tone(1568, 0, 0.09, 'triangle', 0.07); this.tone(2093, 0.05, 0.18, 'triangle', 0.05); break;
      case 'call': case 'video': this.ring(); break;
      case 'web': this.noise(0, 0.03, 0.06, 3000, 2); this.tone(880, 0.02, 0.06, 'sine', 0.05); break;
      case 'popup': [988, 1318, 1568].forEach((f, i) => this.tone(f, i * 0.06, 0.1, 'triangle', 0.06)); break;
      case 'track': this.tone(659, 0, 0.1, 'sine', 0.07); this.tone(523, 0.1, 0.14, 'sine', 0.06); break;
      default: this.ping();
    }
  }
  /** A short phone ring: two quick trills of two tones. */
  ring() { for (let r = 0; r < 2; r++) for (let j = 0; j < 6; j++) { this.tone(440, r * 0.45 + j * 0.05, 0.04, 'sine', 0.05); this.tone(480, r * 0.45 + j * 0.05, 0.04, 'sine', 0.04); } }
  /** The stamp coming down on the phone. */
  stamp() { this.tone(90, 0, 0.14, 'sine', 0.25); this.noise(0, 0.07, 0.12, 700); }
  /** A caught scam going through the shredder. */
  shred() { for (let i = 0; i < 6; i++) this.noise(0.12 + i * 0.055, 0.05, 0.07, 2200 + (i % 2) * 600, 0.8); }

  ping() { this.tone(1320, 0, 0.12, 'sine', 0.08); this.tone(1760, 0.07, 0.14, 'sine', 0.06); }
  right() { this.tone(784, 0, 0.12, 'triangle'); this.tone(1175, 0.08, 0.2, 'triangle'); }
  wrong() { this.tone(196, 0, 0.25, 'sawtooth', 0.06); this.tone(147, 0.12, 0.3, 'sawtooth', 0.05); }
  tick() { this.tone(2000, 0, 0.03, 'square', 0.03); }
  end(stars: number) {
    const notes = stars >= 3 ? [523, 659, 784, 1047] : stars > 0 ? [523, 659, 784] : [392, 330];
    notes.forEach((f, i) => this.tone(f, i * 0.12, 0.25, 'triangle', 0.12));
  }
  dispose() { try { void this.ctx?.close(); } catch { /* ignore */ } this.ctx = null; }
}
