/**
 * Auto Wala — one shift: for each trip, the passenger's card (who they are,
 * where they're going, and two ways with their length, signals and fare),
 * then the 3D street, the meter, what is ahead (a red signal, people
 * crossing, a cow, a slow cart, a bus) and the controls: ◀ ▶ on the left
 * thumb, BRAKE and GAS on the right. Keys: Left and Right to steer, Up for
 * gas, Down or Space to brake, 1 or 2 to pick a way. The rules step 60 times
 * a second (lib/auto/sim.ts on lib/road/sim.ts) and every move is recorded
 * with its frame, so the same shift can be replayed.
 */
import { useEffect, useRef, useState } from 'react';
import type { PlayProps } from '../../lib/arcade/spec';
import type { Input } from '../../lib/arcade/inputs';
import { DT, fareFor, initState, result as resultOf, step, tripLength, type AutoLevel, type AutoState } from '../../lib/auto/sim';
import { aheadAt, aheadGone, crossingOn, initState as roadInit, isRed, oncomingAt, trackOf, type Pedal, type RoadState, type Steer } from '../../lib/road/sim';
import { toArcade } from '../../lib/auto/results';
import type { Renderer } from '../../lib/road/render3d';
import { cityOf } from '../../lib/auto/routes';
import { AutoSound } from '../../lib/auto/sound';
import { looksOf } from '../../lib/auto/looks';

export function AutoPlay({ level, running, settings, quality, soundOn, t, onEnd }: PlayProps<AutoLevel>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stRef = useRef<AutoState>(initState(level));
  const record = useRef<Input[]>([]);
  const held = useRef({ g: false, b: false, l: false, r: false });
  const pendingWay = useRef<number | null>(null);
  const [, setTick] = useState(0);
  const [pop, setPop] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const ended = useRef(false);
  const soundRef = useRef<AutoSound | null>(null);
  const sound = () => { if (!soundRef.current) soundRef.current = new AutoSound(soundOn); return soundRef.current; };
  useEffect(() => () => { soundRef.current?.dispose(); }, []);
  useEffect(() => { soundRef.current?.setOn(soundOn); }, [soundOn]);
  // what the passenger says, in a bubble: hello at the kerb, a word on the way, goodbye at the drop
  const [bubble, setBubble] = useState<string | null>(null);
  const say = (k: string) => { setBubble(t(k)); setTimeout(() => setBubble((b) => (b === t(k) ? null : b)), 2800); };
  const st = stRef.current;
  const trip = level.trips[Math.min(st.trip, level.trips.length - 1)];
  const wayIdx = st.way >= 0 ? st.way : trip.fair;
  const way = trip.ways[wayIdx];

  // a new street for each trip and way
  useEffect(() => {
    let alive = true;
    void import('../../lib/road/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      const c = cityOf(level.part);
      rendererRef.current = m.create3D(canvasRef.current, way, { quality, look: { sky: level.night ? '#0b1026' : c.sky, ground: c.ground, hill: '#78716c', tree: '#166534', scenery: `city${level.part}` }, player: 'auto', gear: looksOf(settings.picks) });
      rendererRef.current.render(stRef.current.road ?? roadInit(way), 0);
    });
    return () => { alive = false; rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [way, quality, level]);

  const pedalNow = (): Pedal => (held.current.b ? 'b' : held.current.g ? 'g' : 'n');
  const steerNow = (): Steer => (held.current.l && !held.current.r ? 'l' : held.current.r && !held.current.l ? 'r' : 'c');

  useEffect(() => {
    if (!running) return;
    const light = quality === 'low';
    let raf = 0, last = performance.now(), acc = 0, frame = 0, endAt = 0, lastTrip = 0, seen = 0, lastRoad: RoadState | null = null;
    const t0 = last;
    let humAt = 0, lastFare = 25, midSaid = -1;
    const loop = (now: number) => {
      acc += Math.min(0.25, (now - last) / 1000); last = now;
      const s = stRef.current;
      while (acc >= DT && !s.done) {
        const codes: string[] = [];
        if (s.way < 0 && pendingWay.current !== null) { codes.push(`w${pendingWay.current}`); pendingWay.current = null; }
        if (s.road || codes.length) {
          const p = pedalNow(), str = steerNow();
          if (p !== (s.road?.pedal ?? 'n')) codes.push(p);
          if (str !== (s.road?.steer ?? 'c')) codes.push(str);
        }
        for (const c of codes) record.current.push({ f: s.f, c });
        step(level, s, codes);
        acc -= DT;
      }
      const secs = (now - t0) / 1000;
      if (s.road !== lastRoad) { seen = 0; lastRoad = s.road; }
      if (s.road) for (; seen < s.road.log.length; seen++) {
        const e = s.road.log[seen];
        const who = level.trips[s.trip]?.who;
        if (e.what === 'jolt') { sound().jolt(); setPop(t('jolt')); setShake(secs); setTimeout(() => setPop(null), 900); }
        else if (e.what === 'brake' && s.road.v > 6) sound().brake();
        else if (e.what === 'stop' && e.n === 0) { sound().bell(); setPop(t('picked')); setTimeout(() => setPop(null), 1200); if (who) say(`hi_${who}`); }
      }
      // a word from the passenger halfway, and the meter ticking up
      if (s.road && s.road.stop === 1 && midSaid !== s.trip) {
        const w = level.trips[s.trip].ways[s.way], stops = w.stops ?? [0, 1];
        if (s.road.s > (stops[0] + stops[1]) / 2) { midSaid = s.trip; say(`mid_${level.trips[s.trip].who}`); }
      }
      if (s.road && s.road.stop >= 1) { const w = level.trips[s.trip].ways[s.way]; const fare = fareFor(Math.max(0, s.road.s - (w.stops?.[0] ?? 0))); if (fare !== lastFare) { lastFare = fare; sound().tick(); } }
      if (s.trip !== lastTrip) {
        const d = s.trips[s.trips.length - 1], who = level.trips[lastTrip]?.who;
        lastTrip = s.trip; lastFare = 25;
        if (d) { sound().coins(); setPop(t('dropped', { n: d.fare })); setTimeout(() => setPop(null), 1500); if (who) say(`bye_${who}`); }
      }
      if (secs - humAt > 0.2 && s.road && !s.done) { humAt = secs; sound().engine(s.road.v * 3.6, s.road.pedal === 'g'); }
      if (s.done && !endAt) { if (s.outcome === 'won') sound().done(resultOf(level, s).stars === 3); else { sound().fail(); setShake(secs); } }
      if (!light || (frame++ & 1) === 0 || s.done) { if (s.road) rendererRef.current?.render(s.road, secs); setTick((x) => (x + 1) % 1_000_000); }
      if (s.done) {
        if (!endAt) endAt = secs;
        if (secs - endAt < 1.5) { raf = requestAnimationFrame(loop); return; }
        if (!ended.current) { ended.current = true; onEnd(toArcade(t, level, resultOf(level, s)), record.current); }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const keys: Record<string, 'g' | 'b' | 'l' | 'r'> = { ArrowUp: 'g', KeyW: 'g', ArrowDown: 'b', KeyS: 'b', Space: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Digit1' || e.code === 'Digit2') { pendingWay.current = e.code === 'Digit1' ? 0 : 1; return; }
      const k = keys[e.code]; if (k) { e.preventDefault(); held.current[k] = true; }
    };
    const up = (e: KeyboardEvent) => { const k = keys[e.code]; if (k) held.current[k] = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, level]);

  const road = st.road;
  const kmhNow = road ? Math.round(road.v * 3.6) : 0;
  const tr = trackOf(way);
  const meter = road ? fareFor(Math.max(0, Math.min(tripLength(way), road.s - (way.stops?.[0] ?? 0)))) : 25;
  let warn: { text: string; tone: string } | null = null;
  if (road) {
    for (const g of way.signals ?? []) if (g.at > road.s && g.at - road.s < 90 && isRed(g, road.f)) { warn = { text: t('redAhead'), tone: 'bg-red-500/85 text-white' }; break; }
    for (const c of way.crossing) if (c.x > road.s && c.x - road.s < 90 && crossingOn(c, road.f)) warn = { text: t('zebraAhead'), tone: 'bg-red-500/85 text-white' };
    for (const c of way.standing) if (c.x > road.s && c.x - road.s < 60) warn = warn ?? { text: t('cowAhead'), tone: 'bg-amber-400/90 text-black' };
    for (const a of way.ahead) if (!aheadGone(a, road.f) && aheadAt(a, road.f) - road.s > 0 && aheadAt(a, road.f) - road.s < 60) warn = warn ?? { text: t('slowAhead'), tone: 'bg-amber-400/90 text-black' };
    for (const o of way.oncoming) { const p = oncomingAt(o, road.f); if (p > road.s && p - road.s < 100) warn = warn ?? { text: t('busComing'), tone: 'bg-red-500/85 text-white' }; }
  }
  const mark = road && way.stops ? way.stops[road.stop] : undefined;
  const hold = (k: 'g' | 'b' | 'l' | 'r', on: boolean) => (e: React.PointerEvent) => {
    e.stopPropagation();
    if (on) (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    held.current[k] = on;
  };
  const btn = (k: 'g' | 'b' | 'l' | 'r', label: string, on: string, off: string, size: string) => (
    <button onPointerDown={hold(k, true)} onPointerUp={hold(k, false)} onPointerCancel={hold(k, false)} onPointerLeave={hold(k, false)}
      className={`${size} rounded-3xl font-black text-lg border-2 select-none touch-none ${held.current[k] ? on : off}`}>{label}</button>
  );
  const choosing = running && !st.done && st.way < 0;
  const wayInfo = (i: 0 | 1) => {
    const w = trip.ways[i];
    return t('wayLine', { m: (tripLength(w) / 1_000).toFixed(1), s: (w.signals ?? []).length, f: fareFor(tripLength(w)) });
  };
  void tr;

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={shake ? { animation: 'autoShake 0.35s' } : undefined} onAnimationEnd={() => setShake(0)} />
      <style>{'@keyframes autoShake{0%,100%{transform:translate(0,0)}25%{transform:translate(-4px,2px)}50%{transform:translate(4px,-2px)}75%{transform:translate(-2px,1px)}}'}</style>
      {choosing && (
        <div className="absolute inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+1rem)] rounded-3xl bg-black/80 border border-white/10 p-4">
          <p className="text-white/60 text-xs">{t('tripOf', { a: st.trip + 1, b: level.trips.length })} · {t(`who_${trip.who}`)}</p>
          <p className="text-white font-bold text-lg mt-1">“{t(`ask_${trip.who}`)}”</p>
          <p className="text-white/60 text-xs mt-1">{t('hurry', { s: trip.patience })}</p>
          <p className="text-white/80 text-sm font-bold mt-3">{t('chooseWay')}</p>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {([0, 1] as const).map((i) => (
              <button key={i} onClick={() => { pendingWay.current = i; }} className="rounded-2xl bg-white/10 border border-white/20 p-3 text-left">
                <span className="block text-white font-black">{i + 1}</span>
                <span className="block text-white/80 text-xs mt-1">{wayInfo(i)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {running && road && (
        <>
          <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4.6rem)] flex flex-col items-center gap-1 pointer-events-none px-4">
            <p className="rounded-full px-3 py-1 text-xs font-black bg-yellow-300 text-black">{t('meter', { n: meter })} · {t('tripOf', { a: st.trip + 1, b: level.trips.length })}</p>
            <p className="rounded-full px-3 py-1 text-xs font-bold bg-black/50 text-white">{road.stop === 0 ? t('pickUp') : t('dropAt')}{mark !== undefined ? ` · ${t('toMark', { n: Math.max(0, Math.round(mark - road.s)) })}` : ''}</p>
            {warn && <p className={`rounded-full px-3 py-1 text-xs font-bold ${warn.tone}`}>{warn.text}</p>}
          </div>
          {pop && <p className="absolute inset-x-0 top-1/3 text-center text-yellow-200 font-black text-2xl drop-shadow-lg pointer-events-none">{pop}</p>}
          {bubble && <p className="absolute left-4 right-16 top-[42%] rounded-2xl rounded-bl-none bg-white text-black text-sm font-semibold px-3 py-2 shadow-lg pointer-events-none">{bubble}</p>}
          <button onClick={() => sound().horn()} className="absolute right-3 top-[42%] w-14 h-14 rounded-full bg-black/60 border border-white/30 text-white text-[10px] font-black">{t('horn')}</button>
          <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1rem)] px-3 flex items-end gap-2">
            <div className="flex gap-2">
              {btn('l', '◀', 'bg-white text-black border-white', 'bg-white/25 text-white border-white/40', 'w-20 h-24')}
              {btn('r', '▶', 'bg-white text-black border-white', 'bg-white/25 text-white border-white/40', 'w-20 h-24')}
            </div>
            <div className="flex-1 text-center pointer-events-none">
              <p className="font-black text-4xl leading-none text-white drop-shadow">{kmhNow}<span className="text-sm font-bold"> {t('kmh')}</span></p>
            </div>
            <div className="flex flex-col gap-2">
              {btn('g', t('gas'), 'bg-yellow-300 text-black border-yellow-100', 'bg-yellow-300/30 text-yellow-100 border-yellow-200/50', 'w-24 h-20')}
              {btn('b', t('brake'), 'bg-red-500 text-white border-red-200', 'bg-red-500/30 text-red-100 border-red-300/50', 'w-24 h-20')}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
