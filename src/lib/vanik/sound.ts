/**
 * Vanik — sounds, all made in code with Web Audio (no files): a market tune
 * for each region (a harmonium-like drone and melody over a tabla beat), soft
 * rain in the monsoon, and short sounds for trading: coins and cart bells for
 * a sale, a thud for building, the creak of a cart road, a temple bell for a
 * guild gift.
 */
const KEY = 'vanik_sound_v1';
export interface SoundSettings { music: boolean; effects: boolean; quality: 'auto' | 'low' | 'medium' | 'high' }
export const DEFAULT_SOUND: SoundSettings = { music: true, effects: true, quality: 'auto' };
export function loadSound(): SoundSettings { try { return { ...DEFAULT_SOUND, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return DEFAULT_SOUND; } }
export function saveSound(s: SoundSettings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

const SA = 196;
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14].map((st) => SA * Math.pow(2, st / 12));
/** Each region's tune: scale steps (-1 = rest) and speed. */
export const TUNES: { notes: number[]; bpm: number }[] = [
  { notes: [0, 2, 4, 5, 4, 2, 0, -1, 4, 5, 7, 5, 4, 2, 4, -1], bpm: 96 },
  { notes: [4, 5, 7, 8, 7, 5, 4, -1, 2, 4, 5, 4, 2, 0, 2, -1], bpm: 100 },
  { notes: [0, 0, 2, 4, 5, 4, 2, -1, 0, 2, 4, 5, 7, 5, 4, -1], bpm: 92 },
  { notes: [7, 5, 4, 2, 4, 5, 7, -1, 8, 7, 5, 4, 5, 4, 2, -1], bpm: 104 },
  { notes: [0, 2, 3, 5, 3, 2, 0, -1, 2, 3, 5, 7, 5, 3, 2, -1], bpm: 88 },
  { notes: [4, 2, 0, 2, 4, 5, 4, -1, 2, 4, 5, 7, 5, 4, 2, -1], bpm: 98 },
  { notes: [0, 4, 5, 7, 5, 4, 0, -1, 2, 4, 7, 8, 7, 4, 2, -1], bpm: 108 },
  { notes: [5, 4, 2, 0, 2, 4, 5, -1, 7, 5, 4, 2, 4, 2, 0, -1], bpm: 90 },
  { notes: [0, 2, 4, 7, 4, 2, 4, -1, 5, 4, 2, 0, 2, 4, 2, -1], bpm: 100 },
  { notes: [0, 4, 4, 5, 7, 5, 4, -1, 2, 4, 5, 7, 8, 7, 5, -1], bpm: 112 },
];

export type SoundKind = 'sell' | 'build' | 'road' | 'gift' | 'hundi' | 'season' | 'win' | 'lose' | 'tap';

export class VanikSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private beat = 0;
  private nextTime = 0;
  private rainSrc: AudioBufferSourceNode | null = null;
  constructor(private set: SoundSettings, private region: number) {}

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.6; this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.16; this.musicGain.connect(this.master);
    } catch { this.ctx = null; }
    return this.ctx;
  }
  /** Call from a tap (browsers only allow sound after one). */
  start() {
    const ctx = this.ensure(); if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (this.set.music && !this.timer) { this.nextTime = ctx.currentTime + 0.1; this.timer = setInterval(() => this.schedule(), 100); }
  }
  stopMusic() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
  dispose() { this.stopMusic(); this.rain(false); void this.ctx?.close().catch(() => {}); this.ctx = null; }
  setSettings(s: SoundSettings) { this.set = s; if (!s.music) this.stopMusic(); else this.start(); if (!s.effects) this.rain(false); }

  private schedule() {
    const ctx = this.ctx; if (!ctx || !this.musicGain) return;
    const tune = TUNES[Math.max(0, this.region - 1) % TUNES.length];
    const spb = 60 / tune.bpm / 2;
    while (this.nextTime < ctx.currentTime + 0.3) {
      const n = tune.notes[this.beat % tune.notes.length];
      if (this.beat % 16 === 0) this.reed(SA / 2, this.nextTime, spb * 16, 0.12); // the drone
      if (n >= 0) this.reed(SCALE[n], this.nextTime, spb * 1.7, 0.3);
      const b8 = this.beat % 8;
      if (b8 === 0 || b8 === 5) this.tabla(this.nextTime, true);
      else if (b8 === 2 || b8 === 3 || b8 === 6) this.tabla(this.nextTime, false);
      this.beat++; this.nextTime += spb;
    }
  }
  /** A reedy note (like a harmonium). */
  private reed(freq: number, t: number, dur: number, vol: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(freq, t);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(this.musicGain!); o.start(t); o.stop(t + dur + 0.05);
  }
  private tabla(t: number, low: boolean) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(low ? 110 : 420, t); o.frequency.exponentialRampToValueAtTime(low ? 55 : 360, t + 0.12);
    const g = ctx.createGain(); g.gain.setValueAtTime(low ? 0.6 : 0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + (low ? 0.3 : 0.12));
    o.connect(g); g.connect(this.musicGain!); o.start(t); o.stop(t + 0.32);
  }
  private blip(from: number, to: number, dur: number, type: OscillatorType = 'triangle', vol = 0.3, delay = 0) {
    const ctx = this.ctx!; const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master!); o.start(t); o.stop(t + dur + 0.02);
  }
  private noiseBuf(dur: number): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  private noise(dur: number, vol = 0.3, freq = 800, delay = 0) {
    const ctx = this.ctx!; const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf(dur);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master!); src.start(t);
  }
  private bell(base = 880, vol = 0.18) { [1, 2.4, 3.9].forEach((m, i) => this.blip(base * m, base * m * 0.99, 1.2 - i * 0.3, 'sine', vol / (i + 1))); }

  /** Soft rain in the monsoon. */
  rain(on: boolean) {
    if (!this.set.effects) on = false;
    const ctx = on ? this.ensure() : this.ctx; if (!ctx || !this.master) return;
    if (on && !this.rainSrc) {
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf(2); src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1200;
      const g = ctx.createGain(); g.gain.value = 0.05;
      src.connect(f); f.connect(g); g.connect(this.master); src.start();
      this.rainSrc = src;
    } else if (!on && this.rainSrc) {
      try { this.rainSrc.stop(); } catch { /* already stopped */ }
      this.rainSrc = null;
    }
  }

  play(kind: SoundKind) {
    if (!this.set.effects) return;
    const ctx = this.ensure(); if (!ctx) return;
    switch (kind) {
      case 'sell': [0, 0.08, 0.16].forEach((d) => this.blip(1800, 2600, 0.07, 'square', 0.08, d)); this.bell(1320, 0.1); break;
      case 'build': this.blip(160, 60, 0.25, 'sine', 0.5); this.noise(0.12, 0.2, 400, 0.02); break;
      case 'road': this.noise(0.3, 0.15, 300); this.blip(220, 180, 0.2, 'triangle', 0.15, 0.1); break;
      case 'gift': this.bell(660, 0.2); break;
      case 'hundi': this.noise(0.15, 0.12, 3000); this.blip(700, 900, 0.1, 'sine', 0.15, 0.05); break;
      case 'season': this.blip(392, 523, 0.5, 'sawtooth', 0.12); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => this.blip(f, f, 0.25, 'triangle', 0.25, i * 0.12)); break;
      case 'lose': [392, 349, 294].forEach((f, i) => this.blip(f, f * 0.98, 0.3, 'triangle', 0.2, i * 0.15)); break;
      case 'tap': this.blip(900, 1100, 0.04, 'sine', 0.08); break;
    }
  }
}

/** The sound for a move. */
export function soundFor(kind: string): SoundKind {
  if (kind === 'sell' || kind === 'online') return 'sell';
  if (kind === 'workshop' || kind === 'mill' || kind === 'warehouse' || kind === 'solar') return 'build';
  if (kind === 'route' || kind === 'rail') return 'road';
  if (kind === 'fund') return 'gift';
  if (kind === 'hundi' || kind === 'repay') return 'hundi';
  return 'tap';
}
