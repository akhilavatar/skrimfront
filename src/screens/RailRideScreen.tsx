/**
 * Skrim Rail live-map round 4 — ride along in 3D. Starts where the train is
 * now when it's running, or from its first station when it isn't. You can
 * pause, speed up, jump to a station, and pick the view and the light.
 */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, FastForward, Pause, Play, Radio, TrainFront } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { RailDemoBadge } from '../components/rail/RailDemoBadge';
import type { RideFrame, RideStop, RideView } from '../components/rail/RailRide3D';
import { getLive, getRoute, getTrain, RailApiError, type StopRow, type TrainSummary } from '../lib/railApi';
import { fillKm } from '../lib/rail/estimate';
import { clockOf, runTimeMs } from '../lib/rail/time';
import type { LonLat } from '../lib/rail/geo';
import { lightAt, ridePlace, type RidePlace } from '../lib/rail3d/rideMotion';
import type { RideLight } from '../lib/rail3d/sky';
import { runSpan } from '../lib/rail3d/trainMath';
import { can3D } from '../lib/threeD';
import { useT } from '../lib/rail/i18n';

const RailRide3D = lazy(() => import('../components/rail/RailRide3D'));

const VIEWS: RideView[] = ['left', 'right', 'front', 'side', 'top'];
const RATES = [1, 10, 40];
const LIGHTS: Array<RideLight | 'auto'> = ['auto', 'day', 'sunset', 'night'];
/** A jump to a station lands this long before the train gets there. */
const LEAD_MIN = 1.5;

interface Ride { train: TrainSummary; stops: StopRow[]; km: Array<number | null>; points: LonLat[]; span: { from: number; to: number }; live: { runDate: string; delayMin: number } | null }

export default function RailRideScreen() {
  const { number = '' } = useParams();
  const navigate = useNavigate();
  const { t } = useT();
  const [ride, setRide] = useState<Ride | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [able, setAble] = useState(can3D);
  const [view, setView] = useState<RideView>('side');
  const [light, setLight] = useState<RideLight | 'auto'>('auto');
  const [playing, setPlaying] = useState(true);
  const [rate, setRate] = useState(1);
  const [isLive, setIsLive] = useState(false);
  const [shown, setShown] = useState<{ minute: number; place: RidePlace } | null>(null);
  // The clock runs in here, once a frame; the screen's words follow four times a second.
  const clock = useRef({ minute: 0, playing: true, rate: 1, live: false, told: 0 });
  clock.current.playing = playing;
  clock.current.rate = rate;
  clock.current.live = isLive;

  useEffect(() => {
    if (!able) return;
    let alive = true;
    setErr(null);
    setRide(null);
    Promise.all([getTrain(number), getRoute(number), getLive(number).catch(() => null)])
      .then(([d, route, live]) => {
        if (!alive) return;
        const span = runSpan(d.stops);
        const km = route && route.stopKm.length === d.stops.length ? fillKm(d.stops, route.stopKm) : [];
        if (!route || route.points.length < 2 || !span || km.length < 2 || km.some((k) => k === null)) { setErr(t('rideNoLine')); return; }
        const running = live && live.state === 'running' ? { runDate: live.runDate, delayMin: live.delayMin } : null;
        clock.current.minute = running ? (Date.now() - runTimeMs(running.runDate, 0)) / 60_000 - running.delayMin : span.from - 0.5;
        setIsLive(!!running);
        setRide({ train: d.train, stops: d.stops, km, points: route.points, span, live: running });
      })
      .catch((e: unknown) => { if (alive) setErr(e instanceof RailApiError && e.status === 404 ? t('notFound') : e instanceof Error ? e.message : t('loadFailed')); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render
  }, [number, reload, able]);

  const liveMinute = useCallback((r: Ride) => (r.live ? (Date.now() - runTimeMs(r.live.runDate, 0)) / 60_000 - r.live.delayMin : null), []);

  const place = useCallback((sec: number): RideFrame => {
    if (!ride) return { km: 0, dt: 0, kmph: 0 };
    const c = clock.current;
    const was = c.minute;
    const now = c.live ? liveMinute(ride) : null;
    if (now !== null) c.minute = now;
    else if (c.playing) c.minute += (sec * c.rate) / 60;
    if (c.minute >= ride.span.to + 0.5) { c.minute = ride.span.to + 0.5; if (c.playing && !c.live) setPlaying(false); }
    const p = ridePlace(ride.stops, ride.km, c.minute);
    const at = performance.now();
    if (at - c.told > 250) { c.told = at; setShown({ minute: c.minute, place: p }); }
    return { km: p.km, kmph: p.kmph, dt: Math.max(0, Math.min(30, (c.minute - was) * 60)) };
  }, [ride, liveMinute]);

  const stops3d = useMemo<RideStop[]>(() => (ride ? ride.stops.map((s, i) => ({ code: s.code, name: s.name, altNames: s.altNames, km: ride.km[i]! })) : []), [ride]);

  const jump = (minute: number) => { setIsLive(false); clock.current.live = false; clock.current.minute = minute; clock.current.told = 0; setPlaying(true); };
  const goLive = () => { setRate(1); setPlaying(true); setIsLive(true); };

  const p = shown?.place ?? null;
  const next = p && p.nextIdx !== null && ride ? ride.stops[p.nextIdx] : null;
  const minute = shown?.minute ?? 0;
  const lit: RideLight = light === 'auto' ? lightAt(minute) : light;
  const runningNow = ride?.live && (liveMinute(ride) ?? Infinity) <= ride.span.to;
  const round = 'min-h-11 min-w-11 rounded-full bg-black/60 border border-white/15 flex items-center justify-center text-white hover:bg-black/80';
  const inWindow = view === 'left' || view === 'right';

  return (
    <div className="relative w-full h-full bg-skrim-bg text-white overflow-hidden" data-rail-ride={number}>
      {(!able || err) && (
        <div className="px-4 py-16">
          <EmptyState icon={TrainFront} title={err ?? t('no3d')} line={err ? undefined : t('no3dLine')} actionLabel={err ? t('retry') : t('back')} onAction={err ? () => setReload((n) => n + 1) : () => navigate(-1)} />
        </div>
      )}
      {able && !err && !ride && <div className="absolute inset-0 animate-pulse bg-white/5" role="status" aria-label={t('rideLoading')} />}
      {able && !err && ride && (
        <>
          <Suspense fallback={<div className="absolute inset-0 animate-pulse bg-white/5" role="status" aria-label={t('rideLoading')} />}>
            <RailRide3D points={ride.points} stops={stops3d} kind={ride.train.type} view={view} light={lit} place={place} label={t('rideLabel', { n: ride.train.number })} onFail={() => setAble(false)} />
          </Suspense>
          {/* the coach window's frame */}
          {inWindow && <div aria-hidden className="pointer-events-none absolute inset-0"><div className="absolute inset-x-0 top-0 bottom-0 rounded-[2.5rem] border-[14px] border-[#1b1e33] shadow-[inset_0_0_0_3px_#3b4066,inset_0_0_60px_rgba(0,0,0,.55),0_0_0_80px_#1b1e33]" /></div>}
        </>
      )}

      <div className="absolute inset-x-3 top-3 flex items-start gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label={t('back')} className={round}><ChevronLeft className="w-5 h-5" /></button>
        {ride && !err && (
          <div className="flex-1 min-w-0 rounded-2xl bg-black/60 border border-white/15 px-3 py-1.5">
            <p className="flex items-center gap-2 text-sm font-black"><span className="truncate">{ride.train.name}</span>{ride.train.demo && <RailDemoBadge />}</p>
            <p className="text-[11px] text-white/70 truncate">{isLive ? t('rideNow') : t('rideReplay')} · {clockOf(Math.max(0, Math.floor(minute))).hhmm} · {t('rideMade')}</p>
          </div>
        )}
      </div>

      {ride && able && !err && (
        <div className="absolute inset-x-3 bottom-[calc(var(--bottom-nav-h,0px)+0.75rem)] mx-auto max-w-xl rounded-3xl bg-black/70 backdrop-blur border border-white/15 p-3 flex flex-col gap-2.5">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0" aria-live="polite">
              <p className="text-[11px] text-white/60">{p?.atStation ? t('rideAt') : t('rideNext')}</p>
              <p className="text-base font-black truncate">{p?.atStation ? ride.stops[p.lastIdx].name : next?.name ?? '–'}</p>
              {next && p && <p className="text-[11px] text-white/60 tabular-nums">{p.atStation ? t('rideThen', { a: next.name }) : t('rideIn', { n: Math.max(0, Math.round((ride.km[p.nextIdx!]! - p.km) * 10) / 10), t: clockOf(next.arr ?? next.dep ?? 0).hhmm })}</p>}
            </div>
            <p className="shrink-0 text-right leading-none"><span className="text-3xl font-black tabular-nums">{Math.round(p?.kmph ?? 0)}</span> <span className="text-[11px] text-white/60">{t('kmphUnit')}</span></p>
          </div>

          <div className="relative">
            <input
              type="range" min={ride.span.from} max={ride.span.to} step={0.5}
              value={Math.max(ride.span.from, Math.min(ride.span.to, minute))}
              onChange={(e) => jump(Number(e.target.value))}
              aria-label={t('rideSlider')} aria-valuetext={clockOf(Math.max(0, Math.floor(minute))).hhmm}
              className="w-full h-8 accent-[#00F0FF]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => { if (isLive) { setIsLive(false); setPlaying(false); } else if (minute >= ride.span.to) jump(ride.span.from - 0.5); else setPlaying((v) => !v); }} aria-label={playing || isLive ? t('ridePause') : t('ridePlay')} className="min-h-11 min-w-11 rounded-full bg-neon-blue text-black flex items-center justify-center">
              {playing || isLive ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            </button>
            <button type="button" onClick={() => { setIsLive(false); setPlaying(true); setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length]); }} aria-label={t('rideFaster', { n: rate })} className="min-h-11 rounded-full bg-white/10 px-3 text-xs font-bold flex items-center gap-1"><FastForward className="w-4 h-4" aria-hidden />{rate}×</button>
            <select aria-label={t('rideJump')} value="" onChange={(e) => { const i = Number(e.target.value); const s = ride.stops[i]; jump(i === 0 ? ride.span.from - 0.5 : (s.arr ?? s.dep ?? 0) - LEAD_MIN); }} className="min-h-11 flex-1 min-w-0 rounded-full bg-white/10 px-3 text-xs font-bold [&>option]:bg-neutral-900">
              <option value="" disabled>{t('rideJump')}</option>
              {ride.stops.map((s, i) => <option key={s.seq} value={i}>{s.name}</option>)}
            </select>
            {runningNow && !isLive && <button type="button" onClick={goLive} className="min-h-11 rounded-full bg-emerald-400/20 text-emerald-100 px-3 text-xs font-bold flex items-center gap-1"><Radio className="w-4 h-4" aria-hidden />{t('rideGoNow')}</button>}
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label={t('rideView')}>
            {VIEWS.map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`shrink-0 min-h-10 rounded-full px-3 text-xs font-bold ${view === v ? 'bg-white text-black' : 'bg-white/10 text-white/80'}`}>{t(`view_${v}`)}</button>)}
            <button type="button" onClick={() => setLight(LIGHTS[(LIGHTS.indexOf(light) + 1) % LIGHTS.length])} className="shrink-0 min-h-10 rounded-full bg-amber-300/15 text-amber-100 px-3 text-xs font-bold">{t('rideLight')}: {t(`light_${light}`)}</button>
          </div>
        </div>
      )}
    </div>
  );
}
