/**
 * Jyotish Mitra round 10 — the full detailed report, ready to save as PDF.
 *
 * One long page in the chosen language: birth details and birth Panchang,
 * the Kundli and Navamsa, every planet, every house, Yogas, strengths,
 * Dashas, Sade Sati and the nine life areas, each with the astrologer's
 * simple and detailed words. "Save as PDF" uses the phone's or computer's
 * own print-to-PDF, which draws every script (including right-to-left ones)
 * with the device's fonts, so nothing is uploaded or kept on a server.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Download } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { KundliChart } from '../components/jyotish/KundliChart';
import { TONE_LABEL } from '../components/jyotish/ExplainSheet';
import { OmIcon } from '../components/jyotish/OmIcon';
import { DeepSections, deepContents, deepKeys, GRAHA_LABEL, loadDeep, ord, Section, SpanContext, Words, type DeepData } from '../components/jyotish/ReportDeep';
import { monthName, YearAheadSection } from '../components/jyotish/YearAheadReport';
import { PalmReportSection } from '../components/jyotish/PalmParts';
import { hasSavedHome, VastuReportSection } from '../components/jyotish/VastuReportSection';
import { reportSpans } from '../components/jyotish/reportSpans';
import {
  formatDay, formatDegrees, formatMonthYear, getExtras, getFullReport, getJyotishLang, getLanguages, getReportSections, getTexts, setJyotishLang, vargaAsChart,
  DIGNITY_LABEL, NAKSHATRA_NAMES, RASHI_NAMES,
  type ExplainText, type ExtrasReport, type FullReport, type Language, type ReportProfile, type ReportSections,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { ProfileSwitcher } from '../components/jyotish/ProfileSwitcher';


/**
 * Only the report is printed; the rest of the app is hidden on paper.
 * Round 32: the on-screen report sits inside the app's fixed-height scrolling
 * frame, which cut the print to one page. While printing, a copy of the report
 * is placed straight in <body> (outside that frame) and everything else is
 * hidden, so every page prints.
 */
const PRINT_CSS = `
@media screen { #jyotish-print-root { display: none !important; } }
@media print {
  @page { margin: 14mm 14mm 16mm; @bottom-center { content: "Page " counter(page) " of " counter(pages); font-size: 9pt; color: #777; } }
  @page :first { @bottom-center { content: none; } }
  html, body { height: auto !important; min-height: 0 !important; overflow: visible !important; background: #fff !important; }
  body > *:not(#jyotish-print-root) { display: none !important; }
  #jyotish-print-root { display: block !important; position: static !important; }
  #jyotish-print-root article { max-width: none !important; border-radius: 0 !important; padding: 0 !important; }
  .report-no-print { display: none !important; }
  .report-section > h2 { break-after: avoid; }
  .report-keep, .report-why { break-inside: avoid; }
  .report-cover { break-after: page; min-height: 240mm; display: flex !important; }
  .report-contents { break-after: page; }
  .report-glance { break-after: page; }
  .report-month { break-before: page; }
  .report-why { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .report-chart { -webkit-print-color-adjust: exact; print-color-adjust: exact; break-inside: avoid; }
  table, tr { break-inside: avoid; }
}`;

function chartStyle(): 'north' | 'south' {
  try { return localStorage.getItem('skrim_jyotish_chart_style') === 'south' ? 'south' : 'north'; } catch { return 'north'; }
}

export default function JyotishReportScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [lang, setLang] = useState(getJyotishLang());
  const [languages, setLanguages] = useState<Language[]>([]);
  const [data, setData] = useState<{ profile: ReportProfile; report: FullReport } | null>(null);
  const [more, setMore] = useState<{ sections: ReportSections | null; extras: ExtrasReport | null; deep: DeepData | null }>({ sections: null, extras: null, deep: null });
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => { getLanguages().then(setLanguages).catch(() => { /* English only */ }); }, []);

  // Round 32: put the print copy in place before the browser takes its snapshot
  // (the button and Ctrl+P both fire beforeprint), and take it away afterwards.
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);

  useEffect(() => {
    let live = true;
    setState('loading');
    getFullReport(id)
      .then(async (d) => {
        // Round 25: the extra sections; the report still opens if they fail.
        // Round 42: and everything else the app works out, for the full PDF.
        const [sec, ex, deep] = await Promise.all([
          getReportSections(id).then((x) => x.sections).catch(() => null),
          getExtras(id).catch(() => null),
          loadDeep(id).catch(() => null),
        ]);
        const t = await getTexts([...d.report.keys, ...(deep ? deepKeys(deep, ex) : [])], lang);
        if (!live) return;
        setMore({ sections: sec, extras: ex, deep });
        setData(d);
        setTexts(t);
        setState('ready');
      })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [id, lang, reload]);

  const rtl = languages.find((l) => l.code === lang)?.rtl ?? false;
  const missing = data ? data.report.keys.filter((k) => !texts[k] && !k.startsWith('report.why.')).length : 0;

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <style>{PRINT_CSS}</style>
      <header className="report-no-print sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.report', 'Full report')}</h1>
          <ProfileSwitcher />
          <button type="button" disabled={state !== 'ready'} onClick={() => { flushSync(() => setPrinting(true)); window.print(); }} className="min-h-11 px-4 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-40">
            <Download className="w-4 h-4" aria-hidden /> Save as PDF
          </button>
        </div>
        <label className="flex items-center gap-2 text-xs text-white/60">
          Language
          <select value={lang} onChange={(e) => { setJyotishLang(e.target.value); setLang(e.target.value); }} className="flex-1 min-h-10 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
            {(languages.length ? languages : [{ code: 'en', name: 'English', rtl: false }]).map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </label>
        {state === 'ready' && missing > 0 && (
          <p className="text-[11px] text-amber-200/80">{missing} explanations aren't written in this language yet; they're left out of the PDF or shown in English where available.</p>
        )}
        <p className="text-[11px] text-white/45">In the print window, choose "Save as PDF". On a phone: Share, then Print, then save.</p>
      </header>

      <div className="p-3">
        {state === 'loading' && <p className="text-sm text-white/50">Putting your report together…</p>}
        {state === 'error' && <EmptyState title="Couldn't make the report" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}
        {state === 'ready' && data && <ReportBody profile={data.profile} r={data.report} texts={texts} rtl={rtl} lang={lang} more={more} />}
        {printing && state === 'ready' && data && createPortal(
          <div id="jyotish-print-root">
            <ReportBody profile={data.profile} r={data.report} texts={texts} rtl={rtl} lang={lang} more={more} />
          </div>,
          document.body,
        )}
      </div>
    </div>
  );
}

function ReportBody({ profile, r, texts, rtl, lang, more }: { profile: ReportProfile; r: FullReport; texts: Record<string, ExplainText>; rtl: boolean; lang: string; more: { sections: ReportSections | null; extras: ExtrasReport | null; deep: DeepData | null } }) {
  const c = r.chart;
  const d9 = useMemo(() => {
    const v = r.analysis.vargas.find((x) => x.varga === 'D9');
    return v ? vargaAsChart(c, v) : null;
  }, [r, c]);
  const now = Date.now();
  const { t: ui } = useJyotishUi();
  const spanFor = useMemo(() => reportSpans(ui, more.deep), [ui, more.deep]);

  return (
    <SpanContext.Provider value={spanFor}>
    <article dir={rtl ? 'rtl' : 'ltr'} lang={lang} className="bg-white text-neutral-900 rounded-2xl p-5 max-w-3xl mx-auto">
      <header className="report-section report-cover text-center flex flex-col items-center justify-center gap-2 py-10 border-b border-neutral-200">
        <OmIcon className="w-16 h-16 text-violet-700" />
        <p className="text-xs tracking-[0.3em] text-violet-700 font-bold">JYOTISH MITRA</p>
        <p className="text-sm text-neutral-500">Complete Kundli report</p>
        <h1 className="text-3xl font-bold mt-2">{profile.name}</h1>
        <p className="text-sm text-neutral-600">
          Born {formatDay(`${profile.date}T12:00:00Z`)}{profile.time ? `, ${profile.time}` : ', time unknown'}{profile.placeLabel ? `, ${profile.placeLabel}` : ''}
        </p>
        {profile.gender && <p className="text-xs text-neutral-500 capitalize">{profile.gender}</p>}
        <p className="report-prepared text-sm font-bold text-violet-800 mt-4">{ui('ui.report.prepared_on', 'Prepared on')} {formatDay(r.generatedAt)}</p>
        <div className="report-timespan max-w-md text-start text-neutral-700"><Words k="report.timespan" texts={texts} /></div>
        <p className="text-[11px] text-neutral-500 mt-2">Lahiri ayanamsha, {c.settings.nodeType} Rahu, whole-sign houses.</p>
      </header>

      <Contents r={r} more={more} />
      <Glance profile={profile} r={r} more={more} texts={texts} />

      <Section id="intro" title="How to read this report">
        <Words k="report.intro" texts={texts} />
        <Words k="disclaimer.general" texts={texts} />
      </Section>

      <Section id="basics" title="Birth details" why="basics" texts={texts}>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]">
          {c.lagna && <p><b>Lagna:</b> {RASHI_NAMES[c.lagna.rashi - 1]} {formatDegrees(c.lagna.degreeInRashi)}</p>}
          <p><b>Moon sign:</b> {RASHI_NAMES[c.summary.moonRashi - 1]}</p>
          <p><b>Sun sign:</b> {RASHI_NAMES[c.summary.sunRashi - 1]}</p>
          <p><b>Nakshatra:</b> {NAKSHATRA_NAMES[c.summary.birthNakshatra - 1]}, pada {c.summary.birthPada}</p>
          <p><b>Tithi:</b> {r.birthPanchang.tithi.paksha === 'shukla' ? 'Shukla' : 'Krishna'} {r.birthPanchang.tithi.name}</p>
          <p><b>Yoga:</b> {r.birthPanchang.yoga.name}</p>
          <p><b>Karana:</b> {r.birthPanchang.karana.name}</p>
          <p><b>Day:</b> {r.birthPanchang.vara.name} ({r.birthPanchang.vara.english})</p>
        </div>
        {c.lagna && <Words k={`lagna.${c.lagna.rashi}`} texts={texts} heading />}
        <Words k={`rashi.${c.summary.moonRashi}`} texts={texts} heading />
        <Words k={`nakshatra.${c.summary.birthNakshatra}`} texts={texts} heading />
      </Section>

      <Section id="charts" title="Birth chart and Navamsa" why="charts" texts={texts}>
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="report-chart rounded-xl bg-[#12121c] p-2">
            <p className="text-center text-xs text-white/70 mb-1">Rashi chart (D1)</p>
            <KundliChart chart={c} style={chartStyle()} onHouse={() => undefined} />
          </div>
          {d9 && (
            <div className="report-chart rounded-xl bg-[#12121c] p-2">
              <p className="text-center text-xs text-white/70 mb-1">Navamsa (D9)</p>
              <KundliChart chart={d9} style={chartStyle()} onHouse={() => undefined} />
            </div>
          )}
        </div>
      </Section>

      <Section id="planets" title="The planets" why="planets" texts={texts}>
        <table className="w-full text-[12px]">
          <thead>
            <tr className="text-left text-neutral-500">
              <th className="py-1">Planet</th><th>Sign</th><th>Degree</th><th>Nakshatra</th><th>House</th><th>Dignity</th>
            </tr>
          </thead>
          <tbody>
            {c.grahas.map((g) => (
              <tr key={g.id} className="border-t border-neutral-100">
                <td className="py-1 font-semibold">{GRAHA_LABEL[g.id]}{g.retrograde ? ' (R)' : ''}{g.combust ? ' (C)' : ''}</td>
                <td>{RASHI_NAMES[g.rashi - 1]}</td>
                <td>{formatDegrees(g.degreeInRashi)}</td>
                <td>{NAKSHATRA_NAMES[g.nakshatra - 1]} {g.pada}</td>
                <td>{g.house}</td>
                <td>{g.id in r.analysis.dignities ? DIGNITY_LABEL[r.analysis.dignities[g.id as keyof typeof r.analysis.dignities]] : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {c.grahas.map((g) => (
          <div key={g.id} className="flex flex-col gap-2">
            <Words k={`graha_in_house.${g.id}.${g.house}`} texts={texts} heading />
            <Words k={`graha_in_rashi.${g.id}.${g.rashi}`} texts={texts} heading />
          </div>
        ))}
      </Section>

      <Section id="houses" title="The twelve houses" why="houses" texts={texts}>
        {r.analysis.bhavas.map((b) => (
          <div key={b.house} className="flex flex-col gap-1">
            <p className="text-[13px]">
              <b>{ord(b.house)} house</b> in {RASHI_NAMES[b.sign - 1]}: lord {GRAHA_LABEL[b.lord]} in the {ord(b.lordHouse)} ({DIGNITY_LABEL[b.lordDignity]})
              {b.occupants.length ? `; planets here: ${b.occupants.map((g) => GRAHA_LABEL[g]).join(', ')}` : ''}; {b.sarvaPoints} Ashtakavarga points.
            </p>
            <Words k={`bhava_lord.${b.house}.${b.lordHouse}`} texts={texts} />
          </div>
        ))}
      </Section>

      <Section id="yogas" title="Yogas" why="yogas" texts={texts}>
        {r.analysis.yogas.length === 0 && <p className="text-[13px]">No classical Yoga from our list is formed in this chart.</p>}
        {r.analysis.yogas.map((y) => (
          <div key={y.id} className="flex flex-col gap-1">
            <p className="text-[13px]"><b>{y.name}</b>: {y.because}</p>
            <Words k={`yoga.${y.id}`} texts={texts} />
          </div>
        ))}
      </Section>

      {r.analysis.shadbala && (
        <Section id="shadbala" title="Planet strength (Shadbala)" why="shadbala" texts={texts}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]">
            {r.analysis.shadbala.rows.map((p) => (
              <p key={p.planet}><b>{GRAHA_LABEL[p.planet]}:</b> {p.rupas.toFixed(2)} rupas {p.ratio >= 1 ? '(strong)' : '(below needed)'}</p>
            ))}
          </div>
        </Section>
      )}

      <Section id="areas" title="Life areas" why="areas" texts={texts} lead={<Words k="report.areas_lifetime" texts={texts} />}>
        {r.areas.map((a) => (
          <div key={a.id} className="flex flex-col gap-1.5 pb-2">
            <p className="text-[15px] font-bold flex items-center gap-2">
              {a.label}
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${TONE_LABEL[a.tone].className}`}>{TONE_LABEL[a.tone].label}</span>
              {a.activeNow && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800">Active in the current Dasha</span>}
            </p>
            <Words k={`area.${a.id}`} texts={texts} />
            <Words k={`area.${a.id}.${a.tone}`} texts={texts} />
            <ul className="text-[12px] list-disc ps-5">
              {a.reasons.map((x, i) => <li key={i} className={x.good ? 'text-emerald-800' : 'text-rose-800'}>{x.text}</li>)}
            </ul>
          </div>
        ))}
      </Section>

      <Section id="vimshottari" title="Vimshottari Dasha" why="vimshottari" texts={texts}>
        {r.current && (
          <p className="text-[13px]">
            Now: <b>{GRAHA_LABEL[r.current.mahadasha.lord]} Mahadasha</b>, {GRAHA_LABEL[r.current.antardasha.lord]} Antardasha until {formatDay(r.current.antardasha.end)}.
          </p>
        )}
        {r.current && <Words k={`dasha_lord.${r.current.mahadasha.lord}`} texts={texts} heading />}
        {r.current && <Words k={`antardasha.${r.current.mahadasha.lord}.${r.current.antardasha.lord}`} texts={texts} heading />}
        <table className="w-full text-[12px]">
          <tbody>
            {r.vimshottari.mahadashas.map((m) => (
              <tr key={m.lord} className={`border-t border-neutral-100 ${now >= Date.parse(m.start) && now < Date.parse(m.end) ? 'bg-violet-50 font-semibold' : ''}`}>
                <td className="py-1">{GRAHA_LABEL[m.lord]}</td>
                <td>{formatMonthYear(m.start)} to {formatMonthYear(m.end)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section id="sade_sati" title="Sade Sati and Dhaiya" why="sade_sati" texts={texts}>
        <Words k="gochar.sade_sati" texts={texts} />
        <ul className="text-[12px] list-disc ps-5">
          {r.saturn.map((s, i) => (
            <li key={i}>{s.kind === 'sade_sati' ? 'Sade Sati' : `Dhaiya (Saturn ${s.kind === 'dhaiya_4' ? '4th' : '8th'} from Moon)`}: {formatMonthYear(s.start)} to {formatMonthYear(s.end)}</li>
          ))}
        </ul>
      </Section>

      {more.deep?.yearAhead && more.deep.yearAhead.months.length > 0 && <YearAheadSection y={more.deep.yearAhead} texts={texts} />}

      {more.deep && <DeepSections d={more.deep} r={r} texts={texts} />}

      <MoreSections s={more.sections} x={more.extras} texts={texts} />

      {profile.relation === 'self' && <PalmReportSection profileId={profile.id} lang={lang} Section={Section} />}

      {hasSavedHome() && <VastuReportSection profileId={profile.id} lang={lang} Section={Section} />}

      <section className="report-section pt-4 flex flex-col gap-2">
        <Words k="report.closing" texts={texts} />
        <p className="text-[11px] text-neutral-500">Jyotish Mitra follows traditional astrology. Readings are guidance, not guarantees, and they don't replace medical, legal or financial advice.</p>
      </section>
    </article>
    </SpanContext.Provider>
  );
}


/** Round 25: the extra sections in the printed report. */
function MoreSections({ s, x, texts }: { s: ReportSections | null; x: ExtrasReport | null; texts: Record<string, ExplainText> }) {
  const cell = 'border border-neutral-200 px-1.5 py-0.5 text-[11px]';
  const head = `${cell} bg-neutral-100 font-bold`;
  const G = GRAHA_LABEL;
  const signLon = (lon: number) => `${RASHI_NAMES[Math.floor(lon / 30)]} ${formatDegrees(lon % 30)}`;
  return (
    <>
      {x && (
        <Section id="lucky" title="Lucky things" why="lucky" texts={texts}>
          <p className="text-[12px]">Planets: {x.lucky.planets.map((p) => G[p.planet]).join(', ')} · Days: {x.lucky.days.join(', ')} · Numbers: {x.lucky.numbers.join(', ')} · Colours: {x.lucky.colours.join(', ')}</p>
          <p className="text-[12px]">Gemstones: {x.lucky.planets.map((p) => `${p.gemstone} (${G[p.planet]})`).join(', ')}. Please ask a qualified astrologer before wearing any gemstone.</p>
          <p className="text-[12px]">Rudraksha: {x.rudraksha.map((r) => `${r.mukhi} mukhi (${G[r.planet]})`).join(', ')}. Job or business: {x.career.lean === 'job' ? 'leans to a job' : x.career.lean === 'business' ? 'leans to business' : 'both can work'}.</p>
          {x.ishtaDevata && <p className="text-[12px]">Ishta Devata: {x.ishtaDevata.deities.map((d) => d.deity).join(' or ')}.</p>}
          {x.luckyTimes && x.luckyTimes.length > 0 && (
            <p className="text-[12px]">Good hours today (planet hours of your lucky planets): {x.luckyTimes.filter((t) => !t.clashes).map((t) => `${new Date(t.start).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} to ${new Date(t.end).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} (${G[t.lord]})`).join(' · ')}.</p>
          )}
          {x.rudraksha.map((r) => <Words key={r.key} k={r.key} texts={texts} heading />)}
          {x.lucky.keys.map((k) => <Words key={k} k={k} texts={texts} />)}
        </Section>
      )}
      {x?.favourables && (
        <Section id="favourables" title="Favourable and unfavourable things" why="favourables" texts={texts}>
          <p className="text-[12px]">
            Favourable planets: {x.favourables.favourable.planets.map((p) => G[p.planet]).join(', ')} · Days: {x.favourables.favourable.days.join(', ')} · Colours: {x.favourables.favourable.colours.join(', ')} · Directions: {x.favourables.favourable.directions.join(', ')} · Metals: {x.favourables.favourable.metals.join(', ')} · Gods: {x.favourables.favourable.gods.join(', ')}.
          </p>
          {x.favourables.unfavourable.planets.length > 0 && (
            <p className="text-[12px]">
              Less suited for big beginnings: {x.favourables.unfavourable.planets.map((p) => G[p.planet]).join(', ')}{x.favourables.unfavourable.days.length ? ` · Days: ${x.favourables.unfavourable.days.join(', ')}` : ''}{x.favourables.unfavourable.colours.length ? ` · Colours: ${x.favourables.unfavourable.colours.join(', ')}` : ''}{x.favourables.unfavourable.metals.length ? ` · Metals: ${x.favourables.unfavourable.metals.join(', ')}` : ''}.
            </p>
          )}
          {x.favourables.fromMoon && <p className="text-[12px]">Counted from the Moon sign, as the birth time is not known.</p>}
        </Section>
      )}
      {s && (
        <>
          <Section id="ghata" title="Ghata Chakra and Avakahada" why="ghata" texts={texts}>
            <p className="text-[12px]">Ghata (avoid for new starts): {s.ghata.month}; Tithi {s.ghata.tithis.join(', ')}; {s.ghata.weekday}; {NAKSHATRA_NAMES[s.ghata.nakshatra - 1]}; {RASHI_NAMES[s.ghata.sign - 1]}.</p>
            <p className="text-[12px] capitalize">Avakahada: {NAKSHATRA_NAMES[s.avakahada.nakshatra - 1]} pada {s.avakahada.pada}; {RASHI_NAMES[s.avakahada.rashi - 1]}; Varna {s.avakahada.varna}; Vashya {s.avakahada.vashya}; Yoni {s.avakahada.yoni}; Gana {s.avakahada.gana}; Nadi {s.avakahada.nadi}; {s.avakahada.element}{s.avakahada.paya ? `; Paya ${s.avakahada.paya}` : ''}.</p>
          </Section>
          <Section id="jaimini" title="Jaimini Karakas and Arudhas" why="jaimini" texts={texts}>
            <table className="border-collapse"><tbody>
              {s.karakas.chara.map((k) => <tr key={k.planet}><td className={head}>{G[k.planet]}</td><td className={cell}>{k.karaka}</td><td className={cell}>{s.karakas.sthira.find((y) => y.planet === k.planet)?.karaka ?? '—'}</td></tr>)}
            </tbody></table>
            {s.arudhas && <p className="text-[12px]">{s.arudhas.map((a) => `${a.house === 1 ? 'AL' : a.house === 12 ? 'UL' : `A${a.house}`} ${RASHI_NAMES[a.sign - 1]}`).join(' · ')}</p>}
          </Section>
          <Section id="upagrahas" title="Upagrahas" why="upagrahas" texts={texts}>
            <p className="text-[12px]">{s.upagrahas.map((u) => `${u.name} ${signLon(u.longitude)}`).join(' · ')}</p>
          </Section>
          <Section id="avasthas" title="Avasthas" why="avasthas" texts={texts}>
            <table className="border-collapse"><tbody>
              {s.avasthas.map((a) => <tr key={a.planet}><td className={head}>{G[a.planet]}</td><td className={cell}>{a.baladi}</td><td className={cell}>{a.jagradadi ?? '—'}</td><td className={cell}>{a.deeptadi ?? '—'}</td></tr>)}
            </tbody></table>
          </Section>
          {s.bhavaSpashta && (
            <Section id="bhava_spashta" title="Bhava Spashta (Sripati) and Bhava Chalit" why="bhava_spashta" texts={texts}>
              <p className="text-[12px]">{s.bhavaSpashta.houses.map((h) => `${h.house}: ${signLon(h.madhya)}`).join(' · ')}</p>
              <p className="text-[12px]">{s.bhavaSpashta.chalit.filter((c) => c.house !== c.signHouse).map((c) => `${G[c.planet]} in house ${c.house} by Bhava Chalit (sign house ${c.signHouse})`).join('; ') || 'No planet changes house in the Bhava Chalit.'}</p>
            </Section>
          )}
          {s.ishtaKashta && (
            <Section id="strength_more" title="Ishta and Kashta Phala, Bhava Bala" why="strength_more" texts={texts}>
              <p className="text-[12px]">{s.ishtaKashta.map((r) => `${G[r.planet]} ${r.ishta} / ${r.kashta}`).join(' · ')}</p>
              {s.bhavaBala && <p className="text-[12px]">House strength (rupas): {s.bhavaBala.map((b) => `${b.house}: ${b.rupas}`).join(' · ')}</p>}
            </Section>
          )}
          <Section id="dasha_support" title="Dasha support indices" why="dasha_support" texts={texts}>
            <table className="border-collapse"><thead><tr><th className={head}>Planet</th>{s.dashaSupport.areas.map((a) => <th key={a.id} className={head}>{a.label}</th>)}</tr></thead><tbody>
              {s.dashaSupport.rows.map((r) => <tr key={r.planet}><td className={head}>{G[r.planet]}</td>{s.dashaSupport.areas.map((a) => <td key={a.id} className={cell}>{r.scores[a.id]}</td>)}</tr>)}
            </tbody></table>
            <p className="text-[11px] text-neutral-500">From -100 to +100. Our own score from placement and meaning; not percentages and not Shadbala.</p>
          </Section>
          <Section id="shodasha" title="Shodasha Varga" why="shodasha" texts={texts}>
            <table className="border-collapse"><thead><tr><th className={head}>Varga</th>{(['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as const).map((g) => <th key={g} className={head}>{G[g].slice(0, 2)}</th>)}</tr></thead><tbody>
              {s.shodasha.table.map((row) => <tr key={row.varga}><td className={head}>{row.varga}</td>{(['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as const).map((g) => <td key={g} className={cell}>{RASHI_NAMES[row.signs[g] - 1].slice(0, 3)}</td>)}</tr>)}
            </tbody></table>
            <p className="text-[12px]">Vimshopaka (out of 20): {s.shodasha.vimshopaka.map((v) => `${G[v.planet]} ${v.points}`).join(' · ')}</p>
          </Section>
        </>
      )}
    </>
  );
}

type More = { sections: ReportSections | null; extras: ExtrasReport | null; deep: DeepData | null };

/** Round 42: the parts of this report, in the order they are printed. */
function reportContents(r: FullReport, more: More): Array<{ id: string; title: string }> {
  const s = more.sections;
  const x = more.extras;
  const list: Array<{ id: string; title: string } | false | null | undefined> = [
    { id: 'glance', title: 'Your chart at a glance' },
    { id: 'intro', title: 'How to read this report' },
    { id: 'basics', title: 'Birth details' },
    { id: 'charts', title: 'Birth chart and Navamsa' },
    { id: 'planets', title: 'The planets' },
    { id: 'houses', title: 'The twelve houses' },
    { id: 'yogas', title: 'Yogas' },
    r.analysis.shadbala && { id: 'shadbala', title: 'Planet strength (Shadbala)' },
    { id: 'areas', title: 'Life areas' },
    { id: 'vimshottari', title: 'Vimshottari Dasha' },
    { id: 'sade_sati', title: 'Sade Sati and Dhaiya' },
    ...(more.deep ? deepContents(more.deep, r) : []),
    x && { id: 'lucky', title: 'Lucky things' },
    x?.favourables && { id: 'favourables', title: 'Favourable and unfavourable things' },
    s && { id: 'ghata', title: 'Ghata Chakra and Avakahada' },
    s && { id: 'jaimini', title: 'Jaimini Karakas and Arudhas' },
    s && { id: 'upagrahas', title: 'Upagrahas' },
    s && { id: 'avasthas', title: 'Avasthas' },
    s?.bhavaSpashta && { id: 'bhava_spashta', title: 'Bhava Spashta and Bhava Chalit' },
    s?.ishtaKashta && { id: 'strength_more', title: 'Ishta and Kashta Phala, Bhava Bala' },
    s && { id: 'dasha_support', title: 'Dasha support indices' },
    s && { id: 'shodasha', title: 'Shodasha Varga' },
  ];
  return list.filter((e): e is { id: string; title: string } => !!e);
}

function Contents({ r, more }: { r: FullReport; more: More }) {
  const items = reportContents(r, more);
  return (
    <section className="report-section report-contents flex flex-col gap-2 py-4 border-b border-neutral-200">
      <h2 className="text-lg font-bold text-violet-800">Contents</h2>
      <ol className="text-[13px] list-decimal ps-6 columns-1 sm:columns-2 gap-6">
        {items.map((e) => <li key={e.id} className="py-0.5 break-inside-avoid"><a href={`#report-${e.id}`} className="text-neutral-900 no-underline hover:underline">{e.title}</a></li>)}
      </ol>
    </section>
  );
}

/** Round 42: one page with the main points, for someone who reads nothing else. */
function Glance({ profile, r, more, texts }: { profile: ReportProfile; r: FullReport; more: More; texts: Record<string, ExplainText> }) {
  const c = r.chart;
  const now = Date.now();
  const G = GRAHA_LABEL;
  const rows = r.analysis.shadbala?.rows ?? [];
  const byRatio = [...rows].sort((a, b) => b.ratio - a.ratio);
  const sade = r.saturn.find((x) => now >= Date.parse(x.start) && now < Date.parse(x.end));
  const nextSade = r.saturn.find((x) => x.kind === 'sade_sati' && Date.parse(x.start) > now);
  const doshas = more.deep?.doshas?.doshas.filter((d) => d.present) ?? null;
  const good = r.areas.filter((a) => a.tone === 'supportive').map((a) => a.label);
  const care = r.areas.filter((a) => a.tone === 'challenging').map((a) => a.label);
  const yk = more.deep?.basics?.functional.yogakaraka ?? [];
  const x = more.extras;
  const tj = more.deep?.varsha?.tajaka;
  const ya = more.deep?.yearAhead;
  const line = (label: string, value: React.ReactNode) => (
    <p className="text-[13px] leading-relaxed"><b>{label}:</b> {value}</p>
  );
  return (
    <section id="report-glance" className="report-section report-glance flex flex-col gap-2 py-4 border-b border-neutral-200">
      <h2 className="text-lg font-bold text-violet-800">Your chart at a glance</h2>
      <Words k="report.glance" texts={texts} />
      <div className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 flex flex-col gap-1 report-why">
        {c.lagna && line('Rising sign (Lagna)', `${RASHI_NAMES[c.lagna.rashi - 1]}: how you look and meet the world`)}
        {line('Moon sign (Rashi)', `${RASHI_NAMES[c.summary.moonRashi - 1]}: your mind and feelings`)}
        {line('Birth star (Nakshatra)', `${NAKSHATRA_NAMES[c.summary.birthNakshatra - 1]}, pada ${c.summary.birthPada}`)}
        {r.current && line('Running now', `${G[r.current.mahadasha.lord]} Mahadasha until ${formatMonthYear(r.current.mahadasha.end)}, with ${G[r.current.antardasha.lord]} Antardasha until ${formatDay(r.current.antardasha.end)}`)}
        {byRatio.length > 0 && line('Strongest planets', `${byRatio.slice(0, 2).map((p) => G[p.planet]).join(' and ')}; needing support: ${byRatio.filter((p) => p.ratio < 1).map((p) => G[p.planet]).join(', ') || 'none'}`)}
        {yk.length > 0 && line('Yogakaraka (best friend for your Lagna)', yk.map((p) => G[p]).join(', '))}
        {line('Main yogas', r.analysis.yogas.length ? r.analysis.yogas.slice(0, 6).map((y) => y.name).join(', ') : 'none from our list')}
        {doshas && line('Doshas', doshas.length ? doshas.map((d) => d.label).join(', ') : 'none present')}
        {line('Saturn', sade ? `${sade.kind === 'sade_sati' ? 'Sade Sati' : 'Dhaiya'} is running until ${formatMonthYear(sade.end)}` : nextSade ? `no Sade Sati now; the next one starts ${formatMonthYear(nextSade.start)}` : 'no Sade Sati now')}
        {good.length > 0 && line('Supportive areas', good.join(', '))}
        {care.length > 0 && line('Areas that need care', care.join(', '))}
        {tj && line(`This year (${more.deep!.varsha!.varshaphal.year})`, `lord of the year ${G[tj.yearLord.lord]}, Muntha in the ${ord(tj.muntha.house)} house`)}
        {ya && ya.summary.bestMonths.length > 0 && line('Strongest months ahead', ya.summary.bestMonths.map(monthName).join(', '))}
        {x && line('Lucky', `${x.lucky.planets.map((p) => G[p.planet]).join(', ')} · ${x.lucky.days.join(', ')} · colours ${x.lucky.colours.join(', ')}`)}
      </div>
      <p className="text-[11px] text-neutral-500">{profile.name}'s main points. Each is explained in its own part of this report.</p>
    </section>
  );
}
