/**
 * Speaking Krishna round 4: the sound of Kurukshetra at dawn, made in code
 * with the phone's own audio (Web Audio), so there are no sound files to
 * license: a soft wind, the far murmur of the armies, a quiet tanpura drone
 * under the verses, a horse now and then, and the conches of chapter 1.
 * It starts only after a tap (phones require that), dips while a verse is
 * read, and can be switched off (the "calm" choice).
 */

type Ctx = AudioContext;

export interface Ambience {
  start: () => void;
  stop: () => void;
  /** Quieter while a voice reads (true), back up between verses. */
  duck: (on: boolean) => void;
  /** The conches (chapter 1, verses 12 to 19); pitch differs per verse. */
  conch: (verse: number) => void;
  readonly running: boolean;
}

/** Pure: the conch's pitch for a verse (each warrior's conch sounds a little different). */
export function conchPitch(verse: number): number {
  const base = [146.8, 164.8, 130.8, 174.6, 155.6, 138.6, 123.5, 196.0];
  return base[((verse - 12) % base.length + base.length) % base.length];
}

function noiseBuffer(ctx: Ctx, seconds: number): AudioBuffer {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    // Brownish noise: softer than white, like wind.
    last = (last + (Math.random() * 2 - 1) * 0.02) / 1.02;
    d[i] = last * 3.5;
  }
  return b;
}

let shared: Ambience | null = null;

export function ambience(): Ambience {
  if (shared) return shared;
  let ctx: Ctx | null = null;
  let master: GainNode | null = null;
  let running = false;
  let timers: ReturnType<typeof setTimeout>[] = [];
  const stopFns: (() => void)[] = [];

  const build = (c: Ctx) => {
    master = c.createGain();
    master.gain.value = 0;
    master.connect(c.destination);
    const noise = noiseBuffer(c, 6);

    // Wind: noise through a slowly moving filter.
    const wind = c.createBufferSource(); wind.buffer = noise; wind.loop = true;
    const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = 0.6;
    const wg = c.createGain(); wg.gain.value = 0.32;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = c.createGain(); lfoGain.gain.value = 260;
    lfo.connect(lfoGain).connect(wf.frequency);
    wind.connect(wf).connect(wg).connect(master);
    wind.start(); lfo.start();
    stopFns.push(() => { wind.stop(); lfo.stop(); });

    // Far armies: a low rumble of many voices.
    const crowd = c.createBufferSource(); crowd.buffer = noise; crowd.loop = true; crowd.playbackRate.value = 0.6;
    const cf = c.createBiquadFilter(); cf.type = 'lowpass'; cf.frequency.value = 260;
    const cg = c.createGain(); cg.gain.value = 0.22;
    crowd.connect(cf).connect(cg).connect(master);
    crowd.start();
    stopFns.push(() => crowd.stop());

    // Tanpura: Pa, Sa, Sa, low Sa, plucked in turn, each ringing with its overtones.
    const sa = 130.81; // C3
    const notes = [sa * 1.5, sa * 2, sa * 2, sa];
    const drone = c.createGain(); drone.gain.value = 0.11; drone.connect(master);
    let k = 0;
    const pluck = () => {
      if (!ctx || !running) return;
      const f = notes[k++ % notes.length];
      const t0 = c.currentTime;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.5, t0 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 4.2);
      g.connect(drone);
      for (const [h, a] of [[1, 1], [2, 0.5], [3, 0.35], [4, 0.2], [5, 0.12]] as const) {
        const o = c.createOscillator();
        o.frequency.value = f * h * (1 + (h > 1 ? 0.0015 * h : 0));
        const og = c.createGain(); og.gain.value = a;
        o.connect(og).connect(g);
        o.start(t0); o.stop(t0 + 4.3);
      }
      timers.push(setTimeout(pluck, 1100));
    };
    pluck();

    // A horse now and then: a short breathy snort.
    const snort = () => {
      if (!ctx || !running) return;
      const t0 = c.currentTime;
      const s = c.createBufferSource(); s.buffer = noise;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.2;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.35, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.6);
      s.connect(f).connect(g).connect(master!);
      s.start(t0, Math.random() * 4, 0.7);
      timers.push(setTimeout(snort, 12000 + Math.random() * 14000));
    };
    timers.push(setTimeout(snort, 7000));
  };

  shared = {
    get running() { return running; },
    start() {
      if (running) return;
      try {
        const AC = (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
        if (!AC) return;
        ctx = ctx ?? new AC();
        void ctx.resume();
        running = true;
        if (!master) build(ctx);
        master!.gain.cancelScheduledValues(ctx.currentTime);
        master!.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 2.5);
      } catch { running = false; }
    },
    stop() {
      if (!ctx || !master) { running = false; return; }
      running = false;
      const c = ctx;
      master.gain.cancelScheduledValues(c.currentTime);
      master.gain.linearRampToValueAtTime(0, c.currentTime + 0.8);
      timers.forEach(clearTimeout); timers = [];
      setTimeout(() => {
        if (running) return;
        stopFns.splice(0).forEach((f) => { try { f(); } catch { /* already stopped */ } });
        master?.disconnect(); master = null;
        void c.close(); if (ctx === c) ctx = null;
      }, 900);
    },
    duck(on) {
      if (!ctx || !master || !running) return;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.linearRampToValueAtTime(on ? 0.22 : 0.5, ctx.currentTime + 0.6);
    },
    conch(verse) {
      if (!ctx || !master || !running) return;
      const c = ctx;
      const t0 = c.currentTime + 0.2;
      const f = conchPitch(verse);
      // A conch: a breathy horn-like tone that swells, holds and fades, with a slight waver.
      const g = c.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.5, t0 + 0.9);
      g.gain.setValueAtTime(0.5, t0 + 2.6);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 4.2);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
      g.connect(lp).connect(master);
      const vib = c.createOscillator(); vib.frequency.value = 5.2;
      const vg = c.createGain(); vg.gain.value = 2.2;
      vib.connect(vg);
      for (const [h, a] of [[1, 1], [2, 0.6], [3, 0.25], [4, 0.12]] as const) {
        const o = c.createOscillator(); o.type = h === 1 ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(f * h * 0.97, t0);
        o.frequency.linearRampToValueAtTime(f * h, t0 + 0.6);
        vg.connect(o.frequency);
        const og = c.createGain(); og.gain.value = a;
        o.connect(og).connect(g);
        o.start(t0); o.stop(t0 + 4.3);
      }
      vib.start(t0); vib.stop(t0 + 4.3);
      const breath = c.createBufferSource(); breath.buffer = noiseBuffer(c, 1);
      const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = f * 3; bf.Q.value = 2;
      const bg = c.createGain(); bg.gain.value = 0.12;
      breath.connect(bf).connect(bg).connect(g);
      breath.loop = true; breath.start(t0); breath.stop(t0 + 4.2);
    },
  };
  return shared;
}
