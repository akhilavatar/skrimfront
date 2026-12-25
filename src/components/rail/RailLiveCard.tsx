/**
 * Skrim Rail — "where it is now" card on a train's screen.
 *
 * Every place carries its label (timetable estimate, live from riders, last
 * known place, rough place from phone towers), how fresh it is and, for
 * riders, how many. An estimate is never worded as an exact place.
 * Round 15: marks an estimate made on the phone with no signal.
 */
import React from 'react';
import { Radio, Clock, TrainFront } from 'lucide-react';
import type { LiveView, StopRow } from '../../lib/railApi';
import { useT } from '../../lib/rail/i18n';
import { delayText, istClock, shortDate } from '../../lib/rail/format';

const LABEL_STYLE: Record<LiveView['label'], string> = {
  live_riders: 'bg-emerald-400/15 text-emerald-200 border-emerald-300/30',
  last_known: 'bg-amber-400/15 text-amber-200 border-amber-300/30',
  cell_based: 'bg-sky-400/15 text-sky-200 border-sky-300/30',
  timetable_estimate: 'bg-white/10 text-white/80 border-white/20',
};

export function RailLiveCard({ live, stops, noRun }: { live: LiveView | null; stops: StopRow[]; noRun: boolean }) {
  const { t, lang } = useT();
  if (noRun) {
    return <p className="rounded-3xl bg-white/[0.03] border border-white/10 p-4 text-sm text-white/70">{t('noRun')}</p>;
  }
  if (!live) return <div className="h-24 rounded-3xl bg-white/5 animate-pulse" role="status" aria-label={t('trainNow')} />;

  const name = (code: string | null) => stops.find((s) => s.code === code)?.name ?? code ?? '';
  const estimate = live.label === 'timetable_estimate';
  let line: string;
  if (live.state === 'not_started') {
    line = t('notStarted', { a: name(stops[0]?.code ?? null), t: istClock(live.etas[0]?.depMs ?? null) ?? '' });
  } else if (live.state === 'arrived') {
    line = t('arrivedAt', { a: name(stops[stops.length - 1]?.code ?? null) });
  } else if (live.atStation || !live.nextCode) {
    line = estimate ? t('estAt', { a: name(live.lastCode) }) : t('liveAt', { a: name(live.lastCode) });
  } else {
    line = estimate ? t('estBetween', { a: name(live.lastCode), b: name(live.nextCode) }) : t('liveBetween', { a: name(live.lastCode), b: name(live.nextCode) });
  }
  const ageMin = live.ageSec === null ? null : Math.round(live.ageSec / 60);

  return (
    <section aria-label={t('trainNow')} className="rounded-3xl bg-white/[0.03] border border-white/10 p-4 flex flex-col gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${LABEL_STYLE[live.label]}`}>
          {live.label === 'live_riders' ? <Radio className="w-3 h-3" aria-hidden /> : <Clock className="w-3 h-3" aria-hidden />}
          {t(`lbl_${live.label}`)}
        </span>
        {live.riders > 0 && <span className="text-[11px] text-white/60">{t('ridersN', { n: live.riders })}</span>}
        <span className="text-[11px] text-white/50 ml-auto">{t('runOf', { d: shortDate(live.runDate, lang) })}</span>
      </div>
      <p className="text-base font-bold flex items-start gap-2">
        <TrainFront className="w-5 h-5 text-neon-blue shrink-0 mt-0.5" aria-hidden />
        <span>{line}</span>
      </p>
      <div className="flex items-center gap-3 text-xs text-white/60">
        {live.state === 'running' && !estimate && <span className={live.delayMin >= 3 ? 'text-amber-200 font-bold' : 'text-emerald-200 font-bold'}>{delayText(t, live.delayMin)}</span>}
        {ageMin !== null && <span>{ageMin <= 0 ? t('updatedNow') : t('updatedAgo', { n: ageMin })}</span>}
      </div>
      {estimate && live.state === 'running' && <p className="text-[11px] text-white/50 leading-snug">{t('estimateNote')}</p>}
      {live.offline && <p role="note" className="text-[11px] text-amber-200 leading-snug">{t('offlineEstimate')}</p>}
    </section>
  );
}
