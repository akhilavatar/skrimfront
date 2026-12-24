/**
 * Vikram aur Betaal — night sounds, all made in code with Web Audio (no
 * files): crickets and a far-off owl, a soft flute tune in a night raag,
 * Betaal's "ha ha ha" when he flies back, a little chime for a right answer,
 * and a tap for each choice.
 */
const KEY = 'betaal_sound_v1';
export interface SoundSettings { music: boolean; effects: boolean }
export const DEFAULT_SOUND: SoundSettings = { music: true, effects: true };
export function loadSound(): SoundSettings { try { return { ...DEFAULT_SOUND, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return DEFAULT_SOUND; } }
export function saveSound(s: SoundSettings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

const SA = 220;
/** A gentle night scale (like Raag Yaman's notes), as semitones from Sa. */
const SCALE = [0, 2, 4, 6, 7, 9, 11, 12].map((st) => SA * Math.pow(2, st / 12));
const TUNE = [4, -1, 5, 4, 2, -1, 1, 2, 4, -1, -1, 2, 1, 0, -1, -1, 0, 1, 2, 4, 5, -1, 4, -1, 2, 1, 2, -1, -1, -1];

export class BetaalSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private night: ReturnType<typeof setInterval> | null = null;
  private beat = 0;
  private nextTime = 0;
  constructor(private set: SoundSettings) {}

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.6; this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.1; this.musicGain.connect(this.master);
    } catch { this.ctx = null; }
    return this.ctx;
  }
  /** Call from a tap (browsers only allow sound after one). */
  start() {
    const ctx = this.ensure(); if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (this.set.music && !this.timer) { this.nextTime = ctx.currentTime + 0.1; this.timer = setInterval(() => this.schedule(), 150); }
    if (this.set.effects && !this.night) this.night = setInterval(() => this.nightSounds(), 900);
  }
  stop() { if (this.timer) { clearInterval(this.timer); this.timer = null; } if (this.night) { clearInterval(this.night); this.night = null; } }
  dispose() { this.stop(); void this.ctx?.close().catch(() => {}); this.ctx = null; }
  setSettings(s: SoundSettings) { this.set = s; this.stop(); if (s.music || s.effects) this.start(); }

  private schedule() {
    const ctx = this.ctx; if (!ctx || !this.musicGain) return;
    const step = 0.45;
    while (this.nextTime < ctx.currentTime + 0.6) {
      const n = TUNE[this.beat % TUNE.length];
      if (n >= 0) this.flute(SCALE[n], this.nextTime, step * 1.8);
      if (this.beat % 8 === 0) this.drone(this.nextTime, step * 8);
      this.beat++; this.nextTime += step;
    }
  }
  private flute(freq: number, at: number, len: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain(), vib = ctx.createOscillator(), vg = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    vib.frequency.value = 5; vg.gain.value = freq * 0.006; vib.connect(vg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5, at + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(this.musicGain!); o.start(at); vib.start(at); o.stop(at + len + 0.05); vib.stop(at + len + 0.05);
  }
  private drone(at: number, len: number) {
    const ctx = this.ctx!;
    for (const f of [SA / 2, SA * 0.75]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.18, at + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g).connect(this.musicGain!); o.start(at); o.stop(at + len + 0.1);
    }
  }
  private nightSounds() {
    const ctx = this.ctx; if (!ctx || !this.master || !this.set.effects) return;
    const t = ctx.currentTime;
    // a cricket: a few quick high chirps
    if (Math.random() < 0.7) for (let i = 0; i < 3; i++) this.beep(4200 + Math.random() * 300, t + i * 0.06, 0.035, 0.03, 'square');
    // now and then a far-off owl: two soft low hoots
    if (Math.random() < 0.06) { this.hoot(t + 0.2); this.hoot(t + 0.75); }
  }
  private hoot(at: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(420, at); o.frequency.linearRampToValueAtTime(380, at + 0.35);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.08, at + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.4);
    o.connect(g).connect(this.master!); o.start(at); o.stop(at + 0.45);
  }
  private beep(freq: number, at: number, len: number, vol: number, type: OscillatorType = 'sine') {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(this.master!); o.start(at); o.stop(at + len + 0.02);
  }
  /** A light tap when a choice is picked. */
  tap() { if (!this.set.effects || !this.ensure()) return; this.beep(660, this.ctx!.currentTime, 0.06, 0.12, 'triangle'); }
  /** A rising chime for a right answer. */
  right() {
    if (!this.set.effects || !this.ensure()) return;
    const t = this.ctx!.currentTime;
    [0, 4, 7, 12].forEach((st, i) => this.beep(SA * 2 * Math.pow(2, st / 12), t + i * 0.09, 0.5, 0.18));
  }
  /** Betaal's "ha ha ha" as he flies back to the tree. */
  laugh() {
    if (!this.set.effects || !this.ensure()) return;
    const ctx = this.ctx!, t = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const at = t + 0.15 + i * 0.22, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(520 - i * 30, at); o.frequency.exponentialRampToValueAtTime(300 - i * 20, at + 0.16);
      f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.25, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.17);
      o.connect(f).connect(g).connect(this.master!); o.start(at); o.stop(at + 0.2);
    }
  }
}
