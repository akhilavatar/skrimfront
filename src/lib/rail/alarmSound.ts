/** Skrim Rail — a loud two-tone ring made in code (no sound file). Call makeRinger from a tap. */
export interface Ringer { start: () => void; stop: () => void; test: () => void; close: () => void }

export function makeRinger(): Ringer | null {
  const Ctx: typeof AudioContext | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  let ctx: AudioContext;
  try { ctx = new Ctx(); } catch { return null; }
  let timer: ReturnType<typeof setInterval> | undefined;
  const beeps = () => {
    void ctx.resume();
    [880, 1320, 880, 1320].forEach((hz, i) => {
      const at = ctx.currentTime + i * 0.25;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.6, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.23);
    });
  };
  const stop = () => {
    if (timer) clearInterval(timer);
    timer = undefined;
    try { navigator.vibrate?.(0); } catch { /* no vibration here */ }
  };
  const ring = () => {
    beeps();
    try { navigator.vibrate?.([500, 200, 500]); } catch { /* no vibration here */ }
  };
  return {
    start: () => { if (timer) return; ring(); timer = setInterval(ring, 1500); },
    stop,
    test: beeps,
    close: () => { stop(); void ctx.close().catch(() => undefined); },
  };
}
