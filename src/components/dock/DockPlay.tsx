/**
 * Gaganyaan Docking — one docking: the 3D view (outside or from the
 * capsule's nose), the readouts (distance, closing speed, how far off the
 * centre, fuel), and the thrusters: hold the arrows on the left to push
 * sideways and up or down, FORWARD or BACK on the right. Keys: arrows, W
 * forward, S back, C changes the camera. The rules step 60 times a second
 * (lib/dock/sim.ts) and every thruster change is recorded with its frame,
 * so the same docking can be replayed.
 */
import { useEffect, useRef, useState } from 'react';
import type { PlayProps } from '../../lib/arcade/spec';
import type { Input } from '../../lib/arcade/inputs';
import { CAPTURE_OFF, CAPTURE_SPEED, DT, initState, portAt, result as resultOf, step, type DockLevel, type DockState, type Hold } from '../../lib/dock/sim';
import { toArcade } from '../../lib/dock/results';
import type { Renderer } from '../../lib/dock/render3d';

type Key = 'l' | 'r' | 'u' | 'd' | 'f' | 'b';
export function DockPlay({ level, running, quality, t, onEnd }: PlayProps<DockLevel>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stRef = useRef<DockState>(initState(level));
  const record = useRef<Input[]>([]);
  const held = useRef<Record<Key, boolean>>({ l: false, r: false, u: false, d: false, f: false, b: false });
  const [view, setView] = useState<'chase' | 'nose'>('chase');
  const [, setTick] = useState(0);
  const ended = useRef(false);

  useEffect(() => {
    let alive = true;
    void import('../../lib/dock/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      rendererRef.current = m.create3D(canvasRef.current, level, { quality, view });
      rendererRef.current.render(stRef.current, 0);
    });
    return () => { alive = false; rendererRef.current?.dispose(); rendererRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, quality]);
  useEffect(() => { rendererRef.current?.setView(view); }, [view]);

  const want = (a: Key, b: Key): Hold => (held.current[a] && !held.current[b] ? -1 : held.current[b] && !held.current[a] ? 1 : 0);

  useEffect(() => {
    if (!running) return;
    const light = quality === 'low';
    let raf = 0, last = performance.now(), acc = 0, frame = 0, endAt = 0;
    const t0 = last;
    const loop = (now: number) => {
      acc += Math.min(0.25, (now - last) / 1000); last = now;
      const s = stRef.current;
      while (acc >= DT && !s.done) {
        const codes: string[] = [];
        const nx = want('l', 'r'), ny = want('d', 'u'), nz = want('f', 'b');
        if (nx !== s.hx) codes.push(nx === -1 ? 'a' : nx === 1 ? 'd' : 'x');
        if (ny !== s.hy) codes.push(ny === 1 ? 'w' : ny === -1 ? 's' : 'y');
        if (nz !== s.hz) codes.push(nz === -1 ? 'f' : nz === 1 ? 'b' : 'z');
        for (const c of codes) record.current.push({ f: s.f, c });
        step(level, s, codes);
        acc -= DT;
      }
      const secs = (now - t0) / 1000;
      if (!light || (frame++ & 1) === 0 || s.done) { rendererRef.current?.render(s, secs); setTick((x) => (x + 1) % 1_000_000); }
      if (s.done) {
        if (!endAt) endAt = secs;
        if (secs - endAt < (s.outcome === 'docked' ? 2.6 : 1.6)) { raf = requestAnimationFrame(loop); return; }
        if (!ended.current) { ended.current = true; onEnd(toArcade(t, level, resultOf(level, s)), record.current); }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const keys: Record<string, Key> = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyW: 'f', KeyS: 'b' };
    const down = (e: KeyboardEvent) => { if (e.code === 'KeyC') { setView((v) => (v === 'chase' ? 'nose' : 'chase')); return; } const k = keys[e.code]; if (k) { e.preventDefault(); held.current[k] = true; } };
    const up = (e: KeyboardEvent) => { const k = keys[e.code]; if (k) held.current[k] = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, level]);

  const st = stRef.current;
  const [px] = portAt(level, st.f);
  const off = Math.sqrt((st.x - px) * (st.x - px) + st.y * st.y);
  const closing = -st.vz;
  const hold = (k: Key, on: boolean) => (e: React.PointerEvent) => { e.stopPropagation(); if (on) (e.target as HTMLElement).setPointerCapture?.(e.pointerId); held.current[k] = on; };
  const pad = (k: Key, label: string, cls: string) => (
    <button onPointerDown={hold(k, true)} onPointerUp={hold(k, false)} onPointerCancel={hold(k, false)} onPointerLeave={hold(k, false)}
      className={`${cls} rounded-xl font-black border-2 select-none touch-none ${held.current[k] ? 'bg-sky-300 text-black border-white' : 'bg-white/15 text-white border-white/40'}`}>{label}</button>
  );
  const fuelPct = Math.max(0, (st.fuel / level.fuel) * 100);

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      {view === 'nose' && running && <div className="absolute inset-0 pointer-events-none flex items-center justify-center"><div className="w-24 h-24 rounded-full border-2 border-emerald-300/70" /><div className="absolute w-36 h-px bg-emerald-300/70" /><div className="absolute h-36 w-px bg-emerald-300/70" /></div>}
      {running && (
        <>
          <div className="absolute inset-x-3 top-[calc(env(safe-area-inset-top)+4.4rem)] grid grid-cols-4 gap-1.5 pointer-events-none text-center">
            <div className="rounded-xl bg-black/60 py-1"><p className="text-[10px] text-white/60">⟷</p><p className="text-white font-black text-sm">{t('dist', { n: Math.max(0, st.z).toFixed(1) })}</p></div>
            <div className={`rounded-xl py-1 ${closing > CAPTURE_SPEED && st.z < 3 ? 'bg-red-600/80' : 'bg-black/60'}`}><p className="text-[10px] text-white/60">▼</p><p className="text-white font-black text-sm">{t('closing', { n: Math.round(closing * 100) })}</p></div>
            <div className={`rounded-xl py-1 ${off < CAPTURE_OFF ? 'bg-emerald-600/80' : 'bg-black/60'}`}><p className="text-[10px] text-white/60">⊕</p><p className="text-white font-black text-sm">{t('offLine', { n: Math.round(off * 100) })}</p></div>
            <div className="rounded-xl bg-black/60 py-1 px-1"><p className="text-[10px] text-white/60">{t('fuel')}</p><div className="h-2 rounded bg-white/20 mt-1"><div className={`h-2 rounded ${fuelPct > 30 ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${fuelPct}%` }} /></div></div>
          </div>
          {closing > CAPTURE_SPEED && st.z < 3 && <p className="absolute inset-x-0 top-[38%] text-center text-red-300 font-black text-lg drop-shadow pointer-events-none">{t('tooFast')}</p>}
          <button onClick={() => setView((v) => (v === 'chase' ? 'nose' : 'chase'))} className="absolute left-3 top-[calc(env(safe-area-inset-top)+8.2rem)] rounded-full bg-black/60 border border-white/30 text-white text-[11px] font-bold px-3 py-1.5">{view === 'chase' ? t('dockCam') : t('chaseCam')}</button>
          <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1rem)] px-3 flex items-end justify-between">
            <div className="grid grid-cols-3 grid-rows-3 gap-1 w-44 h-44">
              <span />{pad('u', '▲', 'col-start-2')}<span />
              {pad('l', '◀', 'row-start-2')}<span />{pad('r', '▶', 'row-start-2 col-start-3')}
              <span />{pad('d', '▼', 'row-start-3 col-start-2')}<span />
            </div>
            <div className="flex flex-col gap-2">
              {pad('f', t('fwd'), 'w-24 h-16 text-xs')}
              {pad('b', t('back'), 'w-24 h-12 text-xs')}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
