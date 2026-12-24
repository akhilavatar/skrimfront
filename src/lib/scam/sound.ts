/**
 * UPI Scam Buster — sounds, all made in code with Web Audio (no files): a
 * phone "ping" when a message arrives, a bright chime for a right answer, a
 * soft low buzz for a wrong one, a tick in the last 5 seconds, and a short
 * tune at the end of a round.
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
