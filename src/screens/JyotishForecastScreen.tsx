/**
 * Jyotish Mitra round 15 — the 100-year forecast and Lal Kitab.
 *
 * 100 years: one row per year of life, grouped by decade, with the running
 * Dasha, Jupiter and Saturn from the Moon, Sade Sati or Dhaiya, and a lean.
 * Tap a year for the astrologer's words on each piece.
 * Lal Kitab: each planet's fixed house, Pakka Ghar, sleeping planets and
 * houses, with the reading and the upay (simple traditional remedy).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { TONE_LABEL } from '../components/jyotish/ExplainSheet';
import { formatMonthYear, getForecast100, getLalKitab, getTexts, type ExplainText, type ForecastYear, type LalKitabReport, type TimeAccuracy } from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { ProfileSwitcher } from '../components/jyotish/ProfileSwitcher';

const GRAHA_LABEL: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const LEAN_DOT: Record<string, string> = { supportive: 'bg-emerald-400', mixed: 'bg-amber-300', challenging: 'bg-rose-400' };

export default function JyotishForecastScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [tab, setTab] = useState<'years' | 'lalkitab'>('years');
  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10"><ChevronLeft className="w-5 h-5" /></button>
          <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.forecast', '100 years and Lal Kitab')}</h1>
        </div>
        <div className="flex gap-2" role="tablist">
          {([['years', '100-year forecast'], ['lalkitab', 'Lal Kitab']] as const).map(([t, label]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`flex-1 min-h-10 rounded-full text-xs font-bold ${tab === t ? 'bg-neon-purple/30 text-white' : 'bg-white/5 text-white/60'}`}>{label}</button>
          ))}
        </div>
        <ProfileSwitcher />
      </header>
      <div className="p-4 flex flex-col gap-3">
        {tab === 'years' ? <Years id={id} /> : <LalKitab id={id} />}
      </div>
    </div>
  );
}

function Years({ id }: { id: string }) {
  const [data, setData] = useState<{ timeAccuracy: TimeAccuracy; years: ForecastYear[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [decade, setDecade] = useState<number | null>(null);

  useEffect(() => {
    getForecast100(id)
      .then((d) => {
        setData(d);
        const now = Date.now();
        const cur = d.years.find((y) => Date.parse(y.from) <= now && Date.parse(y.to) > now);
        setDecade(cur ? Math.floor(cur.age / 10) : 0);
        setOpen(cur ? cur.age : null);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const year = useMemo(() => data?.years.find((y) => y.age === open) ?? null, [data, open]);
  useEffect(() => {
    if (year) getTexts(['forecast.intro', ...year.keys]).then(setTexts).catch(() => { /* show without */ });
  }, [year]);

  if (error) return <EmptyState title="Couldn't make the forecast" line={error} />;
  if (!data || decade === null) return <p className="text-sm text-white/50">Working out 100 years…</p>;
  const rows = data.years.filter((y) => Math.floor(y.age / 10) === decade);
  return (
    <>
      {data.timeAccuracy !== 'exact' && <p className="text-xs text-amber-200/80">The birth time isn't exact, so Dasha years can shift a little.</p>}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar" aria-label="Decade">
        {Array.from({ length: 10 }, (_, d) => (
          <button key={d} type="button" aria-pressed={decade === d} onClick={() => setDecade(d)} className={`shrink-0 min-h-9 px-3 rounded-full text-xs font-bold ${decade === d ? 'bg-white/15' : 'bg-white/5 text-white/55'}`}>Age {d * 10}–{d * 10 + 9}</button>
        ))}
      </div>
      {rows.map((y) => (
        <div key={y.age} className="rounded-2xl bg-white/[0.04] border border-white/10">
          <button type="button" aria-expanded={open === y.age} onClick={() => setOpen(open === y.age ? null : y.age)} className="w-full min-h-11 p-3 text-left flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${LEAN_DOT[y.lean]}`} aria-label={TONE_LABEL[y.lean].label} />
            <span className="flex-1">
              <span className="block text-sm font-bold">Age {y.age} · {formatMonthYear(y.from)}</span>
              <span className="block text-[11px] text-white/55">
                {GRAHA_LABEL[y.mahadasha]} Mahadasha · Jupiter {ord(y.jupiterHouse)}, Saturn {ord(y.saturnHouse)} from Moon{y.sadeSati ? ' · Sade Sati' : ''}{y.dhaiya ? ' · Dhaiya' : ''}
              </span>
            </span>
            <ChevronDown className={`w-4 h-4 text-white/50 transition-transform ${open === y.age ? 'rotate-180' : ''}`} aria-hidden />
          </button>
          {open === y.age && (
            <div className="px-3 pb-3 flex flex-col gap-2">
              <p className="text-xs text-white/60">Antardashas this year: {y.antardashas.map((a) => GRAHA_LABEL[a]).join(', ')}</p>
              {y.keys.filter((k) => texts[k]).map((k) => (
                <div key={k}>
                  <p className="text-xs font-bold text-white/80">{texts[k].title}</p>
                  <p className="text-sm text-white/70">{texts[k].simple}</p>
                </div>
              ))}
              {y.keys.every((k) => !texts[k]) && <p className="text-xs text-white/45">There's no explanation for these parts yet.</p>}
            </div>
          )}
        </div>
      ))}
      <p className="text-[11px] text-white/40">A long forecast shows broad seasons of life, not fixed events.</p>
    </>
  );
}

function LalKitab({ id }: { id: string }) {
  const [data, setData] = useState<LalKitabReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  useEffect(() => {
    getLalKitab(id)
      .then(async (d) => {
        setData(d.lalKitab);
        const keys = ['lalkitab.intro', 'lalkitab.pakka_ghar', 'lalkitab.sleeping_planet', 'lalkitab.sleeping_house', ...d.lalKitab.planets.flatMap((p) => p.keys)];
        setTexts(await getTexts(keys).catch(() => ({})));
      })
      .catch((e) => setError(e.message));
  }, [id]);
  if (error) return <EmptyState title="Lal Kitab isn't available" line={error} />;
  if (!data) return <p className="text-sm text-white/50">Loading…</p>;
  return (
    <>
      {texts['lalkitab.intro'] && <p className="text-sm text-white/70">{texts['lalkitab.intro'].simple}</p>}
      {data.planets.map((p) => {
        const [reading, upay] = p.keys;
        return (
          <section key={p.graha} className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1">
            <p className="text-sm font-bold flex flex-wrap items-center gap-2">
              {GRAHA_LABEL[p.graha]} in house {p.house}
              {p.pakkaGhar && <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-200">Pakka Ghar</span>}
              {p.sleeping && <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/60">Sleeping</span>}
            </p>
            {texts[reading] && <p className="text-sm text-white/75">{texts[reading].simple}</p>}
            {texts[upay] && <p className="text-xs text-premium-gold/90"><b>Upay:</b> {texts[upay].simple}</p>}
          </section>
        );
      })}
      {data.sleepingHouses.length > 0 && <p className="text-xs text-white/55">Sleeping houses: {data.sleepingHouses.join(', ')}</p>}
      <ul className="text-[11px] text-white/40 leading-relaxed list-disc pl-4">{data.notes.map((n) => <li key={n}>{n}</li>)}</ul>
    </>
  );
}
