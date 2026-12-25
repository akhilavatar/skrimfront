/**
 * Skrim Rail round 3 — one station: every train in the timetable that stops
 * there, by time of day, with the days it runs. A train opens its timetable.
 * Round 8 adds the live board (trains due in the next two hours).
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MapPin, TrainFront } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { RailHeader } from '../components/rail/RailHeader';
import { getStation, RailApiError, type StationRow, type StationTrain } from '../lib/railApi';
import { useT } from '../lib/rail/i18n';
import { runDaysLabel, stopClock } from '../lib/rail/format';

export default function RailStationScreen() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { t } = useT();
  const [data, setData] = useState<{ station: StationRow; trains: StationTrain[] } | null>(null);
  const [err, setErr] = useState<{ msg: string; missing: boolean } | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setErr(null);
    getStation(code)
      .then((d) => { if (live) setData(d); })
      .catch((e: unknown) => { if (live) setErr({ msg: e instanceof Error ? e.message : t('loadFailed'), missing: e instanceof RailApiError && e.status === 404 }); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render
  }, [code, reload]);

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <RailHeader title={data ? `${data.station.name}` : code} sub={data ? [data.station.code, data.station.state].filter(Boolean).join(' · ') : undefined} />
      {err && (
        <div className="px-4 py-10">
          <EmptyState icon={MapPin} title={err.missing ? t('notFound') : err.msg} actionLabel={err.missing ? undefined : t('retry')} onAction={err.missing ? undefined : () => setReload((n) => n + 1)} />
        </div>
      )}
      {!err && !data && <p className="px-4 py-8 text-center text-white/60 text-sm" role="status">…</p>}
      {data && (
        <main className="px-4 pt-3 flex flex-col gap-3">
          <section aria-label={t('trainsHere')}>
            <h2 className="text-xs uppercase tracking-wider text-white/50 mb-2">{t('trainsHere')}</h2>
            {data.trains.length === 0 && <p className="text-sm text-white/60">{t('noTrainsHere')}</p>}
            <ul className="flex flex-col gap-2">
              {data.trains.map((tr) => {
                const a = stopClock(tr.arr);
                const d = stopClock(tr.dep);
                return (
                  <li key={`${tr.number}-${tr.seq}`}>
                    <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(tr.number)}`)} aria-label={t('openTrain', { n: `${tr.number} ${tr.name}` })} className="w-full min-h-14 rounded-2xl bg-white/5 hover:bg-white/10 px-3 py-2 flex items-center gap-3 text-left">
                      <TrainFront className="w-5 h-5 text-neon-blue shrink-0" aria-hidden />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold truncate"><span className="font-mono text-white/80 mr-2">{tr.number}</span>{tr.name}</span>
                        <span className="block text-xs text-white/60 truncate">{t('fromTo', { a: tr.fromCode, b: tr.toCode })} · {runDaysLabel(t, tr.runDays, true)}</span>
                      </span>
                      <span className="text-right text-sm tabular-nums">
                        {a && <span className="block">{a.hhmm}</span>}
                        {d && <span className={`block ${a ? 'text-white/50 text-xs' : ''}`}>{d.hhmm}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          <p className="text-[11px] text-white/40 leading-snug">{t('notAffiliated')}</p>
        </main>
      )}
    </div>
  );
}
