/**
 * Skrim Rail live-map round 7 — train facts: how fast it goes between stops,
 * and how late it has been at each station on past runs. Asked for only when
 * opened.
 */
import { useEffect, useState } from 'react';
import { BarChart3, ChevronDown } from 'lucide-react';
import { RailDemoBadge } from './RailDemoBadge';
import { getTrainStats, type TrainStats } from '../../lib/railApi';
import { hoursText, speedBars, standouts } from '../../lib/rail/speedGraph';
import { useT } from '../../lib/rail/i18n';

const W = 320;
const H = 110;

export function RailTrainStats({ number }: { number: string }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<TrainStats | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [at, setAt] = useState(0);

  useEffect(() => { setData(null); setErr(null); setAt(0); }, [number]);
  useEffect(() => {
    if (!open || data || err) return;
    let alive = true;
    getTrainStats(number).then((d) => { if (alive) setData(d); }).catch((e: Error) => { if (alive) setErr(e.message || t('loadFailed')); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render
  }, [open, number, data, err]);

  const g = data ? speedBars(data.sections, W, H) : null;
  const best = data ? standouts(data.sections) : null;
  const bar = g?.bars[Math.min(at, g.bars.length - 1)];
  const time = (min: number) => { const x = hoursText(min); return x.h ? t('hm', x) : t('minN', { n: x.m }); };
  const worst = data ? Math.max(10, ...data.delays.stations.map((s) => s.avgMin)) : 10;
  const facts: Array<[string, string]> = data ? ([
    data.totalKm !== null ? ['tsDistance', t('km', { n: Math.round(data.totalKm) })] : null,
    data.totalMin !== null ? ['tsTime', time(data.totalMin)] : null,
    data.movingKmph !== null ? ['tsMoving', t('kmph', { n: data.movingKmph })] : null,
    ['tsHalts', time(data.haltMin)],
  ].filter(Boolean) as Array<[string, string]>) : [];

  return (
    <section className="rounded-3xl bg-white/[0.03] border border-white/10 overflow-hidden">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="w-full min-h-12 px-4 flex items-center gap-2 text-sm font-bold text-left">
        <BarChart3 className="w-4 h-4 text-neon-blue" aria-hidden /><span className="flex-1">{t('tsTitle')}</span><ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div className="px-4 pb-4 flex flex-col gap-4">
          {err && <p role="alert" className="text-sm text-amber-200">{err} <button type="button" onClick={() => setErr(null)} className="underline min-h-9">{t('retry')}</button></p>}
          {!err && !data && <div className="h-32 rounded-2xl bg-white/5 animate-pulse" role="status" aria-label={t('tsTitle')} />}
          {data && (
            <>
              <dl className="grid grid-cols-2 gap-2">
                {facts.map(([k, v]) => <div key={k} className="rounded-2xl bg-white/5 px-3 py-2"><dt className="text-[11px] text-white/50">{t(k)}</dt><dd className="text-base font-black tabular-nums">{v}</dd></div>)}
              </dl>

              {g && g.bars.length > 0 && bar && (
                <div>
                  <h3 className="text-xs uppercase tracking-wider text-white/50">{t('tsSpeed')}</h3>
                  <p className="mt-1 text-sm" aria-live="polite"><b className="tabular-nums">{t('kmph', { n: bar.section.kmph ?? 0 })}</b> <span className="text-white/60">{t('fromTo', { a: bar.section.fromName, b: bar.section.toName })}</span></p>
                  <div className="mt-2 flex gap-2">
                    <div className="flex flex-col justify-between text-[10px] text-white/40 tabular-nums text-right" style={{ height: H }} aria-hidden><span>{g.top}</span><span>{g.top / 2}</span><span>0</span></div>
                    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="flex-1 min-w-0" style={{ height: H }} role="group" aria-label={t('tsSpeed')}>
                      {[0, 0.5, 1].map((f) => <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="rgba(255,255,255,.12)" vectorEffect="non-scaling-stroke" />)}
                      {g.bars.map((b, i) => (
                        <g key={b.index} role="button" tabIndex={0} aria-pressed={bar.index === b.index} aria-label={`${t('fromTo', { a: b.section.fromName, b: b.section.toName })}: ${t('kmph', { n: b.section.kmph ?? 0 })}`} onClick={() => setAt(i)} onMouseEnter={() => setAt(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAt(i); } }} className="cursor-pointer outline-none">
                          <rect x={b.x} y={0} width={b.w} height={H} fill="transparent" />
                          <rect x={b.x + 0.6} y={b.y} width={Math.max(0.8, b.w - 1.2)} height={b.h} rx="1.5" fill="#00F0FF" fillOpacity={bar.index === b.index ? 1 : 0.38} />
                        </g>
                      ))}
                    </svg>
                  </div>
                  <p className="mt-1 text-[11px] text-white/50">{t('tsSpeedNote')}</p>
                  {best?.fastest && <p className="mt-2 text-xs text-white/70">{t('tsFastest', { a: best.fastest.fromName, b: best.fastest.toName, n: best.fastest.kmph ?? 0 })}</p>}
                  {best?.longest && <p className="text-xs text-white/70">{t('tsLongest', { a: best.longest.fromName, b: best.longest.toName, n: Math.round(best.longest.km ?? 0) })}</p>}
                </div>
              )}

              <div>
                <h3 className="flex items-center gap-2 text-xs uppercase tracking-wider text-white/50">{t('tsLate')} {data.delays.demo && <RailDemoBadge />}</h3>
                {data.delays.runs === 0 ? <p className="mt-1 text-sm text-white/60">{t('tsNoLate')}</p> : (
                  <>
                    <p className="mt-1 text-sm"><b className="tabular-nums">{data.delays.onTimePct}%</b> <span className="text-white/60">{t('tsOnTime', { n: data.delays.runs })}</span></p>
                    <table className="mt-2 w-full text-xs">
                      <thead><tr className="text-left text-[10px] text-white/40"><th className="font-normal pb-1">{t('stations')}</th><th className="font-normal pb-1 w-2/5"><span className="sr-only">{t('tsAverage')}</span></th><th className="font-normal pb-1 text-right">{t('tsAverage')}</th><th className="font-normal pb-1 pl-3 text-right">{t('tsWorst')}</th></tr></thead>
                      <tbody>
                        {data.delays.stations.map((s) => (
                          <tr key={s.code}>
                            <th scope="row" className="py-1 pr-2 text-left font-normal text-white/80 truncate max-w-28">{s.name}</th>
                            <td><span className="block h-2 rounded-full bg-white/5"><span className={`block h-2 rounded-full ${s.avgMin > 15 ? 'bg-red-400' : s.avgMin > 5 ? 'bg-amber-300' : 'bg-emerald-400'}`} style={{ width: `${Math.max(3, Math.min(100, (Math.max(0, s.avgMin) / worst) * 100))}%` }} /></span></td>
                            <td className="text-right tabular-nums pl-2 whitespace-nowrap">{t('minN', { n: s.avgMin })}</td>
                            <td className="text-right tabular-nums pl-3 text-white/60 whitespace-nowrap">{t('minN', { n: s.worstMin })}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-1 text-[11px] text-white/50">{data.delays.demo ? t('tsDemoNote') : t('tsLateNote', { d: data.delays.days })}</p>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
