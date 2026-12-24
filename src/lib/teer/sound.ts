/**
 * Swayamvar Teer — sounds, all made in code with Web Audio (no files): the
 * bow creaking as it is drawn, the string's twang, the arrow's whoosh, the
 * thunk of a hit, the crowd for an eye, a soft "ohh" for a miss, and a slow
 * shehnai-like tune behind the contest.
 */
const KEY = 'teer_sound_v1';
export interface SoundSettings { music: boolean; effects: boolean }
export const DEFAULT_SOUND: SoundSettings = { music: true, effects: true };
export function loadSound(): SoundSettings { try { return { ...DEFAULT_SOUND, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return DEFAULT_SOUND; } }
export function saveSound(s: SoundSettings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

const SA = 261.63;
const RAAG = [0, 1, 4, 5, 7, 8, 11, 12].map((st) => SA * Math.pow(2, st / 12)); // a Bhairav-like scale
const TUNE = [0, 1, 2, 3, 4, -1, 3, 2, 1, 2, 0, -1, 4, 5, 7, 5, 4, 3, 2, -1];

export class TeerSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private beat = 0;
  private nextTime = 0;
  private creak: { osc: OscillatorNode; gain: GainNode } | null = null;
  constructor(private set: SoundSettings) {}

  private amb: AudioBufferSourceNode | null = null;
  /** The arena's background sound: rain, a crowd, or desert wind (none in calm arenas). */
  ambience(fx: { rain?: number; crowd?: boolean; sand?: number; lamps?: boolean }) {
    if (this.amb || !this.set.effects || !this.ensure()) return;
    const kind = fx.rain ? 'rain' : fx.crowd ? 'crowd' : fx.sand ? 'wind' : null;
    if (!kind) return;
    const ctx = this.ctx!, src = this.noise(4), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.loop = true;
    f.type = kind === 'rain' ? 'highpass' : kind === 'crowd' ? 'bandpass' : 'lowpass';
    f.frequency.value = kind === 'rain' ? 1800 : kind === 'crowd' ? 700 : 500;
    g.gain.value = kind === 'rain' ? 0.08 : kind === 'crowd' ? 0.06 : 0.07;
    src.connect(f).connect(g).connect(this.master!); src.start();
    this.amb = src;
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.6; this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.12; this.musicGain.connect(this.master);
    } catch { this.ctx = null; }
    return this.ctx;
  }
  /** Call from a tap (browsers only allow sound after one). */
  start() {
    const ctx = this.ensure(); if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (this.set.music && !this.timer) { this.nextTime = ctx.currentTime + 0.1; this.timer = setInterval(() => this.schedule(), 120); }
  }
  stopMusic() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
  dispose() { this.stopMusic(); this.drawing(false); try { this.amb?.stop(); } catch { /* ignore */ } this.amb = null; void this.ctx?.close().catch(() => {}); this.ctx = null; }
  setSettings(s: SoundSettings) { this.set = s; if (!s.music) this.stopMusic(); else this.start(); }

  private schedule() {
    const ctx = this.ctx; if (!ctx || !this.musicGain) return;
    const step = 60 / 72 / 2;
    while (this.nextTime < ctx.currentTime + 0.4) {
      const n = TUNE[this.beat % TUNE.length];
      if (n >= 0) this.reed(RAAG[n % RAAG.length] * (n >= RAAG.length ? 2 : 1), this.nextTime, step * 1.9);
      if (this.beat % 4 === 0) this.drone(this.nextTime, step * 4);
      this.beat++; this.nextTime += step;
    }
  }
  /** a reedy note, a little like a shehnai */
  private reed(f: number, at: number, len: number) {
    const ctx = this.ctx!, g = ctx.createGain(), o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), bp = ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = f;
    lfo.frequency.value = 5.5; lg.gain.value = f * 0.012; lfo.connect(lg).connect(o.frequency);
    bp.type = 'bandpass'; bp.frequency.value = f * 2.2; bp.Q.value = 1.4;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.5, at + 0.06); g.gain.setValueAtTime(0.5, at + len * 0.7); g.gain.linearRampToValueAtTime(0, at + len);
    o.connect(bp).connect(g).connect(this.musicGain!);
    o.start(at); lfo.start(at); o.stop(at + len + 0.05); lfo.stop(at + len + 0.05);
  }
  private drone(at: number, len: number) {
    const ctx = this.ctx!, g = ctx.createGain(), o = ctx.createOscillator();
    o.type = 'triangle'; o.frequency.value = SA / 2;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.25, at + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(this.musicGain!); o.start(at); o.stop(at + len + 0.05);
  }
  private noise(len: number): AudioBufferSourceNode {
    const ctx = this.ctx!, buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = buf; return s;
  }
  private fx(): boolean { return this.set.effects && !!this.ensure() && !!this.master; }

  /** the bow creaks while it is drawn; `amount` 0 to 1 raises the pitch */
  drawing(on: boolean, amount = 0) {
    if (!on) { if (this.creak) { try { this.creak.gain.gain.value = 0; this.creak.osc.stop(); } catch { /* ignore */ } this.creak = null; } return; }
    if (!this.fx()) return;
    const ctx = this.ctx!;
    if (!this.creak) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sawtooth'; gain.gain.value = 0.03; osc.connect(gain).connect(this.master!); osc.start();
      this.creak = { osc, gain };
    }
    this.creak.osc.frequency.value = 40 + amount * 50;
    this.creak.gain.gain.value = amount >= 1 ? 0.012 : 0.03;
  }
  twang() {
    this.drawing(false);
    if (!this.fx()) return;
    const ctx = this.ctx!, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.25);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(this.master!); o.start(t); o.stop(t + 0.4);
    const n = this.noise(0.45), hp = ctx.createBiquadFilter(), ng = ctx.createGain();
    hp.type = 'bandpass'; hp.frequency.setValueAtTime(2500, t); hp.frequency.exponentialRampToValueAtTime(600, t + 0.45);
    ng.gain.setValueAtTime(0.25, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    n.connect(hp).connect(ng).connect(this.master!); n.start(t);
  }
  hit(kind: 'eye' | 'head' | 'fish' | 'miss') {
    if (!this.fx()) return;
    const ctx = this.ctx!, t = ctx.currentTime;
    if (kind === 'miss') {
      // a soft splash and a disappointed crowd
      const n = this.noise(0.4), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      lp.type = 'lowpass'; lp.frequency.value = 900; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      n.connect(lp).connect(g).connect(this.master!); n.start(t);
      this.crowd(0.6, 300, 0.12);
      return;
    }
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g).connect(this.master!); o.start(t); o.stop(t + 0.2);
    if (kind === 'eye') { this.crowd(1.6, 1100, 0.35); this.bell(t + 0.1); }
    else if (kind === 'head') this.crowd(1, 900, 0.2);
  }
  private crowd(len: number, freq: number, vol: number) {
    const ctx = this.ctx!, t = ctx.currentTime, n = this.noise(len), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(bp).connect(g).connect(this.master!); n.start(t);
  }
  private bell(at: number) {
    const ctx = this.ctx!;
    [1, 2.4, 3.9].forEach((m, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880 * m; g.gain.setValueAtTime(0.15 / (i + 1), at); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
      o.connect(g).connect(this.master!); o.start(at); o.stop(at + 1.5);
    });
  }
}
