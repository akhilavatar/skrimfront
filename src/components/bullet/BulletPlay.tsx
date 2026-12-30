/**
 * Bullet Train Sprint — one station being driven: the 3D view, the speed,
 * how far the mark is, what is ahead (a speed limit, a signal), and two big
 * buttons, BRAKE on the left and POWER on the right (let go of both to
 * coast). Keys: Up for power, Down or Space for brake. The rules step 60
 * times a second (lib/bullet/sim.ts) and every lever change is recorded with
 * its frame, so the same run can be replayed (the server checks the daily
 * line this way).
 */
import { useEffect, useRef, useState } from 'react';
import type { PlayProps } from '../../lib/arcade/spec';
import type { Input } from '../../lib/arcade/inputs';
import { DT, DOOR_M, initState, isRed, limitAt, result as resultOf, step, type BulletState, type Lever, type LineDef } from '../../lib/bullet/sim';
import { toArcade } from '../../lib/bullet/results';
import type { Renderer } from '../../lib/bullet/render3d';
import { BulletSound } from '../../lib/bullet/sound';
import { paintOf } from '../../lib/bullet/paints';
import { stationName } from '../../lib/bullet/lines';
import { announce, stopAnnouncing } from '../../lib/train/announce';
import { SlowMo } from '../../lib/soft/spring';
import { CodeMusic, type Style } from '../../lib/feel/music';
import { buzz } from '../../lib/feel/haptics';
import { rememberSlow, SpeedCheck } from '../../lib/look3d/base';
import { brakeOf } from '../../lib/bullet/sim';

/** Each line's music (code-made placeholder until real music is chosen). */
const LINE_MUSIC: Style[] = [
  { mood: 'drive', bpm: 116, root: 62 }, { mood: 'bright', bpm: 108, root: 64 }, { mood: 'drive', bpm: 100, root: 61 },
  { mood: 'calm', bpm: 104, root: 65 }, { mood: 'calm', bpm: 92, root: 62 }, { mood: 'rain', bpm: 90, root: 60 },
  { mood: 'night', bpm: 96, root: 57 }, { mood: 'drive', bpm: 124, root: 64 }, { mood: 'calm', bpm: 98, root: 67 },
  { mood: 'festival', bpm: 120, root: 62 },
];

export function BulletPlay({ level, running, settings, quality, soundOn, t, lang, title, onEnd }: PlayProps<LineDef>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stRef = useRef<BulletState>(initState(level));
  const want = useRef<Lever>('n');
  const record = useRef<Input[]>([]);
  const arrived = useRef(new Set<number>());
  const held = useRef({ g: false, b: false });
  const [, setTick] = useState(0);
  const [pop, setPop] = useState<string | null>(null);
  const ended = useRef(false);
  const soundRef = useRef<BulletSound | null>(null);
  const sound = () => { if (!soundRef.current) soundRef.current = new BulletSound(soundOn); return soundRef.current; };
  useEffect(() => () => { soundRef.current?.dispose(); stopAnnouncing(); }, []);
  useEffect(() => { soundRef.current?.setOn(soundOn); if (!soundOn) stopAnnouncing(); }, [soundOn]);
  // the stop plays in slow motion for a moment (only the picture: the rules have already decided it)
  const slow = useRef(new SlowMo());
  const [banner, setBanner] = useState<string | null>(null);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    let alive = true;
    void import('../../lib/bullet/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      rendererRef.current = m.create3D(canvasRef.current, level, { quality, paint: paintOf(settings.picks.paint) });
      rendererRef.current.render(stRef.current, 0);
    });
    return () => { alive = false; rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [level, quality]);

  const setLever = () => { want.current = held.current.b ? 'b' : held.current.g ? 'g' : 'n'; };

  useEffect(() => {
    if (!running) return;
    const light = quality === 'low';
    let raf = 0, last = performance.now(), acc = 0, frame = 0, seen = 0, endAt = 0;
    const t0 = last;
    let humAt = 0;
    const name = (i: number) => stationName(level.id * 7 + i);
    const speed = new SpeedCheck();
    const music = new CodeMusic(LINE_MUSIC[(level.line - 1) % LINE_MUSIC.length]);
    music.start();
    if (soundOn) { music.duck(2.5); announce(t('ann_next', { s: name(0) }), lang); }
    const loop = (now: number) => {
      const secs0 = (now - t0) / 1000;
      acc += Math.min(0.25, (now - last) / 1000) * slow.current.rate(secs0); last = now;
      const st = stRef.current;
      while (acc >= DT && !st.done) {
        const codes: string[] = [];
        if (want.current !== st.lever && st.dwell === 0) { codes.push(want.current); record.current.push({ f: st.f, c: want.current }); }
        step(level, st, codes);
        acc -= DT;
      }
      const secs = secs0;
      for (; seen < st.log.length; seen++) {
        const e = st.log[seen], snd = sound();
        if (e.what === 'spill') { snd.spill(); buzz('bump'); setPop(t('spill')); setShake(secs); setTimeout(() => setPop(null), 1100); }
        else if (e.what === 'brake') snd.hiss();
        else if (e.what === 'green') snd.green();
        else if (e.what === 'limit') snd.board();
        else if (e.what === 'stop') {
          const err = Math.abs(st.errors[st.errors.length - 1] ?? 9);
          snd.doors(); snd.stop(err <= 1); buzz(err <= 1 ? 'perfect' : 'win');
          slow.current.start(secs, 0.9, 0.3);
          setBanner(err <= 1 ? t('perfect') : t('fromMark', { n: err.toFixed(2) }));
          setTimeout(() => setBanner(null), 1600);
          if (!st.done && soundOn) { music.duck(2.5); announce(t('ann_next', { s: name(st.stop) }), lang); }
        }
        else if (e.what === 'over' || e.what === 'red' || e.what === 'speed' || e.what === 'late') { snd.fail(); buzz('fail'); setShake(secs); }
      }
      if (secs - humAt > 0.25) { humAt = secs; sound().hum(st.v * 3.6, st.lever === 'g'); }
      const mk = level.stops[st.stop];
      if (soundOn && mk !== undefined && st.dwell === 0 && mk - st.x < 600 && mk - st.x > 0 && st.v > 5 && !arrived.current.has(st.stop)) { arrived.current.add(st.stop); music.duck(2.5); announce(t('ann_arrive', { s: name(st.stop) }), lang); }
      if (!light || (frame++ & 1) === 0 || st.done) { rendererRef.current?.render(st, secs); setTick((x) => (x + 1) % 1_000_000); }
      if (speed.frame(now) && settings.quality === 'auto') rememberSlow('bullet', quality);
      if (st.done) {
        if (!endAt) endAt = secs;
        if (secs - endAt < 1.2) { raf = requestAnimationFrame(loop); return; }
        if (!ended.current) { ended.current = true; music.stop(); onEnd(toArcade(t, level, resultOf(level, st)), record.current); }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const down = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); held.current.g = true; setLever(); }
      if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') { e.preventDefault(); held.current.b = true; setLever(); }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { held.current.g = false; setLever(); }
      if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') { held.current.b = false; setLever(); }
    };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { cancelAnimationFrame(raf); music.stop(); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, level]);

  const st = stRef.current;
  const kmh = Math.round(st.v * 3.6);
  const mark = level.stops[st.stop];
  const toGo = mark === undefined ? 0 : mark - st.x;
  const limitNow = Math.round(limitAt(level, st.x) * 3.6);
  const nextLimit = level.limits.find((z) => z.from > st.x && z.from - st.x < 1_500);
  const nextSignal = level.signals.find((s) => s.at > st.x && s.at - st.x < 1_500);
  const over = st.v * 3.6 > limitNow + 1;
  const hold = (k: 'g' | 'b', on: boolean) => (e: React.PointerEvent) => {
    e.stopPropagation();
    if (on) (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    held.current[k] = on; setLever();
  };
  const near = mark !== undefined && Math.abs(toGo) < 60;
  // on the practice line, a "brake now" hint when braking now would stop the train about on the mark
  const brakeNow = level.line === 1 && running && mark !== undefined && toGo > 0 && st.v > 3 && st.lever !== 'b' && toGo <= (st.v * st.v) / (2 * brakeOf(level)) + st.v * 0.4;
  // streaks at the edges of the screen grow with speed
  const blur = Math.max(0, Math.min(0.55, (kmh - 120) / 300));
  void title;

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={shake ? { animation: 'bulletShake 0.35s' } : undefined} onAnimationEnd={() => setShake(0)} />
      <style>{'@keyframes bulletShake{0%,100%{transform:translate(0,0)}25%{transform:translate(-4px,2px)}50%{transform:translate(4px,-2px)}75%{transform:translate(-2px,1px)}}'}</style>
      {blur > 0 && <div className="absolute inset-0 pointer-events-none" style={{ opacity: blur, background: 'radial-gradient(ellipse at 50% 45%, transparent 45%, rgba(255,255,255,0.35) 75%, rgba(255,255,255,0.6) 100%)' }} />}
      {banner && <p className="absolute inset-x-0 top-[38%] text-center text-emerald-200 font-black text-3xl drop-shadow-lg animate-bounce pointer-events-none">{banner}</p>}
      {running && (
        <>
          <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4.6rem)] flex flex-col items-center gap-1 pointer-events-none">
            {nextSignal && <p className={`rounded-full px-3 py-1 text-xs font-bold ${isRed(nextSignal, st.f) ? 'bg-red-500/80 text-white' : 'bg-emerald-500/80 text-black'}`}>{isRed(nextSignal, st.f) ? t('red', { m: Math.round(nextSignal.at - st.x) }) : t('green')}</p>}
            {nextLimit && <p className="rounded-full px-3 py-1 text-xs font-bold bg-white/85 text-black">{t('limitAhead', { n: Math.round(nextLimit.limit * 3.6), m: Math.round(nextLimit.from - st.x) })}</p>}
            {brakeNow && <p className="rounded-full px-4 py-1.5 text-sm font-black bg-amber-300 text-black animate-pulse">{t('brakeNow')}</p>}
            {level.stops.length > 1 && <p className="rounded-full px-3 py-1 text-xs font-bold bg-black/50 text-white">{t('stopsLeft', { a: Math.min(level.stops.length, st.stop + 1), b: level.stops.length })}</p>}
          </div>
          {pop && <p className="absolute inset-x-0 top-1/3 text-center text-amber-200 font-black text-2xl drop-shadow-lg pointer-events-none">{pop}</p>}
          <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1rem)] px-3 flex items-end gap-3">
            <button onPointerDown={hold('b', true)} onPointerUp={hold('b', false)} onPointerCancel={hold('b', false)} onPointerLeave={hold('b', false)}
              className={`w-28 h-28 rounded-3xl font-black text-lg border-2 ${held.current.b ? 'bg-red-500 text-white border-red-200' : 'bg-red-500/30 text-red-100 border-red-300/50'}`}>{t('brake')}</button>
            <div className="flex-1 text-center pointer-events-none">
              <p className={`font-black text-5xl leading-none ${over ? 'text-red-300' : 'text-white'} drop-shadow`}>{kmh}<span className="text-base font-bold"> {t('kmh')}</span></p>
              <p className="text-white/80 text-xs mt-1">{t('limitNow', { n: limitNow })}</p>
              {mark !== undefined && (
                <p className={`mt-1 font-black ${near ? 'text-2xl' : 'text-base'} ${toGo < -DOOR_M ? 'text-red-300' : near ? 'text-emerald-300' : 'text-white'} drop-shadow`}>
                  {toGo >= 0 ? t('toMark', { n: toGo < 100 ? toGo.toFixed(1) : Math.round(toGo).toLocaleString('en-IN') }) : t('pastMark', { n: (-toGo).toFixed(1) })}
                </p>
              )}
            </div>
            <button onPointerDown={hold('g', true)} onPointerUp={hold('g', false)} onPointerCancel={hold('g', false)} onPointerLeave={hold('g', false)}
              className={`w-28 h-28 rounded-3xl font-black text-lg border-2 ${held.current.g ? 'bg-emerald-400 text-black border-emerald-100' : 'bg-emerald-400/30 text-emerald-100 border-emerald-300/50'}`}>{t('power')}</button>
          </div>
        </>
      )}
    </div>
  );
}
