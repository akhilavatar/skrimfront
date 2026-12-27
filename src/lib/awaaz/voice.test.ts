import { describe, expect, it } from 'vitest';
import { calibrate, calibratePitch, calibrateQuick, dbOf, DEFAULT_CALIBRATION, DEFAULT_SETTINGS, PitchDecoder, pitchOf, thresholdsFor, VoiceDecoder } from './voice';

const cal = { floor: -60, normal: -30, shout: -15 };
const feed = (d: VoiceDecoder, db: number, seconds: number) => { let f = d.update(db, 1 / 60); for (let t = 1 / 60; t < seconds; t += 1 / 60) f = d.update(db, 1 / 60); return f; };

describe('Awaaz Uchhal — voice control (no audio, just loudness numbers)', () => {
  it('levels go up: walk < run < jump < top', () => {
    const th = thresholdsFor(cal, DEFAULT_SETTINGS);
    expect(th.walk).toBeLessThan(th.run);
    expect(th.run).toBeLessThan(th.jump);
    expect(th.jump).toBeLessThan(th.top + 0.001);
  });

  it('quiet = stand, soft = walk, medium = run, loud = jump', () => {
    const d = new VoiceDecoder(cal, DEFAULT_SETTINGS);
    const th = d.thresholds();
    expect(feed(d, cal.floor, 1).move).toBe(0);
    expect(feed(d, th.walk + 1, 0.5).move).toBe(1);
    expect(feed(d, th.run + 1, 0.5).move).toBe(2);
    const f = feed(d, th.jump + 2, 0.1);
    expect(f.jump).toBe(true);
    expect(f.move).toBe(2);
  });

  it('one shout = one jump: the jump ends when the sound drops, and needs a short quiet gap before the next', () => {
    const d = new VoiceDecoder(cal, DEFAULT_SETTINGS);
    const th = d.thresholds();
    feed(d, cal.floor, 0.5);
    expect(feed(d, th.jump + 3, 0.3).jump).toBe(true);
    expect(feed(d, th.jump - 1, 0.05).jump).toBe(true);   // a small dip keeps the jump held
    expect(feed(d, cal.floor, 0.05).jump).toBe(false);    // quiet ends it
    expect(d.update(th.jump + 3, 1 / 60).jump).toBe(false); // too soon for another
    expect(feed(d, cal.floor, 0.3).jump).toBe(false);
    expect(feed(d, th.jump + 3, 0.05).jump).toBe(true);
  });

  it('a louder shout gives a stronger jump', () => {
    const a = new VoiceDecoder(cal, DEFAULT_SETTINGS), b = new VoiceDecoder(cal, DEFAULT_SETTINGS);
    const th = a.thresholds();
    feed(a, cal.floor, 0.5); feed(b, cal.floor, 0.5);
    expect(feed(b, th.top, 0.05).strength).toBeGreaterThan(feed(a, th.jump + 0.5, 0.05).strength);
  });

  it('a steady fan noise in the room slowly stops counting', () => {
    const d = new VoiceDecoder(cal, DEFAULT_SETTINGS);
    const fan = d.thresholds().walk - 1; // just under "walk"
    feed(d, fan, 30);
    expect(d.thresholds().walk).toBeGreaterThan(fan);
    expect(feed(d, fan, 1).move).toBe(0);
  });

  it('whisper mode needs much less sound; noisy street needs more', () => {
    const normal = thresholdsFor(cal, DEFAULT_SETTINGS);
    expect(thresholdsFor(cal, { ...DEFAULT_SETTINGS, whisper: true }).jump).toBeLessThan(normal.jump - 5);
    expect(thresholdsFor(cal, { ...DEFAULT_SETTINGS, sensitivity: 'noisy' }).jump).toBeGreaterThan(normal.jump);
  });

  it('blow mode: the hen runs by itself, and a blow jumps', () => {
    const d = new VoiceDecoder(cal, { ...DEFAULT_SETTINGS, blow: true });
    expect(feed(d, cal.floor, 0.5).move).toBe(2);
    expect(feed(d, d.thresholds().jump + 2, 0.05).jump).toBe(true);
  });

  it('setup from three steps', () => {
    const c = calibrate([-62, -61, -60, -59, -58], [-40, -32, -31, -30, -45], [-20, -16, -15, -14, -30]);
    expect(c.floor).toBe(-60);
    expect(c.normal).toBeGreaterThan(c.floor);
    expect(c.shout).toBeGreaterThan(c.normal);
    expect(DEFAULT_CALIBRATION.shout).toBeGreaterThan(DEFAULT_CALIBRATION.normal);
  });

  it('loudness of samples', () => {
    expect(dbOf(new Float32Array(256))).toBe(-100);
    const s = new Float32Array(256).fill(0.5);
    expect(Math.round(dbOf(s))).toBe(-6);
  });
});

describe('Awaaz Uchhal — voice fixes (round 1 of the improvements)', () => {
  it('the softest shout is a full jump (strength 1); a loud one is up to 1.5', () => {
    const d = new VoiceDecoder(DEFAULT_CALIBRATION, DEFAULT_SETTINGS);
    const th = d.thresholds();
    for (let i = 0; i < 30; i++) d.update(DEFAULT_CALIBRATION.floor, 1 / 60);
    const f = d.update(th.jump + 0.1, 1 / 60);
    expect(f.jump).toBe(true);
    expect(f.strength).toBeGreaterThanOrEqual(1);
    expect(f.strength).toBeLessThanOrEqual(1.5);
  });
  it('the loudest moment of the first 0.08 s sets the strength', () => {
    const d = new VoiceDecoder(DEFAULT_CALIBRATION, DEFAULT_SETTINGS);
    const th = d.thresholds();
    for (let i = 0; i < 30; i++) d.update(DEFAULT_CALIBRATION.floor, 1 / 60);
    const first = d.update(th.jump + 0.5, 1 / 60).strength;
    const later = d.update(th.top, 1 / 60).strength;
    expect(later).toBeGreaterThan(first);
  });
  it("right after the game's own sound, a new jump can't start for a moment", () => {
    const d = new VoiceDecoder(DEFAULT_CALIBRATION, DEFAULT_SETTINGS);
    const th = d.thresholds();
    for (let i = 0; i < 30; i++) d.update(DEFAULT_CALIBRATION.floor, 1 / 60);
    d.blockOnset(0.15);
    expect(d.update(th.jump + 3, 1 / 60).jump).toBe(false);
    for (let i = 0; i < 12; i++) d.update(DEFAULT_CALIBRATION.floor, 1 / 60);
    expect(d.update(th.jump + 3, 1 / 60).jump).toBe(true);
  });
});

describe('Awaaz Uchhal — better voice control (round 4 of the improvements)', () => {
  it('the loudness bar marks: walk before run before jump', () => {
    const m = new VoiceDecoder(DEFAULT_CALIBRATION, DEFAULT_SETTINGS).marks();
    expect(m.walk).toBeLessThan(m.run);
    expect(m.run).toBeLessThan(m.jump);
    expect(m.jump).toBeLessThan(1);
  });
  it('the quick setup guesses the shout 10 dB above "Hey!"', () => {
    const c = calibrateQuick(Array(30).fill(-58), Array(30).fill(-30));
    expect(c.floor).toBe(-58);
    expect(c.shout).toBeGreaterThan(c.normal + 5);
  });
  it('your real shout is learned while you play', () => {
    const d = new VoiceDecoder({ floor: -60, normal: -32, shout: -22 }, DEFAULT_SETTINGS);
    const th = d.thresholds();
    for (let k = 0; k < 6; k++) {
      for (let i = 0; i < 20; i++) d.update(-60, 1 / 60);
      for (let i = 0; i < 10; i++) d.update(-8, 1 / 60);
    }
    for (let i = 0; i < 20; i++) d.update(-60, 1 / 60);
    const c = d.learned();
    expect(c).not.toBe(null);
    expect(c!.shout).toBeGreaterThan(-22);
    expect(th.jump).toBeLessThan(-8);
  });
});

describe('Awaaz Uchhal — Sur mode, pitch control (round 5 of the improvements)', () => {
  const tone = (hz: number, n = 2048, rate = 48000) => { const b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = 0.3 * Math.sin((2 * Math.PI * hz * i) / rate) + 0.08 * Math.sin((4 * Math.PI * hz * i) / rate); return b; };
  it('finds the note of a hum and of a high sung note, and no note in silence or hiss', () => {
    for (const hz of [95, 150, 220, 440, 800]) expect(Math.abs(pitchOf(tone(hz), 48000) - hz) / hz).toBeLessThan(0.02);
    expect(pitchOf(new Float32Array(2048), 48000)).toBe(0);
    let seed = 7; const hiss = new Float32Array(2048).map(() => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.2);
    expect(pitchOf(hiss, 48000)).toBe(0);
  });
  it('setup needs the low and high notes at least 4 semitones apart', () => {
    expect(calibratePitch(Array(20).fill(120), Array(20).fill(260))).toEqual({ low: 120, high: 260 });
    expect(calibratePitch(Array(20).fill(120), Array(20).fill(130))).toBe(null);
  });
  it('a high note jumps, a low hum ducks, a loud shout at the low note does not jump', () => {
    const d = new PitchDecoder(DEFAULT_CALIBRATION, { low: 120, high: 300 }, DEFAULT_SETTINGS);
    const loud = -20;
    for (let i = 0; i < 20; i++) d.update(-60, 0, 1 / 60);
    expect(d.update(loud, 290, 1 / 60).jump).toBe(true);
    for (let i = 0; i < 20; i++) d.update(-60, 0, 1 / 60);
    const low = d.update(-10, 121, 1 / 60);
    expect(low.jump).toBe(false);
    expect(low.duck).toBe(true);
    expect(low.move).toBe(2);
  });
});
