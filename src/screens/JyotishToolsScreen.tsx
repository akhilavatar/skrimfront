/**
 * Jyotish Mitra rounds 34–37 — more tools from the books, one tab each.
 * Round 34: the Sarvatobhadra, Sudarshana and Kota chakras.
 * Round 35: chart basics: functional planets, Yogakaraka, Badhaka, sign
 * aspects, planet Arudhas and Sree Lagna.
 * Round 36: sign-based Dashas: Narayana, Lagna Kendradi, Sudasa and Drig.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import {
  formatDay,
  formatDegrees,
  getChakras,
  getChartBasics,
  getSignDashas,
  getTexts,
  NAKSHATRA_NAMES,
  GRAHA_SHORT,
  RASHI_NAMES,
  type ChakrasReport,
  type ChartBasics,
  type SignDasha,
  type SignDashasReport,
  type ExplainText,
  type GrahaId,
  type Lean,
  type SbcCell,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { ProfileSwitcher } from '../components/jyotish/ProfileSwitcher';

const G: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const LEAN: Record<Lean, { label: string; className: string }> = {
  supportive: { label: 'Helpful', className: 'text-emerald-200 border-emerald-400/40' },
  mixed: { label: 'Mixed', className: 'text-white/70 border-white/20' },
  challenging: { label: 'Go carefully', className: 'text-rose-200 border-rose-400/40' },
};
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ord = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const card = 'rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2';

export const TOOL_TABS = [{ id: 'chakras', label: 'Chakras' }, { id: 'basics', label: 'Chart basics' }, { id: 'signdashas', label: 'Sign Dashas' }] as const;
type TabId = (typeof TOOL_TABS)[number]['id'];

export default function JyotishToolsScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { t: ui } = useJyotishUi();
  const tab = (TOOL_TABS.find((t) => t.id === params.get('tab'))?.id ?? 'chakras') as TabId;
  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-2 border-b border-white/5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.tools', 'More from the books')}</h1>
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar" role="tablist">
          {TOOL_TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setParams({ tab: t.id }, { replace: true })}
              className={`min-h-11 px-3 rounded-full text-xs font-bold whitespace-nowrap ${tab === t.id ? 'bg-white/15' : 'bg-white/5 text-white/60'}`}>
              {t.label}
            </button>
          ))}
        </div>
        <ProfileSwitcher />
      </header>
      <div className="p-4 flex flex-col gap-4">
        {tab === 'chakras' && <ChakrasTab id={id} />}
        {tab === 'basics' && <BasicsTab id={id} />}
        {tab === 'signdashas' && <SignDashasTab id={id} />}
      </div>
    </div>
  );
}

function useTexts(keys: string[]) {
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const k = keys.join(',');
  useEffect(() => {
    if (!k) return;
    let live = true;
    getTexts(k.split(',')).then((t) => { if (live) setTexts(t); }).catch(() => { /* texts are optional */ });
    return () => { live = false; };
  }, [k]);
  return texts;
}

function Explain({ t }: { t?: ExplainText }) {
  if (!t) return null;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs text-white/70">{t.simple}</p>
      {t.detail && <p className="text-[11px] text-white/50">{t.detail}</p>}
    </div>
  );
}

function LeanBadge({ lean }: { lean: Lean }) {
  return <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${LEAN[lean].className}`}>{LEAN[lean].label}</span>;
}

// ---------------------------------------------------------------- chakras
function ChakrasTab({ id }: { id: string }) {
  const [date, setDate] = useState('');
  const [data, setData] = useState<ChakrasReport | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let live = true;
    setState('loading');
    getChakras(id, date || undefined)
      .then((d) => { if (live) { setData(d); setState('ready'); } })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [id, date, reload]);
  const texts = useTexts(data ? [data.sarvatobhadra.key, ...data.sudarshana.keys, ...(data.kota.keys ?? [data.kota.key])] : []);

  if (state === 'loading') return <p className="text-sm text-white/50">Working out the chakras…</p>;
  if (state === 'error' || !data) return <EmptyState title="Couldn't make the chakras" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />;
  const sbc = data.sarvatobhadra;
  const su = data.sudarshana;
  const k = data.kota;
  const at = (r: number, c: number) => sbc.transits.filter((t) => { const cell = sbc.grid[r][c]; return cell.kind === 'nakshatra' && cell.index === t.nakshatra; }).map((t) => GRAHA_SHORT[t.planet]);
  const label = (x: SbcCell) => x.kind === 'nakshatra' ? x.name.replace('Purva ', 'P.').replace('Uttara ', 'U.') : x.kind === 'rashi' ? RASHI_NAMES[x.rashi - 1].slice(0, 4) : x.kind === 'tithi' ? `${x.group} ${x.weekdays.map((w) => WEEK[w]).join('/')}` : '';
  return (
    <>
      <label className="text-xs text-white/60 flex items-center gap-2">Day
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-white" />
        {date && <button type="button" onClick={() => setDate('')} className="min-h-11 px-2 text-neon-blue font-bold">Today</button>}
      </label>
      {data.timeAccuracy !== 'exact' && <p className="text-xs text-amber-200/80">The birth time isn't exact, so the Lagna parts may differ.</p>}

      <section className={card} aria-label="Sarvatobhadra chakra">
        <div className="flex items-center gap-2"><h2 className="flex-1 text-sm font-bold">Sarvatobhadra chakra</h2><LeanBadge lean={sbc.lean} /></div>
        <Explain t={texts[sbc.key]} />
        <div className="grid grid-cols-9 gap-px bg-white/10 rounded-lg overflow-hidden text-center" role="table" aria-label="Sarvatobhadra grid">
          {sbc.grid.flatMap((row, r) => row.map((x, c) => (
            <div key={`${r}-${c}`} role="cell" className={`min-h-9 p-0.5 flex flex-col items-center justify-center ${x.kind === 'letter' ? 'bg-skrim-bg/60' : 'bg-skrim-bg'}`}>
              <span className="text-[8px] leading-tight text-white/55">{label(x)}</span>
              {at(r, c).length > 0 && <span className="text-[9px] font-bold text-amber-200">{at(r, c).join(' ')}</span>}
            </div>
          )))}
        </div>
        <ul className="flex flex-col gap-1">
          {sbc.points.map((p) => (
            <li key={p.what} className="text-xs text-white/75">
              <b className="text-white/85">{p.what === 'birth_nakshatra' ? 'Birth Nakshatra' : p.what === 'lagna_sign' ? 'Lagna sign' : p.what === 'birth_tithi' ? 'Birth tithi' : 'Birth weekday'} ({p.what === 'lagna_sign' ? RASHI_NAMES[Number(p.label.replace('Sign ', '')) - 1] : p.label}):</b>{' '}
              {p.benefics.length + p.malefics.length === 0 ? 'no strikes' : [p.benefics.length ? `helped by ${p.benefics.map((g) => G[g]).join(', ')}` : '', p.malefics.length ? `struck by ${p.malefics.map((g) => G[g]).join(', ')}` : ''].filter(Boolean).join('; ')}
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-white/40">The squares for name letters are not shown in this version.</p>
      </section>

      <section className={card} aria-label="Sudarshana chakra">
        <h2 className="text-sm font-bold">Sudarshana chakra</h2>
        <Explain t={texts['chakra.sudarshana']} />
        <div className="overflow-x-auto">
          <table className="text-xs w-full">
            <thead><tr className="text-white/50"><th className="text-left p-1">House</th><th className="text-left p-1">From Lagna</th><th className="text-left p-1">From Moon</th><th className="text-left p-1">From Sun</th></tr></thead>
            <tbody>
              {su.rings.map((r) => (
                <tr key={r.house} className={r.house === su.year.house ? 'bg-amber-400/10' : ''}>
                  <td className="p-1 font-bold">{r.house}</td>
                  {[r.lagna, r.moon, r.sun].map((x, i) => (
                    <td key={i} className="p-1">{x ? `${RASHI_NAMES[x.sign - 1]}${x.planets.length ? ` · ${x.planets.map((g) => GRAHA_SHORT[g]).join(' ')}` : ''}` : '—'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rounded-xl bg-white/[0.04] p-2.5 flex flex-col gap-1">
          <p className="text-sm font-bold">Year {su.year.number} of life: the {ord(su.year.house)} house (from {formatDay(su.year.start)})</p>
          {[['Lagna', su.year.fromLagna], ['Moon', su.year.fromMoon], ['Sun', su.year.fromSun]].map(([from, j]) => j && typeof j === 'object' ? (
            <p key={String(from)} className="text-xs text-white/75 flex items-center gap-2">From the {String(from)}: {RASHI_NAMES[j.sign - 1]} <LeanBadge lean={j.tone} /></p>
          ) : null)}
          <p className="text-xs text-white/60">This month's part: the {ord(su.month.house)} house from the year's sign (from {formatDay(su.month.start)}).</p>
          <Explain t={texts['chakra.sudarshana.year']} />
        </div>
      </section>

      <section className={card} aria-label="Kota chakra">
        <h2 className="text-sm font-bold">Kota chakra</h2>
        <Explain t={texts[k.key]} />
        <p className="text-xs text-white/75">Birth Nakshatra (the fort): <b>{k.birthNakshatra}</b>. Kota Swami: <b>{G[k.kotaSwami.planet]}</b>, now in the {k.kotaSwami.ringName ?? k.kotaSwami.ring} ({k.kotaSwami.direction}{k.kotaSwami.path ? `, ${k.kotaSwami.path}` : ''}).{k.kotaPala ? <> Kota Pala: <b>{G[k.kotaPala.planet]}</b>, in the {k.kotaPala.ringName ?? k.kotaPala.ring}{k.kotaPala.path ? `, ${k.kotaPala.path}` : ''}.</> : null}</p>
        <div className="grid grid-cols-2 gap-1.5">
          {(['inner', 'middle', 'boundary', 'outer'] as const).map((ring) => (
            <div key={ring} className="rounded-xl bg-white/[0.04] p-2">
              <p className="text-[11px] font-bold text-white/60">{KOTA_RING_LABEL[ring]}</p>
              <p className="text-xs text-white/80">{k.now.filter((p) => p.ring === ring).map((p) => `${G[p.planet]}${p.path === 'entering' ? ' ↘ in' : p.path === 'leaving' ? ' ↗ out' : ''}${p.retrograde && p.planet !== 'rahu' && p.planet !== 'ketu' ? ' (R)' : ''}`).join(', ') || '—'}</p>
              <p className="text-[10px] text-white/40">{k.layout.filter((x) => x.ring === ring).map((x) => x.name).join(', ')}</p>
            </div>
          ))}
        </div>
        {texts['chakra.kota.paths'] && <Explain t={texts['chakra.kota.paths']} />}
        {texts['chakra.kota.swami_pala'] && <Explain t={texts['chakra.kota.swami_pala']} />}
        {(k.attacking?.length ?? 0) > 0 && <p className="text-xs text-rose-200/90">Coming in to attack: {k.attacking!.map((g: GrahaId) => G[g]).join(', ')}.</p>}
        {(k.supporting?.length ?? 0) > 0 && <p className="text-xs text-emerald-200/90">Coming in to help: {k.supporting!.map((g: GrahaId) => G[g]).join(', ')}.</p>}
        {k.caution.length > 0 && <p className="text-xs text-rose-200/90">Go carefully: {k.caution.map((g: GrahaId) => G[g]).join(', ')} in the inner hall.</p>}
        {k.protection.length > 0 && <p className="text-xs text-emerald-200/90">Protecting: {k.protection.map((g: GrahaId) => G[g]).join(', ')} in the inner hall.</p>}
      </section>
    </>
  );
}

// ---------------------------------------------------------------- chart basics
function BasicsTab({ id }: { id: string }) {
  const [data, setData] = useState<ChartBasics | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let live = true;
    setState('loading');
    getChartBasics(id)
      .then((d) => { if (live) { setData(d); setState('ready'); } })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [id, reload]);
  const texts = useTexts(data ? [...data.functional.keys, data.badhaka.key, data.rasiDrishti.key, data.grahaArudhas.key, ...(data.sreeLagna ? [data.sreeLagna.key] : [])] : []);
  if (state === 'loading') return <p className="text-sm text-white/50">Reading the chart…</p>;
  if (state === 'error' || !data) return <EmptyState title="Couldn't read the chart" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />;
  const f = data.functional;
  const list = (xs: string[]) => xs.length ? xs.map((g) => G[g]).join(', ') : 'none';
  return (
    <>
      {!f.fromLagna && <p className="text-xs text-amber-200/80">The birth time isn't known, so these are counted from the Moon sign.</p>}
      {data.timeAccuracy === 'approximate' && <p className="text-xs text-amber-200/80">The birth time isn't exact, so the Lagna-based parts may differ.</p>}
      <section className={card} aria-label="Functional planets">
        <h2 className="text-sm font-bold">Good and difficult planets for {RASHI_NAMES[f.lagna - 1]} {f.fromLagna ? 'Lagna' : 'Moon sign'}</h2>
        <Explain t={texts['basics.functional']} />
        <p className="text-xs text-white/80"><b className="text-amber-200">Yogakaraka:</b> {list(f.yogakaraka)}</p>
        <p className="text-xs text-white/80"><b className="text-emerald-200">Helpful:</b> {list(f.benefic)}</p>
        <p className="text-xs text-white/80"><b className="text-white/70">Neutral:</b> {list(f.neutral)}</p>
        <p className="text-xs text-white/80"><b className="text-rose-200">Difficult:</b> {list(f.malefic)}</p>
        {f.moonNote && <p className="text-[11px] text-white/55">{f.moonNote}</p>}
        {f.yogakaraka.length > 0 && <Explain t={texts['basics.yogakaraka']} />}
      </section>
      <section className={card} aria-label="Badhaka">
        <h2 className="text-sm font-bold">Badhaka (house of obstacles)</h2>
        <Explain t={texts[data.badhaka.key]} />
        <p className="text-xs text-white/80">{RASHI_NAMES[data.badhaka.sign - 1]}, your {ord(data.badhaka.house)} house. Badhaka planet: <b>{list(data.badhaka.lords)}</b>. Planets in it: {list(data.badhaka.planetsInIt)}.</p>
      </section>
      {data.sreeLagna && (
        <section className={card} aria-label="Sree Lagna">
          <h2 className="text-sm font-bold">Sree Lagna (prosperity)</h2>
          <Explain t={texts[data.sreeLagna.key]} />
          <p className="text-xs text-white/80">{RASHI_NAMES[data.sreeLagna.rashi - 1]} {formatDegrees(data.sreeLagna.longitude % 30)}, your {ord(data.sreeLagna.house)} house.</p>
        </section>
      )}
      <section className={card} aria-label="Planet Arudhas">
        <h2 className="text-sm font-bold">Planet Arudhas</h2>
        <Explain t={texts[data.grahaArudhas.key]} />
        <div className="grid grid-cols-3 gap-1.5">
          {data.grahaArudhas.items.map((a) => (
            <div key={a.planet} className="rounded-xl bg-white/[0.04] p-2 text-xs">
              <p className="font-bold">{G[a.planet]}</p>
              <p className="text-white/70">{RASHI_NAMES[a.sign - 1]}{a.houseFromLagna ? ` · ${ord(a.houseFromLagna)}` : ''}</p>
            </div>
          ))}
        </div>
      </section>
      <section className={card} aria-label="Sign aspects">
        <h2 className="text-sm font-bold">Sign aspects (Rasi Drishti)</h2>
        <Explain t={texts[data.rasiDrishti.key]} />
        <ul className="flex flex-col gap-1">
          {data.rasiDrishti.planets.map((p) => (
            <li key={p.planet} className="text-xs text-white/75"><b className="text-white/85">{G[p.planet]}</b> in {RASHI_NAMES[p.sign - 1]} aspects {p.aspects.map((s) => RASHI_NAMES[s - 1]).join(', ')}{p.planetsAspected.length ? ` (with ${list(p.planetsAspected)})` : ''}</li>
          ))}
        </ul>
      </section>
    </>
  );
}

// ---------------------------------------------------------------- sign Dashas
const SIGN_DASHA_NAME: Record<SignDasha['id'], string> = { narayana: 'Narayana', kendradi: 'Lagna Kendradi', sudasa: 'Sudasa', drig: 'Drig' };

const KOTA_RING_LABEL = { inner: 'Stambha (the heart)', middle: 'Madhya (Durgantara)', boundary: 'Prakara (walls)', outer: 'Bahya (outside)' } as const;
const GATI_LABEL = { mandooka: "frog's leap", markati: "monkey's leap", simhavalokana: "lion's leap" } as const;

function SignDashasTab({ id }: { id: string }) {
  const [data, setData] = useState<SignDashasReport | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [which, setWhich] = useState<SignDasha['id'] | 'kalachakra'>('narayana');
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    setState('loading');
    getSignDashas(id)
      .then((d) => { if (live) { setData(d); setState('ready'); } })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [id, reload]);
  const texts = useTexts(data ? [...(data.dashas ? Object.values(data.dashas).map((d) => d.key) : []), ...(data.kalachakra?.keys ?? [])] : []);
  if (state === 'loading') return <p className="text-sm text-white/50">Working out the Dashas…</p>;
  if (state === 'error' || !data) return <EmptyState title="Couldn't make the Dashas" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />;
  const now = Date.now();
  const chips = (
    <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
      {([...(Object.keys(SIGN_DASHA_NAME) as Array<SignDasha['id']>), ...(data.kalachakra ? ['kalachakra' as const] : [])]).map((k) => (
        <button key={k} type="button" onClick={() => { setWhich(k); setOpen(null); }} className={`min-h-11 px-3 rounded-full text-xs font-bold whitespace-nowrap ${which === k ? 'bg-white/15' : 'bg-white/5 text-white/60'}`}>{k === 'kalachakra' ? 'Kalachakra' : SIGN_DASHA_NAME[k]}</button>
      ))}
    </div>
  );
  if (which === 'kalachakra' && data.kalachakra) {
    const kc = data.kalachakra;
    return (
      <>
        {chips}
        <section className={card} aria-label="Kalachakra Dasha">
          <h2 className="text-sm font-bold">Kalachakra Dasha · {kc.group === 'savya' ? 'Savya (forward)' : 'Apasavya (backward)'}, {NAKSHATRA_NAMES[kc.nakshatra - 1]} pada {kc.pada}</h2>
          <Explain t={texts['kalachakra.intro']} />
          <p className="text-xs text-white/75">Deha (body): <b>{RASHI_NAMES[kc.deha - 1]}</b> · Jeeva (life): <b>{RASHI_NAMES[kc.jeeva - 1]}</b></p>
          <Explain t={texts['kalachakra.deha_jeeva']} />
          <div className="flex flex-col gap-1">
            {kc.periods.map((p, i) => {
              const isNow = Date.parse(p.start) <= now && Date.parse(p.end) > now;
              return (
                <div key={`${p.sign}-${i}`} className={`rounded-xl ${isNow ? 'bg-emerald-500/10' : 'bg-white/[0.03]'}`}>
                  <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="w-full min-h-11 px-2.5 text-left flex items-center gap-2 text-xs">
                    <span className="flex-1 font-bold">{RASHI_NAMES[p.sign - 1]}{p.gati ? ` · ${GATI_LABEL[p.gati]}` : ''}</span>
                    <span className="text-white/60">{formatDay(p.start)} to {formatDay(p.end)} · {p.years} yr</span>
                  </button>
                  {open === i && (
                    <div className="px-2.5 pb-2 flex flex-col gap-1">
                      {p.gati && <Explain t={texts[`kalachakra.gati.${p.gati}`]} />}
                      <div className="grid grid-cols-2 gap-1">
                        {p.sub.map((s) => <p key={s.start} className="text-[11px] text-white/65">{RASHI_NAMES[s.sign - 1]}: {formatDay(s.start)}</p>)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </>
    );
  }
  if (!data.dashas || which === 'kalachakra') return <>{chips}<EmptyState title="Birth time needed" line="Sign-based Dashas start from the Lagna, so they need the birth time. Kalachakra works without it." /></>;
  const d = data.dashas[which];
  return (
    <>
      {data.timeAccuracy === 'approximate' && <p className="text-xs text-amber-200/80">The birth time isn't exact, so these Dashas may start from a different sign.</p>}
      {chips}
      <section className={card} aria-label={`${SIGN_DASHA_NAME[which]} Dasha`}>
        <h2 className="text-sm font-bold">{SIGN_DASHA_NAME[which]} Dasha · starts from {RASHI_NAMES[d.seed - 1]}</h2>
        <Explain t={texts[d.key]} />
        {d.running && (
          <p className="text-xs text-emerald-200/90">Running now: {RASHI_NAMES[d.running.sign - 1]} until {formatDay(d.running.end)}{d.running.sub ? `, sub-period ${RASHI_NAMES[d.running.sub.sign - 1]} until ${formatDay(d.running.sub.end)}` : ''}.</p>
        )}
        <div className="flex flex-col gap-1">
          {d.periods.map((p, i) => {
            const isNow = Date.parse(p.start) <= now && Date.parse(p.end) > now;
            return (
              <div key={`${p.sign}-${p.cycle}-${i}`} className={`rounded-xl ${isNow ? 'bg-emerald-500/10' : 'bg-white/[0.03]'}`}>
                <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="w-full min-h-11 px-2.5 text-left flex items-center gap-2 text-xs">
                  <span className="flex-1 font-bold">{RASHI_NAMES[p.sign - 1]}{p.cycle === 2 ? ' (2nd round)' : ''}</span>
                  <span className="text-white/60">{formatDay(p.start)} to {formatDay(p.end)} · {p.years} yr</span>
                </button>
                {open === i && (
                  <div className="px-2.5 pb-2 grid grid-cols-2 gap-1">
                    {p.sub.map((s) => <p key={s.start} className="text-[11px] text-white/65">{RASHI_NAMES[s.sign - 1]}: {formatDay(s.start)}</p>)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
