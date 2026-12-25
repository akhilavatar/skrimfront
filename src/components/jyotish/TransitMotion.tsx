/**
 * 3D round J5 — "Planets moving over your chart": the moving transits view
 * on the Transits tab, with a date slider, play/pause, a range choice (1
 * month, 6 months, 1 year from today) and the day's events (sign changes,
 * a planet meeting a birth planet). Shown only on phones that can run 3D;
 * the existing lists below it stay as they are.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Scene3D, can3D } from './Scene3D';
import { getTransitPath, GRAHA_SHORT, RASHI_NAMES, formatDay, type GrahaId, type TransitPathReport } from '../../lib/jyotishApi';
import { sampleDate, transitEvents, type GrahaKey, type TransitEvent } from '../../lib/jyotish3d/transitMath';
import type { TransitData } from '../../lib/jyotish3d/transit';
import { reducedMotion } from '../../lib/threeD';

const loadTransit = () => import('../../lib/jyotish3d/transit');
const RANGES = { month: 31, half: 183, year: 365 } as const;
type Range = keyof typeof RANGES;
const NAMES: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const todayIst = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

type Words = (key: string, english: string) => string;

export function TransitMotion({ id, ui }: { id: string; ui: Words }) {
  const [able] = useState(can3D);
  const [range, setRange] = useState<Range>('half');
  const [rep, setRep] = useState<TransitPathReport | null>(null);
  const [failed, setFailed] = useState(false);
  const [day, setDay] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!able) return;
    let live = true;
    setRep(null);
    setFailed(false);
    setDay(0);
    setPlaying(false);
    getTransitPath(id, todayIst(), RANGES[range], 1)
      .then((r) => { if (live) setRep(r); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [id, range, able]);

  const count = rep?.path.count ?? 1;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setDay((d) => {
        if (d >= count - 1) { setPlaying(false); return d; }
        return d + 1;
      });
    }, 120);
    return () => clearInterval(timer);
  }, [playing, count]);

  const events = useMemo<TransitEvent[]>(() => {
    if (!rep) return [];
    const lons = Object.fromEntries(Object.entries(rep.path.grahas).map(([k, v]) => [k, v.lon])) as Partial<Record<GrahaKey, number[]>>;
    return transitEvents(lons, rep.natal as Partial<Record<GrahaKey, number>>);
  }, [rep]);
  const marks = useMemo(() => events.filter((e) => e.graha !== 'moon').slice(0, 80), [events]);

  const sceneData = useMemo<TransitData | null>(() => {
    if (!rep) return null;
    const ids = Object.keys(rep.path.grahas) as GrahaId[];
    return {
      key: `${id}:${rep.path.from}:${rep.path.count}`,
      refLon: rep.lagna ?? (rep.moonRashi - 1) * 30,
      lagnaLon: rep.lagna,
      rashiNames: RASHI_NAMES,
      lagnaWord: ui('ui.3d.lagna', 'Lagna'),
      natal: ids.map((g) => ({ id: g, short: GRAHA_SHORT[g], lon: rep.natal[g] })),
      lons: Object.fromEntries(ids.map((g) => [g, rep.path.grahas[g].lon])),
      retro: Object.fromEntries(ids.map((g) => [g, rep.path.grahas[g].retro])),
      shorts: Object.fromEntries(ids.map((g) => [g, GRAHA_SHORT[g]])),
      day,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ui is a new function each render
  }, [rep, day, id]);

  if (!able || failed) return null;

  const dateIso = rep ? sampleDate(rep.path.from, rep.path.stepDays, day) : todayIst();
  const todays = events.filter((e) => e.day === day);
  const say = (e: TransitEvent) => e.kind === 'enters'
    ? ui('ui.3d.enters', '{p} enters {r}').replace('{p}', NAMES[e.graha]).replace('{r}', RASHI_NAMES[(e.rashi ?? 1) - 1])
    : ui('ui.3d.meets', '{p} meets your birth {q}').replace('{p}', NAMES[e.graha]).replace('{q}', NAMES[e.natal ?? 'sun']);
  const chip = (on: boolean) => `min-h-9 px-3 rounded-full text-xs font-bold ${on ? 'bg-white/15' : 'bg-white/5 text-white/60'}`;

  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label={ui('ui.3d.transit_title', 'Planets moving over your chart')}>
      <h2 className="text-sm font-bold">{ui('ui.3d.transit_title', 'Planets moving over your chart')}</h2>
      <div className="flex gap-1" role="group" aria-label={ui('ui.3d.slider', 'Date')}>
        {(['month', 'half', 'year'] as const).map((r) => (
          <button key={r} type="button" onClick={() => setRange(r)} aria-pressed={range === r} className={chip(range === r)}>
            {r === 'month' ? ui('ui.3d.range_month', '1 month') : r === 'half' ? ui('ui.3d.range_6m', '6 months') : ui('ui.3d.range_year', '1 year')}
          </button>
        ))}
      </div>
      {!sceneData ? (
        <div className="h-72 rounded-2xl bg-white/5 animate-pulse" role="status" aria-label={ui('ui.3d.loading', 'Loading 3D…')} />
      ) : (
        <Scene3D
          load={loadTransit}
          data={sceneData}
          height={340}
          t={ui}
          label={`${ui('ui.3d.transit_label', 'Transits over the birth chart')}, ${formatDay(dateIso)}`}
          fallback={null}
        />
      )}
      {rep && (
        <>
          <div className="flex items-center gap-2">
            {!reducedMotion() && (
              <button type="button" onClick={() => { if (day >= count - 1) setDay(0); setPlaying((p) => !p); }} aria-pressed={playing} className="min-h-11 px-4 rounded-full bg-neon-purple/25 text-sm font-bold">
                {playing ? ui('ui.3d.pause', 'Pause') : ui('ui.3d.play', 'Play')}
              </button>
            )}
            <span className="text-sm font-bold tabular-nums">{formatDay(dateIso)}</span>
          </div>
          <div className="relative">
            <input
              type="range"
              min={0}
              max={count - 1}
              value={day}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setPlaying(false); setDay(Number(e.target.value)); }}
              aria-label={ui('ui.3d.slider', 'Date')}
              aria-valuetext={formatDay(dateIso)}
              className="w-full min-h-11 accent-[#B026FF]"
            />
            <div className="relative h-2 -mt-2" aria-hidden>
              {marks.map((m, i) => (
                <span key={i} className={`absolute top-0 w-0.5 h-2 ${m.kind === 'meets' ? 'bg-amber-300' : 'bg-sky-300'}`} style={{ left: `${(m.day / Math.max(1, count - 1)) * 100}%` }} />
              ))}
            </div>
          </div>
          <div className="text-xs text-white/75" aria-live="polite">
            <p className="font-bold text-white/60">{ui('ui.3d.events', 'On this day')}</p>
            {todays.length ? todays.map((e, i) => <p key={i}>{say(e)}</p>) : <p className="text-white/50">{ui('ui.3d.no_events', 'No sign changes or meetings on this day.')}</p>}
          </div>
          <p className="text-[11px] text-white/50">{ui('ui.3d.transit_hint', 'Bright planets move with the slider; faint ones show birth places. Marks show sign changes and meetings.')}</p>
        </>
      )}
    </section>
  );
}
