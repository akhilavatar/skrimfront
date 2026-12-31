/**
 * Skrim Rail — "Wake me before my station" (web). Works while this page is
 * open with the screen on: it keeps the screen awake, checks the train's
 * expected time and, if allowed, this phone's distance to the station, and
 * rings until stopped. The phone's place never leaves the phone.
 */
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlarmClock, Volume2 } from 'lucide-react';
import { RailDemoBadge } from '../components/rail/RailDemoBadge';
import { RailHeader } from '../components/rail/RailHeader';
import { getLive, getTrain, type LiveView, type StopRow, type TrainSummary } from '../lib/railApi';
import { makeRinger, type Ringer } from '../lib/rail/alarmSound';
import { istClock } from '../lib/rail/format';
import { useT } from '../lib/rail/i18n';
import { distanceTo, hasReached, ringReason, type RingReason } from '../lib/rail/wakeAlarm';

const LIVE_MS = 30_000;
const LEADS = [5, 10, 20];
const RADII = [2, 5, 10];

export default function RailAlarmScreen() {
  const { number = '' } = useParams();
  const { t } = useT();
  const [train, setTrain] = useState<TrainSummary | null>(null);
  const [stops, setStops] = useState<StopRow[]>([]);
  const [live, setLive] = useState<LiveView | null>(null);
  const [code, setCode] = useState('');
  const [lead, setLead] = useState(10);
  const [radius, setRadius] = useState(5);
  const [on, setOn] = useState(false);
  const [ringing, setRinging] = useState<RingReason | null>(null);
  const [place, setPlace] = useState<{ lat: number; lon: number } | null>(null);
  const [awake, setAwake] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [err, setErr] = useState<string | null>(null);
  const ringer = useRef<Ringer | null>(null);

  useEffect(() => {
    let alive = true;
    getTrain(number).then((r) => { if (alive) { setTrain(r.train); setStops(r.stops); } }).catch((e: Error) => { if (alive) setErr(e.message); });
    return () => { alive = false; };
  }, [number]);
  // the run is pinned once the alarm is set, so a later run can't take its place
  const runDate = useRef<string | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    const ask = () => { getLive(number, runDate.current).then((x) => { if (alive && x) setLive(x); }).catch(() => undefined); };
    ask();
    const timer = setInterval(ask, LIVE_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [number]);
  useEffect(() => () => { ringer.current?.close(); ringer.current = null; }, []);

  useEffect(() => {
    if (!on) return;
    let lock: { release: () => Promise<void> } | null = null;
    let done = false;
    const hold = () => {
      const wl = (navigator as unknown as { wakeLock?: { request: (k: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      if (!wl) { setAwake(false); return; }
      if (document.visibilityState !== 'visible') return;
      wl.request('screen').then((l) => { if (done) void l.release(); else { lock = l; setAwake(true); } }).catch(() => setAwake(false));
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    const watch = navigator.geolocation?.watchPosition(
      (p) => setPlace({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => setPlace(null),
      { enableHighAccuracy: true, maximumAge: 30_000 },
    );
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      done = true;
      void lock?.release().catch(() => undefined);
      document.removeEventListener('visibilitychange', hold);
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
      clearInterval(tick);
    };
  }, [on]);

  const target = stops.find((s) => s.code === code);
  const eta = live?.etas.find((e) => e.code === code)?.arrMs ?? null;
  const km = distanceTo(place, target);

  useEffect(() => {
    if (!on || ringing || !live) return;
    const why = ringReason({ nowMs: now, etaMs: eta, leadMin: lead, distanceKm: km, radiusKm: radius, passed: hasReached(stops.map((s) => s.code), code, live.lastCode, live.state) });
    if (why) { setRinging(why); ringer.current?.start(); }
  }, [on, ringing, live, now, eta, lead, km, radius, stops, code]);

  const start = () => {
    ringer.current ??= makeRinger();
    if (!ringer.current) { setErr(t('waNoSound')); return; }
    ringer.current.test();
    runDate.current = live?.runDate;
    setNow(Date.now());
    setOn(true);
  };
  const stop = () => { ringer.current?.stop(); setRinging(null); setOn(false); setPlace(null); runDate.current = undefined; };

  const chip = (sel: boolean) => `min-h-11 flex-1 rounded-full text-sm font-bold border disabled:opacity-60 ${sel ? 'bg-neon-blue text-black border-neon-blue' : 'bg-white/5 border-white/10'}`;
  const choices = stops.slice(1).filter((s) => !live || !hasReached(stops.map((x) => x.code), s.code, live.lastCode, live.state === 'arrived' ? 'not_started' : live.state));

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <RailHeader title={t('waTitle')} sub={train ? `${train.number} ${train.name}` : number} />
      <main className="px-4 pt-4 flex flex-col gap-4">
        {train?.demo && <div className="self-start"><RailDemoBadge /></div>}
        <p role="note" className="rounded-2xl bg-amber-400/10 border border-amber-300/30 px-3 py-2 text-xs text-amber-100">{t('waKeepOpen')}</p>
        <label className="flex flex-col gap-1 text-xs text-white/50">
          {t('waStation')}
          <select value={code} disabled={on} onChange={(e) => setCode(e.target.value)} className="min-h-12 rounded-2xl bg-[#1a1a1a] border border-white/10 px-3 text-sm text-white disabled:opacity-60">
            <option value="">—</option>
            {choices.map((s) => <option key={s.seq} value={s.code}>{s.name} ({s.code})</option>)}
          </select>
        </label>
        <div>
          <p className="text-xs text-white/50 mb-1">{t('waBefore')}</p>
          <div className="flex gap-2">{LEADS.map((n) => <button key={n} type="button" disabled={on} aria-pressed={lead === n} onClick={() => setLead(n)} className={chip(lead === n)}>{t('minN', { n })}</button>)}</div>
        </div>
        <div>
          <p className="text-xs text-white/50 mb-1">{t('waOrWithin')}</p>
          <div className="flex gap-2">{RADII.map((n) => <button key={n} type="button" disabled={on} aria-pressed={radius === n} onClick={() => setRadius(n)} className={chip(radius === n)}>{t('km', { n })}</button>)}</div>
        </div>
        {on ? (
          <section aria-live="polite" className="rounded-3xl bg-emerald-400/10 border border-emerald-300/30 p-4 flex flex-col gap-1">
            <p className="font-black">{t('waOn', { a: target?.name ?? code })}</p>
            {eta !== null && <p className="text-sm text-white/70">{t('expected')}: {istClock(eta)}</p>}
            {km !== null ? <p className="text-sm text-white/70">{t('waAway', { n: km < 10 ? km.toFixed(1) : Math.round(km) })}</p> : <p className="text-xs text-amber-200">{t('waNoPlace')}</p>}
            {!awake && <p className="text-xs text-amber-200">{t('waNoAwake')}</p>}
            <button type="button" onClick={stop} className="mt-2 min-h-12 rounded-2xl bg-white/10 font-bold">{t('waCancel')}</button>
          </section>
        ) : (
          <button type="button" disabled={!code} onClick={start} className="min-h-14 rounded-2xl bg-neon-blue text-black font-black flex items-center justify-center gap-2 disabled:opacity-50">
            <AlarmClock className="w-5 h-5" aria-hidden /> {t('waSet')}
          </button>
        )}
        <button type="button" onClick={() => { ringer.current ??= makeRinger(); ringer.current?.test(); }} className="self-center min-h-11 px-4 flex items-center gap-2 text-sm underline text-white/70"><Volume2 className="w-4 h-4" aria-hidden />{t('waTest')}</button>
        {err && <p role="alert" className="text-sm text-amber-200">{err}</p>}
      </main>
      {ringing && (
        <div role="alertdialog" aria-label={t('waWake')} className="fixed inset-0 z-[100] bg-amber-300 text-black flex flex-col items-center justify-center gap-6 p-6 text-center">
          <AlarmClock className="w-24 h-24 animate-bounce" aria-hidden />
          <p className="text-4xl font-black">{t('waWake')}</p>
          <p className="text-xl font-bold">{t(ringing === 'passed' ? 'waPassed' : 'waComing', { a: target?.name ?? code })}</p>
          <button type="button" autoFocus onClick={stop} className="min-h-20 w-full max-w-sm rounded-3xl bg-black text-white text-2xl font-black">{t('waStop')}</button>
        </div>
      )}
    </div>
  );
}
