/**
 * Skrim Rail round 10 — a friend's "share my journey" link. Shows the train
 * run, the friend's boarding station and destination, where the train is now
 * (with its label: timetable estimate, live from riders, ...) and when it
 * should reach the destination. Refreshes every minute while open. There is
 * no location of the friend here: only the train's.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Link2Off, TrainFront } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { RailHeader } from '../components/rail/RailHeader';
import { RailLiveCard } from '../components/rail/RailLiveCard';
import { getTrain, openShare, RailApiError, type LiveView, type RailShare, type StopRow, type TrainSummary } from '../lib/railApi';
import { useT } from '../lib/rail/i18n';
import { istClock, shortDate } from '../lib/rail/format';

export default function RailShareScreen() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const { t, lang } = useT();
  const [share, setShare] = useState<RailShare | null>(null);
  const [live, setLive] = useState<LiveView | null>(null);
  const [train, setTrain] = useState<{ train: TrainSummary; stops: StopRow[] } | null>(null);
  const [gone, setGone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      if (document.visibilityState !== 'visible') { timer = setTimeout(tick, 15_000); return; }
      openShare(token)
        .then((r) => { if (!alive) return; setShare(r.share); setLive(r.live); setErr(null); timer = setTimeout(tick, 60_000); })
        .catch((e: unknown) => {
          if (!alive) return;
          if (e instanceof RailApiError && e.status === 404) { setGone(true); return; }
          setErr(e instanceof Error ? e.message : 'error');
          timer = setTimeout(tick, 60_000);
        });
    };
    tick();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, [token, reload]);

  useEffect(() => {
    if (!share) return;
    let alive = true;
    getTrain(share.trainNumber).then((d) => { if (alive) setTrain(d); }).catch(() => undefined);
    return () => { alive = false; };
  }, [share?.trainNumber]); // eslint-disable-line react-hooks/exhaustive-deps -- refetch only when the train changes

  if (gone) {
    return (
      <div className="w-full h-full flex flex-col bg-skrim-bg text-white">
        <RailHeader title={t('sharedTitle')} />
        <div className="px-4 py-10"><EmptyState icon={Link2Off} title={t('linkGone')} /></div>
      </div>
    );
  }

  const stops = train?.stops ?? [];
  const name = (code: string | null) => stops.find((s) => s.code === code)?.name ?? code ?? '';
  const destIdx = share?.toCode ? stops.findIndex((s) => s.code === share.toCode) : stops.length - 1;
  const lastIdx = live ? stops.findIndex((s) => s.code === live.lastCode) : -1;
  const passed = !!live && destIdx >= 0 && (live.state === 'arrived' || lastIdx > destIdx || (lastIdx === destIdx && !live.atStation));
  const due = live && destIdx >= 0 ? istClock(live.etas[destIdx]?.arrMs ?? live.etas[destIdx]?.depMs ?? null) : null;

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <RailHeader title={t('sharedTitle')} sub={train ? `${train.train.number} ${train.train.name}` : share?.trainNumber} />
      {!share && !err && <p className="px-4 py-8 text-center text-white/60 text-sm" role="status">…</p>}
      {!share && err && (
        <div className="px-4 py-10"><EmptyState icon={TrainFront} title={t('loadFailed')} actionLabel={t('retry')} onAction={() => setReload((n) => n + 1)} /></div>
      )}
      {share && (
        <main className="px-4 pt-3 flex flex-col gap-3">
          <p className="text-sm text-white/80">
            {t('sharedRoute', { a: name(share.fromCode ?? stops[0]?.code ?? null), b: name(share.toCode ?? stops[stops.length - 1]?.code ?? null), d: shortDate(share.runDate, lang) })}
          </p>
          {train && <RailLiveCard live={live} stops={stops} noRun={false} />}
          {train && live && (
            <p className="rounded-2xl bg-neon-blue/10 border border-neon-blue/30 px-3 py-2 text-sm font-bold text-neon-blue" role="status">
              {passed ? t('reachedDest', { a: name(stops[destIdx]?.code ?? null) }) : due ? t('dueAt', { a: name(stops[destIdx]?.code ?? null), t: due }) : null}
            </p>
          )}
          <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(share.trainNumber)}`)} className="self-start min-h-11 rounded-full bg-white/10 hover:bg-white/15 px-4 flex items-center gap-2 text-sm font-bold">
            <TrainFront className="w-4 h-4 text-neon-blue" aria-hidden /> {t('openWholeTrain')}
          </button>
          <p className="text-[11px] text-white/40 leading-snug">{t('notAffiliated')}</p>
        </main>
      )}
    </div>
  );
}
