/**
 * Skrim Rail round 3 — one train: its run days and timetable, every stop
 * with arrival, departure, the stop's length, the day number past midnight
 * and the distance. A stop opens its station. Later rounds add the map,
 * where the train is now, sharing your place and alerts.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { TrainFront } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { RailHeader } from '../components/rail/RailHeader';
import { getTrain, RailApiError, type StopRow, type TrainSummary } from '../lib/railApi';
import { useT } from '../lib/rail/i18n';
import { runDaysLabel, stopClock } from '../lib/rail/format';

export default function RailTrainScreen() {
  const { number = '' } = useParams();
  const navigate = useNavigate();
  const { t } = useT();
  const [data, setData] = useState<{ train: TrainSummary; stops: StopRow[] } | null>(null);
  const [err, setErr] = useState<{ msg: string; missing: boolean } | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setErr(null);
    getTrain(number)
      .then((d) => { if (live) setData(d); })
      .catch((e: unknown) => { if (live) setErr({ msg: e instanceof Error ? e.message : t('loadFailed'), missing: e instanceof RailApiError && e.status === 404 }); });
    return () => { live = false; };
  }, [number, reload, t]);

  const train = data?.train;
  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <RailHeader title={train ? `${train.number} ${train.name}` : number} sub={train ? t('fromTo', { a: train.fromName ?? train.fromCode, b: train.toName ?? train.toCode }) : undefined} />
      {err && (
        <div className="px-4 py-10">
          <EmptyState icon={TrainFront} title={err.missing ? t('notFound') : err.msg} actionLabel={err.missing ? undefined : t('retry')} onAction={err.missing ? undefined : () => setReload((n) => n + 1)} />
        </div>
      )}
      {!err && !data && <p className="px-4 py-8 text-center text-white/60 text-sm" role="status">…</p>}
      {data && train && (
        <main className="px-4 pt-3 flex flex-col gap-3" data-rail-train={train.number}>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white/10 px-3 py-1">{runDaysLabel(t, train.runDays, train.runDaysChecked)}</span>
            <span className="rounded-full bg-white/10 px-3 py-1">{t('stops', { n: data.stops.length })}</span>
            {data.stops[data.stops.length - 1]?.km != null && <span className="rounded-full bg-white/10 px-3 py-1">{t('km', { n: Math.round(data.stops[data.stops.length - 1].km!) })}</span>}
          </div>

          <section aria-label={t('timetable')} className="rounded-3xl bg-white/[0.03] border border-white/10 overflow-hidden">
            <h2 className="px-4 pt-3 pb-2 text-xs uppercase tracking-wider text-white/50">{t('timetable')}</h2>
            <ol className="flex flex-col">
              {data.stops.map((s, i) => {
                const a = stopClock(s.arr);
                const d = stopClock(s.dep);
                const halt = s.arr !== null && s.dep !== null ? s.dep - s.arr : null;
                const day = (d ?? a)?.day ?? 1;
                const prevDay = i > 0 ? ((stopClock(data.stops[i - 1].dep) ?? stopClock(data.stops[i - 1].arr))?.day ?? 1) : 1;
                return (
                  <li key={s.seq}>
                    {day > prevDay && <div className="px-4 py-1 text-[11px] font-bold text-neon-blue bg-neon-blue/5">{t('dayN', { n: day })}</div>}
                    <button type="button" onClick={() => navigate(`/rail/station/${encodeURIComponent(s.code)}`)} aria-label={`${s.name}, ${t('openStation')}`} className="w-full px-4 py-2.5 flex items-start gap-3 text-left hover:bg-white/5 border-t border-white/5">
                      <span className="flex flex-col items-center pt-1" aria-hidden>
                        <span className={`w-2.5 h-2.5 rounded-full ${i === 0 || i === data.stops.length - 1 ? 'bg-neon-blue' : 'bg-white/40'}`} />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold truncate">{s.name} <span className="font-mono text-xs text-white/50">{s.code}</span></span>
                        <span className="block text-xs text-white/60">
                          {i === 0 ? t('starts') : i === data.stops.length - 1 ? t('ends') : halt !== null && halt > 0 ? t('halt', { n: halt }) : ''}
                          {s.km !== null ? ` · ${t('km', { n: Math.round(s.km) })}` : ''}
                        </span>
                      </span>
                      <span className="text-right text-sm tabular-nums">
                        {a && <span className="block"><span className="sr-only">{t('arr')} </span>{a.hhmm}</span>}
                        {d && <span className={`block ${a ? 'text-white/50 text-xs' : ''}`}><span className="sr-only">{t('dep')} </span>{d.hhmm}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
          <p className="text-[11px] text-white/40 leading-snug">{t('notAffiliated')}</p>
        </main>
      )}
    </div>
  );
}
