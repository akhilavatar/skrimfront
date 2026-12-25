/**
 * Gaadi Park Karo — one spot: the 3D place, the car, the wheel's position,
 * how well you're lined up, and the controls: ◀ ▶ and STRAIGHT for the wheel
 * on the left thumb; the gear (D or R), BRAKE and GAS on the right. Keys:
 * Left and Right turn the wheel, S straightens it, D and R pick the gear, Up
 * gas, Down or Space brake. The rules step 60 times a second
 * (lib/park/sim.ts) and every move is recorded with its frame, so the same
 * park can be replayed.
 */
import { useEffect, useRef, useState } from 'react';
import type { PlayProps } from '../../lib/arcade/spec';
import type { Input } from '../../lib/arcade/inputs';
import { DT, fit, initState, parkedIn, result as resultOf, step, IN_ACROSS, type ParkLevel, type ParkState, type Pedal } from '../../lib/park/sim';
import { WHEEL_STEPS } from '../../lib/road/car';
import { toArcade } from '../../lib/park/results';
import type { Renderer } from '../../lib/park/render3d';
import { ParkSound } from '../../lib/park/sound';
import { looksOf } from '../../lib/park/looks';
import { carBox, gap } from '../../lib/road/car';
import { SlowMo } from '../../lib/soft/spring';

type Hands = ParkState['hands'];
export function ParkPlay({ level, running, settings, quality, soundOn, t, onEnd }: PlayProps<ParkLevel>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stRef = useRef<ParkState>(initState(level));
  const record = useRef<Input[]>([]);
  const held = useRef({ g: false, b: false, l: false, r: false, z: false });
  const wantGear = useRef<1 | -1>(1);
  const [, setTick] = useState(0);
  const [shake, setShake] = useState(0);
  const ended = useRef(false);
  const soundRef = useRef<ParkSound | null>(null);
  const sound = () => { if (!soundRef.current) soundRef.current = new ParkSound(soundOn); return soundRef.current; };
  useEffect(() => () => { soundRef.current?.dispose(); }, []);
  useEffect(() => { soundRef.current?.setOn(soundOn); }, [soundOn]);
  const [view, setView] = useState<'chase' | 'top'>('chase');
  useEffect(() => { rendererRef.current?.setView(view); }, [view]);
  const [banner, setBanner] = useState<string | null>(null);
  // how close the nearest thing is, for the parking sensor bar
  const nearest = useRef(9);
  const slow = useRef(new SlowMo());

  useEffect(() => {
    let alive = true;
    void import('../../lib/park/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      rendererRef.current = m.create3D(canvasRef.current, level, { quality, ...looksOf(settings.picks) });
      rendererRef.current.render(stRef.current, 0);
    });
    return () => { alive = false; rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [level, quality]);

  const pedalNow = (): Pedal => (held.current.b ? 'b' : held.current.g ? 'g' : 'n');
  const handsNow = (): Hands => (held.current.l && !held.current.r ? 'l' : held.current.r && !held.current.l ? 'r' : held.current.z ? 'z' : 'c');

  useEffect(() => {
    if (!running) return;
    const light = quality === 'low';
    let raf = 0, last = performance.now(), acc = 0, frame = 0, endAt = 0;
    const t0 = last;
    let humAt = 0, beepAt = 0, revAt = 0, lastGear = 1, lastPedal: Pedal = 'n';
    const loop = (now: number) => {
      const secs0 = (now - t0) / 1000;
      acc += Math.min(0.25, (now - last) / 1000) * slow.current.rate(secs0); last = now;
      const s = stRef.current;
      while (acc >= DT && !s.done) {
        const codes: string[] = [];
        if (wantGear.current !== s.gear) codes.push(wantGear.current === 1 ? 'f' : 'v');
        const p = pedalNow(), h = handsNow();
        if (p !== s.pedal) codes.push(p);
        if (h !== s.hands) codes.push(h);
        for (const c of codes) record.current.push({ f: s.f, c });
        step(level, s, codes);
        acc -= DT;
      }
      const secs = secs0;
      if (s.gear !== lastGear) { lastGear = s.gear; sound().clunk(); }
      if (s.pedal !== lastPedal) { if (s.pedal === 'b' && s.v === 0) sound().click(); lastPedal = s.pedal; }
      // parking sensors: the beeps speed up as the nearest thing gets closer
      // on the Light setting the sensors look every other frame, to save work
      let m = nearest.current;
      if (!light || (frame & 1) === 0 || s.done) {
        const me = carBox(s.pose);
        m = 9;
        for (const o of level.obstacles) if (o.kind !== 'puddle') { const g = gap(me, o); if (g < m) m = g; }
        nearest.current = m;
      }
      if (!s.done && m < 1.2 && secs - beepAt > 0.08 + m * 0.5) { beepAt = secs; sound().sensor(m < 0.35); }
      if (!s.done && s.gear === -1 && s.v !== 0 && secs - revAt > 0.6) { revAt = secs; sound().reverse(); }
      if (secs - humAt > 0.25 && !s.done) { humAt = secs; sound().idle(Math.abs(s.v), s.pedal === 'g'); }
      if (s.done && !endAt) {
        if (s.outcome === 'won') { const r = resultOf(level, s); sound().park(r.stars === 3); setBanner(r.stars === 3 ? t('perfect') : t('won')); slow.current.start(secs, 0.6, 0.4); }
        else { sound().bump(); setShake(secs); }
      }
      if (!light || (frame++ & 1) === 0 || s.done) { rendererRef.current?.render(s, secs); setTick((x) => (x + 1) % 1_000_000); }
      if (s.done) {
        if (!endAt) endAt = secs;
        if (secs - endAt < (s.outcome === 'won' ? 2.4 : 1.4)) { if (!light || (frame & 1) === 0) rendererRef.current?.render(s, secs); raf = requestAnimationFrame(loop); return; }
        if (!ended.current) { ended.current = true; onEnd(toArcade(t, level, resultOf(level, s), s.touched), record.current); }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const keys: Record<string, 'g' | 'b' | 'l' | 'r' | 'z'> = { ArrowUp: 'g', KeyW: 'g', ArrowDown: 'b', Space: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyS: 'z' };
    const down = (e: KeyboardEvent) => {
      if (e.code === 'KeyD') { wantGear.current = 1; return; }
      if (e.code === 'KeyR') { wantGear.current = -1; return; }
      if (e.code === 'KeyV') { setView((v) => (v === 'chase' ? 'top' : 'chase')); return; }
      const k = keys[e.code]; if (k) { e.preventDefault(); held.current[k] = true; }
    };
    const up = (e: KeyboardEvent) => { const k = keys[e.code]; if (k) held.current[k] = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, level]);

  const st = stRef.current;
  const f = fit(level, st.pose);
  const inSpot = parkedIn(level, st.pose);
  const near = f.across < IN_ACROSS * 3 && f.along < 3;
  const hold = (k: 'g' | 'b' | 'l' | 'r' | 'z', on: boolean) => (e: React.PointerEvent) => {
    e.stopPropagation();
    if (on) (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    held.current[k] = on;
  };
  const btn = (k: 'g' | 'b' | 'l' | 'r' | 'z', label: string, on: string, off: string, size: string) => (
    <button onPointerDown={hold(k, true)} onPointerUp={hold(k, false)} onPointerCancel={hold(k, false)} onPointerLeave={hold(k, false)}
      className={`${size} rounded-2xl font-black border-2 select-none touch-none ${held.current[k] ? on : off}`}>{label}</button>
  );
  const wheelPct = (st.wheel / WHEEL_STEPS) * 50 + 50;
  const m = nearest.current;
  const sensor = m < 0.35 ? 'bg-red-500' : m < 0.7 ? 'bg-amber-400' : m < 1.2 ? 'bg-emerald-400' : 'bg-white/20';

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={shake ? { animation: 'parkShake 0.35s' } : undefined} onAnimationEnd={() => setShake(0)} />
      <style>{'@keyframes parkShake{0%,100%{transform:translate(0,0)}25%{transform:translate(-3px,1px)}50%{transform:translate(3px,-1px)}75%{transform:translate(-1px,1px)}}'}</style>
      {banner && <p className="absolute inset-x-0 top-[30%] text-center text-orange-200 font-black text-3xl drop-shadow-lg animate-bounce pointer-events-none">{banner}</p>}
      {running && !banner && (
        <>
          <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4.6rem)] flex flex-col items-center gap-1 pointer-events-none px-4">
            {inSpot ? <p className="rounded-full px-3 py-1 text-xs font-black bg-emerald-400 text-black">{t('inSpot')}</p> : near ? <p className="rounded-full px-3 py-1 text-xs font-bold bg-black/60 text-white">{t('lineUp')}</p> : null}
            <div className="w-40 h-2 rounded-full bg-black/40 relative mt-1"><div className="absolute top-[-3px] w-2 h-3.5 rounded bg-white" style={{ left: `calc(${wheelPct}% - 4px)` }} /></div>
            <p className="text-white/70 text-[10px]">{t('wheelLine')}</p>
            <div className="flex gap-1 mt-1">{[0, 1, 2, 3, 4].map((i) => <div key={i} className={`w-6 h-1.5 rounded ${m < 1.2 - i * 0.2 ? sensor : 'bg-white/20'}`} />)}</div>
            {m < 1.2 && <p className="text-white text-[11px] font-bold">{t('sensorLine', { n: Math.round(m * 100) })}</p>}
          </div>
          <button onClick={() => setView((v) => (v === 'chase' ? 'top' : 'chase'))} className="absolute left-3 top-[calc(env(safe-area-inset-top)+4.6rem)] rounded-full bg-black/60 border border-white/30 text-white text-[11px] font-bold px-3 py-1.5">{view === 'chase' ? t('topView') : t('carView')}</button>
          <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1rem)] px-3 flex items-end gap-2">
            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                {btn('l', '◀', 'bg-white text-black border-white', 'bg-white/25 text-white border-white/40', 'w-16 h-20 text-xl')}
                {btn('r', '▶', 'bg-white text-black border-white', 'bg-white/25 text-white border-white/40', 'w-16 h-20 text-xl')}
              </div>
              {btn('z', t('straight'), 'bg-white text-black border-white', 'bg-white/15 text-white/90 border-white/30', 'w-[8.5rem] h-10 text-[11px]')}
            </div>
            <div className="flex-1" />
            <div className="flex flex-col gap-2 items-end">
              <div className="flex gap-1 rounded-2xl bg-black/50 p-1">
                {([1, -1] as const).map((g) => (
                  <button key={g} onClick={() => { wantGear.current = g; }} className={`w-12 h-10 rounded-xl font-black ${st.gear === g ? (g === 1 ? 'bg-emerald-400 text-black' : 'bg-amber-400 text-black') : 'text-white/70'}`}>{g === 1 ? t('gearD') : t('gearR')}</button>
                ))}
              </div>
              <div className="flex gap-2">
                {btn('b', t('brake'), 'bg-red-500 text-white border-red-200', 'bg-red-500/30 text-red-100 border-red-300/50', 'w-20 h-20 text-sm')}
                {btn('g', t('gas'), 'bg-orange-400 text-black border-orange-100', 'bg-orange-400/30 text-orange-100 border-orange-200/50', 'w-20 h-20 text-sm')}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
