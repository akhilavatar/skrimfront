/**
 * Mitti — sounds, all made in code with Web Audio (no files): a gentle
 * folk tune for each region (an ektara-like pluck over a dholak beat), soft
 * rain while it rains, birds now and then, and short sounds for farm jobs.
 */
import type { GameEvent } from './sim';

const KEY = 'mitti_sound_v1';
export interface SoundSettings { music: boolean; effects: boolean }
export const DEFAULT_SOUND: SoundSettings = { music: true, effects: true };
export function loadSound(): SoundSettings { try { return { ...DEFAULT_SOUND, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return DEFAULT_SOUND; } }
export function saveSound(s: SoundSettings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

const SA = 220;
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14].map((st) => SA * Math.pow(2, st / 12));
/** Each region's tune: scale steps (-1 = rest) and speed. */
export const TUNES: { notes: number[]; bpm: number }[] = [
  { notes: [0, 2, 4, 4, 5, 4, 2, -1, 2, 4, 5, 7, 5, 4, 2, -1], bpm: 92 },   // 1 Deccan: a Telangana field song
  { notes: [4, 5, 7, 5, 4, 2, 4, -1, 5, 7, 8, 7, 5, 4, 5, -1], bpm: 100 },  // 2 Godavari: a boat song
  { notes: [0, 0, 2, 4, 2, 0, -1, -1, 4, 4, 5, 7, 5, 4, 2, -1], bpm: 96 },  // 3 Gangetic plain: kajri
  { notes: [7, 5, 4, 5, 7, -1, 8, 7, 5, 4, 2, 4, 5, -1, 4, -1], bpm: 104 }, // 4 Kerala: vanchipattu
  { notes: [0, 2, 3, -1, 3, 4, 3, 2, 0, -1, 2, 0, -1, 0, 2, -1], bpm: 88 }, // 5 Thar: desert folk
  { notes: [4, -1, 7, 5, 4, -1, 2, -1, 4, 5, 4, 2, 0, -1, 2, -1], bpm: 84 },// 6 Himalaya: mountain air
  { notes: [0, 2, 4, 7, 4, 2, 0, -1, 2, 4, 7, 8, 7, 4, 2, -1], bpm: 108 },  // 7 Northeast: bihu-like
  { notes: [5, 4, 2, 4, 5, 7, 5, -1, 4, 2, 0, 2, 4, 5, 4, -1], bpm: 98 },   // 8 Konkan
  { notes: [0, -1, 2, 0, 4, -1, 2, 0, 5, 4, 2, 0, 2, -1, 0, -1], bpm: 90 }, // 9 Central India forest
  { notes: [0, 4, 4, 5, 4, 2, 0, -1, 0, 4, 5, 7, 5, 4, 2, -1], bpm: 120 },  // 10 Punjab: a bhangra beat
];

export class FarmSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private beat = 0;
  private nextTime = 0;
  private rainSrc: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  constructor(private set: SoundSettings, private region: number) {}

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.6; this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.18; this.musicGain.connect(this.master);
    } catch { this.ctx = null; }
    return this.ctx;
  }
  /** Call from a tap (browsers only allow sound after one). */
  start() {
    const ctx = this.ensure(); if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (this.set.music && !this.timer) { this.nextTime = ctx.currentTime + 0.1; this.timer = setInterval(() => this.schedule(), 100); }
  }
  stopMusic() { if (this.timer) { clearInterval(this.timer); this.timer = null; } this.rain(false); }
  dispose() { this.stopMusic(); void this.ctx?.close().catch(() => {}); this.ctx = null; }
  setSettings(s: SoundSettings) { this.set = s; if (!s.music) this.stopMusic(); else this.start(); }

  private schedule() {
    const ctx = this.ctx; if (!ctx || !this.musicGain) return;
    const tune = TUNES[Math.max(0, this.region - 1) % TUNES.length];
    const spb = 60 / tune.bpm / 2;
    while (this.nextTime < ctx.currentTime + 0.3) {
      const n = tune.notes[this.beat % tune.notes.length];
      if (n >= 0) this.pluck(SCALE[n], this.nextTime, spb * 1.8);
      const b8 = this.beat % 8;
      if (b8 === 0 || b8 === 4) this.dholak(this.nextTime, true);
      else if (b8 === 3 || b8 === 6) this.dholak(this.nextTime, false);
      if (this.beat % 64 === 40) this.bird();
      this.beat++; this.nextTime += spb;
    }
  }
  /** A plucked string that fades (an ektara). */
  private pluck(freq: number, t: number, dur: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(freq, t);
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2, t);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.musicGain!); o.start(t); o2.start(t); o.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
  }
  private dholak(t: number, low: boolean) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(low ? 130 : 300, t); o.frequency.exponentialRampToValueAtTime(low ? 60 : 200, t + 0.15);
    const g = ctx.createGain(); g.gain.setValueAtTime(low ? 0.7 : 0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + (low ? 0.25 : 0.1));
    o.connect(g); g.connect(this.musicGain!); o.start(t); o.stop(t + 0.27);
  }
  private blip(from: number, to: number, dur: number, type: OscillatorType = 'triangle', vol = 0.35, delay = 0) {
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
  private noise(dur: number, vol = 0.3, freq = 800) {
    const ctx = this.ctx!; const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf(dur);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master!); src.start(t);
  }
  private bird() { [0, 0.12, 0.24].forEach((d) => this.blip(2400, 3200, 0.08, 'sine', 0.08, d)); }
  private bell() { [1, 2.4, 3.9].forEach((m, i) => this.blip(880 * m, 880 * m * 0.99, 1.2 - i * 0.3, 'sine', 0.2 / (i + 1))); }

  /** Soft rain while it rains. */
  rain(on: boolean) {
    if (!this.set.effects) on = false;
    const ctx = on ? this.ensure() : this.ctx; if (!ctx || !this.master) return;
    if (on && !this.rainSrc) {
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf(2); src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1200;
      const g = ctx.createGain(); g.gain.value = 0.06;
      src.connect(f); f.connect(g); g.connect(this.master); src.start();
      this.rainSrc = src; this.rainGain = g;
    } else if (!on && this.rainSrc) {
      try { this.rainSrc.stop(); } catch { /* already stopped */ }
      this.rainSrc = null; this.rainGain = null;
    }
  }

  /** Plays the sounds for what just happened on the farm. */
  play(events: GameEvent[]) {
    if (!this.set.effects || !events.length) return;
    const ctx = this.ensure(); if (!ctx || !this.master) return;
    for (const e of new Set(events)) {
      switch (e) {
        case 'plough': case 'bullockPlough': this.noise(0.2, 0.35, 250); break;
        case 'sow': this.blip(600, 900, 0.08, 'sine', 0.2); break;
        case 'water': case 'drip': this.noise(0.25, 0.25, 1800); break;
        case 'harvest': this.blip(520, 780, 0.15, 'triangle', 0.3); this.blip(780, 1040, 0.15, 'triangle', 0.25, 0.1); break;
        case 'ripe': this.blip(1040, 1300, 0.12, 'sine', 0.15); break;
        case 'wither': this.blip(400, 200, 0.4, 'sine', 0.2); break;
        case 'mulch': case 'compost': this.noise(0.15, 0.2, 500); break;
        case 'jeevamrut': case 'brew': case 'brewed': this.blip(300, 450, 0.2, 'sine', 0.2); break;
        case 'bund': case 'dig': this.noise(0.3, 0.35, 200); break;
        case 'pests': this.blip(180, 190, 0.4, 'sawtooth', 0.05); break;
        case 'neem': this.noise(0.3, 0.2, 3000); break;
        case 'perch': this.bird(); break;
        case 'pestsLeft': this.bird(); break;
        case 'feed': this.blip(160, 120, 0.5, 'sawtooth', 0.08); break;
        case 'sell': this.blip(1320, 1760, 0.09, 'sine', 0.25); this.blip(1760, 2200, 0.09, 'sine', 0.2, 0.08); break;
        case 'give': case 'saveSeed': this.blip(660, 990, 0.25, 'sine', 0.25); break;
        case 'festival': this.bell(); break;
        case 'tired': case 'nope': this.blip(240, 200, 0.12, 'square', 0.08); break;
        case 'flood': this.noise(0.8, 0.3, 300); break;
        case 'heat': this.blip(200, 180, 0.6, 'sine', 0.05); break;
        default: break;
      }
    }
  }
}
