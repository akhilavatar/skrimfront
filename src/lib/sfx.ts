/**
 * Small game sound effects, made in the browser with Web Audio (no audio
 * files to download). Muted state is saved per game. Safe everywhere: if
 * audio isn't available, every call does nothing.
 */
type Sound = 'dice' | 'hop' | 'ladder' | 'snake' | 'star' | 'shield' | 'boost' | 'portal' | 'six' | 'turn' | 'win' | 'lose' | 'tap' | 'mud';

let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  try {
    if (!ctx) { const C = (window as any).AudioContext || (window as any).webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx!.state === 'suspended') void ctx!.resume();
    return ctx;
  } catch { return null; }
}

function tone(a: AudioContext, freq: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 0.18, slideTo?: number) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(a.destination); o.start(at); o.stop(at + dur + 0.02);
}
function noise(a: AudioContext, at: number, dur: number, vol = 0.15, filter = 2000, sweepTo?: number) {
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(filter, at); if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, at + dur); f.Q.value = 1.2;
  const g = a.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(a.destination); src.start(at); src.stop(at + dur + 0.02);
}

const PLAY: Record<Sound, (a: AudioContext, t: number) => void> = {
  dice: (a, t) => { for (let i = 0; i < 6; i++) noise(a, t + i * 0.07 + Math.random() * 0.03, 0.05, 0.22, 2500 + Math.random() * 1500); },
  hop: (a, t) => tone(a, 520 + Math.random() * 60, t, 0.07, 'triangle', 0.08),
  ladder: (a, t) => { [523, 659, 784, 1047].forEach((f, i) => tone(a, f, t + i * 0.08, 0.14, 'triangle', 0.13)); },
  snake: (a, t) => { noise(a, t, 0.55, 0.2, 5000, 1200); tone(a, 330, t + 0.1, 0.6, 'sawtooth', 0.06, 90); },
  star: (a, t) => { tone(a, 1318, t, 0.12, 'sine', 0.15); tone(a, 1760, t + 0.08, 0.18, 'sine', 0.13); },
  shield: (a, t) => { tone(a, 440, t, 0.25, 'square', 0.06, 880); tone(a, 660, t + 0.05, 0.25, 'sine', 0.1); },
  boost: (a, t) => tone(a, 300, t, 0.25, 'sawtooth', 0.08, 1200),
  portal: (a, t) => { tone(a, 900, t, 0.35, 'sine', 0.12, 200); tone(a, 200, t + 0.3, 0.35, 'sine', 0.12, 900); },
  six: (a, t) => { tone(a, 784, t, 0.1, 'square', 0.07); tone(a, 1047, t + 0.1, 0.16, 'square', 0.07); },
  turn: (a, t) => tone(a, 880, t, 0.09, 'sine', 0.09),
  tap: (a, t) => tone(a, 700, t, 0.05, 'triangle', 0.07),
  mud: (a, t) => noise(a, t, 0.35, 0.18, 300, 120),
  win: (a, t) => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(a, f, t + i * 0.13, 0.22, 'triangle', 0.14)); },
  lose: (a, t) => { [392, 349, 311, 262].forEach((f, i) => tone(a, f, t + i * 0.18, 0.28, 'sine', 0.12)); },
};

export function makeSfx(KEY: string) {
  let muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch { /* ignore */ }
  return {
    get muted() { return muted; },
    setMuted(m: boolean) { muted = m; try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* ignore */ } },
    play(s: Sound) { if (muted) return; const a = ac(); if (!a) return; try { PLAY[s](a, a.currentTime + 0.01); } catch { /* ignore */ } },
  };
}
