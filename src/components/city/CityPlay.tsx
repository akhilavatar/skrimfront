/**
 * Bharat 2047 City Builder — one city puzzle: the 3D map, the four scores
 * (travel, clean air, clean water, happiness) with the city score and the
 * score to beat, and the tray of blocks still to place. Pick a block, then
 * tap an open tile; tap one of your blocks to pick it up. Finish when every
 * block is placed. Every move is recorded with its frame (lib/city/sim.ts),
 * so the same city can be replayed and checked.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PlayProps } from '../../lib/arcade/spec';
import type { Input } from '../../lib/arcade/inputs';
import { BLOCKS, DT, allPlaced, canBuild, initState, leftOf, result as resultOf, scores, step, type Block, type CityLevel, type CityState } from '../../lib/city/sim';
import { toArcade } from '../../lib/city/results';
import type { Renderer } from '../../lib/city/render3d';
import { CitySound } from '../../lib/city/sound';
import { looksOf } from '../../lib/city/looks';
import { rememberCity } from '../../lib/city/clip';

const ICON: Record<Block, string> = { h: '🏠', s: '🏫', c: '🏥', p: '🌳', e: '☀️', m: '🚇', w: '💧', t: '🙏' };
export function CityPlay({ level, running, settings, quality, soundOn, t, onEnd }: PlayProps<CityLevel>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stRef = useRef<CityState>(initState(level));
  const record = useRef<Input[]>([]);
  const queue = useRef<string[]>([]);
  const [pick, setPick] = useState<Block | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const soundRef = useRef<CitySound | null>(null);
  const sound = () => { if (!soundRef.current) soundRef.current = new CitySound(soundOn); return soundRef.current; };
  useEffect(() => () => { soundRef.current?.dispose(); }, []);
  useEffect(() => { soundRef.current?.setOn(soundOn); }, [soundOn]);
  const [, setTick] = useState(0);
  const ended = useRef(false);
  const used = useMemo(() => BLOCKS.filter((b) => (level.need[b] ?? 0) > 0), [level]);

  useEffect(() => {
    let alive = true;
    void import('../../lib/city/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      rendererRef.current = m.create3D(canvasRef.current, level, { quality, ...looksOf(settings.picks) });
      rendererRef.current.render(stRef.current, 0);
    });
    return () => { alive = false; rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [level, quality, settings.picks]);

  useEffect(() => {
    if (!running) return;
    let raf = 0, last = performance.now(), acc = 0, endAt = 0, beaten = false, frame = 0;
    const light = quality === 'low';
    const t0 = last;
    const loop = (now: number) => {
      const secs = (now - t0) / 1000;
      acc += Math.min(0.25, (now - last) / 1000); last = now;
      const s = stRef.current;
      while (acc >= DT && !s.done) {
        const codes = queue.current.splice(0);
        for (const c of codes) record.current.push({ f: s.f, c });
        step(level, s, codes);
        if (s.ev) {
          if (s.ev.up) sound().lift(); else sound().place();
          const tot = scores(level, s.grid).total;
          if (!beaten && tot >= level.target && allPlaced(level, s.grid)) { beaten = true; sound().beat(); }
        }
        acc -= DT;
      }
      // cheap phones draw every other frame; the rules still step 60 times a second
      if (!light || (frame++ & 1) === 0 || s.done || s.ev) { rendererRef.current?.render(s, secs); setTick((x) => (x + 1) % 1_000_000); }
      if (s.done) {
        if (!endAt) { endAt = secs; if (s.finished) { sound().done(scores(level, s.grid).total >= level.target); rememberCity(level, s.grid); } }
        if (secs - endAt < 1.6) { raf = requestAnimationFrame(loop); return; }
        if (!ended.current) { ended.current = true; onEnd(toArcade(t, level, resultOf(level, s)), record.current); }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, level]);

  const st = stRef.current;
  const sc = scores(level, st.grid);
  const ready = allPlaced(level, st.grid);
  const say = (k: string) => { setToast(t(k)); window.setTimeout(() => setToast(null), 1200); };
  const tap = (e: React.PointerEvent) => {
    if (!running || !rendererRef.current) return;
    const cell = rendererRef.current.pick(e.clientX, e.clientY);
    if (cell < 0) return;
    const r = Math.floor(cell / level.n), c = cell % level.n;
    if (st.grid[cell]) { queue.current.push(`x${r}${c}`); say('picked'); return; }
    if (!canBuild(level, cell)) { say('cantBuild'); return; }
    const b = pick && leftOf(level, st.grid, pick) > 0 ? pick : used.find((x) => leftOf(level, st.grid, x) > 0);
    if (!b) return;
    queue.current.push(`${b}${r}${c}`);
    if (leftOf(level, st.grid, b) <= 1) setPick(null);
  };
  const bar = (k: 'travel' | 'air' | 'water' | 'happy', v: number) => (
    <div className="rounded-xl bg-black/55 px-1.5 py-1"><p className="text-[10px] text-white/70 truncate">{t(`cat_${k}`)}</p><p className={`font-black text-sm ${v >= 0 ? 'text-white' : 'text-red-300'}`}>{v}</p></div>
  );

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full touch-none" onPointerDown={tap} />
      {running && (
        <>
          <div className="absolute inset-x-3 top-[calc(env(safe-area-inset-top)+4.4rem)] pointer-events-none">
            <div className="grid grid-cols-4 gap-1 text-center">{bar('travel', sc.travel)}{bar('air', sc.air)}{bar('water', sc.water)}{bar('happy', sc.happy)}</div>
            <div className="mt-1 flex items-center justify-between rounded-xl bg-black/55 px-3 py-1">
              <p className="text-white text-xs font-bold">{t('yourScore')}: <span className={`text-base font-black ${sc.total >= level.target ? 'text-emerald-300' : 'text-white'}`}>{sc.total}</span></p>
              <p className="text-white/70 text-xs">{t('toBeat', { n: level.target })}</p>
            </div>
          </div>
          {toast && <p className="absolute inset-x-0 top-[40%] text-center text-white font-black text-base drop-shadow pointer-events-none">{toast}</p>}
          <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] px-3">
            <div className="flex gap-1.5 overflow-x-auto pb-2">
              {used.map((b) => {
                const left = leftOf(level, st.grid, b);
                return (
                  <button key={b} onClick={() => setPick(b)} disabled={left <= 0}
                    className={`shrink-0 rounded-2xl px-2.5 py-1.5 border-2 text-left ${pick === b ? 'bg-emerald-300 text-black border-white' : left > 0 ? 'bg-white/15 text-white border-white/40' : 'bg-white/5 text-white/30 border-white/10'}`}>
                    <p className="text-lg leading-none">{ICON[b]}</p>
                    <p className="text-[10px] font-bold">{t(`blk_${b}`)} × {left}</p>
                  </button>
                );
              })}
            </div>
            <button onClick={() => queue.current.push('y')} disabled={!ready}
              className={`w-full py-3 rounded-2xl font-black text-sm ${ready ? 'bg-emerald-500 text-white' : 'bg-white/10 text-white/40'}`}>{ready ? t('finish') : t('placeAll')}</button>
          </div>
        </>
      )}
    </div>
  );
}
