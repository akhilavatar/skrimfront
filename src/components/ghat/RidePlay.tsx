/**
 * Ghat Road Rider — one ride: the 3D road, the speed, what is ahead (a bend
 * and how fast to take it, a blind bend, animals, a slow vehicle, a bus
 * coming down), how far is left, and the controls: ◀ ▶ on the left thumb,
 * BRAKE and GAS on the right (let go of both to coast). Keys: Left and
 * Right to steer, Up for gas, Down or Space to brake. The rules step 60
 * times a second (lib/road/sim.ts) and every change is recorded with its
 * frame, so the same ride can be replayed (the server checks the daily ride
 * this way).
 */
import { useEffect, useRef, useState } from 'react';
import type { PlayProps } from '../../lib/arcade/spec';
import type { Input } from '../../lib/arcade/inputs';
import { aheadAt, aheadGone, crossingOn, DT, initState, leftPct, oncomingAt, result as resultOf, step, trackOf, type Pedal, type RoadLevel, type RoadState, type Steer } from '../../lib/road/sim';
import { bendSpeed, segIndex } from '../../lib/road/track';
import { toArcade } from '../../lib/ghat/results';
import type { Renderer } from '../../lib/road/render3d';
import { routeOf } from '../../lib/ghat/routes';
import { RideSound } from '../../lib/ghat/sound';
import { SlowMo } from '../../lib/soft/spring';
import { gearOf } from '../../lib/ghat/gear';

export function RidePlay({ level, running, settings, quality, soundOn, t, onEnd }: PlayProps<RoadLevel>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stRef = useRef<RoadState>(initState(level));
  const record = useRef<Input[]>([]);
  const held = useRef({ g: false, b: false, l: false, r: false });
  const [, setTick] = useState(0);
  const [pop, setPop] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const ended = useRef(false);
  const soundRef = useRef<RideSound | null>(null);
  const sound = () => { if (!soundRef.current) soundRef.current = new RideSound(soundOn); return soundRef.current; };
  useEffect(() => () => { soundRef.current?.dispose(); }, []);
  useEffect(() => { soundRef.current?.setOn(soundOn); }, [soundOn]);
  // the last moment of a good ride plays in slow motion (only the picture: the rules have already decided it)
  const slow = useRef(new SlowMo());
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void import('../../lib/road/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      const r = routeOf(level.part);
      rendererRef.current = m.create3D(canvasRef.current, level, { quality, look: { sky: r.sky, ground: r.ground, hill: r.hill, tree: r.tree, scenery: r.scenery }, gear: gearOf(settings.picks) });
      rendererRef.current.render(stRef.current, 0);
    });
    return () => { alive = false; rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [level, quality]);

  const pedalNow = (): Pedal => (held.current.b ? 'b' : held.current.g ? 'g' : 'n');
  const steerNow = (): Steer => (held.current.l && !held.current.r ? 'l' : held.current.r && !held.current.l ? 'r' : 'c');

  useEffect(() => {
    if (!running) return;
    const light = quality === 'low';
    let raf = 0, last = performance.now(), acc = 0, frame = 0, seen = 0, endAt = 0;
    const t0 = last;
    let humAt = 0;
    const honked = new Set<number>();
    const loop = (now: number) => {
      const secs0 = (now - t0) / 1000;
      acc += Math.min(0.25, (now - last) / 1000) * slow.current.rate(secs0); last = now;
      const st = stRef.current;
      while (acc >= DT && !st.done) {
        const codes: string[] = [];
        const p = pedalNow(), s = steerNow();
        if (p !== st.pedal) codes.push(p);
        if (s !== st.steer) codes.push(s);
        for (const c of codes) record.current.push({ f: st.f, c });
        step(level, st, codes);
        acc -= DT;
      }
      const secs = secs0;
      for (; seen < st.log.length; seen++) {
        const e = st.log[seen], snd = sound();
        if (e.what === 'jolt') { snd.jolt(); setPop(t('jolt')); setShake(secs); setTimeout(() => setPop(null), 900); }
        else if (e.what === 'slide') { snd.skid(); setPop(t('tooFast')); setTimeout(() => setPop(null), 1100); }
        else if (e.what === 'blind') { snd.beep(); setPop(t('keepLeft')); setTimeout(() => setPop(null), 1100); }
        else if (e.what === 'brake' && st.v > 8) snd.brake();
        else if (e.what === 'won') {
          const perfect = resultOf(level, st).stars === 3;
          snd.top(perfect); slow.current.start(secs, 0.8, 0.35);
          setBanner(perfect ? t('perfect') : t('clipWon'));
        }
        else if (e.what === 'edge' || e.what === 'oncoming' || e.what === 'behind' || e.what === 'animal') { snd.fail(); setShake(secs); }
      }
      // a bus or truck honks as it comes round the bend; goats bleat while they cross
      level.oncoming.forEach((o, i) => { const p = oncomingAt(o, st.f); if (!honked.has(i) && p > st.s && p - st.s < 70) { honked.add(i); sound().horn(); } });
      level.crossing.forEach((c, i) => { if (!honked.has(100 + i) && crossingOn(c, st.f) && c.x - st.s < 60 && c.x > st.s) { honked.add(100 + i); sound().bleat(); } });
      if (secs - humAt > 0.22 && !st.done) { humAt = secs; sound().engine(st.v * 3.6, st.pedal === 'g'); }
      if (!light || (frame++ & 1) === 0 || st.done) { rendererRef.current?.render(st, secs); setTick((x) => (x + 1) % 1_000_000); }
      if (st.done) {
        if (!endAt) endAt = secs;
        if (secs - endAt < (st.outcome === 'won' ? 3 : 1.2)) { raf = requestAnimationFrame(loop); return; }
        if (!ended.current) { ended.current = true; onEnd(toArcade(t, level, resultOf(level, st)), record.current); }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const keys: Record<string, 'g' | 'b' | 'l' | 'r'> = { ArrowUp: 'g', KeyW: 'g', ArrowDown: 'b', KeyS: 'b', Space: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
    const down = (e: KeyboardEvent) => { const k = keys[e.code]; if (k) { e.preventDefault(); held.current[k] = true; } };
    const up = (e: KeyboardEvent) => { const k = keys[e.code]; if (k) held.current[k] = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, level]);

  const st = stRef.current;
  const tr = trackOf(level);
  const kmh = Math.round(st.v * 3.6);
  const toGo = Math.max(0, Math.round(tr.length - st.s));
  // what is ahead, nearest first
  let warn: { text: string; tone: string } | null = null;
  const si = segIndex(tr, st.s);
  for (let i = si; i < tr.segs.length && tr.starts[i] < st.s + 120; i++) {
    const sg = tr.segs[i];
    if (sg.k === 0) continue;
    const vs = Math.floor(bendSpeed(sg.k, level.grip) * 3.6 / 5) * 5;
    if (vs < 70) { warn = sg.blind ? { text: `${t('blindAhead')} · ${t('bendAhead', { n: vs })}`, tone: 'bg-red-500/85 text-white' } : { text: t('bendAhead', { n: vs }), tone: kmh > vs ? 'bg-amber-400/90 text-black' : 'bg-white/85 text-black' }; break; }
  }
  for (const c of level.crossing) if (c.x > st.s && c.x - st.s < 150 && (crossingOn(c, st.f) || (st.f < c.f0 && c.f0 - st.f < 300))) warn = { text: t('animalsAhead'), tone: 'bg-red-500/85 text-white' };
  for (const c of level.standing) if (c.x > st.s && c.x - st.s < 80) warn = warn ?? { text: t('cowAhead'), tone: 'bg-amber-400/90 text-black' };
  for (const a of level.ahead) if (!aheadGone(a, st.f) && aheadAt(a, st.f) - st.s > 0 && aheadAt(a, st.f) - st.s < 90) warn = warn ?? { text: t('slowAhead'), tone: 'bg-amber-400/90 text-black' };
  for (const o of level.oncoming) { const p = oncomingAt(o, st.f); if (p > st.s && p - st.s < 140) warn = { text: t('busComing'), tone: 'bg-red-500/85 text-white' }; }
  const hold = (k: 'g' | 'b' | 'l' | 'r', on: boolean) => (e: React.PointerEvent) => {
    e.stopPropagation();
    if (on) (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    held.current[k] = on;
  };
  const btn = (k: 'g' | 'b' | 'l' | 'r', label: string, on: string, off: string, size = 'w-24 h-24') => (
    <button onPointerDown={hold(k, true)} onPointerUp={hold(k, false)} onPointerCancel={hold(k, false)} onPointerLeave={hold(k, false)}
      className={`${size} rounded-3xl font-black text-lg border-2 select-none touch-none ${held.current[k] ? on : off}`}>{label}</button>
  );
  const done = Math.min(1, st.s / Math.max(1, tr.length));

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={shake ? { animation: 'rideShake 0.35s' } : undefined} onAnimationEnd={() => setShake(0)} />
      <style>{'@keyframes rideShake{0%,100%{transform:translate(0,0)}25%{transform:translate(-4px,2px)}50%{transform:translate(4px,-2px)}75%{transform:translate(-2px,1px)}}'}</style>
      {banner && <p className="absolute inset-x-0 top-[30%] text-center text-lime-200 font-black text-3xl drop-shadow-lg animate-bounce pointer-events-none">{banner}</p>}
      {running && !banner && (
        <>
          <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4.6rem)] flex flex-col items-center gap-1 pointer-events-none px-4">
            <div className="w-full max-w-xs h-1.5 rounded-full bg-black/40 overflow-hidden"><div className="h-full bg-lime-300" style={{ width: `${done * 100}%` }} /></div>
            {warn && <p className={`rounded-full px-3 py-1 text-xs font-bold ${warn.tone}`}>{warn.text}</p>}
          </div>
          {pop && <p className="absolute inset-x-0 top-1/3 text-center text-amber-200 font-black text-2xl drop-shadow-lg pointer-events-none">{pop}</p>}
          <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1rem)] px-3 flex items-end gap-2">
            <div className="flex gap-2">
              {btn('l', '◀', 'bg-white text-black border-white', 'bg-white/25 text-white border-white/40', 'w-20 h-24')}
              {btn('r', '▶', 'bg-white text-black border-white', 'bg-white/25 text-white border-white/40', 'w-20 h-24')}
            </div>
            <div className="flex-1 text-center pointer-events-none">
              <p className="font-black text-4xl leading-none text-white drop-shadow">{kmh}<span className="text-sm font-bold"> {t('kmh')}</span></p>
              <p className="text-white/80 text-[11px] mt-1">{t('toGo', { n: toGo.toLocaleString('en-IN') })}</p>
              <p className={`text-[11px] ${leftPct(st) >= 90 ? 'text-lime-200' : 'text-amber-200'}`}>{t('leftNow', { n: leftPct(st) })}</p>
            </div>
            <div className="flex flex-col gap-2">
              {btn('g', t('gas'), 'bg-lime-400 text-black border-lime-100', 'bg-lime-400/30 text-lime-100 border-lime-300/50', 'w-24 h-20')}
              {btn('b', t('brake'), 'bg-red-500 text-white border-red-200', 'bg-red-500/30 text-red-100 border-red-300/50', 'w-24 h-20')}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
