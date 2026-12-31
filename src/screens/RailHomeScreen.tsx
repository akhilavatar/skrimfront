/**
 * Skrim Rail round 3 — home: search trains and stations.
 *
 * Search as you type (after a short pause), recent searches kept on this
 * phone only, and an honest "not switched on" state while RAIL_ENABLED is off
 * on the server. Round 6: the sharing bar. Round 9: trains you follow.
 * Round 15: trains saved on this phone (they open without signal).
 */
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightLeft, Bell, Crosshair, Info, MapPin, Lightbulb, Map as MapIcon, Search, Ticket, TrainFront } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { RailHeader } from '../components/rail/RailHeader';
import { RailDemoBadge } from '../components/rail/RailDemoBadge';
import { RailSharingBar } from '../components/rail/RailSharingBar';
import { addRecent, getRailStatus, getRecent, listWatches, searchRail, type RecentItem, type StationRow, type TrainSummary, type Watch } from '../lib/railApi';
import { shortDate } from '../lib/rail/format';
import { useT } from '../lib/rail/i18n';
import { clearSavedTrains, listSavedTrains, type SavedTrain } from '../lib/rail/offlineStore';

type Load = 'loading' | 'off' | 'ready' | 'error';

export default function RailHomeScreen() {
  const navigate = useNavigate();
  const { t, lang } = useT();
  const [watches, setWatches] = useState<Watch[]>([]);
  const [load, setLoad] = useState<Load>('loading');
  const [demo, setDemo] = useState<{ train: string; station: string } | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<{ trains: TrainSummary[]; stations: StationRow[] } | null>(null);
  const [recent, setRecent] = useState<RecentItem[]>(getRecent);
  // round 15: trains saved on this phone for no-signal use
  const [saved, setSaved] = useState<SavedTrain[]>([]);
  useEffect(() => {
    let alive = true;
    listSavedTrains().then((x) => { if (alive) setSaved(x); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  const seq = useRef(0);

  const check = () => {
    setLoad('loading');
    getRailStatus()
      .then((s) => { setDemo(s?.demo ?? null); setLoad(s ? 'ready' : 'off'); })
      .catch(() => setLoad('error'));
  };
  useEffect(check, []);
  useEffect(() => {
    if (load !== 'ready') return;
    listWatches().then(setWatches).catch(() => undefined);
  }, [load]);

  useEffect(() => {
    const term = q.trim();
    if (load !== 'ready' || term.length < 2) {
      setRes(null);
      setErr(null);
      return;
    }
    const mine = ++seq.current;
    const timer = setTimeout(() => {
      setBusy(true);
      searchRail(term)
        .then((r) => { if (mine === seq.current) { setRes(r); setErr(null); } })
        .catch((e: Error) => { if (mine === seq.current) setErr(e.message || t('loadFailed')); })
        .finally(() => { if (mine === seq.current) setBusy(false); });
    }, 300);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render
  }, [q, load]);

  const openTrain = (tr: { number: string; name: string }) => {
    addRecent({ kind: 'train', number: tr.number, name: tr.name });
    setRecent(getRecent());
    navigate(`/rail/train/${encodeURIComponent(tr.number)}`);
  };
  const openStation = (s: { code: string; name: string }) => {
    addRecent({ kind: 'station', code: s.code, name: s.name });
    setRecent(getRecent());
    navigate(`/rail/station/${encodeURIComponent(s.code)}`);
  };

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <RailHeader
        title={t('title')}
        sub={t('tagline')}
        right={
          <button type="button" onClick={() => navigate('/rail/about')} aria-label={t('aboutData')} className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <Info className="w-5 h-5 text-white/70" />
          </button>
        }
      />

      {load === 'loading' && <p className="px-4 py-8 text-center text-white/60 text-sm" role="status">…</p>}
      {load === 'off' && (
        <div className="px-4 py-10"><EmptyState icon={TrainFront} title={t('notOn')} line={t('notOnLine')} /></div>
      )}
      {load === 'error' && (
        <div className="px-4 py-10"><EmptyState icon={TrainFront} title={t('loadFailed')} actionLabel={t('retry')} onAction={check} /></div>
      )}

      {load === 'ready' && <RailSharingBar />}
      {load === 'ready' && (
        <main className="px-4 pt-4 flex flex-col gap-4">
          <label className="flex items-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-3 min-h-12 focus-within:border-neon-blue/60">
            <Search className="w-5 h-5 text-white/50 shrink-0" aria-hidden />
            <input
              type="search"
              inputMode="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchLabel')}
              className="flex-1 bg-transparent outline-none text-base placeholder:text-white/40"
              autoFocus
            />
          </label>

          {q.trim().length < 2 && watches.length > 0 && (
            <section aria-label={t('followed')}>
              <h2 className="text-xs uppercase tracking-wider text-white/50 mb-2">{t('followed')}</h2>
              <ul className="flex flex-col gap-2">
                {watches.map((w) => (
                  <li key={w.id}>
                    <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(w.trainNumber)}`)} aria-label={t('openTrain', { n: w.trainNumber })} className="w-full min-h-12 rounded-2xl bg-neon-blue/10 border border-neon-blue/20 hover:bg-neon-blue/15 px-3 flex items-center gap-3 text-left">
                      <Bell className="w-4 h-4 text-neon-blue" aria-hidden />
                      <span className="font-mono text-sm">{w.trainNumber}</span>
                      <span className="text-xs text-white/60 truncate flex-1">{shortDate(w.runDate, lang)}{w.destCode ? ` · ${w.destCode}` : ''}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {q.trim().length < 2 && (
            <>
              <p className="text-xs text-white/50">{t('searchHint')}</p>
              <button type="button" onClick={() => navigate('/rail/map')} className="w-full min-h-16 rounded-2xl bg-gradient-to-r from-neon-purple/25 to-neon-blue/20 border border-neon-blue/30 hover:border-neon-blue/60 px-3 py-2 flex items-center gap-3 text-left">
                <MapIcon className="w-6 h-6 text-neon-blue shrink-0" aria-hidden />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-black">{t('lmTitle')}</span>
                  <span className="block text-xs text-white/60">{t('lmLine')}</span>
                </span>
              </button>
              <button type="button" onClick={() => navigate('/rail/between')} className="w-full min-h-14 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 px-3 py-2 flex items-center gap-3 text-left">
                <ArrowRightLeft className="w-5 h-5 text-neon-blue shrink-0" aria-hidden />
                <span className="flex-1 min-w-0"><span className="block text-sm font-bold">{t('btTitle')}</span><span className="block text-xs text-white/60">{t('btLine')}</span></span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => navigate('/rail/passing')} className="min-h-20 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 p-3 flex flex-col justify-between items-start text-left">
                  <Crosshair className="w-5 h-5 text-neon-blue" aria-hidden /><span className="text-sm font-bold">{t('jpTitle')}</span>
                </button>
                <button type="button" onClick={() => navigate('/rail/log')} className="min-h-20 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 p-3 flex flex-col justify-between items-start text-left">
                  <Ticket className="w-5 h-5 text-neon-purple" aria-hidden /><span className="text-sm font-bold">{t('tlTitle')}</span>
                </button>
                <button type="button" onClick={() => navigate('/rail/khoj')} className="col-span-2 min-h-14 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 px-3 py-2 flex items-center gap-3 text-left">
                  <Lightbulb className="w-5 h-5 text-premium-gold shrink-0" aria-hidden />
                  <span className="min-w-0"><span className="block text-sm font-bold">{t('khTitle')}</span><span className="block text-xs text-white/60">{t('khLine')}</span></span>
                </button>
              </div>
              {demo && (
                <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(demo.train)}`)} className="w-full min-h-14 rounded-2xl bg-amber-300/10 border border-amber-300/30 hover:bg-amber-300/15 px-3 py-2 flex items-center gap-3 text-left">
                  <TrainFront className="w-5 h-5 text-amber-200 shrink-0" aria-hidden />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold">{t('demoTry')}</span>
                    <span className="block text-xs text-white/60">{t('demoTryLine')}</span>
                  </span>
                  <RailDemoBadge />
                </button>
              )}
              {recent.length > 0 && (
                <section aria-label={t('recent')}>
                  <h2 className="text-xs uppercase tracking-wider text-white/50 mb-2">{t('recent')}</h2>
                  <ul className="flex flex-col gap-2">
                    {recent.map((r) => (
                      <li key={r.kind === 'train' ? `t${r.number}` : `s${r.code}`}>
                        <button
                          type="button"
                          onClick={() => (r.kind === 'train' ? openTrain(r) : openStation(r))}
                          className="w-full min-h-12 rounded-2xl bg-white/5 hover:bg-white/10 px-3 flex items-center gap-3 text-left"
                        >
                          {r.kind === 'train' ? <TrainFront className="w-4 h-4 text-neon-blue" aria-hidden /> : <MapPin className="w-4 h-4 text-premium-gold" aria-hidden />}
                          <span className="font-mono text-sm text-white/80">{r.kind === 'train' ? r.number : r.code}</span>
                          <span className="text-sm truncate">{r.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {saved.length > 0 && (
                <section aria-label={t('savedTrains')}>
                  <div className="flex items-center justify-between mb-1">
                    <h2 className="text-xs uppercase tracking-wider text-white/50">{t('savedTrains')}</h2>
                    <button type="button" onClick={() => { void clearSavedTrains().then(() => setSaved([])); }} className="min-h-9 px-3 text-xs text-white/60 underline">{t('clearSaved')}</button>
                  </div>
                  <p className="text-[11px] text-white/50 mb-2">{t('savedTrainsLine')}</p>
                  <ul className="flex flex-wrap gap-2">
                    {saved.slice(0, 12).map((x) => (
                      <li key={x.number}>
                        <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(x.number)}`)} className="min-h-10 rounded-full bg-white/5 hover:bg-white/10 px-3 text-xs flex items-center gap-1.5">
                          <TrainFront className="w-3.5 h-3.5 text-neon-blue" aria-hidden /><span className="font-mono">{x.number}</span><span className="truncate max-w-[9rem]">{x.train.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}

          {busy && <p className="text-xs text-white/50" role="status">…</p>}
          {err && <p className="text-sm text-amber-200" role="alert">{err}</p>}

          {res && res.trains.length === 0 && res.stations.length === 0 && !busy && (
            <p className="text-sm text-white/60">{t('noResults')}</p>
          )}

          {res && res.trains.length > 0 && (
            <section aria-label={t('trains')}>
              <h2 className="text-xs uppercase tracking-wider text-white/50 mb-2">{t('trains')}</h2>
              <ul className="flex flex-col gap-2">
                {res.trains.map((tr) => (
                  <li key={tr.number}>
                    <button type="button" onClick={() => openTrain(tr)} aria-label={t('openTrain', { n: `${tr.number} ${tr.name}` })} className="w-full min-h-14 rounded-2xl bg-white/5 hover:bg-white/10 px-3 py-2 flex items-center gap-3 text-left">
                      <TrainFront className="w-5 h-5 text-neon-blue shrink-0" aria-hidden />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold truncate"><span className="font-mono text-white/80 mr-2">{tr.number}</span>{tr.name}</span>
                        <span className="block text-xs text-white/60 truncate">{t('fromTo', { a: tr.fromName ?? tr.fromCode, b: tr.toName ?? tr.toCode })}</span>
                      </span>
                      {tr.demo && <RailDemoBadge />}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {res && res.stations.length > 0 && (
            <section aria-label={t('stations')}>
              <h2 className="text-xs uppercase tracking-wider text-white/50 mb-2">{t('stations')}</h2>
              <ul className="flex flex-col gap-2">
                {res.stations.map((s) => (
                  <li key={s.code}>
                    <button type="button" onClick={() => openStation(s)} className="w-full min-h-12 rounded-2xl bg-white/5 hover:bg-white/10 px-3 flex items-center gap-3 text-left">
                      <MapPin className="w-5 h-5 text-premium-gold shrink-0" aria-hidden />
                      <span className="font-mono text-sm text-white/80">{s.code}</span>
                      <span className="text-sm truncate flex-1">{s.name}</span>
                      {s.state && <span className="text-xs text-white/40 truncate">{s.state}</span>}
                      {s.demo && <RailDemoBadge />}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="text-[11px] text-white/40 leading-snug pt-4">{t('notAffiliated')}</p>
        </main>
      )}
    </div>
  );
}
