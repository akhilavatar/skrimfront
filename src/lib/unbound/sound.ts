/**
 * India Unbound — sound and music, all made in code with Web Audio (no files),
 * round 20.
 *
 * - Music: a slow, low tanpura drone with a tabla pattern and a quiet bansuri
 *   line on a night raga (Marwa's notes: Sa, komal Re, Ga, tivra Ma, Dha, Ni),
 *   which suits a city at night. It loops quietly while a case is open, and a
 *   faster tabla comes in for fights and chases.
 * - City: a low traffic hum, now and then a horn or a train in the distance.
 * - Moments: a clue found, a wrong name, a new stage, punches and blocks, the
 *   cuffs, the siren when a chase starts, a wire cut, someone brought out
 *   safely, and a short tune when the case is closed.
 * Nothing is sudden or loud, and "Sound" and "Music" in settings turn each off.
 */
import { loadMusic, loadSound } from './settings';

let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}
function tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 0.1, slide = 0, dest?: AudioNode) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest ?? c.destination); o.start(t); o.stop(t + dur + 0.05);
}
function noise(at: number, dur: number, vol: number, freq: number, q = 1, dest?: AudioNode) {
  const c = ac(); if (!c) return;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(dest ?? c.destination); src.start(c.currentTime + at);
}

/** Sound effects. Each does nothing when "Sound" is off. */
export const sfx = {
  clue() { if (loadSound()) { tone(784, 0, 0.18, 'triangle', 0.07); tone(1175, 0.09, 0.3, 'sine', 0.06); } },
  wrong() { if (loadSound()) { tone(220, 0, 0.25, 'triangle', 0.08, -40); tone(196, 0.15, 0.3, 'triangle', 0.07, -30); } },
  stage() { if (loadSound()) [392, 523, 659].forEach((f, i) => tone(f, i * 0.1, 0.35, 'triangle', 0.07)); },
  hit() { if (loadSound()) { tone(110, 0, 0.12, 'sine', 0.16, -40); noise(0, 0.07, 0.09, 500, 1); } },
  hurt() { if (loadSound()) tone(180, 0, 0.18, 'triangle', 0.07, -50); },
  block() { if (loadSound()) { tone(900, 0, 0.12, 'square', 0.03, -200); noise(0, 0.05, 0.06, 1500, 1); } },
  dodge() { if (loadSound()) noise(0, 0.12, 0.06, 1300, 1); },
  tell() { if (loadSound()) tone(660, 0, 0.08, 'sine', 0.04); },
  cuff() { if (loadSound()) { tone(1500, 0, 0.06, 'square', 0.03); tone(1800, 0.07, 0.08, 'square', 0.03); } },
  /** a short two-tone police siren, kept soft */
  siren() { if (loadSound()) for (let i = 0; i < 3; i++) { tone(700, i * 0.5, 0.25, 'sine', 0.04, 250); tone(950, i * 0.5 + 0.25, 0.25, 'sine', 0.04, -250); } },
  bump() { if (loadSound()) tone(90, 0, 0.15, 'sine', 0.12, -30); },
  caught() { if (loadSound()) [523, 784].forEach((f, i) => tone(f, i * 0.1, 0.3, 'triangle', 0.07)); },
  cut() { if (loadSound()) noise(0, 0.05, 0.08, 3000, 2); },
  beep() { if (loadSound()) tone(1200, 0, 0.06, 'square', 0.02); },
  safe() { if (loadSound()) [988, 1319].forEach((f, i) => tone(f, i * 0.09, 0.4, 'sine', 0.06)); },
  horn() { if (loadSound()) { tone(420, 0, 0.25, 'square', 0.025); tone(530, 0, 0.25, 'square', 0.02); } },
  closed(stars: number) {
    if (!loadSound()) return;
    const notes = stars >= 3 ? [523, 659, 784, 1047] : stars > 0 ? [523, 659, 784] : [392, 330];
    notes.forEach((f, i) => tone(f, i * 0.13, 0.35, 'triangle', 0.08));
  },
};

/** Marwa's notes from Sa = 146.8 Hz (D): Sa, komal Re, Ga, tivra Ma, Dha, Ni. */
const SA = 146.8;
const MARWA = [1, 16 / 15, 5 / 4, 45 / 32, 5 / 3, 15 / 8, 2];
/** A short bansuri phrase (scale steps), played slowly. */
const PHRASES = [[5, 4, 2, 1, 0], [0, 1, 2, 3, 4, 5, 6, 5], [2, 3, 4, 3, 2, 1], [6, 5, 4, 5, 2, 1, 0]];

/**
 * The music and city sound for an open case. start() once a case is on
 * screen; mood('fight') speeds the tabla up for fights and chases;
 * stop() when the case closes.
 */
let playing: CaseMusic | null = null;
/** Sets the mood of whatever music is playing (fights and chases are faster). */
export function musicMood(m: 'calm' | 'fight') { playing?.mood(m); }

export class CaseMusic {
  private bus: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private beat = 0;
  private fast = false;
  private city = true;
  start() {
    if (this.timer || !loadMusic()) return;
    const c = ac(); if (!c) return;
    this.bus = c.createGain(); this.bus.gain.value = 0.55; this.bus.connect(c.destination);
    this.timer = setInterval(() => this.tick(), 250);
    playing = this;
  }
  /** fights and chases get a faster tabla; the city sound drops away */
  mood(m: 'calm' | 'fight') { this.fast = m === 'fight'; this.city = m === 'calm'; }
  private tick() {
    if (!loadMusic() || document.visibilityState !== 'visible') return;
    const b = this.beat++, bus = this.bus ?? undefined;
    // tanpura: Pa-Sa-Sa-Sa (Marwa skips Pa, so Ni-Sa-Sa-Sa) every 16 beats
    if (b % 16 === 0) [MARWA[5] / 2, 1, 1, 0.5].forEach((r, i) => tone(SA * r, i * 0.9, 3.2, 'sawtooth', 0.012, 0, bus));
    // tabla: dha dhin dhin dha (teentaal's start), faster in a fight
    const step = this.fast ? 1 : 2;
    if (b % step === 0) {
      const k = (b / step) % 8;
      if (k === 0 || k === 3 || k === 4 || k === 7) tone(70, 0, 0.3, 'sine', 0.09, -20, bus);
      if (k !== 0) noise(0, 0.05, 0.03, 2400, 3, bus);
    }
    // bansuri: a slow phrase every 32 beats when calm
    if (!this.fast && b % 32 === 8) {
      const ph = PHRASES[(b / 32 | 0) % PHRASES.length];
      ph.forEach((n, i) => tone(SA * 2 * MARWA[n], i * 0.55, 0.6, 'sine', 0.028, 0, bus));
    }
    // the city: a low hum, a horn or a distant train now and then
    if (this.city) {
      if (b % 8 === 0) noise(0, 2.2, 0.012, 160, 0.4, bus);
      if (b % 60 === 30 && Math.random() < 0.6) { tone(420, 0, 0.22, 'square', 0.01, 0, bus); tone(530, 0, 0.22, 'square', 0.008, 0, bus); }
      if (b % 240 === 120) { tone(330, 0, 1.4, 'triangle', 0.012, -20, bus); tone(415, 0.2, 1.2, 'triangle', 0.01, -20, bus); }
    }
  }
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    try { this.bus?.disconnect(); } catch { /* ignore */ }
    this.bus = null;
    if (playing === this) playing = null;
  }
}
