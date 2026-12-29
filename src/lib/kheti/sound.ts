/**
 * Kheti Duniya — sounds, all made in code with Web Audio (no sound files).
 *
 * Music: a slow, quiet bansuri-like tune over a soft tanpura drone, different
 * by time of day (morning raag-like line, a calm afternoon one, an evening
 * one). Nature: birds by day, crickets at night, rain when it rains.
 * Effects: short sounds for each farm job, a bell for a passed lesson, a
 * coin for the mandi, a chime for gifts. Each part has its own switch, and
 * everything goes quiet while the page is hidden.
 */
const KEY = 'kheti_sound_v1';
export interface SoundSettings { music: boolean; nature: boolean; effects: boolean }
export const DEFAULT_SOUND: SoundSettings = { music: true, nature: true, effects: true };
export function loadSound(): SoundSettings {
  try { const r = JSON.parse(localStorage.getItem(KEY) || '{}'); return { music: r.music !== false, nature: r.nature !== false, effects: r.effects !== false }; } catch { return DEFAULT_SOUND; }
}
export function saveSound(s: SoundSettings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

export type Effect = 'till' | 'sow' | 'water' | 'weed' | 'harvest' | 'pass' | 'wrong' | 'coin' | 'gift' | 'step' | 'open' | 'bus';

/** Sa = 220 Hz (A3), a comfortable bansuri range one octave up. */
const SA = 220;
const hz = (st: number) => SA * Math.pow(2, st / 12);
/** semitone steps; -1 = rest. Morning (Bhupali-like), day (Durga-like), evening (Yaman-like). */
export const TUNES: Record<'morning' | 'day' | 'evening' | 'night', { notes: number[]; bpm: number }> = {
  morning: { notes: [12, 14, 16, -1, 19, 16, 14, -1, 12, 9, 12, -1, 14, 16, 14, -1], bpm: 66 },
  day: { notes: [12, 14, 17, -1, 19, 21, 19, -1, 17, 14, 12, -1, 14, 17, 14, -1], bpm: 72 },
  evening: { notes: [11, 14, 16, -1, 18, 19, 18, -1, 16, 14, 11, -1, 12, 14, 12, -1], bpm: 60 },
  night: { notes: [12, -1, 16, -1, 14, -1, 12, -1, 9, -1, 12, -1, -1, -1, -1, -1], bpm: 52 },
};
export function tuneFor(hour: number): keyof typeof TUNES {
  if (hour >= 5 && hour < 10) return 'morning';
  if (hour >= 10 && hour < 17) return 'day';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export class KhetiSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private natureGain: GainNode | null = null;
  private drone: OscillatorNode[] = [];
  private rainSrc: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private beat = 0;
  private nextTime = 0;
  private tune: keyof typeof TUNES = 'day';
  private hour = 12;
  private raining = false;
  private nextBird = 0;
  private set: SoundSettings;
  constructor(set: SoundSettings) { this.set = set; }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.7; this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.18; this.musicGain.connect(this.master);
      this.natureGain = this.ctx.createGain(); this.natureGain.gain.value = 0.25; this.natureGain.connect(this.master);
    } catch { this.ctx = null; }
    return this.ctx;
  }

  setSettings(s: SoundSettings) {
    this.set = s;
    if (!s.music) this.stopDrone();
    if (!s.nature) this.setRain(false, true);
    if (this.ctx && (s.music || s.nature)) this.start();
  }

  /** Call from a tap (browsers allow sound only after one). */
  start() {
    if (!this.set.music && !this.set.nature && !this.set.effects) return;
    const ctx = this.ensure(); if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (this.set.music) this.startDrone();
    if ((this.set.music || this.set.nature) && !this.timer) {
      this.nextTime = ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.schedule(), 120);
    }
  }
  /** the page was hidden or shown */
  pause(hidden: boolean) {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend().catch(() => {});
    else if (this.set.music || this.set.nature || this.set.effects) void this.ctx.resume().catch(() => {});
  }
  dispose() {
    if (this.timer) clearInterval(this.timer); this.timer = null;
    this.stopDrone(); this.setRain(false, true);
    void this.ctx?.close().catch(() => {}); this.ctx = null;
  }

  /** time of day (India hour) and rain, called now and then from the game */
  scene(hour: number, rain: number) {
    this.hour = hour;
    this.tune = tuneFor(hour);
    this.setRain(rain > 0.2);
  }

  private startDrone() {
    const ctx = this.ctx; if (!ctx || this.drone.length || !this.musicGain) return;
    // tanpura-like: Pa, Sa, Sa, low Sa, each slowly swelling
    for (const [st, vol] of [[-5, 0.05], [0, 0.06], [0.05, 0.04], [-12, 0.05]] as const) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(st);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      const g = ctx.createGain(); g.gain.value = vol;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.15 + Math.random() * 0.1;
      const lg = ctx.createGain(); lg.gain.value = vol * 0.6; lfo.connect(lg); lg.connect(g.gain);
      o.connect(f); f.connect(g); g.connect(this.musicGain);
      o.start(); lfo.start();
      this.drone.push(o, lfo);
    }
  }
  private stopDrone() { for (const o of this.drone) { try { o.stop(); } catch { /* already */ } } this.drone = []; }

  private setRain(on: boolean, force = false) {
    const ctx = this.ctx;
    if (!ctx || !this.natureGain) { this.raining = false; return; }
    on = on && this.set.nature;
    if (on === this.raining && !force) return;
    this.raining = on;
    if (on && !this.rainSrc) {
      const len = ctx.sampleRate * 2; const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.5;
      const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 2);
      src.connect(f); f.connect(g); g.connect(this.natureGain); src.start();
      this.rainSrc = src; this.rainGain = g;
    } else if (!on && this.rainSrc) {
      const src = this.rainSrc, g = this.rainGain!;
      g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5);
      setTimeout(() => { try { src.stop(); } catch { /* already */ } }, 1600);
      this.rainSrc = null; this.rainGain = null;
    }
  }

  private schedule() {
    const ctx = this.ctx; if (!ctx) return;
    const t = TUNES[this.tune]; const spb = 60 / t.bpm;
    while (this.nextTime < ctx.currentTime + 0.4) {
      if (this.set.music) {
        const n = t.notes[this.beat % t.notes.length];
        if (n >= 0) this.flute(hz(n), this.nextTime, spb * 1.6);
      }
      this.beat++; this.nextTime += spb;
    }
    if (this.set.nature && ctx.currentTime > this.nextBird) {
      const night = this.hour < 5 || this.hour >= 20;
      if (night) this.cricket(ctx.currentTime); else if (!this.raining) this.bird(ctx.currentTime);
      this.nextBird = ctx.currentTime + (night ? 1.5 : 3) + Math.random() * 5;
    }
  }

  private flute(f: number, at: number, dur: number) {
    const ctx = this.ctx!; const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const vib = ctx.createOscillator(); vib.frequency.value = 5; const vg = ctx.createGain(); vg.gain.value = f * 0.006; vib.connect(vg); vg.connect(o.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.5, at + 0.08); g.gain.linearRampToValueAtTime(0.35, at + dur * 0.6); g.gain.linearRampToValueAtTime(0, at + dur);
    o.connect(g); g.connect(this.musicGain!); o.start(at); vib.start(at); o.stop(at + dur + 0.05); vib.stop(at + dur + 0.05);
  }
  private bird(at: number) {
    const ctx = this.ctx!; const base = 2200 + Math.random() * 1600; const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const s = at + i * 0.13; const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(base, s); o.frequency.exponentialRampToValueAtTime(base * 1.4, s + 0.08);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.12, s + 0.02); g.gain.linearRampToValueAtTime(0, s + 0.1);
      o.connect(g); g.connect(this.natureGain!); o.start(s); o.stop(s + 0.12);
    }
  }
  private cricket(at: number) {
    const ctx = this.ctx!;
    for (let i = 0; i < 6; i++) {
      const s = at + i * 0.05; const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 4400;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.03, s + 0.01); g.gain.linearRampToValueAtTime(0, s + 0.035);
      o.connect(g); g.connect(this.natureGain!); o.start(s); o.stop(s + 0.04);
    }
  }

  private noise(at: number, dur: number, freq: number, vol: number) {
    const ctx = this.ctx!; const len = Math.ceil(ctx.sampleRate * dur); const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = vol; src.connect(f); f.connect(g); g.connect(this.master!); src.start(at);
  }
  private tone(f: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine') {
    const ctx = this.ctx!; const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(this.master!); o.start(at); o.stop(at + dur + 0.02);
  }

  play(e: Effect) {
    if (!this.set.effects) return;
    const ctx = this.ensure(); if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    const t = ctx.currentTime;
    switch (e) {
      case 'till': this.noise(t, 0.18, 300, 0.6); this.noise(t + 0.2, 0.18, 260, 0.5); break;
      case 'sow': for (let i = 0; i < 4; i++) this.noise(t + i * 0.05, 0.03, 3000, 0.25); break;
      case 'water': this.noise(t, 0.6, 900, 0.35); break;
      case 'weed': this.noise(t, 0.12, 1800, 0.4); break;
      case 'harvest': this.tone(hz(12), t, 0.2, 0.2); this.tone(hz(16), t + 0.1, 0.2, 0.2); this.tone(hz(19), t + 0.2, 0.35, 0.2); break;
      case 'pass': for (const [k, st] of [0, 4, 7, 12].entries()) this.tone(hz(st + 12), t + k * 0.12, 0.6, 0.18, 'triangle'); break;
      case 'wrong': this.tone(hz(5), t, 0.25, 0.12, 'triangle'); this.tone(hz(3), t + 0.15, 0.3, 0.12, 'triangle'); break;
      case 'coin': this.tone(1800, t, 0.12, 0.15, 'square'); this.tone(2400, t + 0.07, 0.25, 0.12, 'square'); break;
      case 'gift': for (const [k, st] of [7, 12, 16, 19, 24].entries()) this.tone(hz(st + 12), t + k * 0.08, 0.5, 0.12); break;
      case 'step': this.noise(t, 0.05, 500, 0.15); break;
      case 'open': this.tone(hz(12), t, 0.15, 0.1); this.tone(hz(19), t + 0.06, 0.2, 0.1); break;
      case 'bus': this.tone(330, t, 0.25, 0.15, 'square'); this.tone(392, t + 0.3, 0.35, 0.15, 'square'); break;
    }
  }
}

/** Which sound a farm job makes. */
export const TOOL_EFFECT: Record<string, Effect> = { till: 'till', sow: 'sow', water: 'water', weed: 'weed', harvest: 'harvest' };
