/**
 * Jyotish Mitra round 8 — Dashas and transits for one profile.
 *
 * Dasha tab: the Vimshottari periods with Antardashas (the running one is
 * marked, with its Pratyantars), plus Yogini and Char.
 * Transits tab: where the planets are today from the Moon and Lagna, Sade
 * Sati and Dhaiya across life, and Jupiter, Saturn, Rahu and Ketu ahead.
 * Varshaphal tab: the year's solar return chart and Muntha, and (round 37)
 * the Tajaka yearly reading under it.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { KundliChart } from '../components/jyotish/KundliChart';
import { ExplainSheet, type ExplainTarget } from '../components/jyotish/ExplainSheet';
import {
  formatDay, formatMonthYear, getDashas, getTransits, getVarshaphalFull, RASHI_NAMES,
  type DashaReport, type GrahaId, type TajakaYear, type TransitReport, type Varshaphal,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { TajakaYearView } from '../components/jyotish/TajakaYear';
import { TransitMotion } from '../components/jyotish/TransitMotion';
import { DashaPath3D } from '../components/jyotish/DashaPath3D';
import { ProfileSwitcher } from '../components/jyotish/ProfileSwitcher';

type Tab = 'dasha' | 'transits' | 'varshaphal';
const GRAHA_LABEL: Record<string, string> = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu',
};
const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const nowIn = (p: { start: string; end: string }) => {
  const t = Date.now();
  return t >= Date.parse(p.start) && t < Date.parse(p.end);
};
function chartStyle(): 'north' | 'south' {
  try { return localStorage.getItem('skrim_jyotish_chart_style') === 'south' ? 'south' : 'north'; } catch { return 'north'; }
}

export default function JyotishDashaScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [tab, setTab] = useState<Tab>('dasha');
  const [explain, setExplain] = useState<ExplainTarget | null>(null);
  const say = (key: string, label: string) => setExplain({ key, label });

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.dashas', 'Dashas and transits')}</h1>
        </div>
        <div className="flex gap-2" role="tablist">
          {([['dasha', 'Dashas'], ['transits', 'Transits'], ['varshaphal', 'Varshaphal']] as Array<[Tab, string]>).map(([t, label]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`flex-1 min-h-10 rounded-full text-xs font-bold ${tab === t ? 'bg-neon-purple/30 text-white' : 'bg-white/5 text-white/60'}`}>
              {label}
            </button>
          ))}
        </div>
        <ProfileSwitcher />
      </header>
      <div className="p-4 flex flex-col gap-4">
        {tab === 'dasha' && <DashaTab id={id} say={say} />}
        {tab === 'transits' && <TransitTab id={id} say={say} />}
        {tab === 'varshaphal' && <VarshaphalTab id={id} say={say} />}
        <p className="text-[11px] text-white/40 leading-relaxed">Periods are guidance from traditional astrology, not predictions of fixed events.</p>
      </div>
      <ExplainSheet target={explain} onClose={() => setExplain(null)} />
    </div>
  );
}

type Say = (key: string, label: string) => void;

function useLoad<T>(load: () => Promise<T>, deps: unknown[]): { data: T | null; state: 'loading' | 'ready' | 'error'; error: string; retry: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setState('loading');
    load()
      .then((d) => { if (live) { setData(d); setState('ready'); } })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data, state, error, retry: () => setN((x) => x + 1) };
}

function Status({ state, error, retry }: { state: string; error: string; retry: () => void }) {
  if (state === 'loading') return <p className="text-sm text-white/50">Working it out…</p>;
  if (state === 'error') return <EmptyState title="Couldn't load this" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={retry} />;
  return null;
}

function Heading({ title, onInfo }: { title: string; onInfo?: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="flex-1 text-sm font-bold">{title}</h2>
      {onInfo && (
        <button type="button" onClick={onInfo} aria-label={`About ${title}`} className="min-h-9 min-w-9 rounded-full flex items-center justify-center hover:bg-white/10">
          <Info className="w-4 h-4 text-white/50" />
        </button>
      )}
    </div>
  );
}

function DashaTab({ id, say }: { id: string; say: Say }) {
  const { data, state, error, retry } = useLoad<DashaReport>(() => getDashas(id), [id]);
  const { t: ui } = useJyotishUi();
  const [open, setOpen] = useState<number | null>(null);
  const [system, setSystem] = useState<'vim' | 'yogini' | 'char'>('vim');
  useEffect(() => {
    if (data) setOpen(data.vimshottari.mahadashas.findIndex(nowIn));
  }, [data]);
  if (!data) return <Status state={state} error={error} retry={retry} />;
  const cur = data.current;

  return (
    <>
      {data.timeAccuracy !== 'exact' && (
        <p className="text-xs text-amber-200/80 rounded-xl bg-amber-500/10 border border-amber-400/20 p-2">
          The birth time isn't exact. Dasha dates can shift by weeks or months, most of all for Pratyantars.
        </p>
      )}
      {cur && (
        <section className="rounded-2xl bg-gradient-to-r from-neon-purple/15 to-neon-blue/15 border border-white/10 p-3 flex flex-col gap-1">
          <p className="text-xs text-white/55">Running now</p>
          <button type="button" onClick={() => say(`antardasha.${cur.mahadasha.lord}.${cur.antardasha.lord}`, `${GRAHA_LABEL[cur.mahadasha.lord]} – ${GRAHA_LABEL[cur.antardasha.lord]}`)} className="text-left min-h-11">
            <span className="block text-base font-bold">{GRAHA_LABEL[cur.mahadasha.lord]} Mahadasha, {GRAHA_LABEL[cur.antardasha.lord]} Antardasha</span>
            <span className="block text-xs text-white/60">
              Antardasha until {formatDay(cur.antardasha.end)} · Pratyantar {GRAHA_LABEL[cur.pratyantar.lord]} until {formatDay(cur.pratyantar.end)}
            </span>
          </button>
        </section>
      )}

      {/* 3D round J7: the Dasha path (3D-capable phones only) */}
      <DashaPath3D mahas={data.vimshottari.mahadashas} names={GRAHA_LABEL} ui={ui} onPick={(i) => { setSystem('vim'); setOpen(i); }} />

      <div className="flex gap-2">
        {([['vim', 'Vimshottari'], ['yogini', 'Yogini'], ['char', 'Char']] as const).map(([s, label]) => (
          <button key={s} type="button" aria-pressed={system === s} onClick={() => setSystem(s)} className={`flex-1 min-h-9 rounded-full text-xs font-bold ${system === s ? 'bg-white/15' : 'bg-white/5 text-white/55'}`}>{label}</button>
        ))}
      </div>

      {system === 'vim' && (
        <section className="flex flex-col gap-1.5" aria-label="Vimshottari">
          <Heading title="Vimshottari Dasha" onInfo={() => say('dasha.vimshottari', 'Vimshottari Dasha')} />
          <p className="text-xs text-white/55">At birth: {data.vimshottari.balance.years} years of {GRAHA_LABEL[data.vimshottari.balance.lord]} left.</p>
          {data.vimshottari.mahadashas.map((m, i) => (
            <div key={m.lord} className={`rounded-2xl border ${nowIn(m) ? 'border-neon-blue/50 bg-neon-blue/10' : 'border-white/10 bg-white/[0.03]'}`}>
              <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="w-full min-h-11 p-3 text-left flex items-center gap-2">
                <span className="flex-1">
                  <span className="block text-sm font-bold">{GRAHA_LABEL[m.lord]} Mahadasha</span>
                  <span className="block text-[11px] text-white/55">{formatMonthYear(m.start)} to {formatMonthYear(m.end)}</span>
                </span>
                <ChevronDown className={`w-4 h-4 text-white/50 transition-transform ${open === i ? 'rotate-180' : ''}`} aria-hidden />
              </button>
              {open === i && (
                <div className="px-3 pb-3 flex flex-col gap-1">
                  {m.antardashas.map((a) => (
                    <button
                      key={`${m.lord}-${a.lord}`}
                      type="button"
                      onClick={() => say(`antardasha.${m.lord}.${a.lord}`, `${GRAHA_LABEL[m.lord]} – ${GRAHA_LABEL[a.lord]}`)}
                      className={`min-h-10 rounded-xl px-2 text-left flex items-center gap-2 ${nowIn(a) ? 'bg-neon-blue/15' : 'hover:bg-white/5'}`}
                    >
                      <span className="flex-1 text-sm">{GRAHA_LABEL[m.lord]} – {GRAHA_LABEL[a.lord]}</span>
                      <span className="text-[11px] text-white/55">{formatDay(a.start)} to {formatDay(a.end)}</span>
                    </button>
                  ))}
                  {cur && cur.mahadasha.lord === m.lord && (
                    <div className="mt-2 flex flex-col gap-1">
                      <Heading title={`Pratyantars in ${GRAHA_LABEL[cur.antardasha.lord]} Antardasha`} onInfo={() => say('dasha.pratyantar', 'Pratyantar Dasha')} />
                      {cur.pratyantars.map((p) => (
                        <p key={p.lord} className={`text-xs flex gap-2 px-2 py-1 rounded-lg ${nowIn(p) ? 'bg-neon-blue/15' : ''}`}>
                          <span className="flex-1">{GRAHA_LABEL[p.lord]}</span>
                          <span className="text-white/55">{formatDay(p.start)} to {formatDay(p.end)}</span>
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {system === 'yogini' && (
        <section className="flex flex-col gap-1.5" aria-label="Yogini">
          <Heading title="Yogini Dasha" onInfo={() => say('dasha.yogini', 'Yogini Dasha')} />
          {data.yogini.map((y, i) => (
            <div key={`${y.lord}-${i}`} className={`rounded-xl border p-2.5 flex items-center gap-2 ${nowIn(y) ? 'border-neon-blue/50 bg-neon-blue/10' : 'border-white/10 bg-white/[0.03]'}`}>
              <span className="flex-1 text-sm font-semibold">{y.lord} <span className="text-[11px] font-normal text-white/50">({GRAHA_LABEL[y.planet]})</span></span>
              <span className="text-[11px] text-white/55">{formatMonthYear(y.start)} to {formatMonthYear(y.end)}</span>
            </div>
          ))}
        </section>
      )}

      {system === 'char' && (
        <section className="flex flex-col gap-1.5" aria-label="Char">
          <Heading title="Char Dasha" onInfo={() => say('dasha.char', 'Char Dasha (Jaimini)')} />
          {!data.char && <p className="text-sm text-white/60">Char Dasha needs the birth time, because it starts from the Lagna.</p>}
          {data.char?.map((c, i) => (
            <div key={`${c.sign}-${i}`} className={`rounded-xl border p-2.5 flex items-center gap-2 ${nowIn(c) ? 'border-neon-blue/50 bg-neon-blue/10' : 'border-white/10 bg-white/[0.03]'}`}>
              <span className="flex-1 text-sm font-semibold">{RASHI_NAMES[c.sign - 1]} <span className="text-[11px] font-normal text-white/50">({c.years} years)</span></span>
              <span className="text-[11px] text-white/55">{formatMonthYear(c.start)} to {formatMonthYear(c.end)}</span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function TransitTab({ id, say }: { id: string; say: Say }) {
  const { data, state, error, retry } = useLoad<TransitReport>(() => getTransits(id), [id]);
  const { t: ui } = useJyotishUi();
  if (!data) return <Status state={state} error={error} retry={retry} />;
  const now = Date.now();
  const spells = data.saturn.filter((s) => Date.parse(s.end) > now - 15 * 365 * 86_400_000).slice(0, 6);
  return (
    <>
      {/* 3D round J5: the moving view, on phones that can run 3D */}
      <TransitMotion id={id} ui={ui} />
      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1.5" aria-label="Today's transits">
        <Heading title="Planets today" onInfo={() => say('gochar.intro', 'What transits (Gochar) are')} />
        <p className="text-[11px] text-white/50">Houses counted from your Moon in {RASHI_NAMES[data.moonRashi - 1]}{data.lagnaRashi ? ` and your Lagna in ${RASHI_NAMES[data.lagnaRashi - 1]}` : ''}.</p>
        {data.gochar.map((g) => (
          <button key={g.graha} type="button" onClick={() => say(`gochar.${g.graha}.${g.houseFromMoon}`, `${GRAHA_LABEL[g.graha]} in the ${ord(g.houseFromMoon)} from the Moon`)} className="min-h-11 rounded-xl px-2 text-left flex items-center gap-2 hover:bg-white/5">
            <span className="w-20 text-sm font-semibold">{GRAHA_LABEL[g.graha]}{g.retrograde ? ' ℞' : ''}</span>
            <span className="flex-1 text-xs text-white/70">{RASHI_NAMES[g.rashi - 1]} · {ord(g.houseFromMoon)} from Moon{g.houseFromLagna ? ` · ${ord(g.houseFromLagna)} from Lagna` : ''}</span>
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${g.supportive ? 'text-emerald-300 bg-emerald-500/10' : 'text-white/50 bg-white/5'}`}>{g.supportive ? 'Supportive' : 'Mixed'}</span>
          </button>
        ))}
      </section>

      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="Sade Sati and Dhaiya">
        <Heading title="Sade Sati and Dhaiya" onInfo={() => say('gochar.sade_sati', 'Sade Sati')} />
        {spells.length === 0 && <p className="text-sm text-white/60">None in the years shown.</p>}
        {spells.map((s, i) => (
          <div key={i} className={`rounded-xl p-2.5 border ${nowIn(s) ? 'border-amber-400/40 bg-amber-500/10' : 'border-white/10'}`}>
            <button
              type="button"
              onClick={() => (s.kind === 'sade_sati' ? say('gochar.sade_sati', 'Sade Sati') : say(`gochar.dhaiya.${s.kind === 'dhaiya_4' ? 4 : 8}`, 'Dhaiya'))}
              className="text-left w-full"
            >
              <span className="block text-sm font-bold">{s.kind === 'sade_sati' ? 'Sade Sati' : `Dhaiya (Saturn ${s.kind === 'dhaiya_4' ? '4th' : '8th'} from Moon)`}{nowIn(s) ? ' · now' : ''}</span>
              <span className="block text-[11px] text-white/55">{formatMonthYear(s.start)} to {formatMonthYear(s.end)}</span>
            </button>
            {s.phases && (
              <div className="mt-1 flex flex-col gap-0.5">
                {s.phases.map((p, j) => (
                  <button key={j} type="button" onClick={() => say(`gochar.sade_sati.${p.phase}`, `Sade Sati: ${p.phase} phase`)} className="text-left text-[11px] text-white/65 min-h-8">
                    {p.phase === 'rising' ? 'First phase' : p.phase === 'peak' ? 'Middle phase' : 'Last phase'}: {formatMonthYear(p.start)} to {formatMonthYear(p.end)}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1" aria-label="Slow planets ahead">
        <Heading title="Jupiter, Saturn, Rahu and Ketu ahead" />
        {data.slow.filter((s) => Date.parse(s.end) > now).map((s, i) => (
          <button key={i} type="button" onClick={() => say(`gochar.${s.graha}.${s.houseFromMoon}`, `${GRAHA_LABEL[s.graha]} in the ${ord(s.houseFromMoon)} from the Moon`)} className={`min-h-10 rounded-lg px-2 text-left flex items-center gap-2 ${nowIn(s) ? 'bg-neon-blue/10' : 'hover:bg-white/5'}`}>
            <span className="w-16 text-xs font-semibold">{GRAHA_LABEL[s.graha]}</span>
            <span className="flex-1 text-xs text-white/70">{RASHI_NAMES[s.rashi - 1]} · {ord(s.houseFromMoon)} from Moon</span>
            <span className="text-[11px] text-white/50">{formatMonthYear(s.start)} to {formatMonthYear(s.end)}</span>
          </button>
        ))}
      </section>
    </>
  );
}

function VarshaphalTab({ id, say }: { id: string; say: Say }) {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const { data: full, state, error, retry } = useLoad<{ varshaphal: Varshaphal; tajaka: TajakaYear | null }>(() => getVarshaphalFull(id, year), [id, year]);
  const data = full?.varshaphal ?? null;
  return (
    <>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setYear((y) => y - 1)} aria-label="Previous year" className="min-h-11 min-w-11 rounded-full glass-panel flex items-center justify-center"><ChevronLeft className="w-4 h-4" /></button>
        <p className="flex-1 text-center text-base font-bold">Year {year}</p>
        <button type="button" onClick={() => setYear((y) => y + 1)} aria-label="Next year" className="min-h-11 min-w-11 rounded-full glass-panel flex items-center justify-center"><ChevronRight className="w-4 h-4" /></button>
      </div>
      {!data || state !== 'ready' ? (
        <Status state={state} error={error} retry={retry} />
      ) : (
        <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="Varshaphal">
          <Heading title={`Varshaphal for age ${data.age}`} onInfo={() => say('gochar.varshaphal', 'Varshaphal (yearly chart)')} />
          <p className="text-xs text-white/60">The year starts when the Sun returns to its birth position: {formatDay(data.returnUtc)}.</p>
          <KundliChart chart={data.chart} style={chartStyle()} onHouse={(house) => say(`house.${house}`, `House ${house}`)} />
          <button type="button" onClick={() => say('gochar.muntha', 'Muntha')} className="min-h-11 text-left rounded-xl px-2 hover:bg-white/5">
            <span className="block text-sm font-bold">Muntha in {RASHI_NAMES[data.muntha.rashi - 1]}</span>
            <span className="block text-[11px] text-white/55">
              Lord {GRAHA_LABEL[data.muntha.lord as GrahaId] ?? data.muntha.lord}{data.muntha.houseFromVarshaLagna ? ` · ${ord(data.muntha.houseFromVarshaLagna)} house of the year's chart` : ''}
            </span>
          </button>
        </section>
      )}
      {full?.tajaka && state === 'ready' && <TajakaYearView data={full.tajaka} say={say} />}
    </>
  );
}
