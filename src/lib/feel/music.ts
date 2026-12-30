/**
 * The feel kit: background music made in code (Web Audio, no files, so no
 * licence to buy). A soft loop on an Indian-sounding scale: a drone, a slow
 * bass, a gentle melody and light percussion, at a tempo and mood per game
 * and per line. It gets quieter (ducks) when the game asks, for station
 * announcements and important sounds.
 *
 * This is a placeholder until real music is chosen: `setTrackUrl` lets a
 * game play a music file instead later (a licensed loop), with the same
 * switch, volume and ducking.
 */
import { loadFeel } from './switches';

export type Mood = 'bright' | 'calm' | 'night' | 'drive' | 'festival' | 'space' | 'rain';
export interface Style { mood: Mood; bpm: number; root: number }

/** Scales as semitones from the root (raga-like colours, kept simple). */
const SCALES: Record<Mood, number[]> = {
  bright: [0, 2, 4, 7, 9, 12],           // like Bhupali
  calm: [0, 2, 5, 7, 9, 12],
  night: [0, 1, 4, 5, 7, 8, 11, 12],     // like Bhairav
  drive: [0, 2, 4, 5, 7, 9, 10, 12],     // like Khamaj
  festival: [0, 2, 4, 7, 9, 12, 14],
  space: [0, 2, 7, 9, 12, 14],
  rain: [0, 2, 3, 7, 9, 10, 12],         // like Kafi, softened
};

const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class CodeMusic {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private timer = 0;
  private next = 0;
  private beat = 0;
  private playing = false;
  private el: HTMLAudioElement | null = null;
  private url: string | null = null;
  private volume = 0.22;
  private seed = 7;
  constructor(private style: Style) {}

  /** Plays a music file instead of the code-made loop (for a licensed track later). */
  setTrackUrl(url: string | null) { this.url = url; }
  setStyle(s: Style) { this.style = s; }

  private rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }

  start() {
    if (this.playing || !loadFeel().music) return;
    this.playing = true;
    if (this.url) {
      try { this.el = new Audio(this.url); this.el.loop = true; this.el.volume = this.volume; void this.el.play().catch(() => {}); } catch { /* ignore */ }
      return;
    }
    try {
      this.ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.out = this.ctx.createGain(); this.out.gain.value = 0.0001; this.out.connect(this.ctx.destination);
      this.out.gain.exponentialRampToValueAtTime(this.volume, this.ctx.currentTime + 1.5);
      this.next = this.ctx.currentTime + 0.1; this.beat = 0;
      this.drone();
      this.timer = window.setInterval(() => this.schedule(), 120);
    } catch { this.playing = false; }
  }

  private note(freq: number, at: number, dur: number, type: OscillatorType, vol: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(this.out!); o.start(at); o.stop(at + dur + 0.05);
  }
  private drone() {
    const ctx = this.ctx!, root = this.style.root;
    for (const m of [root - 12, root - 5]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = midi(m); g.gain.value = 0.05;
      o.connect(g).connect(this.out!); o.start();
    }
  }
  private schedule() {
    if (!this.ctx || !this.playing) return;
    const spb = 60 / this.style.bpm / 2; // eighth notes
    const sc = SCALES[this.style.mood], root = this.style.root;
    while (this.next < this.ctx.currentTime + 0.4) {
      const b = this.beat % 32, at = this.next;
      // bass on the bar's strong beats
      if (b % 8 === 0) this.note(midi(root - 12 + (b === 16 ? 7 : 0)), at, spb * 6, 'triangle', 0.09);
      // melody: a gentle walk on the scale, resting often
      if (this.rnd() < (this.style.mood === 'calm' || this.style.mood === 'space' ? 0.35 : 0.5)) {
        const step = sc[Math.floor(this.rnd() * sc.length)];
        this.note(midi(root + 12 + step), at, spb * (this.rnd() < 0.3 ? 3 : 1.5), this.style.mood === 'space' ? 'sine' : 'triangle', 0.05);
      }
      // light percussion (a tabla-like tap) except in space and calm
      if (this.style.mood !== 'space' && this.style.mood !== 'calm' && (b % 4 === 0 || (b % 4 === 3 && this.rnd() < 0.4))) {
        this.note(b % 8 === 0 ? 110 : 220, at, 0.08, 'sine', b % 8 === 0 ? 0.08 : 0.04);
      }
      this.next += spb; this.beat++;
    }
  }

  /** Quieter for a moment (announcements, big sounds), then back. */
  duck(seconds = 1.5) {
    if (this.el) { this.el.volume = this.volume * 0.3; window.setTimeout(() => { if (this.el) this.el.volume = this.volume; }, seconds * 1000); return; }
    if (!this.ctx || !this.out) return;
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setTargetAtTime(this.volume * 0.25, t, 0.08);
    this.out.gain.setTargetAtTime(this.volume, t + seconds, 0.4);
  }

  stop() {
    this.playing = false;
    window.clearInterval(this.timer);
    if (this.el) { this.el.pause(); this.el = null; }
    if (this.ctx) { const c = this.ctx; try { this.out?.gain.setTargetAtTime(0.0001, c.currentTime, 0.2); } catch { /* ignore */ } window.setTimeout(() => { void c.close().catch(() => {}); }, 600); }
    this.ctx = null; this.out = null;
  }
}
