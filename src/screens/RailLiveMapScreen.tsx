/**
 * Skrim Rail live-map round 2 — "All trains": every running train moving on
 * one map, with filters, a card for the one you tap, and the same trains as a
 * list (for a screen reader, or a phone that can't draw the map).
 */
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { List, Map as MapIcon, TrainFront, X } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { RailDemoBadge } from '../components/rail/RailDemoBadge';
import { RailHeader } from '../components/rail/RailHeader';
import { getLiveMap, getNetwork, getRailStatusCached, getRoute, type LiveMap, type NetworkLines, type RailMapSettings } from '../lib/railApi';
import { filterTrains, KIND_COLOURS, kindOf, NO_FILTER, runKey, type MapFilter } from '../lib/rail/liveMap';
import { useT } from '../lib/rail/i18n';
import { delayText, istClock } from '../lib/rail/format';

const RailLiveMap = lazy(() => import('../components/rail/RailLiveMap'));
const REFRESH_MS = 20_000;

export default function RailLiveMapScreen() {
  const navigate = useNavigate();
  const { t } = useT();
  const [data, setData] = useState<{ map: LiveMap; at: number } | null>(null);
  const [network, setNetwork] = useState<NetworkLines | null>(null);
  const [base, setBase] = useState<RailMapSettings | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [filter, setFilter] = useState<MapFilter>(NO_FILTER);
  const [selected, setSelected] = useState<string | null>(null);
  const [line, setLine] = useState<Array<[number, number]> | null>(null);
  const [asList, setAsList] = useState(false);
  const [noMap, setNoMap] = useState(false);

  useEffect(() => {
    let alive = true;
    getRailStatusCached().then((s) => { if (alive) setBase(s?.map ?? { pmtilesUrl: null, glyphsUrl: null }); }).catch(() => { if (alive) setBase({ pmtilesUrl: null, glyphsUrl: null }); });
    getNetwork().then((n) => { if (alive) setNetwork(n); }).catch(() => undefined);
    return () => { alive = false; };
  }, [reload]);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      if (document.visibilityState !== 'visible') { timer = setTimeout(tick, 3000); return; }
      getLiveMap()
        .then((m) => { if (alive) { setData({ map: m, at: Date.now() }); setErr(null); } })
        .catch((e: Error) => { if (alive) setErr(e.message || t('loadFailed')); })
        .finally(() => { if (alive) timer = setTimeout(tick, REFRESH_MS); });
    };
    tick();
    return () => { alive = false; if (timer) clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render
  }, [reload]);

  const all = data?.map.trains ?? [];
  const shown = useMemo(() => filterTrains(all, filter), [all, filter]);
  const kinds = useMemo(() => Object.keys(KIND_COLOURS).filter((k) => all.some((x) => kindOf(x) === k)), [all]);
  const chosen = all.find((x) => runKey(x) === selected) ?? null;
  // With no riders on board and no earlier delay, nobody has said whether it's late.
  const unknownDelay = chosen?.label === 'timetable_estimate' && chosen.delayMin === 0;
  const number = selected?.split('|')[0] ?? null;

  useEffect(() => {
    setLine(null);
    if (!number) return;
    let alive = true;
    getRoute(number).then((r) => { if (alive) setLine(r?.points ?? null); }).catch(() => undefined);
    return () => { alive = false; };
  }, [number]);

  const chip = (on: boolean) => `shrink-0 min-h-10 rounded-full px-3 text-xs font-bold border flex items-center gap-1.5 ${on ? 'bg-white text-black border-white' : 'bg-black/60 text-white/80 border-white/15 hover:bg-white/10'}`;
  const toggleKind = (k: string) => setFilter((f) => ({ ...f, kinds: f.kinds.includes(k) ? f.kinds.filter((x) => x !== k) : [...f.kinds, k] }));
  const list = asList || noMap;

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white">
      <RailHeader
        title={t('lmTitle')}
        sub={data ? (shown.length === all.length ? t('lmCount', { n: data.map.total }) : t('lmCountOf', { n: shown.length, m: all.length })) : undefined}
        right={!noMap && (
          <button type="button" onClick={() => setAsList((v) => !v)} aria-pressed={asList} aria-label={asList ? t('lmShowMap') : t('lmShowList')} className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            {asList ? <MapIcon className="w-5 h-5 text-white/70" /> : <List className="w-5 h-5 text-white/70" />}
          </button>
        )}
      />
      <div className="flex gap-2 overflow-x-auto no-scrollbar px-3 py-2 border-b border-white/5" role="group" aria-label={t('lmFilters')}>
        {kinds.map((k) => (
          <button key={k} type="button" aria-pressed={filter.kinds.includes(k)} onClick={() => toggleKind(k)} className={chip(filter.kinds.includes(k))}>
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: KIND_COLOURS[k] }} aria-hidden />{t(`kind_${k}`)}
          </button>
        ))}
        <button type="button" aria-pressed={filter.lateOnly} onClick={() => setFilter((f) => ({ ...f, lateOnly: !f.lateOnly }))} className={chip(filter.lateOnly)}>{t('lmLate')}</button>
        <button type="button" aria-pressed={filter.liveOnly} onClick={() => setFilter((f) => ({ ...f, liveOnly: !f.liveOnly }))} className={chip(filter.liveOnly)}>{t('lmLive')}</button>
      </div>

      <div className="relative flex-1 min-h-0">
        {!list && base && (
          <Suspense fallback={<div className="absolute inset-0 animate-pulse bg-white/5" role="status" aria-label={t('map')} />}>
            <RailLiveMap trains={shown} receivedAt={data?.at ?? Date.now()} moveSec={data?.map.moveSec ?? 60} network={network} base={base} selected={selected} line={line} label={t('lmTitle')} onSelect={setSelected} onFail={() => setNoMap(true)} />
          </Suspense>
        )}
        {list && (
          <div className="absolute inset-0 overflow-y-auto px-4 pt-3 pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
            {noMap && <p className="mb-3 text-xs text-white/60">{t('lmNoMap')}</p>}
            <ul className="flex flex-col gap-2">
              {shown.map((x) => (
                <li key={runKey(x)}>
                  <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(x.number)}`)} className="w-full min-h-14 rounded-2xl bg-white/5 hover:bg-white/10 px-3 py-2 flex items-center gap-3 text-left">
                    <TrainFront className="w-5 h-5 shrink-0" style={{ color: KIND_COLOURS[kindOf(x)] }} aria-hidden />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-bold truncate"><span className="font-mono text-white/70 mr-1.5">{x.number}</span>{x.name}</span>
                      <span className="block text-xs text-white/60 truncate">{x.nextName ? t('lmNext', { a: x.nextName, t: istClock(x.nextAtMs) ?? '' }) : t('fromTo', { a: x.fromName, b: x.toName })}</span>
                    </span>
                    {x.demo && <RailDemoBadge />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {err && !data && (
          <div className="absolute inset-0 flex items-center justify-center bg-skrim-bg px-4"><EmptyState icon={TrainFront} title={err} actionLabel={t('retry')} onAction={() => setReload((n) => n + 1)} /></div>
        )}
        {err && data && <p role="status" className="absolute top-2 left-2 rounded-full bg-amber-300 px-3 py-1 text-[11px] font-bold text-black">{t('lmStale', { t: istClock(data.at) ?? '' })}</p>}
        {data && all.length > 0 && shown.length === 0 && <p role="status" className="absolute top-3 inset-x-0 mx-auto w-fit rounded-full bg-black/80 border border-white/15 px-4 py-2 text-xs">{t('lmNoneMatch')}</p>}
        {data && all.length === 0 && <p role="status" className="absolute top-3 inset-x-0 mx-auto w-fit rounded-full bg-black/80 border border-white/15 px-4 py-2 text-xs">{t('lmNone')}</p>}
        {data && !list && all.length < data.map.total && <p className="absolute top-2 left-2 rounded-full bg-black/80 px-3 py-1 text-[11px] text-white/70">{t('lmSome', { n: all.length })}</p>}

        {chosen && !list && (
          <section aria-label={chosen.name} className="absolute inset-x-3 bottom-[calc(var(--bottom-nav-h,0px)+0.75rem)] mx-auto max-w-md rounded-3xl bg-neutral-950/95 border border-white/15 p-4 shadow-2xl">
            <div className="flex items-start gap-2">
              <div className="flex-1 min-w-0">
                <p className="flex items-center gap-2 text-xs text-white/60"><span className="w-2.5 h-2.5 rounded-full" style={{ background: KIND_COLOURS[kindOf(chosen)] }} aria-hidden /><span className="font-mono">{chosen.number}</span> · {t(`kind_${kindOf(chosen)}`)} {chosen.demo && <RailDemoBadge />}</p>
                <h2 className="text-base font-black truncate">{chosen.name}</h2>
                <p className="text-xs text-white/60 truncate">{t('fromTo', { a: chosen.fromName, b: chosen.toName })}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label={t('close')} className="min-h-11 min-w-11 -mr-2 -mt-2 rounded-full flex items-center justify-center hover:bg-white/10"><X className="w-5 h-5" /></button>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-white/5 px-2 py-2"><dt className="text-[10px] text-white/50">{t('lmSpeed')}</dt><dd className="text-sm font-bold tabular-nums">{chosen.atStation ? t('lmStopped') : t('kmph', { n: chosen.kmph })}</dd></div>
              <div className="rounded-2xl bg-white/5 px-2 py-2 min-w-0"><dt className="text-[10px] text-white/50 truncate">{chosen.nextName ?? t('ends')}</dt><dd className="text-sm font-bold tabular-nums">{istClock(chosen.nextAtMs) ?? '–'}</dd></div>
              <div className="rounded-2xl bg-white/5 px-2 py-2"><dt className="text-[10px] text-white/50">{t('lmDelay')}</dt><dd className={`text-sm font-bold ${unknownDelay ? 'text-white/60' : chosen.delayMin >= 3 ? 'text-amber-200' : 'text-emerald-200'}`}>{unknownDelay ? t('lmNotKnown') : delayText(t, chosen.delayMin)}</dd></div>
            </dl>
            <p className="mt-2 text-[11px] text-white/50">{t(`lbl_${chosen.label}`)}</p>
            <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(chosen.number)}`)} className="mt-3 w-full min-h-11 rounded-2xl bg-neon-blue text-black text-sm font-black">{t('lmOpen')}</button>
          </section>
        )}
      </div>
    </div>
  );
}
