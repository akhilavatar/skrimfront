/**
 * Ghat Road Rider (road dash) — one ride through an Indian district: the 3D
 * road, your speed, the distance left, chai cups grabbed, near misses, and a
 * warning for what is just ahead (a speed breaker, a cow in your lane, being
 * in the oncoming lane). Controls: swipe left or right on the road, or tap
 * ◀ ▶, to change lanes; hold GAS for speed and BRAKE to slow down (let go of
 * both to coast). Keys: Left and Right change lanes, Up for gas, Down or Space
 * to brake. The rules step 60 times a second (lib/ghat/dash/sim.ts) and every
 * change is recorded with its frame, so the same ride can be replayed (the
 * server checks the daily ride this way).
 */
import { useEffect, useRef, useState } from 'react';
import type { PlayProps } from '../../lib/arcade/spec';
import type { Input } from '../../lib/arcade/inputs';
import { DT, initState, result as resultOf, step, vehicleAt, type DashLevel, type DashState, type Pedal } from '../../lib/ghat/dash/sim';
import { REGIONS } from '../../lib/ghat/dash/places';
import { toArcade } from '../../lib/ghat/dash/results';
import type { Renderer } from '../../lib/ghat/dash/render3d';
import { RideSound } from '../../lib/ghat/sound';
import { SlowMo } from '../../lib/soft/spring';
import { gearOf } from '../../lib/ghat/gear';
import { CodeMusic, type Style } from '../../lib/feel/music';
import { buzz } from '../../lib/feel/haptics';
import { rememberSlow, SpeedCheck } from '../../lib/look3d/base';

/** The music for each kind of land (code-made placeholder until real music is chosen). */
const LAND_MUSIC: Record<string, Style> = {
  city: { mood: 'drive', bpm: 118, root: 62 }, plains: { mood: 'bright', bpm: 108, root: 64 }, coast: { mood: 'calm', bpm: 96, root: 62 },
  desert: { mood: 'festival', bpm: 116, root: 60 }, hills: { mood: 'calm', bpm: 92, root: 65 }, forest: { mood: 'calm', bpm: 88, root: 62 },
  snow: { mood: 'calm', bpm: 84, root: 67 }, tea: { mood: 'bright', bpm: 104, root: 64 }, river: { mood: 'calm', bpm: 96, root: 60 },
};
const musicOf = (l: DashLevel): Style => (l.night ? { mood: 'night', bpm: 90, root: 57 } : l.wet ? { mood: 'rain', bpm: 88, root: 60 } : LAND_MUSIC[l.land] ?? LAND_MUSIC.plains);

export function DashPlay({ level, running, settings, quality, soundOn, t, onEnd }: PlayProps<DashLevel>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stRef = useRef<DashState>(initState(level));
  const record = useRef<Input[]>([]);
  const held = useRef({ g: false, b: false });
  const taps = useRef<('l' | 'r')[]>([]);
  const [, setTick] = useState(0);
  const [pop, setPop] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [welcome, setWelcome] = useState(true);
  const ended = useRef(false);
  const soundRef = useRef<RideSound | null>(null);
  const sound = () => { if (!soundRef.current) soundRef.current = new RideSound(soundOn); return soundRef.current; };
  const music = useRef<CodeMusic | null>(null);
  useEffect(() => () => { soundRef.current?.dispose(); music.current?.stop(); music.current = null; }, []);
  useEffect(() => { soundRef.current?.setOn(soundOn); if (!soundOn) { music.current?.stop(); music.current = null; } }, [soundOn]);
  const slow = useRef(new SlowMo());
  const [banner, setBanner] = useState<string | null>(null);
  const word = REGIONS[Math.max(0, Math.min(REGIONS.length - 1, level.part - 1))]?.states.find((s) => s.name === level.state)?.welcome ?? '';

  useEffect(() => {
    let alive = true;
    void import('../../lib/ghat/dash/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      rendererRef.current = m.create3D(canvasRef.current, level, { quality, gear: gearOf(settings.picks) });
      rendererRef.current.render(stRef.current, 0);
    });
    return () => { alive = false; rendererRef.current?.dispose(); rendererRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, quality]);

  const pedalNow = (): Pedal => (held.current.b ? 'b' : held.current.g ? 'g' : 'n');

  useEffect(() => {
    if (!running) return;
    const light = quality === 'low';
    let raf = 0, last = performance.now(), acc = 0, frame = 0, seen = 0, endAt = 0;
    const t0 = last;
    let humAt = 0;
    const honked = new Set<number>();
    const speed = new SpeedCheck();
    const pops: number[] = [];
    const flash = (text: string, ms = 900) => { setPop(text); const id = window.setTimeout(() => setPop(null), ms); pops.push(id); };
    const wt = window.setTimeout(() => setWelcome(false), 3200);
    if (soundOn && !music.current) { music.current = new CodeMusic(musicOf(level)); music.current.start(); }
    const loop = (now: number) => {
      const secs0 = (now - t0) / 1000;
      acc += Math.min(0.25, (now - last) / 1000) * slow.current.rate(secs0); last = now;
      const st = stRef.current;
      while (acc >= DT && !st.done) {
        const codes: string[] = [];
        const p = pedalNow();
        if (p !== st.pedal) codes.push(p);
        const tap = taps.current.shift();
        if (tap) codes.push(tap);
        for (const c of codes) record.current.push({ f: st.f, c });
        step(level, st, codes);
        acc -= DT;
      }
      const secs = secs0;
      for (; seen < st.log.length; seen++) {
        const e = st.log[seen], snd = sound();
        if (e.what === 'jolt' || e.what === 'breaker') { snd.jolt(); buzz('bump'); flash(t('jolt')); setShake(secs); }
        else if (e.what === 'chai') { snd.beep(); buzz('tick'); flash(t('chaiPop'), 700); }
        else if (e.what === 'near') { buzz('tick'); flash(t('nearPop'), 700); }
        else if (e.what === 'brake' && st.v > 8) snd.brake();
        else if (e.what === 'won') {
          const perfect = resultOf(level, st).stars === 3;
          snd.top(perfect); buzz(perfect ? 'perfect' : 'win'); slow.current.start(secs, 0.8, 0.35);
          setBanner(perfect ? t('perfect') : t('clipWon'));
          music.current?.stop(); music.current = null;
        }
        else if (e.what === 'hit' || e.what === 'animal' || e.what === 'late') { snd.fail(); buzz('fail'); setShake(secs); music.current?.stop(); music.current = null; }
      }
      // a bus or truck coming the other way honks as it gets close
      level.vehicles.forEach((c, i) => { if (c.v >= 0 || honked.has(i)) return; const p = vehicleAt(c, st.f); if (p > st.d && p - st.d < 80) { honked.add(i); if (c.kind === 'bus' || c.kind === 'truck') sound().horn(); } });
      if (secs - humAt > 0.22 && !st.done) { humAt = secs; sound().engine(st.v * 3.6, st.pedal === 'g'); }
      if (!light || (frame++ & 1) === 0 || st.done) { rendererRef.current?.render(st, secs); setTick((x) => (x + 1) % 1_000_000); }
      if (speed.frame(now) && settings.quality === 'auto') rememberSlow('ride', quality);
      if (st.done) {
        if (!endAt) endAt = secs;
        if (secs - endAt < (st.outcome === 'won' ? 2.6 : 1.2)) { raf = requestAnimationFrame(loop); return; }
        if (!ended.current) { ended.current = true; onEnd(toArcade(t, level, resultOf(level, st)), record.current); }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const pedals: Record<string, 'g' | 'b'> = { ArrowUp: 'g', KeyW: 'g', ArrowDown: 'b', KeyS: 'b', Space: 'b' };
    const lanes: Record<string, 'l' | 'r'> = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
    const down = (e: KeyboardEvent) => {
      const k = pedals[e.code], m = lanes[e.code];
      if (k) { e.preventDefault(); held.current[k] = true; }
      if (m) { e.preventDefault(); if (!e.repeat) taps.current.push(m); }
    };
    const up = (e: KeyboardEvent) => { const k = pedals[e.code]; if (k) held.current[k] = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => {
      cancelAnimationFrame(raf); window.clearTimeout(wt); pops.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, level]);

  const st = stRef.current;
  const kmh = Math.round(st.v * 3.6);
  const toGo = Math.max(0, Math.round(level.length - st.d));
  // what is just ahead, the most urgent last
  let warn: { text: string; tone: string } | null = null;
  for (const h of level.hazards) {
    const ahead = h.d - st.d;
    if (ahead <= 0 || ahead > 70) continue;
    if (h.kind === 'breaker' && kmh > 30) warn = warn ?? { text: t('breakerAhead'), tone: 'bg-amber-400/90 text-black' };
    if ((h.kind === 'cow' || h.kind === 'barricade') && h.lane === st.lane && ahead < 60) warn = { text: t('cowAhead'), tone: 'bg-red-500/85 text-white' };
  }
  if (level.oncomingLane >= 0 && st.lane === level.oncomingLane) warn = { text: t('wrongSide'), tone: 'bg-red-500/85 text-white' };
  const done = Math.min(1, st.d / Math.max(1, level.length));
  const got = st.got.filter(Boolean).length;

  const hold = (k: 'g' | 'b', on: boolean) => (e: React.PointerEvent) => {
    e.stopPropagation();
    if (on) (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    held.current[k] = on;
  };
  const pedal = (k: 'g' | 'b', label: string, on: string, off: string) => (
    <button aria-label={label} onPointerDown={hold(k, true)} onPointerUp={hold(k, false)} onPointerCancel={hold(k, false)} onPointerLeave={hold(k, false)}
      className={`w-24 h-20 rounded-3xl font-black text-lg border-2 select-none touch-none ${held.current[k] ? on : off}`}>{label}</button>
  );
  const laneBtn = (k: 'l' | 'r', label: string, aria: string) => (
    <button aria-label={aria} onPointerDown={(e) => { e.stopPropagation(); taps.current.push(k); buzz('tick'); }}
      className="w-20 h-24 rounded-3xl font-black text-2xl border-2 select-none touch-none bg-white/25 text-white border-white/40 active:bg-white active:text-black">{label}</button>
  );
  // a swipe across the road changes lanes
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onDown = (e: React.PointerEvent) => { swipe.current = { x: e.clientX, y: e.clientY }; };
  const onUp = (e: React.PointerEvent) => {
    const s = swipe.current; swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) { taps.current.push(dx < 0 ? 'l' : 'r'); buzz('tick'); }
  };

  return (
    <div className="absolute inset-0" onPointerDown={onDown} onPointerUp={onUp}>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={shake ? { animation: 'rideShake 0.35s' } : undefined} onAnimationEnd={() => setShake(0)} />
      <style>{'@keyframes rideShake{0%,100%{transform:translate(0,0)}25%{transform:translate(-4px,2px)}50%{transform:translate(4px,-2px)}75%{transform:translate(-2px,1px)}}'}</style>
      {banner && <p className="absolute inset-x-0 top-[30%] text-center text-lime-200 font-black text-3xl drop-shadow-lg animate-bounce pointer-events-none">{banner}</p>}
      {running && welcome && !banner && (
        <div className="absolute inset-x-0 top-[26%] flex flex-col items-center pointer-events-none px-6 text-center">
          {word && <p className="text-amber-200 font-black text-3xl drop-shadow-lg">{word}</p>}
          <p className="text-white font-bold text-lg drop-shadow">{t('welcome', { d: level.district, s: level.state })}</p>
        </div>
      )}
      {running && !banner && (
        <>
          <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4.6rem)] flex flex-col items-center gap-1 pointer-events-none px-4">
            <div className="w-full max-w-xs h-1.5 rounded-full bg-black/40 overflow-hidden"><div className="h-full bg-lime-300" style={{ width: `${done * 100}%` }} /></div>
            <p className="text-[11px] text-white/85 drop-shadow">☕ {got}/{level.chai.length} · ⚡ {st.near}</p>
            {warn && <p className={`rounded-full px-3 py-1 text-xs font-bold ${warn.tone}`}>{warn.text}</p>}
          </div>
          {pop && <p className="absolute inset-x-0 top-1/3 text-center text-amber-200 font-black text-2xl drop-shadow-lg pointer-events-none">{pop}</p>}
          <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1rem)] px-3 flex items-end gap-2">
            <div className="flex gap-2">
              {laneBtn('l', '◀', t('laneLeft'))}
              {laneBtn('r', '▶', t('laneRight'))}
            </div>
            <div className="flex-1 text-center pointer-events-none">
              <p className="font-black text-4xl leading-none text-white drop-shadow">{kmh}<span className="text-sm font-bold"> {t('kmh')}</span></p>
              <p className="text-white/80 text-[11px] mt-1">{t('toGo', { n: toGo.toLocaleString('en-IN') })}</p>
            </div>
            <div className="flex flex-col gap-2">
              {pedal('g', t('gas'), 'bg-lime-400 text-black border-lime-100', 'bg-lime-400/30 text-lime-100 border-lime-300/50')}
              {pedal('b', t('brake'), 'bg-red-500 text-white border-red-200', 'bg-red-500/30 text-red-100 border-red-300/50')}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
