/**
 * 3D round J5 — "Planets moving over your chart": the moving transits view
 * on the Transits tab, with a date slider, play/pause, a range choice (1
 * month, 6 months, 1 year from today) and the day's events (sign changes,
 * a planet meeting a birth planet). The existing lists below it stay.
 *
 * 2.5D round 3: drawn flat with depth (SVG wheel) instead of 3D, so it shows
 * on every phone and laptop. Today's planets slide round the wheel over the
 * faint birth planets; retrograde planets leave a short trail so the loop
 * shows. Play is hidden when the device asks for less motion.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { getTransitPath, GRAHA_SHORT, RASHI_NAMES, formatDay, type GrahaId, type TransitPathReport } from '../../lib/jyotishApi';
import { sampleDate, transitEvents, type GrahaKey, type TransitEvent } from '../../lib/jyotish3d/transitMath';
import { reducedMotion } from '../../lib/threeD';
import { SvgZodiacWheel, type WheelPlanet } from '../depth';
import { GRAHA_COLOURS } from '../../lib/jyotish3d/wheelMath';

/** How many days of trail a retrograde planet leaves behind it. */
const TRAIL_DAYS = 14;
const RANGES = { month: 31, half: 183, year: 365 } as const;
type Range = keyof typeof RANGES;
const NAMES: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const todayIst = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

type Words = (key: string, english: string) => string;

export function TransitMotion({ id, ui }: { id: string; ui: Words }) {
  const [range, setRange] = useState<Range>('half');
  const [rep, setRep] = useState<TransitPathReport | null>(null);
  const [failed, setFailed] = useState(false);
  const [day, setDay] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let live = true;
    setRep(null);
    setFailed(false);
    setDay(0);
    setPlaying(false);
    getTransitPath(id, todayIst(), RANGES[range], 1)
      .then((r) => { if (live) setRep(r); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [id, range]);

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

  const wheel = useMemo<{ refLon: number; planets: WheelPlanet[]; trails: Record<string, number[]> } | null>(() => {
    if (!rep) return null;
    const ids = Object.keys(rep.path.grahas) as GrahaId[];
    const planets: WheelPlanet[] = [
      // Faint birth planets, in their planet's colour.
      ...ids.map((g) => ({ id: `natal_${g}`, short: GRAHA_SHORT[g], lon: rep.natal[g], faint: true, colour: GRAHA_COLOURS[g] })),
      ...ids.map((g) => {
        const p = rep.path.grahas[g];
        return { id: g, short: GRAHA_SHORT[g], lon: p.lon[Math.min(day, p.lon.length - 1)], retro: !!p.retro[Math.min(day, p.retro.length - 1)] && g !== 'rahu' && g !== 'ketu' };
      }),
    ];
    const trails: Record<string, number[]> = {};
    for (const g of ids) {
      if (g === 'moon' || g === 'rahu' || g === 'ketu') continue;
      const p = rep.path.grahas[g];
      const from = Math.max(0, day - TRAIL_DAYS);
      const back = p.retro.slice(from, day + 1);
      if (back.some((r) => r)) trails[g] = p.lon.slice(from, day + 1);
    }
    return { refLon: rep.lagna ?? (rep.moonRashi - 1) * 30, planets, trails };
  }, [rep, day]);

  if (failed) return null;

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
      {!wheel ? (
        <div className="h-72 rounded-2xl bg-white/5 animate-pulse" role="status" aria-label={ui('ui.3d.transit_label', 'Transits over the birth chart')} />
      ) : (
        <SvgZodiacWheel
          refLon={wheel.refLon}
          lagnaLon={rep?.lagna ?? null}
          lagnaWord={ui('ui.3d.lagna', 'Lagna')}
          rashiNames={RASHI_NAMES}
          planets={wheel.planets}
          trails={wheel.trails}
          resetLabel={ui('ui.3d.reset', 'Reset view')}
          label={`${ui('ui.3d.transit_label', 'Transits over the birth chart')}, ${formatDay(dateIso)}: ${wheel.planets.filter((p) => !p.faint).map((p) => `${NAMES[p.id] ?? p.id} ${RASHI_NAMES[Math.floor((((p.lon % 360) + 360) % 360) / 30)]}${p.retro ? ' ℞' : ''}`).join(', ')}`}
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
