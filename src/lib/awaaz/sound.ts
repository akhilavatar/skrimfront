/**
 * Awaaz Uchhal — sounds, all made in code with Web Audio (no music files):
 * a dhol-like drum, a bansuri-like flute playing a pentatonic tune, and a
 * shehnai-like reed for the finish. Short effects for jumps, shells, hits.
 *
 * In voice mode the music is off unless you turn it on, and effects are
 * quieter, so the game's own sounds don't make the hen jump (earphones help).
 */
import type { GameEvent } from './engine';

const KEY = 'awaaz_sound_v1';
export interface SoundSettings { music: boolean; effects: boolean; musicInVoice: boolean }
export const DEFAULT_SOUND: SoundSettings = { music: true, effects: true, musicInVoice: false };
export function loadSound(): SoundSettings { try { return { ...DEFAULT_SOUND, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return DEFAULT_SOUND; } }
export function saveSound(s: SoundSettings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

/** Notes of a pentatonic scale (Sa Re Ga Pa Dha), in Hz, around middle Sa = 261.6. */
const SA = 261.63;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16].map((st) => SA * Math.pow(2, st / 12));
/**
 * Each world's tune: scale steps (-1 = rest), speed in beats per minute and
 * the flute's tone ('sine' = bansuri, 'triangle' = brighter, like a pipe).
 */
export const TUNES: { notes: number[]; bpm: number; tone?: OscillatorType }[] = [
  // 1 Gaon ki Gali: easy village walk
  { notes: [0, 2, 3, 2, 4, 3, 2, -1, 0, 2, 3, 4, 5, 4, 3, -1], bpm: 112 },
  // 2 Khet aur Nahar: harvest song, a little slower, with a brighter pipe
  { notes: [3, 4, 5, 4, 3, 2, 0, -1, 2, 3, 4, 3, 2, 0, 2, -1], bpm: 104, tone: 'triangle' },
  // 3 Mela: quick and happy, like a fair band
  { notes: [5, 4, 5, 6, 5, 4, 3, -1, 4, 3, 2, 3, 4, 5, 4, -1], bpm: 132 },
  // 4 Railway Platform: a steady chugging line, like wheels on the rails
  { notes: [0, 0, 2, -1, 3, 3, 2, -1, 0, 0, 2, -1, 4, 3, 2, -1], bpm: 120, tone: 'triangle' },
  // 5 Ghat: a slow evening bansuri by the river
  { notes: [3, -1, 4, 3, 2, -1, 0, -1, 2, 3, 4, -1, 5, 4, 3, -1], bpm: 92 },
  // 6 Monsoon Mumbai: a rainy-day tune that skips along
  { notes: [2, 4, 2, 0, 2, 4, 5, -1, 4, 2, 4, 5, 7, 5, 4, -1], bpm: 116, tone: 'triangle' },
  // 7 Pahadi Raste: a hill folk tune with long high notes
  { notes: [5, -1, 7, 5, 4, -1, 2, -1, 4, 5, 4, 2, 0, -1, 2, -1], bpm: 100 },
  // 8 Thar: a desert folk line over a steady beat
  { notes: [0, 2, 3, -1, 3, 4, 3, 2, 0, -1, 2, 0, -1, 0, 2, -1], bpm: 108, tone: 'triangle' },
  // 9 Backwaters: a rowing song, strong on every beat like a boat crew
  { notes: [0, 2, 4, 2, 0, 2, 4, -1, 5, 4, 2, 4, 5, 7, 5, -1], bpm: 126 },
  // 10 Navabharat 2047: the village tune of world 1, played fast on a bright synth
  { notes: [0, 2, 3, 2, 4, 3, 2, 4, 5, 4, 5, 7, 5, 4, 3, -1], bpm: 136, tone: 'square' },
];

export class GameSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private beat = 0;
  private nextTime = 0;
  constructor(private set: SoundSettings, private voice: boolean, private world: number) {}

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.voice ? 0.35 : 0.8; this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.25; this.musicGain.connect(this.master);
    } catch { this.ctx = null; }
    return this.ctx;
  }

  /** Call from a tap (browsers only allow sound after one). */
  start() {
    const ctx = this.ensure(); if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    const musicOn = this.set.music && (!this.voice || this.set.musicInVoice);
    if (musicOn && !this.timer) {
      this.nextTime = ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.schedule(), 100);
    }
  }
  stopMusic() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
  dispose() { this.stopMusic(); void this.ctx?.close().catch(() => {}); this.ctx = null; }

  private schedule() {
    const ctx = this.ctx; if (!ctx || !this.musicGain) return;
    const tune = TUNES[Math.max(0, this.world - 1) % TUNES.length];
    const spb = 60 / tune.bpm / 2; // eighth notes
    while (this.nextTime < ctx.currentTime + 0.3) {
      const n = tune.notes[this.beat % tune.notes.length];
      if (n >= 0) this.flute(SCALE[n], this.nextTime, spb * 0.95, this.musicGain, tune.tone);
      // dhol: "dha" on 1 and 5, "na" on 3 and 7
      const b8 = this.beat % 8;
      if (b8 === 0 || b8 === 5) this.drum(this.nextTime, true, this.musicGain);
      else if (b8 === 2 || b8 === 6) this.drum(this.nextTime, false, this.musicGain);
      this.beat++;
      this.nextTime += spb;
    }
  }

  private flute(freq: number, t: number, dur: number, out: AudioNode, tone: OscillatorType = 'sine') {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = tone; o.frequency.setValueAtTime(freq, t);
    const vib = ctx.createOscillator(); vib.frequency.value = 5.5; const vg = ctx.createGain(); vg.gain.value = freq * 0.012; vib.connect(vg); vg.connect(o.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.04); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(out); o.start(t); vib.start(t); o.stop(t + dur + 0.02); vib.stop(t + dur + 0.02);
  }
  private drum(t: number, low: boolean, out: AudioNode) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(low ? 110 : 220, t); o.frequency.exponentialRampToValueAtTime(low ? 50 : 140, t + 0.18);
    const g = ctx.createGain(); g.gain.setValueAtTime(low ? 0.9 : 0.45, t); g.gain.exponentialRampToValueAtTime(0.001, t + (low ? 0.3 : 0.12));
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.32);
  }
  private reed(freqs: number[], t: number, step: number) {
    const ctx = this.ctx!;
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const flt = ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = f * 2; flt.Q.value = 3;
      const g = ctx.createGain(); const st = t + i * step; g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.35, st + 0.03); g.gain.exponentialRampToValueAtTime(0.001, st + step * 1.4);
      o.connect(flt); flt.connect(g); g.connect(this.master!); o.start(st); o.stop(st + step * 1.5);
    });
  }
  private blip(from: number, to: number, dur: number, type: OscillatorType = 'triangle', vol = 0.4) {
    const ctx = this.ctx!; const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master!); o.start(t); o.stop(t + dur + 0.02);
  }

  /** Plays the sounds for what just happened in the game. */
  play(events: GameEvent[]) {
    if (!this.set.effects || !events.length) return;
    const ctx = this.ensure(); if (!ctx || !this.master) return;
    for (const e of events) {
      switch (e) {
        case 'jump': this.blip(420, 760, 0.14); break;
        case 'bounce': this.blip(300, 1100, 0.3, 'sine', 0.5); break;
        case 'kaudi': this.blip(1320, 1760, 0.09, 'sine', 0.3); break;
        case 'checkpoint': this.reed([SCALE[0] * 2, SCALE[2] * 2], ctx.currentTime, 0.12); break;
        case 'hit': this.blip(220, 90, 0.25, 'square', 0.25); break;
        case 'fall': this.blip(500, 80, 0.5, 'sine', 0.35); break;
        case 'win': {
          this.stopMusic();
          this.reed([SCALE[0] * 2, SCALE[2] * 2, SCALE[3] * 2, SCALE[5] * 2], ctx.currentTime, 0.16);
          // a little dhol beat for the finish: dha · na · dha-dha · na
          const t0 = ctx.currentTime;
          [0, 0.18, 0.36, 0.45, 0.63].forEach((d, i) => this.drum(t0 + d, i % 2 === 0, this.master!));
          break;
        }
        case 'lose': this.stopMusic(); this.blip(300, 120, 0.6, 'triangle', 0.3); break;
        case 'rest': this.reed([SCALE[0] * 2, SCALE[3] * 2, SCALE[5] * 2], ctx.currentTime, 0.14); break;
        case 'restart': this.blip(440, 220, 0.4, 'sine', 0.3); break;
        default: break;
      }
    }
  }
}
