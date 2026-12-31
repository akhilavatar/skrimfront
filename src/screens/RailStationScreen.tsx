/**
 * Skrim Rail round 3 — one station: every train in the timetable that stops
 * there, by time of day, with the days it runs. A train opens its timetable.
 * Round 8: the board on top: trains due in the next two hours by expected
 * time (live delays from riders where known), refreshed every minute.
 * Round 11: the platform riders reported (a ? when only one rider said it).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Box, MapPin, TrainFront } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { RailDemoNote } from '../components/rail/RailDemoBadge';
import { RailHeader } from '../components/rail/RailHeader';
import { getBoard, getStation, RailApiError, type BoardRow, type StationRow, type StationTrain } from '../lib/railApi';
// 2.5D round 6: the next hours on a flat track (no 3D), shown on every device.
import { RailBoardTrack, type BoardTrackTrain } from '../components/rail/RailBoardTrack';
import { useT } from '../lib/rail/i18n';
import { can3D } from '../lib/threeD';
import { delayText, istClock, runDaysLabel, stopClock } from '../lib/rail/format';

const BOARD_HOURS = 2;
// 3D round R4: the next two hours as a 3D track (only on phones that can run 3D).

export default function RailStationScreen() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { t } = useT();
  const [data, setData] = useState<{ station: StationRow; trains: StationTrain[] } | null>(null);
  const [err, setErr] = useState<{ msg: string; missing: boolean } | null>(null);
  const [reload, setReload] = useState(0);
  const [board, setBoard] = useState<BoardRow[] | null>(null);
  const [showTrack, setShowTrack] = useState(false);
  const [able3d] = useState(can3D);
  const trackData = useMemo<{ nowMs: number; trains: BoardTrackTrain[] } | null>(() => {
    if (!board || board.length === 0) return null;
    const nowMs = Date.now();
    const trains = board
      .map((r) => ({ number: r.number, dueMs: r.expArrMs ?? r.expDepMs ?? r.schedArrMs ?? r.schedDepMs ?? 0, source: r.source, platform: r.platform?.value ?? null }))
      .filter((x) => x.dueMs > 0)
      .map((x) => ({ ...x, time: istClock(x.dueMs) ?? '' }));
    return { nowMs, trains };
  }, [board]);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      if (document.visibilityState !== 'visible') { timer = setTimeout(tick, 15_000); return; }
      getBoard(code, BOARD_HOURS)
        .then((rows) => { if (alive) setBoard(rows); })
        .catch(() => undefined)
        .finally(() => { if (alive) timer = setTimeout(tick, 60_000); });
    };
    tick();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, [code, reload]);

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
          {data.station.demo && <RailDemoNote />}
          {able3d && (
            <button type="button" onClick={() => navigate(`/rail/station/${encodeURIComponent(data.station.code)}/3d`)} className="w-full min-h-14 rounded-2xl bg-gradient-to-r from-neon-purple/25 to-neon-blue/20 border border-neon-blue/30 hover:border-neon-blue/60 px-4 flex items-center gap-3 text-left">
              <Box className="w-6 h-6 text-neon-blue shrink-0" aria-hidden />
              <span className="flex-1 min-w-0"><span className="block text-sm font-black">{t('st3dOpen')}</span><span className="block text-xs text-white/60">{t('st3dOpenLine')}</span></span>
            </button>
          )}
          <section aria-label={t('board', { n: BOARD_HOURS })} className="rounded-3xl bg-white/[0.03] border border-white/10 p-3">
            <h2 className="text-xs uppercase tracking-wider text-white/50 mb-2">{t('board', { n: BOARD_HOURS })}</h2>
            {board === null && <div className="h-16 rounded-2xl bg-white/5 animate-pulse" role="status" />}
            {board && board.length === 0 && <p className="text-sm text-white/60">{t('boardEmpty', { n: BOARD_HOURS })}</p>}
            {board && board.length > 0 && (
              <ul className="flex flex-col divide-y divide-white/5">
                {board.map((r) => {
                  const sched = istClock(r.schedArrMs ?? r.schedDepMs);
                  const exp = istClock(r.expArrMs ?? r.expDepMs);
                  const late = r.delayMin !== null && r.delayMin >= 3;
                  return (
                    <li key={`${r.number}-${r.runDate}-${r.seq}`}>
                      <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(r.number)}`)} aria-label={t('openTrain', { n: `${r.number} ${r.name}` })} className="w-full py-2 flex items-center gap-3 text-left">
                        <span className="w-14 text-right tabular-nums">
                          <span className={`block text-base font-black ${late ? 'text-amber-200' : ''}`}>{exp}</span>
                          {r.delayMin !== null && r.delayMin !== 0 && <span className="block text-[11px] text-white/40 line-through" aria-label={t('scheduled', { t: sched ?? '' })}>{sched}</span>}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-bold truncate"><span className="font-mono text-white/70 mr-1.5">{r.number}</span>{r.name}</span>
                          <span className="block text-xs text-white/55 truncate">
                            {r.starts ? t('starts') : r.ends ? t('ends') : t('fromTo', { a: r.fromCode, b: r.toCode })}
                          </span>
                        </span>
                        <span className="text-right">
                          <span className={`block text-[10px] font-bold rounded-full px-2 py-0.5 ${r.source === 'live_riders' ? 'bg-emerald-400/15 text-emerald-200' : r.source === 'last_known' ? 'bg-amber-400/15 text-amber-200' : 'bg-white/10 text-white/60'}`}>{t(`src_${r.source}`)}</span>
                          {r.delayMin !== null && <span className={`block text-[11px] mt-0.5 ${late ? 'text-amber-200' : 'text-emerald-200'}`}>{delayText(t, r.delayMin)}</span>}
                          {r.platform && (
                            <span className="block text-[11px] mt-0.5 font-bold text-neon-blue" title={r.platform.total === 1 ? t('pfOne', { p: r.platform.value }) : t('pfMany', { p: r.platform.value, a: r.platform.agree, b: r.platform.total })}>
                              {t('pfShort', { p: r.platform.value })}{r.platform.total === 1 ? '?' : ''}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {trackData && (
              <div className="mt-2 flex flex-col gap-2">
                <button type="button" onClick={() => setShowTrack((v) => !v)} aria-expanded={showTrack} className="self-start min-h-11 rounded-full bg-white/10 hover:bg-white/15 px-4 text-sm font-bold">
                  {showTrack ? t('boardHide') : t('boardShow', { n: BOARD_HOURS })}
                </button>
                {showTrack && (
                  <>
                    <RailBoardTrack
                      trains={trackData.trains}
                      nowMs={trackData.nowMs}
                      hours={BOARD_HOURS}
                      nowWord={t('trackNow')}
                      endWord={t('trackEnd', { n: BOARD_HOURS })}
                      label={t('boardLabel', { n: BOARD_HOURS })}
                      platformText={(p) => t('pfShort', { p })}
                      onOpen={(n) => navigate(`/rail/train/${encodeURIComponent(n)}`)}
                    />
                    <p className="text-xs text-white/60">{t('trackHint')}</p>
                  </>
                )}
              </div>
            )}
          </section>

          <section aria-label={t('allTrains')}>
            <h2 className="text-xs uppercase tracking-wider text-white/50 mb-2">{t('allTrains')}</h2>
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
