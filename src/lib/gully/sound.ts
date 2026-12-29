/**
 * Gully Cricket Super Over — sounds, all made in code with Web Audio (no
 * files): the bowler's footsteps, the bounce, the bat, the thud of a wall,
 * the clatter of the stumps, breaking glass, and the lane around you.
 *
 * Round 10: a wooden "tock" whose ring changes with your timing and with the
 * ball (tape, tennis, rubber or plastic); a murmur from the lane that rises as
 * the bowler runs in and drops when the ball is bowled; cheers and groans;
 * the dog barking as it chases; now and then a pressure cooker whistle from
 * a kitchen; rain in the monsoon lane and waves at the beach.
 */
const KEY = 'gully_sound_v1';
export function loadSound(): boolean { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } }
export function saveSound(on: boolean) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* ignore */ } }

/** How the bat rings with each ball: the note of the tock, how bright the click is, how long it rings. */
export const BALL_TOCK: Record<string, { note: number; click: number; ring: number }> = {
  tape: { note: 1150, click: 3200, ring: 0.08 },
  tennis: { note: 640, click: 1600, ring: 0.06 },
  rubber: { note: 820, click: 2200, ring: 0.07 },
  plastic: { note: 1500, click: 4200, ring: 0.05 },
};
/** The tock for a hit: a sweet hit (q near 1) rings higher, louder and cleaner than an edge. */
export function tockFor(ball: string, q: number): { note: number; click: number; ring: number; vol: number } {
  const b = BALL_TOCK[ball] ?? BALL_TOCK.tape;
  const qq = Math.max(0, Math.min(1, q));
  return { note: b.note * (0.8 + qq * 0.3), click: b.click * (0.7 + qq * 0.5), ring: b.ring * (0.6 + qq * 0.8), vol: 0.12 + qq * 0.22 };
}
/** What each gully sounds like underneath: rain or waves where there are, and kitchens for the cooker. */
export function bedFor(gully: number): { rain: boolean; sea: boolean; cooker: boolean } {
  return { rain: gully === 7, sea: gully === 5, cooker: gully === 1 || gully === 2 || gully === 4 || gully === 9 };
}
/** The murmur's loudness while the bowler runs in (0 waiting, 1 at the crease): it rises, then drops once the ball is bowled. */
export function murmurLevel(bowler: number): number {
  if (bowler <= 0) return 0.25;
  if (bowler < 1) return 0.25 + bowler * 0.75;
  return Math.max(0.15, 1 - (bowler - 1) * 3);
}

export class GullySound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bed: { gully: number; murmur: GainNode; nodes: AudioScheduledSourceNode[]; level: number } | null = null;
  constructor(private on: boolean) {}
  setOn(on: boolean) { this.on = on; if (!on) this.stopBed(); }

  private ensure(): AudioContext | null {
    if (!this.on) return null;
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch { return null; }
  }
  private dest(): AudioNode { return this.master ?? this.ctx!.destination; }
  private tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 0.15, slide = 0) {
    const ctx = this.ensure(); if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.dest()); o.start(t); o.stop(t + dur + 0.05);
  }
  private noiseBuf(ctx: AudioContext, dur: number, fade = true) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (fade ? 1 - i / len : 1);
    return buf;
  }
  private noise(at: number, dur: number, vol: number, freq: number, q = 1, type: BiquadFilterType = 'bandpass', sweepTo = 0) {
    const ctx = this.ensure(); if (!ctx) return;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf(ctx, dur);
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const t = ctx.currentTime + at;
    if (sweepTo) { f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur); }
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(this.dest()); src.start(t);
  }

  // ---- the lane underneath everything
  /** Starts the lane's sounds for a gully (the murmur, and rain or waves); safe to call again. */
  startBed(gully: number) {
    const ctx = this.ensure(); if (!ctx) return;
    if (this.bed?.gully === gully) return;
    this.stopBed();
    const loop = (filter: BiquadFilterType, freq: number, q: number, vol: number) => {
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf(ctx, 2.5, false); src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = filter; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = vol;
      src.connect(f).connect(g).connect(this.dest()); src.start();
      return { src, g };
    };
    // the murmur: people talking up and down the lane (a soft band of noise around voices)
    const m = loop('bandpass', 520, 0.8, 0.0001);
    const nodes: AudioScheduledSourceNode[] = [m.src];
    const b = bedFor(gully);
    if (b.rain) nodes.push(loop('highpass', 2500, 0.5, 0.035).src);
    if (b.sea) {
      // waves: low noise that swells and falls every few seconds
      const w = loop('lowpass', 500, 0.7, 0.03);
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 0.12; depth.gain.value = 0.025;
      lfo.connect(depth).connect(w.g.gain); lfo.start();
      nodes.push(w.src, lfo);
    }
    this.bed = { gully, murmur: m.g, nodes, level: -1 };
  }
  /** The murmur follows the bowler's run-up (`bowler` as in the view: 0 waiting, 1 at the crease). */
  runUp(bowler: number) {
    if (!this.bed || !this.ctx) return;
    const lv = murmurLevel(bowler);
    if (Math.abs(lv - this.bed.level) < 0.03) return;
    this.bed.level = lv;
    this.bed.murmur.gain.setTargetAtTime(0.045 * lv, this.ctx.currentTime, 0.15);
  }
  stopBed() {
    if (!this.bed) return;
    for (const n of this.bed.nodes) { try { n.stop(); } catch { /* already stopped */ } }
    this.bed = null;
  }
  /** Now and then before a ball, a sound from a house: a pressure cooker whistle where there are kitchens. */
  laneMoment(gully: number, seed: number) {
    if (!bedFor(gully).cooker || seed % 5 !== 0) return;
    this.cooker();
  }

  // ---- the play
  step() { this.noise(0, 0.05, 0.08, 400, 2); }
  bounce(ball = 'tape') { this.tone(ball === 'tennis' ? 140 : 190, 0, 0.08, 'sine', 0.12, -80); this.noise(0, 0.03, 0.06, ball === 'tennis' ? 600 : 1200, 2); }
  /** The bat: a wooden tock that rings with your timing and changes with the ball. */
  bat(q: number, ball = 'tape') {
    const k = tockFor(ball, q);
    this.noise(0, 0.025, k.vol, k.click, 2.5);
    this.tone(k.note, 0, k.ring, 'sine', k.vol * 0.7, -k.note * 0.25);
    this.tone(k.note * 2.4, 0, k.ring * 0.5, 'triangle', k.vol * 0.18);
    // an edge buzzes in the hands
    if (q < 0.3) this.tone(140, 0, 0.12, 'sawtooth', 0.04, -40);
  }
  wall() { this.noise(0, 0.12, 0.25, 220, 1.5); this.tone(90, 0, 0.14, 'sine', 0.12, -30); }
  stumps() { this.noise(0, 0.18, 0.3, 900, 1); this.tone(320, 0.02, 0.15, 'square', 0.04, -150); this.tone(240, 0.12, 0.12, 'triangle', 0.05, -60); }
  glass() { for (let i = 0; i < 6; i++) this.tone(2600 + i * 420, i * 0.03, 0.12, 'triangle', 0.05); this.noise(0, 0.3, 0.2, 5000, 0.7); this.noise(0.12, 0.35, 0.1, 7000, 0.5); }
  /** The lane cheers: a roar, claps, and a whistle for a big one. */
  cheer(big: boolean) {
    this.noise(0, big ? 1.6 : 0.8, big ? 0.2 : 0.12, 900, 0.4, 'bandpass', big ? 1400 : 1100);
    const claps = big ? 14 : 6;
    for (let i = 0; i < claps; i++) this.noise(0.05 + i * 0.07 + Math.random() * 0.04, 0.03, 0.08, 2000, 1.5);
    if (big) { this.tone(2100, 0.2, 0.18, 'sine', 0.05, 500); this.tone(2100, 0.45, 0.35, 'sine', 0.05, -300); }
  }
  /** The lane groans: a falling "ohhh". */
  groan() { this.noise(0, 0.9, 0.35, 700, 1.2, 'bandpass', 280); this.tone(220, 0.05, 0.7, 'sawtooth', 0.025, -70); }
  out() { this.groan(); this.tone(330, 0, 0.18, 'sawtooth', 0.04); this.tone(220, 0.15, 0.3, 'sawtooth', 0.035); }
  /** The dog barks as it chases the ball. */
  bark() { for (const at of [0, 0.22]) { this.noise(at, 0.09, 0.45, 650, 3, 'bandpass', 380); this.tone(480, at, 0.08, 'square', 0.06, -200); } }
  /** A pressure cooker whistle from a kitchen. */
  cooker() { this.tone(2450, 0, 1.3, 'sine', 0.03, 60); this.noise(0, 1.3, 0.05, 3000, 6); }
  end(stars: number) {
    const notes = stars >= 3 ? [523, 659, 784, 1047] : stars > 0 ? [523, 659, 784] : [392, 330];
    notes.forEach((f, i) => this.tone(f, i * 0.12, 0.25, 'triangle', 0.12));
  }
  dispose() { this.stopBed(); try { void this.ctx?.close(); } catch { /* ignore */ } this.ctx = null; this.master = null; }
}
