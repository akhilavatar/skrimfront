/**
 * Chandrayaan Rover Run — one drive: the 3D view (behind the rover, or the
 * map from above), the readouts (battery, speed, samples left, and when
 * night is coming, the time until dark), and the controls: hold ◀ ▶ to turn
 * on the left, GO and STOP on the right. Keys: arrows, W / S, C changes the
 * camera. The rules step 60 times a second (lib/rover/sim.ts) and every
 * change is recorded with its frame, so the same drive can be replayed.
 *
 * Since the look round: an arrow and distance to the next sample or home, a
 * warning before a boulder, soft bumps in the first regions, a low-battery
 * warning, code-made music and vibration.
 */
import { useEffect, useRef, useState } from 'react';
import type { PlayProps } from '../../lib/arcade/spec';
import type { Input } from '../../lib/arcade/inputs';
import { bumpsAllowed, DT, FPS, inZone, initState, result as resultOf, step, type RoverLevel, type RoverState, type Hold } from '../../lib/rover/sim';
import { toArcade } from '../../lib/rover/results';
import type { Renderer } from '../../lib/rover/render3d';
import { RoverSound } from '../../lib/rover/sound';
import { looksOf } from '../../lib/rover/looks';
import { scienceAt, type SciNote } from '../../lib/rover/science';
import { loadSpaceGate, markNoteSeen, noteSeen, visible } from '../../lib/space/notesGate';
import { PLACE_SIZE } from '../../lib/rover/maker';
import { SlowMo } from '../../lib/soft/spring';
import { CodeMusic } from '../../lib/feel/music';
import { buzz } from '../../lib/feel/haptics';
import { rememberSlow, SpeedCheck } from '../../lib/look3d/base';

type Key = 'l' | 'r' | 'f' | 'b';
export function RoverPlay({ level, running, settings, quality, soundOn, t, onEnd }: PlayProps<RoverLevel>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stRef = useRef<RoverState>(initState(level));
  const record = useRef<Input[]>([]);
  const held = useRef<Record<Key, boolean>>({ l: false, r: false, f: false, b: false });
  const [view, setView] = useState<'chase' | 'top'>('chase');
  const soundRef = useRef<RoverSound | null>(null);
  const sound = () => { if (!soundRef.current) soundRef.current = new RoverSound(soundOn); return soundRef.current; };
  const music = useRef<CodeMusic | null>(null);
  useEffect(() => () => { soundRef.current?.dispose(); music.current?.stop(); music.current = null; }, []);
  useEffect(() => { soundRef.current?.setOn(soundOn); if (!soundOn) { music.current?.stop(); music.current = null; } }, [soundOn]);
  const [pop, setPop] = useState<string | null>(null);
  const slow = useRef(new SlowMo());
  // a short Moon-science note for this drive, if there is one and it has been checked (or as a draft on a test server)
  const [note, setNote] = useState<{ n: SciNote; draft: boolean } | null>(null);
  useEffect(() => {
    if (level.id <= 0) return;
    const r = Math.ceil(level.id / PLACE_SIZE), local = level.id - (r - 1) * PLACE_SIZE;
    const x = scienceAt(r, local);
    if (!x || noteSeen(x.id)) return;
    let alive = true;
    void loadSpaceGate().then((g) => { if (!alive) return; const v = visible(x.id, g); if (v.show) setNote({ n: x, draft: v.draft }); });
    return () => { alive = false; };
  }, [level.id]);
  useEffect(() => { if (running && note) markNoteSeen(note.n.id); }, [running, note]);
  const [, setTick] = useState(0);
  const ended = useRef(false);

  useEffect(() => {
    let alive = true;
    void import('../../lib/rover/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      rendererRef.current = m.create3D(canvasRef.current, level, { quality, view, ...looksOf(settings.picks) });
      rendererRef.current.render(stRef.current, 0);
    });
    return () => { alive = false; rendererRef.current?.dispose(); rendererRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, quality, settings.picks]);
  useEffect(() => { rendererRef.current?.setView(view); }, [view]);

  const want = (a: Key, b: Key): Hold => (held.current[a] && !held.current[b] ? -1 : held.current[b] && !held.current[a] ? 1 : 0);

  useEffect(() => {
    if (!running) return;
    const light = quality === 'low';
    let raf = 0, last = performance.now(), acc = 0, frame = 0, endAt = 0, humAt = 0, warnAt = 0, sceneT = 0;
    let got = stRef.current.got.filter(Boolean).length, gotBefore = stRef.current.got.slice(), bumps = stRef.current.bumps, lowSaid = false;
    const speed = new SpeedCheck();
    if (soundOn && !music.current) { music.current = new CodeMusic({ mood: 'space', bpm: 76, root: 57 + (level.part % 5) }); music.current.start(); }
    const t0 = last;
    const loop = (now: number) => {
      const secs = (now - t0) / 1000;
      const step0 = Math.min(0.25, (now - last) / 1000) * slow.current.rate(secs); last = now;
      acc += step0; sceneT += step0;
      const s = stRef.current;
      while (acc >= DT && !s.done) {
        const codes: string[] = [];
        const ns = want('l', 'r'), ng = held.current.f && !held.current.b ? 1 : held.current.b && !held.current.f ? -1 : 0;
        if (ns !== s.steer) codes.push(ns === -1 ? 'l' : ns === 1 ? 'r' : 'x');
        if (ng !== s.gas) codes.push(ng === 1 ? 'f' : ng === -1 ? 'b' : 'z');
        for (const c of codes) record.current.push({ f: s.f, c });
        step(level, s, codes);
        acc -= DT;
      }
      const now2 = s.got.filter(Boolean).length;
      if (now2 > got) { const ice = level.samples.some((p, k) => p.ice && s.got[k] && !gotBefore[k]); sound().pick(ice); buzz('tick'); got = now2; gotBefore = s.got.slice(); }
      if (s.bumps > bumps) { bumps = s.bumps; sound().soft(); buzz('bump'); setPop(t('bumpPop', { n: Math.max(0, bumpsAllowed(level) - s.bumps) })); window.setTimeout(() => setPop(null), 1600); }
      if (!lowSaid && !s.done && s.battery / level.battery < 0.25) { lowSaid = true; sound().warn(); buzz('bump'); }
      if (!s.done && Math.abs(s.v) > 0.1 && secs - humAt > 0.4) { humAt = secs; sound().hum(); }
      const pct = s.battery / level.battery;
      if (!s.done && (pct < 0.15 || level.zones.some((z) => z.kind === 'slope' && inZone(z, s.x, s.z) && Math.abs(s.v) > (z.sv ?? 1) * 0.85)) && secs - warnAt > 1.5) { warnAt = secs; sound().warn(); }
      if (s.done && !endAt) {
        music.current?.stop(); music.current = null;
        if (s.outcome === 'home') { sound().home(); buzz(resultOf(level, s).stars === 3 ? 'perfect' : 'win'); } else { sound().soft(); buzz('fail'); }
        slow.current.start(secs, light ? 1 : 1.6, 0.4);
      }
      if (speed.frame(now) && settings.quality === 'auto') rememberSlow('rover', quality);
      if (!light || (frame++ & 1) === 0 || s.done) { rendererRef.current?.render(s, sceneT); setTick((x) => (x + 1) % 1_000_000); }
      if (s.done) {
        if (!endAt) endAt = secs;
        if (secs - endAt < (s.outcome === 'home' ? 2.6 : 2.2)) { raf = requestAnimationFrame(loop); return; }
        if (!ended.current) { ended.current = true; onEnd(toArcade(t, level, resultOf(level, s)), record.current); }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const keys: Record<string, Key> = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'f', ArrowDown: 'b', KeyW: 'f', KeyS: 'b' };
    const down = (e: KeyboardEvent) => { if (e.code === 'KeyC') { setView((v) => (v === 'chase' ? 'top' : 'chase')); return; } const k = keys[e.code]; if (k) { e.preventDefault(); held.current[k] = true; } };
    const up = (e: KeyboardEvent) => { const k = keys[e.code]; if (k) held.current[k] = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, level]);

  const st = stRef.current;
  const left = st.got.filter((g) => !g).length;
  const pct = Math.max(0, (st.battery / level.battery) * 100);
  const onSlope = level.zones.some((z) => z.kind === 'slope' && inZone(z, st.x, st.z));
  const cold = level.zones.some((z) => z.kind === 'shadow' && inZone(z, st.x, st.z));
  // where to go next: the nearest sample left, or home; and how far
  let tx = 0, tz = 0, best = Infinity;
  level.samples.forEach((p, i) => { if (st.got[i]) return; const dd = (p.x - st.x) ** 2 + (p.z - st.z) ** 2; if (dd < best) { best = dd; tx = p.x; tz = p.z; } });
  const far = Math.round(Math.sqrt((tx - st.x) ** 2 + (tz - st.z) ** 2));
  // the turn from where the rover faces to the target, in degrees (+ is to the right)
  const turn = Math.round((Math.atan2(st.hx * (tz - st.z) - st.hz * (tx - st.x), st.hx * (tx - st.x) + st.hz * (tz - st.z)) * -180) / Math.PI);
  // a boulder in front within 6 m
  const rockAhead = level.zones.some((z) => {
    if (z.kind !== 'rock') return false;
    const dx = z.x - st.x, dz = z.z - st.z, along = dx * st.hx + dz * st.hz, side = Math.abs(dx * st.hz - dz * st.hx);
    return along > 0 && along < 6 && side < z.r + 0.9;
  });
  const hold = (k: Key, on: boolean) => (e: React.PointerEvent) => { e.stopPropagation(); if (on) (e.target as HTMLElement).setPointerCapture?.(e.pointerId); held.current[k] = on; };
  const pad = (k: Key, label: string, cls: string) => (
    <button onPointerDown={hold(k, true)} onPointerUp={hold(k, false)} onPointerCancel={hold(k, false)} onPointerLeave={hold(k, false)}
      className={`${cls} rounded-xl font-black border-2 select-none touch-none ${held.current[k] ? 'bg-amber-300 text-black border-white' : 'bg-white/15 text-white border-white/40'}`}>{label}</button>
  );

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      {!running && note && (
        <div className="absolute inset-x-3 top-[calc(env(safe-area-inset-top)+4.4rem)] z-30 rounded-2xl bg-zinc-900/90 text-white px-3 py-2 text-xs pointer-events-none border border-amber-400/40">
          <p className="font-black text-sm text-amber-300">🔭 {note.n.title}{note.draft && <span className="ml-2 text-[10px] font-bold text-red-300">{t('draft')}</span>}</p>
          <p className="mt-0.5 leading-snug">{note.n.text}</p>
        </div>
      )}
      {running && (
        <>
          <div className="absolute inset-x-3 top-[calc(env(safe-area-inset-top)+4.4rem)] grid grid-cols-3 gap-1.5 pointer-events-none text-center">
            <div className="rounded-xl bg-black/60 py-1 px-1"><p className="text-[10px] text-white/60">{t('battery')}</p><div className="h-2 rounded bg-white/20 mt-1"><div className={`h-2 rounded ${pct > 30 ? 'bg-emerald-400' : pct > 15 ? 'bg-amber-400' : 'bg-red-500'}`} style={{ width: `${pct}%` }} /></div></div>
            <div className="rounded-xl bg-black/60 py-1"><p className="text-[10px] text-white/60">⏵</p><p className="text-white font-black text-sm">{t('speed', { n: Math.abs(st.v).toFixed(1) })}</p></div>
            <div className={`rounded-xl py-1 ${left ? 'bg-black/60' : 'bg-emerald-600/80'}`}><p className="text-[10px] text-white/60">🪨</p><p className="text-white font-black text-sm">{left ? t('samplesLeft', { n: left }) : '🏠'}</p></div>
          </div>
          {!left && <p className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+9.6rem)] text-center text-emerald-300 font-black text-sm drop-shadow pointer-events-none">{t('homeNow')}</p>}
          {level.limit > 0 && <p className="absolute right-3 top-[calc(env(safe-area-inset-top)+8.6rem)] rounded-full bg-indigo-900/80 text-white text-[11px] font-bold px-3 py-1.5 pointer-events-none">🌙 {t('dark', { n: Math.max(0, Math.ceil(level.limit - st.f / FPS)) })}</p>}
          <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+7.4rem)] flex justify-center pointer-events-none">
            <p className={`rounded-full px-3 py-1 text-xs font-black flex items-center gap-1.5 ${left ? 'bg-amber-300 text-black' : 'bg-emerald-400 text-black'}`}>
              <span aria-hidden className="inline-block text-base leading-none" style={{ transform: `rotate(${turn}deg)` }}>⬆</span>
              {left ? t('toSample', { n: far }) : t('toHome', { n: far })}
            </p>
          </div>
          {rockAhead && !st.done && <p className="absolute inset-x-0 top-[46%] text-center text-red-300 font-black text-lg drop-shadow pointer-events-none">{t('rockAhead')}</p>}
          {pct < 25 && !st.done && <p className="absolute inset-x-0 top-[52%] text-center text-red-300 font-black text-sm drop-shadow pointer-events-none">{t('lowBattery')}</p>}
          {pop && <p className="absolute inset-x-0 top-1/3 text-center text-amber-200 font-black text-2xl drop-shadow-lg pointer-events-none">{pop}</p>}
          {onSlope && <p className="absolute inset-x-0 top-[38%] text-center text-amber-300 font-black text-lg drop-shadow pointer-events-none">{t('slowHere')}</p>}
          {cold && !onSlope && <p className="absolute inset-x-0 top-[38%] text-center text-sky-300 font-black text-base drop-shadow pointer-events-none">❄ {t('cold')}</p>}
          <button onClick={() => setView((v) => (v === 'chase' ? 'top' : 'chase'))} className="absolute left-3 top-[calc(env(safe-area-inset-top)+8.6rem)] rounded-full bg-black/60 border border-white/30 text-white text-[11px] font-bold px-3 py-1.5">{t(view === 'chase' ? 'mapCam' : 'chaseCam')}</button>
          <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1rem)] px-3 flex items-end justify-between">
            <div className="flex gap-2">
              {pad('l', '◀', 'w-16 h-16 text-xl')}
              {pad('r', '▶', 'w-16 h-16 text-xl')}
            </div>
            <div className="flex flex-col gap-2">
              {pad('f', t('go'), 'w-24 h-16 text-sm')}
              {pad('b', t('stop'), 'w-24 h-12 text-xs')}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
