/**
 * Skrim Rail round 3 — one train: its run days and timetable, every stop
 * with arrival, departure, the stop's length, the day number past midnight
 * and the distance. A stop opens its station.
 * Round 4: the route on a map (opened on tap; the map code loads only then).
 * Round 5: where it is now (timetable estimate until riders share), its
 * marker on the map and a "train is here" mark in the timetable; refreshed
 * every minute while the screen is open.
 * Round 6: "I'm on this train" (consent sheet, then this phone shares its
 * place while the page is open) and the sharing bar.
 * Round 9: follow the train (late and close-to-station alerts), and an
 * "almost at your station" banner with a buzz while this screen is open.
 * Round 10: share my journey (a link to this run for friends; train only).
 * Round 11: riders' reports: a Report button (platform, arrived, left,
 * crowd), and what riders said shown at each stop of the timetable.
 * Round 15: works with no signal: the timetable and route are saved on the
 * phone when opened, and the estimate is worked out on the phone (marked
 * offline) when the server can't be reached.
 */
import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlarmClock, Bell, BellRing, Box, Map as MapIcon, Megaphone, Radio, Share2, Ticket, TrainFront, Users } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { RailAddTripSheet } from '../components/rail/RailAddTripSheet';
import { RailDemoNote } from '../components/rail/RailDemoBadge';
import { RailTrainStats } from '../components/rail/RailTrainStats';
import { RailHeader } from '../components/rail/RailHeader';
import { getLive, getRailStatusCached, getReports, getRoute, getTrain, listWatches, RailApiError, type LiveView, type MyReport, type RailMapSettings, type RailRoute, type StationReports, type StopRow, type TrainSummary, type Watch } from '../lib/railApi';
import { RailReportSheet } from '../components/rail/RailReportSheet';
import { getSavedTrain, saveRoute, saveTrain } from '../lib/rail/offlineStore';
import { offlineLive } from '../lib/rail/offlineLive';
import { RailFollowSheet } from '../components/rail/RailFollowSheet';
import { RailJourneyShareSheet } from '../components/rail/RailJourneyShareSheet';
import { RailOldNote, RailTimeWrong } from '../components/rail/RailOldData';
import { RailLiveCard } from '../components/rail/RailLiveCard';
import { RailShareSheet } from '../components/rail/RailShareSheet';
import { RailSharingBar, useRailSharing } from '../components/rail/RailSharingBar';
import type { RailMapMarker } from '../components/rail/RailMap';
import { can3D, prefers3D, setPrefers3D, RAIL_3D_KEY } from '../lib/threeD';
import { replayGlide, runSpan, type Glide } from '../lib/rail3d/trainMath';
import { cumulativeKm, pointAtKm, type LonLat } from '../lib/rail/geo';
import { pickRunDate } from '../lib/rail/estimate';
import { runTimeMs, clockOf } from '../lib/rail/time';
// 2.5D round 6: the route as a flat strip (no 3D), shown on every device.
import { RailRouteStrip } from '../components/rail/RailRouteStrip';

// 3D round R4: the route as a 3D line, no map needed (works offline).

const RailMap = lazy(() => import('../components/rail/RailMap'));
import { useT } from '../lib/rail/i18n';
import { istClock, runDaysLabel, stopClock } from '../lib/rail/format';

export default function RailTrainScreen() {
  const { number = '' } = useParams();
  const navigate = useNavigate();
  const { t, lang } = useT();
  const [data, setData] = useState<{ train: TrainSummary; stops: StopRow[] } | null>(null);
  const [err, setErr] = useState<{ msg: string; missing: boolean } | null>(null);
  const [reload, setReload] = useState(0);
  const [showMap, setShowMap] = useState(false);
  const [route, setRoute] = useState<RailRoute | null | undefined>(undefined);
  const [mapCfg, setMapCfg] = useState<RailMapSettings>({ pmtilesUrl: null, glyphsUrl: null });
  // 3D round R1: the map starts flat; 3D is a choice remembered on this phone.
  const [able3d] = useState(can3D);
  const [map3d, setMap3d] = useState(() => prefers3D(RAIL_3D_KEY, false));
  const toggle3d = () => setMap3d((v) => { setPrefers3D(!v, RAIL_3D_KEY); return !v; });
  const [showRibbon, setShowRibbon] = useState(false);
  // 3D round R3: follow the train, and replay the trip from the timetable
  const [follow, setFollow] = useState(false);
  const [replayMin, setReplayMin] = useState<number | null>(null);
  const [live, setLive] = useState<LiveView | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const sharing = useRailSharing();
  const sharingHere = sharing.journey?.trainNumber === number.toUpperCase();
  const [watch, setWatch] = useState<Watch | null>(null);
  const [followOpen, setFollowOpen] = useState(false);
  const [journeyShareOpen, setJourneyShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  // live-map round 6: add this train to my travel log
  const [logOpen, setLogOpen] = useState(false);
  const [logged, setLogged] = useState<string | null>(null);
  const [reports, setReports] = useState<StationReports[]>([]);
  const [mine, setMine] = useState<MyReport[]>([]);
  const liveRunDate = live?.runDate;
  // round 11: riders' reports for the run on screen, every two minutes while open
  useEffect(() => {
    if (!liveRunDate) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      if (document.visibilityState !== 'visible') { timer = setTimeout(tick, 30_000); return; }
      getReports(number, liveRunDate)
        .then((r) => { if (!alive) return; setReports(r.reports); setMine(r.mine); timer = setTimeout(tick, 120_000); })
        .catch(() => { if (alive) timer = setTimeout(tick, 120_000); });
    };
    tick();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, [number, liveRunDate]);
  const buzzed = useRef(false);

  useEffect(() => {
    let alive = true;
    listWatches()
      .then((ws) => { if (alive) setWatch(ws.find((w) => w.trainNumber === number.toUpperCase()) ?? null); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [number]);
  const [noRun, setNoRun] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  // where it is now: refreshed every minute (every 30 s with riders) while the screen is in front
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      if (document.visibilityState !== 'visible') { timer = setTimeout(tick, 15_000); return; }
      getLive(number)
        .then((v) => { if (!alive) return; setLive(v); setNoRun(v === null); timer = setTimeout(tick, v?.label === 'live_riders' ? 30_000 : 60_000); })
        .catch(async (e: unknown) => {
          if (!alive) return;
          // round 15: no signal (not a "no such train"): estimate on the phone from the saved copy
          if (!(e instanceof RailApiError && e.status === 404)) {
            const saved = await getSavedTrain(number).catch(() => null);
            if (alive && saved) {
              const v = offlineLive(saved.train.number, saved.stops, saved.train.runDays, saved.route, Date.now());
              setLive(v);
              setNoRun(v === null);
            }
          }
          if (alive) timer = setTimeout(tick, 60_000);
        });
    };
    tick();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, [number, reload]);

  const liveMarkers = useMemo<RailMapMarker[]>(
    () => (live && live.lat !== null && live.lon !== null && live.state === 'running'
      ? [{ kind: 'train', lat: live.lat, lon: live.lon, label: t(`lbl_${live.label}`) }]
      : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render; lang covers it
    [live, lang],
  );
  // 3D round R2: what the 3D train needs to glide between live updates
  const liveGlide = useMemo<Glide | null>(() => {
    if (!live || !data || live.state !== 'running' || live.km === null) return null;
    const kmByStop = route && route.stopKm?.length === data.stops.length ? route.stopKm : data.stops.map((s) => s.km);
    const fixMs = Date.parse(live.computedAt) - (live.ageSec ?? 0) * 1000;
    return { fixKm: live.km, fixMs: Number.isFinite(fixMs) ? fixMs : Date.now(), stops: data.stops, kmByStop, runDate: live.runDate, delayMin: live.delayMin, running: true };
  }, [live, data, route]);
  // 3D round R3: the replay run (today's run, or the next one) and the train's place at the slider's minute
  const span = useMemo(() => (data ? runSpan(data.stops) : null), [data]);
  const replayRunDate = live?.runDate ?? (data ? pickRunDate(data.stops, data.train.runDays ?? 127, Date.now()) : null);
  const replay = useMemo<Glide | null>(() => {
    if (replayMin === null || !data || !replayRunDate) return null;
    const kmByStop = route && route.stopKm?.length === data.stops.length ? route.stopKm : data.stops.map((s) => s.km);
    return replayGlide(data.stops, kmByStop, replayRunDate, replayMin, live?.delayMin ?? 0, runTimeMs);
  }, [replayMin, data, route, replayRunDate, live?.delayMin]);
  const glide = replayMin !== null ? replay : liveGlide;
  const replayPoint = useMemo<LonLat | null>(() => {
    if (!replay || !route || route.points.length < 2) return null;
    const line = route.points as LonLat[];
    return pointAtKm(line, cumulativeKm(line), replay.fixKm);
  }, [replay, route]);
  const markers = useMemo<RailMapMarker[]>(
    () => (replayMin !== null ? (replayPoint ? [{ kind: 'train' as const, lon: replayPoint[0], lat: replayPoint[1], label: t('replay') }] : []) : liveMarkers),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render; lang covers it
    [replayMin, replayPoint, liveMarkers, lang],
  );
  // 2.5D round 6: what the route strip needs
  const strip = useMemo(() => {
    if (!data) return null;
    const nextCode = live?.state === 'running' ? live.nextCode : null;
    const nextIdx = nextCode ? data.stops.findIndex((s) => s.code === nextCode) : -1;
    const eta = nextIdx >= 0 ? live?.etas?.[nextIdx] : undefined;
    return {
      trainKm: live?.state === 'running' ? live.km : null,
      nextCode,
      nextTime: eta ? istClock(eta.arrMs ?? eta.depMs) : null,
      lastCode: live ? live.lastCode : null,
    };
  }, [data, live]);
  // round 9: almost at the followed station (while this screen is open)
  const almost = useMemo(() => {
    if (!watch?.destCode || !watch.nearStops || !live || live.state !== 'running' || !data || live.runDate !== watch.runDate) return null;
    const target = data.stops.findIndex((s) => s.code === watch.destCode);
    const last = data.stops.findIndex((s) => s.code === live.lastCode);
    const away = target - last;
    if (target < 0 || last < 0 || away < 0 || (away === 0 && !live.atStation) || away > watch.nearStops) return null;
    return { name: data.stops[target].name, away };
  }, [watch, live, data]);
  useEffect(() => {
    if (almost && !buzzed.current) {
      buzzed.current = true;
      try { navigator.vibrate?.([300, 150, 300]); } catch { /* no vibration here */ }
    }
  }, [almost]);

  const showExpected = !!live && live.state !== 'arrived' && (live.label !== 'timetable_estimate' || live.delayMin !== 0);
  const lastIdx = live ? (data?.stops.findIndex((s) => s.code === live.lastCode) ?? -1) : -1;

  useEffect(() => {
    if (!showMap || route !== undefined) return;
    let live = true;
    Promise.all([getRoute(number), getRailStatusCached().catch(() => null)])
      .then(([r, st]) => { if (!live) return; setRoute(r); if (st) setMapCfg(st.map); void saveRoute(number.toUpperCase(), r).catch(() => undefined); })
      .catch(async () => {
        const saved = await getSavedTrain(number).catch(() => null);
        if (live) setRoute(saved?.route ?? null);
      });
    return () => { live = false; };
  }, [showMap, number, route]);

  useEffect(() => {
    let live = true;
    setErr(null);
    setSavedAt(null);
    getTrain(number)
      .then((d) => { if (!live) return; setData(d); void saveTrain(d).catch(() => undefined); })
      .catch(async (e: unknown) => {
        const missing = e instanceof RailApiError && e.status === 404;
        // round 15: no signal: the copy saved on this phone, marked with when it was saved
        const saved = missing ? null : await getSavedTrain(number).catch(() => null);
        if (!live) return;
        if (saved) { setData({ train: saved.train, stops: saved.stops }); setSavedAt(saved.savedAt); return; }
        setErr({ msg: e instanceof Error ? e.message : t('loadFailed'), missing });
      });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render
  }, [number, reload]);

  const train = data?.train;
  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <RailHeader title={train ? `${train.number} ${train.name}` : number} sub={train ? t('fromTo', { a: train.fromName ?? train.fromCode, b: train.toName ?? train.toCode }) : undefined} />
      <RailSharingBar />
      {err && (
        <div className="px-4 py-10">
          <EmptyState icon={TrainFront} title={err.missing ? t('notFound') : err.msg} actionLabel={err.missing ? undefined : t('retry')} onAction={err.missing ? undefined : () => setReload((n) => n + 1)} />
        </div>
      )}
      {!err && !data && <p className="px-4 py-8 text-center text-white/60 text-sm" role="status">…</p>}
      {data && train && (
        <main className="px-4 pt-3 flex flex-col gap-3" data-rail-train={train.number}>
          {train.demo && <RailDemoNote />}
          {train.oldSince && <RailOldNote oldSince={train.oldSince} />}
          {savedAt !== null && (
            <p role="note" className="rounded-2xl bg-amber-400/10 border border-amber-300/30 px-3 py-2 text-xs text-amber-100">{t('savedCopy', { d: new Date(savedAt).toLocaleDateString(lang) })}</p>
          )}
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white/10 px-3 py-1">{runDaysLabel(t, train.runDays, train.runDaysChecked)}</span>
            <span className="rounded-full bg-white/10 px-3 py-1">{t('stops', { n: data.stops.length })}</span>
            {data.stops[data.stops.length - 1]?.km != null && <span className="rounded-full bg-white/10 px-3 py-1">{t('km', { n: Math.round(data.stops[data.stops.length - 1].km!) })}</span>}
          </div>

          {almost && (
            <div role="alert" className="rounded-2xl bg-amber-400/15 border border-amber-300/40 px-3 py-2 text-sm font-bold text-amber-100 flex items-center gap-2">
              <BellRing className="w-5 h-5" aria-hidden /> {t('almostThere', { a: almost.name, n: almost.away === 1 ? t('oneStop') : t('stopsN', { n: almost.away }) })}
            </div>
          )}
          <RailLiveCard live={live} stops={data.stops} noRun={noRun} />
          <RailTimeWrong trainNumber={train.number} stops={data.stops} />
          {able3d && (
            <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(train.number)}/ride`)} className="w-full min-h-14 rounded-2xl bg-gradient-to-r from-neon-purple/35 to-neon-blue/25 border border-neon-blue/40 hover:border-neon-blue/70 px-4 flex items-center gap-3 text-left">
              <Box className="w-6 h-6 text-neon-blue shrink-0" aria-hidden />
              <span className="flex-1 min-w-0"><span className="block text-sm font-black">{t('rideOpen')}</span><span className="block text-xs text-white/60">{t('rideOpenLine')}</span></span>
            </button>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setFollowOpen(true)} aria-pressed={!!watch} className={`min-h-11 rounded-full px-4 flex items-center gap-2 text-sm font-bold ${watch ? 'bg-neon-blue/20 text-neon-blue border border-neon-blue/40' : 'bg-white/10 hover:bg-white/15'}`}>
              <Bell className="w-4 h-4" aria-hidden /> {watch ? t('following') : t('follow')}
            </button>
            {live && live.state !== 'arrived' && (
              <button type="button" onClick={() => setJourneyShareOpen(true)} className="min-h-11 rounded-full px-4 flex items-center gap-2 text-sm font-bold bg-white/10 hover:bg-white/15">
                <Share2 className="w-4 h-4" aria-hidden /> {t('shareJourney')}
              </button>
            )}
            {live && live.state !== 'arrived' && (
              <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(train.number)}/alarm`)} className="min-h-11 rounded-full px-4 flex items-center gap-2 text-sm font-bold bg-white/10 hover:bg-white/15">
                <AlarmClock className="w-4 h-4" aria-hidden /> {t('waButton')}
              </button>
            )}
            <button type="button" onClick={() => setLogOpen(true)} className="min-h-11 rounded-full px-4 flex items-center gap-2 text-sm font-bold bg-white/10 hover:bg-white/15">
              <Ticket className="w-4 h-4" aria-hidden /> {t('tlLogThis')}
            </button>
            {live && live.state !== 'not_started' && (
              <button type="button" onClick={() => setReportOpen(true)} className="min-h-11 rounded-full px-4 flex items-center gap-2 text-sm font-bold bg-white/10 hover:bg-white/15">
                <Megaphone className="w-4 h-4" aria-hidden /> {t('report')}
              </button>
            )}
          </div>
          {logged && <p role="status" className="text-xs text-emerald-200">{logged} <button type="button" onClick={() => navigate('/rail/log')} className="underline min-h-9">{t('tlTitle')}</button></p>}
          <RailAddTripSheet open={logOpen} onClose={() => setLogOpen(false)} train={train} stops={data.stops} onAdded={(_x, already) => setLogged(already ? t('tlAlready') : t('tlAdded'))} />
          <RailReportSheet
            open={reportOpen}
            onClose={() => setReportOpen(false)}
            trainNumber={train.number}
            runDate={liveRunDate}
            stops={data.stops}
            stationCode={live?.atStation ? live.lastCode : live?.nextCode ?? (sharingHere ? sharing.journey?.fromCode : null)}
            mine={mine}
            onSent={(r, sent) => { setReports(r); setMine((m) => [...m.filter((x) => !(x.stationCode === sent.stationCode && x.kind === sent.kind)), sent]); }}
          />
          <RailJourneyShareSheet
            route={route ?? null}
            trainKm={live?.state === 'running' ? live.km : null}
            open={journeyShareOpen}
            onClose={() => setJourneyShareOpen(false)}
            trainNumber={train.number}
            trainName={train.name}
            runDate={sharingHere ? sharing.journey?.runDate : watch?.runDate ?? live?.runDate}
            stops={data.stops}
            fromCode={sharingHere ? sharing.journey?.fromCode : watch?.boardCode}
            toCode={sharingHere ? sharing.journey?.toCode : watch?.destCode}
          />
          <RailFollowSheet open={followOpen} onClose={() => setFollowOpen(false)} trainNumber={train.number} runDate={live?.runDate} stops={data.stops} watch={watch} onChange={setWatch} />
          {!sharingHere && live && live.state !== 'arrived' && (
            <button type="button" onClick={() => setShareOpen(true)} className="min-h-12 rounded-2xl bg-emerald-400/15 border border-emerald-300/30 text-emerald-100 font-black flex items-center justify-center gap-2">
              <Radio className="w-5 h-5" aria-hidden /> {t('onTrain')}
            </button>
          )}
          <RailShareSheet open={shareOpen} onClose={() => setShareOpen(false)} trainNumber={train.number} stops={data.stops} runDate={live?.runDate} onStarted={() => setReload((n) => n + 1)} />

          <button type="button" onClick={() => setShowMap((v) => !v)} aria-expanded={showMap} className="self-start min-h-11 rounded-full bg-white/10 hover:bg-white/15 px-4 flex items-center gap-2 text-sm font-bold">
            <MapIcon className="w-4 h-4 text-neon-blue" aria-hidden /> {showMap ? t('hideMap') : t('showMap')}
          </button>
          {showMap && (
            <section aria-label={t('map')} className="flex flex-col gap-2">
              {route === undefined ? (
                <div className="h-64 rounded-3xl bg-white/5 animate-pulse" role="status" aria-label={t('map')} />
              ) : (
                <Suspense fallback={<div className="h-64 rounded-3xl bg-white/5 animate-pulse" role="status" aria-label={t('map')} />}>
                  <RailMap
                    points={route?.points ?? []}
                    stops={data.stops}
                    markers={markers}
                    pmtilesUrl={mapCfg.pmtilesUrl}
                    glyphsUrl={mapCfg.glyphsUrl}
                    label={t('mapLabel', { n: train.number })}
                    className="h-72"
                    mode3d={able3d && map3d}
                    nextCode={live?.state === 'running' ? live.nextCode : null}
                    glide={glide}
                    terrain={mapCfg.terrain ?? null}
                    follow={follow && replayMin === null}
                    onFollowEnd={() => setFollow(false)}
                  />
                </Suspense>
              )}
              {route !== undefined && (able3d || (liveGlide && replayMin === null)) && (
                <div className="flex items-center gap-2 flex-wrap">
                  {able3d && (
                    <button type="button" onClick={toggle3d} aria-pressed={map3d} className="min-h-11 rounded-full bg-white/10 hover:bg-white/15 px-4 text-sm font-bold">
                      {map3d ? t('mapFlat') : t('map3d')}
                    </button>
                  )}
                  {/* 2.5D round 7: following works on the flat map too */}
                  {liveGlide && replayMin === null && (
                    <button type="button" onClick={() => setFollow((v) => !v)} aria-pressed={follow} className="min-h-11 rounded-full bg-neon-blue/15 hover:bg-neon-blue/25 px-4 text-sm font-bold">
                      {follow ? t('followStop') : t('followCam')}
                    </button>
                  )}
                  {able3d && map3d && !follow && <p className="text-xs text-white/60 flex-1">{t('map3dHint')}</p>}
                </div>
              )}
              {route !== undefined && span && replayRunDate && (
                <div className="flex flex-col gap-1.5">
                  {replayMin === null ? (
                    <button type="button" onClick={() => { setFollow(false); setReplayMin(span.from); }} className="self-start min-h-11 rounded-full bg-white/10 hover:bg-white/15 px-4 text-sm font-bold">
                      {t('replay')}
                    </button>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => setReplayMin(null)} className="min-h-11 rounded-full bg-emerald-400/15 hover:bg-emerald-400/25 px-4 text-sm font-bold">{t('replayLive')}</button>
                        <p className="text-xs font-bold text-white/80" aria-live="polite">
                          {t('replayAt', { t: istClock(runTimeMs(replayRunDate, replayMin) + (live?.delayMin ?? 0) * 60_000) ?? '', d: t('dayN', { n: clockOf(replayMin).day }) })}
                        </p>
                      </div>
                      <input
                        type="range"
                        min={span.from}
                        max={span.to}
                        step={1}
                        value={replayMin}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReplayMin(Number(e.target.value))}
                        aria-label={t('replaySlider')}
                        className="w-full min-h-11 accent-[#00F0FF]"
                      />
                      <p className="text-xs text-white/60">{t('replayHint')}</p>
                    </>
                  )}
                </div>
              )}
              {route === null && <p className="text-xs text-white/60">{t('noRoute')}</p>}
              {route?.kind === 'mixed' && <p className="text-xs text-white/60">{t('routeMixed')}</p>}
              {route?.kind === 'straight' && <p className="text-xs text-white/60">{t('routeStraight')}</p>}
            </section>
          )}

          {strip && (
            <section aria-label={t('stripShow')} className="flex flex-col gap-2">
              <button type="button" onClick={() => setShowRibbon((v) => !v)} aria-expanded={showRibbon} className="self-start min-h-11 rounded-full bg-white/10 hover:bg-white/15 px-4 text-sm font-bold">
                {showRibbon ? t('stripHide') : t('stripShow')}
              </button>
              {showRibbon && (
                <>
                  <RailRouteStrip
                    trainNumber={train.number}
                    stops={data.stops}
                    trainKm={strip.trainKm}
                    nextCode={strip.nextCode}
                    nextTime={strip.nextTime}
                    lastCode={strip.lastCode}
                    label={t('stripLabel', { n: train.number, a: data.stops[0]?.name ?? '', b: data.stops[data.stops.length - 1]?.name ?? '' })}
                  />
                  <p className="text-xs text-white/60">{t('stripHint')}</p>
                </>
              )}
            </section>
          )}

          <RailTrainStats number={train.number} />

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
                    <button type="button" onClick={() => navigate(`/rail/station/${encodeURIComponent(s.code)}`)} aria-label={`${s.name}, ${t('openStation')}`} aria-current={live?.state === 'running' && live.atStation && i === lastIdx ? 'location' : undefined} className={`w-full px-4 py-2.5 flex items-start gap-3 text-left hover:bg-white/5 border-t border-white/5 ${live?.state === 'running' && live.atStation && i === lastIdx ? 'bg-neon-blue/10' : ''}`}>
                      <span className="flex flex-col items-center pt-1" aria-hidden>
                        <span className={`w-2.5 h-2.5 rounded-full ${i === 0 || i === data.stops.length - 1 ? 'bg-neon-blue' : 'bg-white/40'}`} />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold truncate">{s.name} <span className="font-mono text-xs text-white/50">{s.code}</span></span>
                        <span className="block text-xs text-white/60">
                          {i === 0 ? t('starts') : i === data.stops.length - 1 ? t('ends') : halt !== null && halt > 0 ? t('halt', { n: halt }) : ''}
                          {s.km !== null ? ` · ${t('km', { n: Math.round(s.km) })}` : ''}
                        </span>
                        {(() => {
                          const rp = reports.find((x) => x.code === s.code);
                          if (!rp) return null;
                          return (
                            <span className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                              {rp.platform && <span className="rounded-full bg-neon-blue/15 text-neon-blue px-2 py-0.5 font-bold">{rp.platform.total === 1 ? t('pfOne', { p: rp.platform.value }) : t('pfMany', { p: rp.platform.value, a: rp.platform.agree, b: rp.platform.total })}</span>}
                              {rp.arrivedMs !== null && <span className="rounded-full bg-emerald-400/10 text-emerald-200 px-2 py-0.5">{t('ridersArrived', { t: istClock(rp.arrivedMs) ?? '' })}</span>}
                              {rp.departedMs !== null && <span className="rounded-full bg-emerald-400/10 text-emerald-200 px-2 py-0.5">{t('ridersLeft', { t: istClock(rp.departedMs) ?? '' })}</span>}
                              {rp.crowd && <span className="rounded-full bg-white/10 text-white/80 px-2 py-0.5 inline-flex items-center gap-1"><Users className="w-3 h-3" aria-hidden />{t(`crowd_${rp.crowd.value}`)}</span>}
                            </span>
                          );
                        })()}
                      </span>
                      <span className="text-right text-sm tabular-nums">
                        {a && <span className="block"><span className="sr-only">{t('arr')} </span>{a.hhmm}</span>}
                        {d && <span className={`block ${a ? 'text-white/50 text-xs' : ''}`}><span className="sr-only">{t('dep')} </span>{d.hhmm}</span>}
                        {showExpected && live && i > lastIdx - (live.atStation ? 1 : 0) && (
                          <span className={`block text-xs font-bold ${live.delayMin >= 3 ? 'text-amber-200' : 'text-emerald-200'}`}>
                            <span className="sr-only">{t('expected')} </span>{istClock(live.etas[i]?.arrMs ?? live.etas[i]?.depMs ?? null)}
                          </span>
                        )}
                      </span>
                    </button>
                    {live && live.state === 'running' && i === lastIdx && !live.atStation && (
                      <div className="px-4 py-1.5 flex items-center gap-2 text-xs font-bold text-neon-blue bg-neon-blue/5" role="note">
                        <TrainFront className="w-4 h-4" aria-hidden /> {t('trainHere')}
                      </div>
                    )}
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
