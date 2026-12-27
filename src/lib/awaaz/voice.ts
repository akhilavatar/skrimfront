/**
 * Awaaz Uchhal — voice control.
 *
 * PRIVACY: the microphone sound is measured on this phone, only for how loud
 * it is, many times a second, and then thrown away. Nothing is recorded,
 * saved or sent anywhere. The one exception is the player's own choice:
 * "add my voice" to a replay clip, for one level at a time; that sound is
 * kept in memory on the phone, mixed into the clip, and leaves the phone
 * only if the player shares the clip. The browser's built-in speech recognition is NOT
 * used (on Chrome it sends audio to Google's servers).
 *
 * How loudness becomes controls:
 * - quiet room (below "walk"): stand still
 * - soft sound: walk · medium: run · loud: jump (louder = stronger jump)
 * - keep the shout going: the jump is "held" (higher, then a glide)
 * A short gap after each jump makes one shout = one jump. The room's own
 * noise (a fan, traffic) is followed slowly so it doesn't count as sound.
 *
 * Blow mode: the hen runs by itself and a blow (or any loud sound) jumps.
 * Whisper mode: much lower levels, for public places, night, or anyone who
 * can't shout. The game never asks you to shout louder and louder.
 */

export interface Calibration { floor: number; normal: number; shout: number }
export type Sensitivity = 'quiet' | 'normal' | 'noisy';
export interface VoiceSettings {
  sensitivity: Sensitivity; whisper: boolean; blow: boolean;
  /** in chase stretches the hen runs by itself, so you only need sound to jump (on by default) */
  autoRunChase: boolean;
}
export interface Thresholds { walk: number; run: number; jump: number; top: number }
export interface VoiceFrame { move: 0 | 1 | 2; jump: boolean; strength: number; db: number; level: number }

export const DEFAULT_SETTINGS: VoiceSettings = { sensitivity: 'normal', whisper: false, blow: false, autoRunChase: true };
/** Typical phone levels (dBFS) for when no setup has been done yet. */
export const DEFAULT_CALIBRATION: Calibration = { floor: -60, normal: -32, shout: -16 };

const SENS_SHIFT: Record<Sensitivity, number> = { quiet: -3, normal: 0, noisy: 4 };

/** Loudness levels (dBFS) for walk / run / jump from a setup and the settings. */
export function thresholdsFor(c: Calibration, set: VoiceSettings, floorNow = c.floor): Thresholds {
  const shift = SENS_SHIFT[set.sensitivity];
  const lift = Math.max(0, floorNow - c.floor); // the room got noisier: move everything up by as much
  const floor = c.floor + lift;
  const normal = Math.max(c.normal, c.floor + 14) + lift;
  const shout = Math.max(c.shout, c.normal + 6) + lift;
  if (set.whisper) {
    return { walk: floor + 3 + shift, run: floor + 6 + shift, jump: floor + 11 + shift, top: floor + 22 + shift };
  }
  return {
    walk: floor + 5 + shift,
    run: floor + Math.max(9, (normal - floor) * 0.45) + shift,
    jump: Math.max(floor + 16, normal + (shout - normal) * 0.3) + shift,
    top: shout + shift,
  };
}

/** Root-mean-square loudness of a block of samples, in dBFS (silence ≈ -100). */
export function dbOf(samples: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  return rms > 0 ? Math.max(-100, 20 * Math.log10(rms)) : -100;
}

/**
 * Turns a stream of loudness readings into controls. Pure (no audio), so it
 * can be tested: feed `update(db, dtSeconds)` and read the frame.
 */
export class VoiceDecoder {
  private floorNow: number;
  private loud = false;
  private quietFor = 1;
  private strength = 1;
  private moveHold: 0 | 1 | 2 = 0;
  private moveT = 0;
  private loudT = 0;
  /** the loudest reading of each shout this level (to learn your shout while you play) */
  private peaks: number[] = [];
  private peakNow = -100;
  constructor(private cal: Calibration, private set: VoiceSettings) { this.floorNow = cal.floor; }
  setSettings(set: VoiceSettings) { this.set = set; }
  thresholds(): Thresholds { return thresholdsFor(this.cal, this.set, this.floorNow); }
  update(db: number, dt: number): VoiceFrame {
    let th = this.thresholds();
    // follow the room's own noise slowly, only while it's quiet (never above setup + 12 dB)
    if (db < th.walk) {
      const target = Math.min(this.cal.floor + 12, Math.max(this.cal.floor, db));
      this.floorNow += (target - this.floorNow) * Math.min(1, dt * 0.15);
      th = this.thresholds();
    }
    // jump: loud starts it; it stays "held" until the sound drops a bit (hysteresis)
    if (!this.loud) {
      this.quietFor += dt;
      if (db >= th.jump && this.quietFor >= 0.15) {
        this.loud = true; this.loudT = 0; this.peakNow = db;
        this.strength = this.strengthOf(db, th);
      }
    } else if (db < th.jump - 4) {
      this.loud = false; this.quietFor = 0;
      if (this.peaks.length < 200) this.peaks.push(this.peakNow);
    } else {
      this.peakNow = Math.max(this.peakNow, db);
      // the first moment of a shout is its quietest part: keep the loudest reading of its first 0.08 s
      this.loudT += dt;
      if (this.loudT <= ONSET) this.strength = Math.max(this.strength, this.strengthOf(db, th));
    }
    // walk / run (kept for a moment so a breath between words doesn't stop the hen)
    let move: 0 | 1 | 2 = db >= th.run ? 2 : db >= th.walk ? 1 : 0;
    if (move >= this.moveHold) { this.moveHold = move; this.moveT = 0.35; }
    else { this.moveT -= dt; if (this.moveT > 0) move = this.moveHold; else this.moveHold = move; }
    if (this.loud) move = 2;
    if (this.set.blow) move = 2; // blow mode: the hen runs by itself
    const level = Math.max(0, Math.min(1, (db - (th.walk - 6)) / Math.max(6, th.top - th.walk + 6)));
    // 1 = the full jump the level checker proves; a loud shout adds up to 10% (engine.ts STRENGTH_MAX)
    return { move, jump: this.loud, strength: 1 + 0.5 * this.strength, db, level };
  }
  /** Where walk, run and jump sit on the 0-to-1 loudness bar (the `level` of a frame). */
  marks(): { walk: number; run: number; jump: number } {
    const th = this.thresholds();
    const lo = th.walk - 6, span = Math.max(6, th.top - th.walk + 6);
    const at = (db: number) => Math.max(0, Math.min(1, (db - lo) / span));
    return { walk: at(th.walk), run: at(th.run), jump: at(th.jump) };
  }
  /**
   * Your shout, learned while you played: after 4 or more shouts, the saved
   * setup's shout level moves halfway toward how loud you really shout (so a
   * quick setup without a shout step still ends up right). Null if too few.
   */
  learned(): Calibration | null {
    if (this.peaks.length < 4) return null;
    const p = this.peaks.slice().sort((a, b) => a - b)[Math.floor(this.peaks.length * 0.75)];
    const shout = Math.max(this.cal.normal + 6, Math.min(-1, (this.cal.shout + p) / 2));
    if (Math.abs(shout - this.cal.shout) < 0.5) return null;
    return { ...this.cal, shout };
  }
  private strengthOf(db: number, th: Thresholds): number {
    return Math.max(0, Math.min(1, (db - th.jump) / Math.max(3, th.top - th.jump)));
  }
  /**
   * The game just played one of its own sounds (a jump, a shell): for `sec`
   * seconds a new jump can't start, so the speaker's sound in the mic
   * doesn't make the hen jump again. A jump that is already going goes on.
   */
  blockOnset(sec: number) {
    if (!this.loud) this.quietFor = Math.min(this.quietFor, 0.15 - sec);
  }
}

/** How long the start of a shout is listened to for its strength (seconds). */
const ONSET = 0.08;

// ---------------------------------------------------------------- browser part

/** The microphone, measured for loudness only. Start it from a tap. */
export class Microphone {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private buf: Float32Array = new Float32Array(1024);
  async start(): Promise<void> {
    if (this.stream) return;
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
    });
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new AC();
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.buf = new Float32Array(this.analyser.fftSize);
    src.connect(this.analyser); // not connected to the speakers, and nothing records it
  }
  /** Current loudness in dBFS. */
  read(): number {
    if (!this.analyser) return -100;
    this.analyser.getFloatTimeDomainData(this.buf as Float32Array<ArrayBuffer>);
    return dbOf(this.buf);
  }
  get on(): boolean { return !!this.stream; }
  /**
   * Only for a replay clip the player asked to include their voice in: the
   * live mic stream, which the game records into memory for that one level.
   */
  get mediaStream(): MediaStream | null { return this.stream; }
  stop(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.analyser = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}

/** Is a microphone possible here at all? (needs https, or localhost) */
export function micSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && (typeof window === 'undefined' || window.isSecureContext !== false);
}

// ---------------------------------------------------------------- saved setup (this phone only)

const CAL_KEY = 'awaaz_voice_cal_v1';
const SET_KEY = 'awaaz_voice_settings_v1';
const MODE_KEY = 'awaaz_mode_v1';
export type PlayMode = 'touch' | 'voice';

export function loadCalibration(): Calibration | null {
  try { const v = JSON.parse(localStorage.getItem(CAL_KEY) || 'null'); if (v && typeof v.floor === 'number') return v; } catch { /* ignore */ }
  return null;
}
export function saveCalibration(c: Calibration) { try { localStorage.setItem(CAL_KEY, JSON.stringify(c)); } catch { /* ignore */ } }
export function loadSettings(): VoiceSettings {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SET_KEY) || '{}') }; } catch { return DEFAULT_SETTINGS; }
}
export function saveSettings(s: VoiceSettings) { try { localStorage.setItem(SET_KEY, JSON.stringify(s)); } catch { /* ignore */ } }
export function loadMode(): PlayMode { try { return localStorage.getItem(MODE_KEY) === 'voice' ? 'voice' : 'touch'; } catch { return 'touch'; } }
export function saveMode(m: PlayMode) { try { localStorage.setItem(MODE_KEY, m); } catch { /* ignore */ } }

/**
 * The quick setup (about 3 seconds): room silence and one normal "Hey!". The
 * shout is guessed 10 dB above the "Hey!" and then learned while you play.
 */
export function calibrateQuick(silence: number[], normal: number[]): Calibration {
  const s = normal.slice().sort((a, b) => a - b);
  const peak = s.length ? s[Math.floor(s.length * 0.9)] : -100;
  return calibrate(silence, normal, [Math.min(-3, peak + 10)]);
}

/** Builds a setup from three measured steps: silence, a normal "Hey!", a big shout (each a list of dB readings). */
export function calibrate(silence: number[], normal: number[], shout: number[]): Calibration {
  const sorted = (a: number[]) => a.slice().sort((x, y) => x - y);
  const median = (a: number[]) => { const s = sorted(a); return s.length ? s[Math.floor(s.length / 2)] : -100; };
  const peak = (a: number[]) => { const s = sorted(a); return s.length ? s[Math.floor(s.length * 0.9)] : -100; };
  const floor = Math.max(-90, median(silence));
  const n = Math.max(floor + 10, peak(normal));
  const sh = Math.max(n + 4, peak(shout));
  return { floor, normal: n, shout: sh };
}
