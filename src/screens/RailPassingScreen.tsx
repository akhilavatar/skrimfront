/**
 * Skrim Rail live-map round 5 — "Which train just passed?" Use this phone's
 * place, or pick a station, and see the trains that went by and the ones
 * coming. The place is rounded to about 100 metres on the phone, sent for
 * this one answer, and not kept by us.
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crosshair, MapPin, Navigation, Search, TrainFront } from 'lucide-react';
import { RailDemoBadge } from '../components/rail/RailDemoBadge';
import { RailHeader } from '../components/rail/RailHeader';
import { getPassing, getStation, getRailStatusCached, searchRail, type Passing, type PassingTrain, type StationRow } from '../lib/railApi';
import { KIND_COLOURS, kindOf } from '../lib/rail/liveMap';
import { delayText, istClock } from '../lib/rail/format';
import { useT } from '../lib/rail/i18n';

/** About 110 metres: close enough for a railway line, and not your doorstep. */
const rounded = (n: number) => Math.round(n * 1000) / 1000;
const REFRESH_MS = 60_000;

export default function RailPassingScreen() {
  const navigate = useNavigate();
  const { t } = useT();
  const [at, setAt] = useState<{ lat: number; lon: number; name: string | null } | null>(null);
  const [data, setData] = useState<Passing | null>(null);
  const [finding, setFinding] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<StationRow[]>([]);
  const [demo, setDemo] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { getRailStatusCached().then((s) => { if (alive.current) setDemo(s?.demo?.station ?? null); }).catch(() => undefined); }, []);

  const locate = () => {
    if (!navigator.geolocation) { setErr(t('unsupported')); return; }
    setFinding(true);
    setErr(null);
    navigator.geolocation.getCurrentPosition(
      (p) => { if (!alive.current) return; setFinding(false); setAt({ lat: rounded(p.coords.latitude), lon: rounded(p.coords.longitude), name: null }); },
      (e) => { if (!alive.current) return; setFinding(false); setErr(e.code === e.PERMISSION_DENIED ? t('noPermission') : t('jpNoPlace')); },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };
  const pick = (s: StationRow) => {
    setQ('');
    setFound([]);
    setErr(null);
    if (s.lat === null || s.lon === null) { setErr(t('jpNoStationPlace')); return; }
    setAt({ lat: s.lat, lon: s.lon, name: s.name });
  };

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setFound([]); return; }
    let on = true;
    const timer = setTimeout(() => { searchRail(term).then((r) => { if (on) setFound(r.stations.slice(0, 6)); }).catch(() => undefined); }, 300);
    return () => { on = false; clearTimeout(timer); };
  }, [q]);

  useEffect(() => {
    if (!at) return;
    let on = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setData(null);
    const ask = () => {
      if (document.visibilityState !== 'visible') { timer = setTimeout(ask, 5000); return; }
      getPassing(at.lat, at.lon)
        .then((d) => { if (on) { setData(d); setErr(null); } })
        .catch((e: Error) => { if (on) setErr(e.message || t('loadFailed')); })
        .finally(() => { if (on) timer = setTimeout(ask, REFRESH_MS); });
    };
    ask();
    return () => { on = false; if (timer) clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render
  }, [at]);

  const row = (x: PassingTrain, main: boolean) => (
    <li key={`${x.number}|${x.runDate}`}>
      <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(x.number)}`)} className={`w-full rounded-2xl px-3 py-2.5 flex items-center gap-3 text-left border ${main ? 'bg-neon-blue/10 border-neon-blue/40' : 'bg-white/5 border-transparent hover:bg-white/10'}`}>
        <TrainFront className={main ? 'w-8 h-8 shrink-0' : 'w-5 h-5 shrink-0'} style={{ color: KIND_COLOURS[kindOf(x)] }} aria-hidden />
        <span className="flex-1 min-w-0">
          <span className={`block font-bold truncate ${main ? 'text-base' : 'text-sm'}`}>{x.name}</span>
          <span className="block text-xs text-white/60 truncate"><span className="font-mono">{x.number}</span> · {t('fromTo', { a: x.fromName, b: x.toName })}</span>
          <span className="block text-[11px] text-white/50 truncate">{x.stopsHere ? t('jpStops') : t('jpHeading', { d: t(`wind_${x.heading}`) })} · {x.source === 'timetable' ? t('src_timetable') : delayText(t, x.delayMin ?? 0)}</span>
        </span>
        <span className="text-right shrink-0">
          <span className="block text-sm font-black tabular-nums">{x.inMin === 0 ? t('jpNow') : x.inMin < 0 ? t('jpAgo', { n: -x.inMin }) : t('jpIn', { n: x.inMin })}</span>
          <span className="block text-[11px] text-white/50 tabular-nums">{istClock(x.passMs)}</span>
          {x.demo && <RailDemoBadge />}
        </span>
      </button>
    </li>
  );

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <RailHeader title={t('jpTitle')} sub={at ? (at.name ?? (data?.nearest ? t('jpNear', { n: data.nearest.km, a: data.nearest.name }) : t('jpHere'))) : undefined} />
      <main className="px-4 pt-4 flex flex-col gap-4">
        <button type="button" disabled={finding} onClick={locate} className="w-full min-h-14 rounded-2xl bg-neon-blue text-black font-black flex items-center justify-center gap-2 disabled:opacity-60">
          <Crosshair className={`w-5 h-5 ${finding ? 'animate-spin' : ''}`} aria-hidden /> {finding ? t('jpFinding') : t('jpUseMine')}
        </button>
        <p className="text-[11px] text-white/50 -mt-2">{t('jpPrivacy')}</p>
        <div>
          <label className="flex items-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-3 min-h-12 focus-within:border-neon-blue/60">
            <Search className="w-5 h-5 text-white/50 shrink-0" aria-hidden />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('jpPick')} aria-label={t('jpPick')} className="flex-1 min-w-0 bg-transparent outline-none text-base placeholder:text-white/40" />
          </label>
          {found.length > 0 && (
            <ul className="mt-2 rounded-2xl bg-white/5 border border-white/10 divide-y divide-white/5">
              {found.map((s) => <li key={s.code}><button type="button" onClick={() => pick(s)} className="w-full min-h-11 px-3 flex items-center gap-2 text-left text-sm hover:bg-white/5"><MapPin className="w-4 h-4 text-premium-gold" aria-hidden /><span className="flex-1 truncate">{s.name}</span><span className="font-mono text-xs text-white/50">{s.code}</span></button></li>)}
            </ul>
          )}
        </div>
        {!at && demo && <button type="button" onClick={() => { getStation(demo).then((d) => { if (alive.current) pick(d.station); }).catch(() => undefined); }} className="self-start min-h-11 rounded-full bg-amber-300/10 border border-amber-300/30 px-4 text-sm font-bold flex items-center gap-2">{t('jpDemo')} <RailDemoBadge /></button>}
        {err && <p role="alert" className="text-sm text-amber-200">{err}</p>}
        {at && !data && !err && <div className="h-32 rounded-3xl bg-white/5 animate-pulse" role="status" aria-label={t('jpFinding')} />}
        {at && data && (
          <>
            <section aria-label={t('jpPassed')}>
              <h2 className="text-xs uppercase tracking-wider text-white/50 mb-2">{t('jpPassed')}</h2>
              {data.passed.length === 0 ? <p className="text-sm text-white/60">{t('jpNonePassed')}</p> : <ul className="flex flex-col gap-2">{data.passed.map((x, i) => row(x, i === 0 && x.inMin >= -10))}</ul>}
            </section>
            <section aria-label={t('jpComing')}>
              <h2 className="text-xs uppercase tracking-wider text-white/50 mb-2 flex items-center gap-1.5"><Navigation className="w-3.5 h-3.5" aria-hidden />{t('jpComing')}</h2>
              {data.coming.length === 0 ? <p className="text-sm text-white/60">{t('jpNoneComing')}</p> : <ul className="flex flex-col gap-2">{data.coming.map((x) => row(x, false))}</ul>}
            </section>
            <p className="text-[11px] text-white/50">{t('jpGuess')}</p>
          </>
        )}
      </main>
    </div>
  );
}
