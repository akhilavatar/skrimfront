/**
 * Vanara Veer — sounds, all made in code with Web Audio (no files): a
 * bansuri-like flute (two voices, a breath at the start of each note, a
 * slide up into long notes) playing each kingdom's tune over a tanpura drone
 * and a dhol beat with manjira, a shehnai-like reed for the bell, and short
 * effects for jumps, swings, hits and more, each a little different every
 * time. The music builds up near a boss: more drums and manjira, a little
 * faster.
 */
import type { GameEvent } from './engine';

const KEY = 'vanara_sound_v1';
export interface SoundSettings { music: boolean; effects: boolean }
export const DEFAULT_SOUND: SoundSettings = { music: true, effects: true };
export function loadSound(): SoundSettings { try { return { ...DEFAULT_SOUND, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return DEFAULT_SOUND; } }
export function saveSound(s: SoundSettings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

const SA = 261.63;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16].map((st) => SA * Math.pow(2, st / 12));
/** Each kingdom's tune: scale steps (-1 = rest), speed, flute tone. */
export const TUNES: { notes: number[]; bpm: number; tone?: OscillatorType }[] = [
  { notes: [0, 2, 4, 2, 3, 4, 5, -1, 4, 3, 2, 0, 2, 3, 2, -1], bpm: 118 },                     // 1 Aranya: a jungle romp
  { notes: [3, 4, 5, 4, 3, 2, 0, -1, 2, 3, 4, 3, 2, 0, 2, -1], bpm: 104, tone: 'triangle' },   // 2 Gramya: village harvest song
  { notes: [5, 5, 4, 5, 6, 5, 4, -1, 3, 4, 5, 4, 3, 2, 3, -1], bpm: 124, tone: 'triangle' },   // 3 Rajgarh: a fort march
  { notes: [0, 2, 3, -1, 3, 4, 3, 2, 0, -1, 2, 0, -1, 0, 2, -1], bpm: 108 },                  // 4 Marubhumi: desert folk
  { notes: [5, -1, 7, 5, 4, -1, 2, -1, 4, 5, 4, 2, 0, -1, 2, -1], bpm: 100 },                 // 5 Himadri: mountain air
  { notes: [0, 2, 4, 2, 0, 2, 4, -1, 5, 4, 2, 4, 5, 7, 5, -1], bpm: 126 },                    // 6 Sagarika: a boat song
  { notes: [3, -1, 4, 3, 2, -1, 0, -1, 2, 3, 4, -1, 5, 4, 3, -1], bpm: 92 },                  // 7 Devgarh: slow temple-town evening
  { notes: [2, 4, 2, 0, 2, 4, 5, -1, 4, 2, 4, 5, 7, 5, 4, -1], bpm: 132, tone: 'square' },    // 8 Navabharat: city beat
  { notes: [5, 7, 5, 4, 5, 7, -1, 7, 5, 4, 2, 4, 5, -1, 4, -1], bpm: 112 },                   // 9 Akashlok: floating, high notes
  { notes: [0, 0, 3, 0, 4, 3, 0, -1, 0, 0, 3, 4, 5, 4, 3, -1], bpm: 140, tone: 'sawtooth' },  // 10 Mahayudh: the last battle
];

export class GameSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private beat = 0;
  private nextTime = 0;
  private droneTime = 0;
  private droneStep = 0;
  /** 0: normal, 1: a boss is near, 2: the boss fight */
  private intensity = 0;
  private noiseBuf: AudioBuffer | null = null;
  constructor(private set: SoundSettings, private kingdom: number, private boss = false) {}
  /** The music builds up near a boss (0 normal, 1 near, 2 fighting). */
  setIntensity(n: 0 | 1 | 2) { this.intensity = n; }
  /** A little variety: the same sound a few percent higher or lower each time. */
  private vary(f: number, by = 0.06) { return f * (1 + (Math.random() * 2 - 1) * by); }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.7; this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.22; this.musicGain.connect(this.master);
    } catch { this.ctx = null; }
    return this.ctx;
  }
  /** Call from a tap (browsers only allow sound after one). */
  start() {
    const ctx = this.ensure(); if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (this.set.music && !this.timer) { this.nextTime = ctx.currentTime + 0.1; this.droneTime = ctx.currentTime + 0.05; this.timer = setInterval(() => this.schedule(), 100); }
  }
  stopMusic() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
  dispose() { this.stopMusic(); void this.ctx?.close().catch(() => {}); this.ctx = null; }

  private schedule() {
    const ctx = this.ctx; if (!ctx || !this.musicGain) return;
    const tune = TUNES[Math.max(0, this.kingdom - 1) % TUNES.length];
    const fight = this.intensity >= 2, near = this.intensity >= 1;
    const spb = 60 / (tune.bpm + (fight ? 20 : near ? 8 : 0)) / 2;
    // the tanpura: Pa, Sa, Sa, low Sa, plucked one after another, ringing on
    while (this.droneTime < ctx.currentTime + 0.3) {
      const notes = [SA * 0.75, SA, SA, SA * 0.5];
      this.tanpura(notes[this.droneStep % 4], this.droneTime);
      this.droneStep++; this.droneTime += 0.62;
    }
    while (this.nextTime < ctx.currentTime + 0.3) {
      const n = tune.notes[this.beat % tune.notes.length];
      const nextN = tune.notes[(this.beat + 1) % tune.notes.length];
      // a long note (the next step is a rest) slides up into its pitch, like a bansuri player's meend
      if (n >= 0) this.flute(SCALE[n], this.nextTime, nextN < 0 ? spb * 1.9 : spb * 0.95, tune.tone, nextN < 0 && n > 0 ? SCALE[n - 1] : 0);
      const b8 = this.beat % 8;
      if (b8 === 0 || b8 === 5 || (fight && b8 === 3)) this.drum(this.nextTime, true);
      else if (b8 === 2 || b8 === 6 || (near && b8 === 7)) this.drum(this.nextTime, false);
      if (near ? b8 % 2 === 1 : b8 === 4) this.manjira(this.nextTime, near ? 0.12 : 0.07);
      this.beat++; this.nextTime += spb;
    }
  }
  private flute(freq: number, t: number, dur: number, tone: OscillatorType = 'sine', from = 0) {
    const ctx = this.ctx!;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(tone === 'sine' ? 0.42 : 0.22, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    g.connect(this.musicGain!);
    // two voices: the main one and a soft one an octave up, a hair out of tune (a fuller, breathier sound)
    for (const [mult, vol, type] of [[1, 1, tone], [2.004, 0.18, 'triangle']] as const) {
      const o = ctx.createOscillator(); o.type = type as OscillatorType;
      if (from > 0) { o.frequency.setValueAtTime(from * mult, t); o.frequency.exponentialRampToValueAtTime(freq * mult, t + Math.min(0.12, dur * 0.3)); }
      else o.frequency.setValueAtTime(freq * mult, t);
      // vibrato that comes in after the start of the note, as a player's would
      const vib = ctx.createOscillator(); vib.frequency.value = 5.2; const vg = ctx.createGain();
      vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(freq * mult * 0.012, t + Math.min(0.25, dur * 0.6));
      vib.connect(vg); vg.connect(o.frequency);
      const og = ctx.createGain(); og.gain.value = vol; o.connect(og); og.connect(g);
      o.start(t); vib.start(t); o.stop(t + dur + 0.02); vib.stop(t + dur + 0.02);
    }
    // the breath at the start of the note
    this.noiseAt(t, 0.06, 0.05, freq * 3, this.musicGain!);
  }
  /** One tanpura string: a buzzy pluck through a soft filter that rings for a few seconds. */
  private tanpura(freq: number, t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 6, t); f.frequency.exponentialRampToValueAtTime(freq * 2, t + 2.4); f.Q.value = 2;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 2.6);
    o.connect(f); f.connect(g); g.connect(this.musicGain!); o.start(t); o.stop(t + 2.7);
  }
  /** Manjira: two small cymbals, a bright short shimmer. */
  private manjira(t: number, vol: number) {
    this.noiseAt(t, 0.09, vol, 7000, this.musicGain!, 'highpass');
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.frequency.value = 3150; const g = ctx.createGain();
    g.gain.setValueAtTime(vol * 0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g); g.connect(this.musicGain!); o.start(t); o.stop(t + 0.27);
  }
  /** A short burst of filtered noise at time t (one shared noise buffer). */
  private noiseAt(t: number, dur: number, vol: number, freq: number, out: AudioNode, type: BiquadFilterType = 'bandpass') {
    const ctx = this.ctx!;
    if (!this.noiseBuf) { const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b; }
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(out); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }
  private drum(t: number, low: boolean) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(low ? 110 : 220, t); o.frequency.exponentialRampToValueAtTime(low ? 50 : 140, t + 0.18);
    const g = ctx.createGain(); g.gain.setValueAtTime(low ? 0.9 : 0.45, t); g.gain.exponentialRampToValueAtTime(0.001, t + (low ? 0.3 : 0.12));
    o.connect(g); g.connect(this.musicGain!); o.start(t); o.stop(t + 0.32);
    // the slap of the hand on the skin
    this.noiseAt(t, low ? 0.05 : 0.04, low ? 0.25 : 0.3, low ? 400 : 1800, this.musicGain!);
  }
  private reed(freqs: number[], step: number) {
    const ctx = this.ctx!; const t = ctx.currentTime;
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const flt = ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = f * 2; flt.Q.value = 3;
      const g = ctx.createGain(); const st = t + i * step; g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.35, st + 0.03); g.gain.exponentialRampToValueAtTime(0.001, st + step * 1.4);
      o.connect(flt); flt.connect(g); g.connect(this.master!); o.start(st); o.stop(st + step * 1.5);
    });
  }
  /** A temple bell: the strike, then partials that ring out and beat slowly against each other. */
  private bell(base = 660) {
    const ctx = this.ctx!; const t = ctx.currentTime;
    this.noiseAt(t, 0.05, 0.4, 3000, this.master!);
    [1, 1.007, 2.4, 3.9, 5.4, 6.8].forEach((m, i) => {
      const o = ctx.createOscillator(); o.frequency.value = base * m;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.28 / (i + 1), t); g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.6, 2.8 - i * 0.4));
      o.connect(g); g.connect(this.master!); o.start(t); o.stop(t + 2.9);
    });
  }
  /** Picking a fruit: a juicy pop (a quick rising tone and a tiny wet click). */
  private pop() {
    const t = this.ctx!.currentTime;
    this.blip(this.vary(520), this.vary(1100), 0.08, 'sine', 0.35);
    this.noiseAt(t, 0.03, 0.15, 2500, this.master!);
  }
  private blip(from: number, to: number, dur: number, type: OscillatorType = 'triangle', vol = 0.4) {
    const ctx = this.ctx!; const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master!); o.start(t); o.stop(t + dur + 0.02);
  }
  private noise(dur: number, vol = 0.3, freq = 800) {
    const ctx = this.ctx!; const t = ctx.currentTime;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master!); src.start(t);
  }

  /** Plays the sounds for what just happened in the game. */
  play(events: GameEvent[]) {
    if (!this.set.effects || !events.length) return;
    const ctx = this.ensure(); if (!ctx || !this.master) return;
    for (const e of events) {
      switch (e) {
        case 'jump': this.blip(this.vary(420), this.vary(760), 0.14); break;
        case 'jump2': this.blip(this.vary(560), this.vary(980), 0.14); break;
        case 'land': this.noiseAt(ctx.currentTime, 0.06, 0.12, this.vary(300, 0.15), this.master); break;
        case 'jump3': this.blip(700, 1300, 0.18, 'sine'); break;
        case 'grab': this.blip(300, 380, 0.08, 'square', 0.15); break;
        case 'release': this.noise(0.15, 0.2, 1500); break;
        case 'swing': this.noise(0.08, 0.25, 900); break;
        case 'combo3': this.noise(0.15, 0.4, 600); this.drum(ctx.currentTime, true); break;
        case 'throw': this.noise(0.1, 0.25, 2000); break;
        case 'quake': this.drum(ctx.currentTime, true); break;
        case 'dash': this.noise(0.18, 0.3, 2500); break;
        case 'spin': this.noise(0.3, 0.3, 1200); break;
        case 'hitCreature': this.blip(this.vary(500, 0.1), this.vary(300, 0.1), 0.08, 'square', 0.2); this.noiseAt(ctx.currentTime, 0.05, 0.25, this.vary(1200, 0.2), this.master); break;
        case 'clang': this.blip(1200, 900, 0.1, 'square', 0.15); break;
        case 'calm': this.blip(660, 990, 0.25, 'sine', 0.35); this.reed([SCALE[4] * 2, SCALE[5] * 2], 0.08); break;
        case 'free': this.reed([SCALE[2] * 2, SCALE[4] * 2], 0.1); break;
        case 'smash': this.noise(0.4, 0.5, 300); break;
        case 'kaudi': this.pop(); break;
        case 'jamun': this.blip(880, 1320, 0.15, 'sine', 0.35); break;
        case 'checkpoint': this.reed([SCALE[0] * 2, SCALE[2] * 2], 0.12); break;
        case 'power': this.noise(0.5, 0.4, 700); break;
        case 'bossStomp': this.drum(ctx.currentTime, true); this.noise(0.3, 0.4, 200); break;
        case 'bossCharge': this.blip(150, 90, 0.4, 'sawtooth', 0.25); break;
        case 'bossDizzy': this.blip(900, 1400, 0.3, 'sine', 0.2); break;
        case 'bossCalm': this.stopMusic(); this.reed([SCALE[0] * 2, SCALE[2] * 2, SCALE[4] * 2], 0.18); break;
        case 'hit': this.blip(220, 90, 0.25, 'square', 0.25); break;
        case 'fall': this.blip(500, 80, 0.5, 'sine', 0.35); break;
        case 'win': this.stopMusic(); this.bell(); this.reed([SCALE[0] * 2, SCALE[2] * 2, SCALE[3] * 2, SCALE[5] * 2], 0.16); break;
        case 'lose': this.stopMusic(); this.blip(300, 120, 0.6, 'triangle', 0.3); break;
        default: break;
      }
    }
  }
}

// ---- picture quality (this phone only)
export type QualityPref = 'auto' | 'low' | 'medium' | 'high';
const QKEY = 'vanara_quality_v1';
export function loadQuality(): QualityPref { try { const v = localStorage.getItem(QKEY) as QualityPref | null; return v && ['auto', 'low', 'medium', 'high'].includes(v) ? v : 'auto'; } catch { return 'auto'; } }
export function saveQuality(q: QualityPref) { try { localStorage.setItem(QKEY, q); localStorage.removeItem(AUTO_KEY); } catch { /* ignore */ } }

/**
 * Automatic picture: a first guess from the phone (cores and memory), then a
 * speed check during the first seconds of play. A slow check steps the
 * picture down and remembers the result on this phone (choosing a quality in
 * settings starts over).
 */
const AUTO_KEY = 'vanara_auto_quality_v1';
export type Quality = 'low' | 'medium' | 'high';
const RANK: Record<Quality, number> = { low: 0, medium: 1, high: 2 };
/** A graphics chip that can run High: a separate graphics card, or Apple's own chips. */
export function strongGpu(gpu: string): boolean {
  return /nvidia|geforce|rtx|gtx|quadro|radeon\s*(rx|pro)|apple/i.test(gpu);
}
export function guessQuality(cores: number, memGb: number, touch: boolean, gpu = ''): Quality {
  if (cores <= 4 || memGb <= 3) return 'low';
  // most phones have 8 cores, even cheap ones: start phones at medium; the speed check can only step down
  if (touch || cores <= 6) return 'medium';
  // computers start at High only with a strong graphics chip; built-in chips (Intel UHD and the like) start at Medium
  return strongGpu(gpu) ? 'high' : 'medium';
}
export function loadAutoResult(): Quality | null { try { const v = localStorage.getItem(AUTO_KEY) as Quality | null; return v && v in RANK ? v : null; } catch { return null; } }
export function saveAutoResult(q: Quality) { try { localStorage.setItem(AUTO_KEY, q); } catch { /* ignore */ } }
/** The lighter of two levels. */
export function lighterOf(a: Quality, b: Quality): Quality { return RANK[a] <= RANK[b] ? a : b; }
/** Frames a second the speed check wants, at the current level, before it lets it stay. */
export const SPEED_CHECK = { seconds: 3, minFps: 50, veryLow: 40 };
