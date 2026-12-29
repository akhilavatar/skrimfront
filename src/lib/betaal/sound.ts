/**
 * Vikram aur Betaal — night sounds, all made in code with Web Audio (no
 * files): a bansuri playing a night raag over a tanpura drone, soft tabla
 * while you hold an answer, wind in the banyan, owls and crickets that change
 * with the mood, Betaal's echoing "ha ha ha", a chime for a right answer and
 * a wooden tick for each pick.
 *
 * A recorded voice for Betaal is not included: it would need small sound
 * files (about 1 MB) and the owner's yes before any are added.
 *
 * CPU: one timer schedules everything a little ahead; there is no timer while
 * stopped or paused, and the audio is suspended when music and sounds are
 * both off or the app is in the background. The tabla counts as music.
 */
const KEY = 'betaal_sound_v1';
export interface SoundSettings { music: boolean; effects: boolean }
export const DEFAULT_SOUND: SoundSettings = { music: true, effects: true };
export function loadSound(): SoundSettings { try { return { ...DEFAULT_SOUND, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return DEFAULT_SOUND; } }
export function saveSound(s: SoundSettings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

/** What is happening in the scene: walking, a riddle being asked, a right or a wrong answer. */
export type SoundMood = 'walk' | 'asking' | 'right' | 'wrong';

const SA = 220;
/** Frequency of a note, in semitones from Sa (negative = the lower octave). */
const hz = (st: number) => SA * Math.pow(2, st / 12);

/** A phrase: [note in semitones from Sa (null = rest), length in beats]. */
type Phrase = Array<[number | null, number]>;
/**
 * Night raag phrases (Yaman-like: Sa Re Ga tivra-Ma Pa Dha Ni). Each mood has
 * its own set: calm for walking, long held notes while Betaal asks, bright and
 * high for a right answer, low and falling for a wrong one.
 */
const PHRASES: Record<SoundMood, Phrase[]> = {
  walk: [
    [[-1, 1], [2, 1], [4, 2], [2, 1], [0, 3]], // Ni. Re Ga Re Sa
    [[4, 1], [6, 1], [7, 2], [6, 1], [4, 1], [2, 1], [0, 3]], // Ga Ma Pa Ma Ga Re Sa
    [[-1, 1], [-3, 1], [-1, 1], [2, 1], [0, 4]], // Ni. Dha. Ni. Re Sa
    [[7, 1], [9, 1], [11, 1], [12, 3], [11, 1], [9, 1], [7, 3]], // Pa Dha Ni Sa' Ni Dha Pa
    [[4, 2], [6, 1], [9, 1], [7, 2], [null, 1], [6, 1], [4, 1], [2, 1], [4, 3]],
  ],
  asking: [
    [[4, 4], [null, 2], [2, 3], [0, 5]],
    [[-1, 3], [2, 3], [null, 2], [4, 5]],
    [[6, 4], [4, 3], [null, 1], [6, 5]],
  ],
  right: [
    [[7, 1], [9, 1], [11, 1], [12, 2], [14, 1], [12, 1], [11, 1], [12, 4]],
    [[4, 1], [6, 1], [7, 1], [9, 1], [11, 1], [12, 3], [null, 1], [16, 1], [14, 1], [12, 3]],
    [[12, 2], [11, 1], [9, 1], [7, 2], [9, 1], [11, 1], [12, 4]],
  ],
  wrong: [
    [[0, 2], [-1, 2], [-3, 3], [-5, 5]],
    [[4, 2], [2, 2], [0, 2], [-1, 6]],
    [[-3, 3], [-5, 2], [-6, 2], [-5, 6]],
  ],
};

/** How each mood colours the music and the night. */
interface MoodColour {
  beat: number; cutoff: number; drone: number; // music: seconds per beat, brightness, drone level
  crickets: number; cricketHz: number; owls: number; wind: number; windHz: number; // night sounds
}
const MOODS: Record<SoundMood, MoodColour> = {
  walk: { beat: 0.42, cutoff: 2600, drone: 1, crickets: 0.6, cricketHz: 4300, owls: 0.05, wind: 0.5, windHz: 520 },
  asking: { beat: 0.62, cutoff: 1900, drone: 1.25, crickets: 0.9, cricketHz: 4500, owls: 0.03, wind: 0.35, windHz: 600 },
  right: { beat: 0.34, cutoff: 3600, drone: 0.9, crickets: 0.5, cricketHz: 4400, owls: 0.02, wind: 0.3, windHz: 700 },
  wrong: { beat: 0.72, cutoff: 1100, drone: 1.1, crickets: 0.25, cricketHz: 3300, owls: 0.12, wind: 0.8, windHz: 380 },
};

/** Tanpura strings, one cycle: Pa (lower), Sa, Sa, Sa (lower octave). */
const TANPURA = [hz(-5), hz(0), hz(0), hz(-12)];
/** Soft tabla pattern while an answer is held (Keherwa-like, 8 beats). */
const TABLA = ['dha', 'ge', 'na', 'tin', 'na', 'ke', 'dhin', 'na'] as const;
type Stroke = typeof TABLA[number];

const AHEAD = 0.8; // seconds scheduled ahead
const TICK_MS = 200; // how often the one timer runs
const NIGHT_STEP = 0.9; // seconds between night-sound chances
const TABLA_STEP = 0.3; // seconds per tabla beat

export class BetaalSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null; // music on/off
  private musicTone: BiquadFilterNode | null = null; // music colour (brightness)
  private droneBus: GainNode | null = null;
  private tablaBus: GainNode | null = null;
  private nightBus: GainNode | null = null; // night sounds on/off
  private fxBus: GainNode | null = null; // taps, chime, laugh
  private echoIn: GainNode | null = null; // the laugh's echo
  private noise: AudioBuffer | null = null; // 2 s of white noise, made once

  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false; // started by a tap and not stopped
  private paused = false; // app in the background
  private mood: SoundMood = 'walk';
  private tensionOn = false;

  private musicNext = 0;
  private droneNext = 0;
  private droneI = 0;
  private nightNext = 0;
  private windNext = 0;
  private owlNext = 0;
  private tablaNext = 0;
  private tablaI = 0;
  private phrase: Phrase = [];
  private lastFreq = 0;

  constructor(private set: SoundSettings) {}

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain(); this.master.gain.value = 0.6; this.master.connect(ctx.destination);
      this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0; this.musicBus.connect(this.master);
      this.musicTone = ctx.createBiquadFilter(); this.musicTone.type = 'lowpass'; this.musicTone.frequency.value = MOODS[this.mood].cutoff; this.musicTone.connect(this.musicBus);
      this.droneBus = ctx.createGain(); this.droneBus.gain.value = 0.5; this.droneBus.connect(this.musicTone);
      this.tablaBus = ctx.createGain(); this.tablaBus.gain.value = 0; this.tablaBus.connect(this.musicBus);
      this.nightBus = ctx.createGain(); this.nightBus.gain.value = 0; this.nightBus.connect(this.master);
      this.fxBus = ctx.createGain(); this.fxBus.gain.value = 1; this.fxBus.connect(this.master);
      // echo: a delay that feeds back into itself through a soft filter
      const delay = ctx.createDelay(1), fb = ctx.createGain(), soft = ctx.createBiquadFilter(), wet = ctx.createGain();
      delay.delayTime.value = 0.27; fb.gain.value = 0.38; soft.type = 'lowpass'; soft.frequency.value = 2000; wet.gain.value = 0.45;
      this.echoIn = ctx.createGain();
      this.echoIn.connect(delay); delay.connect(soft); soft.connect(fb); fb.connect(delay); soft.connect(wet); wet.connect(this.fxBus);
      // white noise for breath, wind, tabla and wood
      const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = n;
    } catch { this.ctx = null; }
    return this.ctx;
  }

  private anyOn() { return this.set.music || this.set.effects; }
  /** Fades the buses to where the settings, mood and tension say. */
  private levels(fade = 0.15) {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime, live = this.running && !this.paused;
    const c = MOODS[this.mood];
    this.musicBus?.gain.setTargetAtTime(live && this.set.music ? 0.13 : 0, t, fade);
    this.nightBus?.gain.setTargetAtTime(live && this.set.effects ? 0.9 : 0, t, fade);
    this.tablaBus?.gain.setTargetAtTime(live && this.set.music && this.tensionOn ? 0.55 : 0, t, fade * 2);
    this.droneBus?.gain.setTargetAtTime(0.5 * c.drone, t, 0.8);
    this.musicTone?.frequency.setTargetAtTime(c.cutoff, t, 0.6);
  }
  /** Moves every "next" time up to now if it fell behind (after a pause or a slow tab). */
  private catchUp() {
    const now = (this.ctx?.currentTime ?? 0) + 0.1;
    this.musicNext = Math.max(this.musicNext, now);
    this.droneNext = Math.max(this.droneNext, now);
    this.nightNext = Math.max(this.nightNext, now);
    this.tablaNext = Math.max(this.tablaNext, now);
    if (this.windNext < now) this.windNext = now + 1 + Math.random() * 3;
    if (this.owlNext < now) this.owlNext = now + 4;
  }
  private startTimer() {
    if (this.timer || !this.running || this.paused || !this.anyOn()) return;
    this.timer = setInterval(() => this.loop(), TICK_MS);
  }
  private stopTimer() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }

  /** Call from a tap (browsers only allow sound after one). */
  start() {
    this.running = true; this.paused = false;
    if (!this.anyOn()) return;
    const ctx = this.ensure(); if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    this.catchUp(); this.levels(); this.startTimer();
  }
  /** Stops the music and night sounds (taps, chime and laugh still play). */
  stop() { this.running = false; this.tensionOn = false; this.stopTimer(); this.levels(0.1); }
  dispose() { this.stopTimer(); this.running = false; void this.ctx?.close().catch(() => {}); this.ctx = null; }
  setSettings(s: SoundSettings) {
    this.set = s;
    if (!this.anyOn()) {
      // both off: no timer, and the audio itself is put to sleep
      this.stopTimer(); this.levels(0.05);
      if (this.ctx?.state === 'running') void this.ctx.suspend().catch(() => {});
      return;
    }
    this.start();
  }
  /** The app went to the background or the tab is hidden: silence and no timers. */
  pause() {
    if (this.paused) return;
    this.paused = true; this.stopTimer();
    if (this.ctx?.state === 'running') void this.ctx.suspend().catch(() => {});
  }
  /** Back in front: carry on where we were (only if sound was playing before). */
  resume() {
    if (!this.paused) return;
    this.paused = false;
    if (!this.running || !this.anyOn() || !this.ctx) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    this.catchUp(); this.levels(); this.startTimer();
  }
  /** Changes the night sounds and the music's colour. */
  setMood(m: SoundMood) {
    if (m === this.mood) return;
    this.mood = m; this.phrase = []; // the next phrase comes from the new mood
    if (m === 'right' || m === 'wrong') this.tensionOn = false;
    this.levels();
  }
  /** Soft tabla while an answer is picked but not yet sent. */
  tension(on: boolean) {
    if (on === this.tensionOn) return;
    this.tensionOn = on;
    if (on) { this.tablaI = 0; this.tablaNext = (this.ctx?.currentTime ?? 0) + 0.08; }
    this.levels();
  }

  // ---- the one scheduler -------------------------------------------------
  private loop() {
    const ctx = this.ctx; if (!ctx || this.paused) return;
    const now = ctx.currentTime, until = now + AHEAD;
    if (this.nightNext < now - 0.5 || this.musicNext < now - 0.5) this.catchUp(); // the timer was held up: skip, don't burst
    if (this.set.music) {
      while (this.droneNext < until) this.droneStep();
      while (this.musicNext < until) this.musicStep();
      if (this.tensionOn) while (this.tablaNext < until) this.tablaStep();
    }
    if (this.set.effects) while (this.nightNext < until) this.nightStep();
  }

  // ---- music: bansuri, tanpura, tabla --------------------------------------
  private musicStep() {
    const beat = MOODS[this.mood].beat;
    if (!this.phrase.length) {
      // a breath between phrases, then a new phrase from this mood's set
      const pool = PHRASES[this.mood];
      this.phrase = pool[Math.floor(Math.random() * pool.length)].slice();
      this.lastFreq = 0;
      this.musicNext += beat * (1.5 + Math.random() * 2);
      return;
    }
    const [st, beats] = this.phrase.shift()!;
    const len = beats * beat;
    if (st === null) this.lastFreq = 0; else this.bansuri(hz(st), this.musicNext, len * 1.15);
    this.musicNext += len;
  }
  /** One bansuri note: sine with a little triangle, breath noise, a slide in, and vibrato that grows. */
  private bansuri(freq: number, at: number, len: number) {
    const ctx = this.ctx!, out = this.musicTone!;
    const g = ctx.createGain(), o = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    const from = this.lastFreq || freq * 0.97, slide = Math.min(0.09, len * 0.25);
    o.type = 'sine'; o2.type = 'triangle'; g2.gain.value = 0.12;
    for (const osc of [o, o2]) { osc.frequency.setValueAtTime(from, at); osc.frequency.exponentialRampToValueAtTime(freq, at + slide); }
    lfo.frequency.value = 5.3;
    depth.gain.setValueAtTime(0, at); depth.gain.linearRampToValueAtTime(freq * 0.009, at + len); // vibrato grows through the note
    lfo.connect(depth); depth.connect(o.frequency); depth.connect(o2.frequency);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5, at + 0.07);
    g.gain.linearRampToValueAtTime(0.4, at + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(out);
    // breath: noise through a band near the note, strongest at the start
    const b = this.noiseSource(at, len), bf = ctx.createBiquadFilter(), bg = ctx.createGain();
    bf.type = 'bandpass'; bf.frequency.value = freq * 1.5; bf.Q.value = 0.9;
    bg.gain.setValueAtTime(0.0001, at); bg.gain.exponentialRampToValueAtTime(0.05, at + 0.04);
    bg.gain.exponentialRampToValueAtTime(0.012, at + 0.2); bg.gain.exponentialRampToValueAtTime(0.0001, at + len);
    b.connect(bf); bf.connect(bg); bg.connect(out);
    const end = at + len + 0.05;
    for (const s of [o, o2, lfo]) { s.start(at); s.stop(end); }
    this.lastFreq = freq;
  }
  private droneStep() {
    this.pluck(TANPURA[this.droneI % 4], this.droneNext, 4.2);
    this.droneNext += this.droneI % 4 === 3 ? 2.0 : 1.1; // Pa – Sa – Sa – Sa — (rest)
    this.droneI++;
  }
  /** One tanpura string: slow attack, detuned harmonics that bloom, and a bright jawari buzz. */
  private pluck(f: number, at: number, len: number) {
    const ctx = this.ctx!, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5, at + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    g.connect(this.droneBus!);
    const end = at + len + 0.05;
    // [harmonic, level, detune in cents]
    for (const [h, lvl, cents] of [[1, 1, 0], [2, 0.5, 3], [3, 0.3, -4], [4, 0.18, 5]] as const) {
      const o = ctx.createOscillator(), pg = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * h; o.detune.value = cents;
      pg.gain.setValueAtTime(h === 1 ? lvl : lvl * 0.3, at); pg.gain.linearRampToValueAtTime(lvl, at + 1.2);
      o.connect(pg); pg.connect(g); o.start(at); o.stop(end);
    }
    const buzz = ctx.createOscillator(), bf = ctx.createBiquadFilter(), bg = ctx.createGain();
    buzz.type = 'sawtooth'; buzz.frequency.value = f * 1.002;
    bf.type = 'bandpass'; bf.frequency.value = 1800 + f; bf.Q.value = 3;
    bg.gain.setValueAtTime(0.0001, at); bg.gain.exponentialRampToValueAtTime(0.06, at + 1.0); bg.gain.exponentialRampToValueAtTime(0.0001, at + len);
    buzz.connect(bf); bf.connect(bg); bg.connect(g); buzz.start(at); buzz.stop(end);
  }
  private tablaStep() {
    const at = this.tablaNext, s: Stroke = TABLA[this.tablaI % TABLA.length];
    const accent = this.tablaI % 8 === 0 ? 1 : 0.7;
    if (s === 'dha' || s === 'dhin' || s === 'ge') this.bayan(at, accent);
    if (s === 'dha' || s === 'na') this.dayan(at, 0.18, accent);
    if (s === 'dhin' || s === 'tin') this.dayan(at, 0.45, accent * 0.8);
    if (s === 'ke') this.knock(at);
    this.tablaI++; this.tablaNext += TABLA_STEP;
  }
  /** Bass drum (bayan): a low sine that bends up as the palm presses, then sinks. */
  private bayan(at: number, vol: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(75, at); o.frequency.exponentialRampToValueAtTime(108, at + 0.12); o.frequency.exponentialRampToValueAtTime(82, at + 0.55);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.7 * vol, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
    o.connect(g); g.connect(this.tablaBus!); o.start(at); o.stop(at + 0.6);
    this.knock(at, 180, 0.3 * vol);
  }
  /** Treble drum (dayan): tuned to Sa with an overtone, and a finger slap. */
  private dayan(at: number, ring: number, vol: number) {
    const ctx = this.ctx!, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.35 * vol, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + ring);
    g.connect(this.tablaBus!);
    for (const [ratio, lvl] of [[1, 1], [2, 0.4]] as const) {
      const o = ctx.createOscillator(), pg = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(hz(12) * ratio * 1.012, at); o.frequency.exponentialRampToValueAtTime(hz(12) * ratio, at + 0.05);
      pg.gain.value = lvl; o.connect(pg); pg.connect(g); o.start(at); o.stop(at + ring + 0.02);
    }
    const n = this.noiseSource(at, 0.03), f = ctx.createBiquadFilter(), ng = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 2500; f.Q.value = 1.5;
    ng.gain.setValueAtTime(0.12 * vol, at); ng.gain.exponentialRampToValueAtTime(0.0001, at + 0.02);
    n.connect(f); f.connect(ng); ng.connect(this.tablaBus!);
  }
  /** A short dull knock (a flat 'ke', or the thump under the bayan). */
  private knock(at: number, cut = 400, vol = 0.35) {
    const ctx = this.ctx!, n = this.noiseSource(at, 0.07), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = cut;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
    n.connect(f); f.connect(g); g.connect(this.tablaBus!);
  }

  // ---- night: wind, owls, crickets ----------------------------------------
  private nightStep() {
    const at = this.nightNext, c = MOODS[this.mood];
    if (Math.random() < c.crickets) this.cricket(at + Math.random() * 0.3, c.cricketHz);
    if (this.mood === 'asking' && Math.random() < 0.4) this.cricket(at + 0.45, c.cricketHz * 1.07); // a second cricket answers
    if (at >= this.owlNext && Math.random() < c.owls) {
      const low = this.mood === 'wrong' ? 0.85 : 1;
      this.hoot(at + 0.1, low); this.hoot(at + 0.65, low);
      this.owlNext = at + 8;
    }
    if (at >= this.windNext) {
      this.wind(at, c);
      this.windNext = at + (4 + Math.random() * 5) / (0.5 + c.wind);
    }
    this.nightNext += NIGHT_STEP;
  }
  /** A few quick chirps on one oscillator, gated by its gain. */
  private cricket(at: number, freq: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain(), n = 3 + Math.floor(Math.random() * 2);
    o.type = 'sine'; o.frequency.value = freq + Math.random() * 200;
    for (let i = 0; i < n; i++) {
      const s = at + i * 0.06;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.03, s + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.035);
    }
    o.connect(g); g.connect(this.pan(Math.random() * 1.6 - 0.8)); o.start(at); o.stop(at + n * 0.06 + 0.02);
  }
  private hoot(at: number, low: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(420 * low, at); o.frequency.linearRampToValueAtTime(380 * low, at + 0.35);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.07, at + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.4);
    o.connect(g); g.connect(this.pan(-0.5)); o.start(at); o.stop(at + 0.45);
  }
  /** Wind in the banyan: filtered noise that swells and falls away, its pitch drifting. */
  private wind(at: number, c: MoodColour) {
    const ctx = this.ctx!, len = 5 + Math.random() * 2;
    const n = this.noiseSource(at, len), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.Q.value = 0.7;
    f.frequency.setValueAtTime(c.windHz * 0.8, at); f.frequency.linearRampToValueAtTime(c.windHz * 1.3, at + len * 0.45); f.frequency.linearRampToValueAtTime(c.windHz * 0.9, at + len);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.12 * c.wind, at + len * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    n.connect(f); f.connect(g); g.connect(this.nightBus!);
  }
  /** Places a night sound left or right (plain bus where panning isn't there). */
  private pan(x: number): AudioNode {
    const ctx = this.ctx!;
    if (typeof ctx.createStereoPanner !== 'function') return this.nightBus!;
    const p = ctx.createStereoPanner(); p.pan.value = x; p.connect(this.nightBus!);
    return p;
  }

  // ---- helpers --------------------------------------------------------------
  /** A piece of the shared noise, started at `at` for `len` seconds (looped when longer than the buffer). */
  private noiseSource(at: number, len: number): AudioBufferSourceNode {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noise;
    if (len > 1.8) { s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.4; s.start(at, Math.random() * 1.5); s.stop(at + len); }
    else s.start(at, Math.random() * (1.9 - len), len);
    return s;
  }
  private bell(freq: number, at: number, len: number, vol: number) {
    const ctx = this.ctx!, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    g.connect(this.fxBus!);
    for (const [ratio, lvl] of [[1, 1], [2.76, 0.18]] as const) {
      const o = ctx.createOscillator(), pg = ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq * ratio; pg.gain.value = lvl;
      o.connect(pg); pg.connect(g); o.start(at); o.stop(at + len + 0.02);
    }
  }
  /** The audio, if sound effects are on (waking it if it was asleep). */
  private ready(): AudioContext | null {
    if (!this.set.effects) return null;
    const ctx = this.ensure(); if (!ctx) return null;
    if (ctx.state === 'suspended' && !this.paused) void ctx.resume().catch(() => {});
    return ctx;
  }

  // ---- effects ----------------------------------------------------------------
  /** A soft wooden tick when a choice is picked. */
  tap() {
    const ctx = this.ready(); if (!ctx) return;
    const at = ctx.currentTime + 0.005, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(1250, at); o.frequency.exponentialRampToValueAtTime(900, at + 0.04);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.16, at + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
    o.connect(g); g.connect(this.fxBus!); o.start(at); o.stop(at + 0.08);
    const n = this.noiseSource(at, 0.04), f = ctx.createBiquadFilter(), ng = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 4;
    ng.gain.setValueAtTime(0.25, at); ng.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
    n.connect(f); f.connect(ng); ng.connect(this.fxBus!);
  }
  /** A rising bell chime for a right answer. */
  right() {
    const ctx = this.ready(); if (!ctx) return;
    const t = ctx.currentTime;
    [0, 4, 7, 12].forEach((st, i) => this.bell(hz(12 + st), t + i * 0.09, 0.7, 0.14));
  }
  /**
   * Betaal's "ha ha ha" as he flies back to the tree: voiced syllables from a
   * buzzy source through vowel ("aa") filters, each a little lower, a breathy
   * "h" before each, and an echo trailing off into the forest.
   */
  laugh() {
    const ctx = this.ready(); if (!ctx) return;
    const t = ctx.currentTime + 0.12;
    // [start, length, pitch]: quick ha-ha-ha, the last one long
    const syl: Array<[number, number, number]> = [[0.04, 0.16, 250], [0.25, 0.15, 235], [0.44, 0.15, 220], [0.62, 0.15, 205], [0.8, 0.16, 190], [1.01, 0.45, 175]];
    const end = t + 1.52;
    const voice = ctx.createOscillator(), sub = ctx.createOscillator(), subG = ctx.createGain(), src = ctx.createGain(), env = ctx.createGain();
    voice.type = 'sawtooth'; sub.type = 'square'; subG.gain.value = 0.3; src.gain.value = 1.6;
    env.gain.setValueAtTime(0.0001, t);
    for (const [s, len, p] of syl) {
      const at = t + s;
      for (const [o, k] of [[voice, 1], [sub, 0.5]] as const) { o.frequency.setValueAtTime(p * 1.08 * k, at); o.frequency.exponentialRampToValueAtTime(p * 0.88 * k, at + len); }
      env.gain.setValueAtTime(0.0001, at); env.gain.exponentialRampToValueAtTime(0.6, at + 0.025); env.gain.exponentialRampToValueAtTime(0.0001, at + len);
    }
    voice.connect(src); sub.connect(subG); subG.connect(src);
    // the "aa" vowel: three formant bands side by side
    for (const [f, q, lvl] of [[650, 6, 1], [1050, 8, 0.6], [2450, 10, 0.3]] as const) {
      const bp = ctx.createBiquadFilter(), fg = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; fg.gain.value = lvl;
      src.connect(bp); bp.connect(fg); fg.connect(env);
    }
    env.connect(this.fxBus!); env.connect(this.echoIn!);
    // the breathy "h" just before each "a"
    const h = this.noiseSource(t, 1.5), hf = ctx.createBiquadFilter(), hg = ctx.createGain();
    hf.type = 'bandpass'; hf.frequency.value = 1800; hf.Q.value = 0.8;
    hg.gain.setValueAtTime(0.0001, t);
    for (const [s] of syl) { const at = t + s - 0.035; hg.gain.setValueAtTime(0.0001, at); hg.gain.exponentialRampToValueAtTime(0.12, at + 0.012); hg.gain.exponentialRampToValueAtTime(0.0001, at + 0.05); }
    h.connect(hf); hf.connect(hg); hg.connect(this.fxBus!); hg.connect(this.echoIn!);
    voice.start(t); sub.start(t); voice.stop(end); sub.stop(end);
  }
}
