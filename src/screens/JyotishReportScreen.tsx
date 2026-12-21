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
import {
  formatDay, formatDegrees, formatMonthYear, getExtras, getFullReport, getJyotishLang, getLanguages, getReportSections, getTexts, setJyotishLang, vargaAsChart,
  DIGNITY_LABEL, NAKSHATRA_NAMES, RASHI_NAMES,
  type ExplainText, type ExtrasReport, type FullReport, type Language, type ReportProfile, type ReportSections,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';

const GRAHA_LABEL: Record<string, string> = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu',
};
const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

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
  @page { margin: 14mm; }
  html, body { height: auto !important; min-height: 0 !important; overflow: visible !important; background: #fff !important; }
  body > *:not(#jyotish-print-root) { display: none !important; }
  #jyotish-print-root { display: block !important; position: static !important; }
  #jyotish-print-root article { max-width: none !important; border-radius: 0 !important; padding: 0 !important; }
  .report-no-print { display: none !important; }
  .report-section { break-inside: avoid; }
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
  const [more, setMore] = useState<{ sections: ReportSections | null; extras: ExtrasReport | null }>({ sections: null, extras: null });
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
        const [t, sec, ex] = await Promise.all([
          getTexts(d.report.keys, lang),
          getReportSections(id).then((x) => x.sections).catch(() => null),
          getExtras(id).catch(() => null),
        ]);
        if (!live) return;
        setMore({ sections: sec, extras: ex });
        setData(d);
        setTexts(t);
        setState('ready');
      })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [id, lang, reload]);

  const rtl = languages.find((l) => l.code === lang)?.rtl ?? false;
  const missing = data ? data.report.keys.filter((k) => !texts[k]).length : 0;

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <style>{PRINT_CSS}</style>
      <header className="report-no-print sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.report', 'Full report')}</h1>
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

function Words({ k, texts, heading }: { k: string; texts: Record<string, ExplainText>; heading?: boolean }) {
  const t = texts[k];
  if (!t) return null;
  return (
    <div className="flex flex-col gap-1">
      {heading && (
        <p className="font-bold text-[15px] flex items-center gap-2">
          {t.title}
          {t.tone && <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${TONE_LABEL[t.tone].className}`}>{TONE_LABEL[t.tone].label}</span>}
        </p>
      )}
      <p className="text-[13px] leading-relaxed">{t.simple}</p>
      {t.detail && <p className="text-[12px] leading-relaxed text-neutral-600">{t.detail}</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="report-section flex flex-col gap-3 py-4 border-b border-neutral-200">
      <h2 className="text-lg font-bold text-violet-800">{title}</h2>
      {children}
    </section>
  );
}

function ReportBody({ profile, r, texts, rtl, lang, more }: { profile: ReportProfile; r: FullReport; texts: Record<string, ExplainText>; rtl: boolean; lang: string; more: { sections: ReportSections | null; extras: ExtrasReport | null } }) {
  const c = r.chart;
  const d9 = useMemo(() => {
    const v = r.analysis.vargas.find((x) => x.varga === 'D9');
    return v ? vargaAsChart(c, v) : null;
  }, [r, c]);
  const now = Date.now();

  return (
    <article dir={rtl ? 'rtl' : 'ltr'} lang={lang} className="bg-white text-neutral-900 rounded-2xl p-5 max-w-3xl mx-auto">
      <header className="report-section text-center flex flex-col gap-1 pb-4 border-b border-neutral-200">
        <p className="text-xs tracking-widest text-violet-700 font-bold">JYOTISH MITRA</p>
        <h1 className="text-2xl font-bold">{profile.name}</h1>
        <p className="text-sm text-neutral-600">
          Born {formatDay(`${profile.date}T12:00:00Z`)}{profile.time ? `, ${profile.time}` : ', time unknown'}{profile.placeLabel ? `, ${profile.placeLabel}` : ''}
        </p>
        <p className="text-[11px] text-neutral-500">Report made {formatDay(r.generatedAt)}. Lahiri ayanamsha, {c.settings.nodeType} Rahu, whole-sign houses.</p>
      </header>

      <Section title="How to read this report">
        <Words k="report.intro" texts={texts} />
        <Words k="disclaimer.general" texts={texts} />
      </Section>

      <Section title="Birth details">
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

      <Section title="Birth chart and Navamsa">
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

      <Section title="The planets">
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

      <Section title="The twelve houses">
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

      <Section title="Yogas">
        {r.analysis.yogas.length === 0 && <p className="text-[13px]">No classical Yoga from our list is formed in this chart.</p>}
        {r.analysis.yogas.map((y) => (
          <div key={y.id} className="flex flex-col gap-1">
            <p className="text-[13px]"><b>{y.name}</b>: {y.because}</p>
            <Words k={`yoga.${y.id}`} texts={texts} />
          </div>
        ))}
      </Section>

      {r.analysis.shadbala && (
        <Section title="Planet strength (Shadbala)">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]">
            {r.analysis.shadbala.rows.map((p) => (
              <p key={p.planet}><b>{GRAHA_LABEL[p.planet]}:</b> {p.rupas.toFixed(2)} rupas {p.ratio >= 1 ? '(strong)' : '(below needed)'}</p>
            ))}
          </div>
        </Section>
      )}

      <Section title="Life areas">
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

      <Section title="Vimshottari Dasha">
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

      <Section title="Sade Sati and Dhaiya">
        <Words k="gochar.sade_sati" texts={texts} />
        <ul className="text-[12px] list-disc ps-5">
          {r.saturn.map((s, i) => (
            <li key={i}>{s.kind === 'sade_sati' ? 'Sade Sati' : `Dhaiya (Saturn ${s.kind === 'dhaiya_4' ? '4th' : '8th'} from Moon)`}: {formatMonthYear(s.start)} to {formatMonthYear(s.end)}</li>
          ))}
        </ul>
      </Section>

      <MoreSections s={more.sections} x={more.extras} />

      <section className="report-section pt-4 flex flex-col gap-2">
        <Words k="report.closing" texts={texts} />
        <p className="text-[11px] text-neutral-500">Jyotish Mitra follows traditional astrology. Readings are guidance, not guarantees, and they don't replace medical, legal or financial advice.</p>
      </section>
    </article>
  );
}

/** Round 25: the extra sections in the printed report. */
function MoreSections({ s, x }: { s: ReportSections | null; x: ExtrasReport | null }) {
  const cell = 'border border-neutral-200 px-1.5 py-0.5 text-[11px]';
  const head = `${cell} bg-neutral-100 font-bold`;
  const G = GRAHA_LABEL;
  const signLon = (lon: number) => `${RASHI_NAMES[Math.floor(lon / 30)]} ${formatDegrees(lon % 30)}`;
  return (
    <>
      {x && (
        <Section title="Lucky things">
          <p className="text-[12px]">Planets: {x.lucky.planets.map((p) => G[p.planet]).join(', ')} · Days: {x.lucky.days.join(', ')} · Numbers: {x.lucky.numbers.join(', ')} · Colours: {x.lucky.colours.join(', ')}</p>
          <p className="text-[12px]">Gemstones: {x.lucky.planets.map((p) => `${p.gemstone} (${G[p.planet]})`).join(', ')}. Please ask a qualified astrologer before wearing any gemstone.</p>
          <p className="text-[12px]">Rudraksha: {x.rudraksha.map((r) => `${r.mukhi} mukhi (${G[r.planet]})`).join(', ')}. Job or business: {x.career.lean === 'job' ? 'leans to a job' : x.career.lean === 'business' ? 'leans to business' : 'both can work'}.</p>
          {x.ishtaDevata && <p className="text-[12px]">Ishta Devata: {x.ishtaDevata.deities.map((d) => d.deity).join(' or ')}.</p>}
        </Section>
      )}
      {x?.favourables && (
        <Section title="Favourable and unfavourable things">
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
          <Section title="Ghata Chakra and Avakahada">
            <p className="text-[12px]">Ghata (avoid for new starts): {s.ghata.month}; Tithi {s.ghata.tithis.join(', ')}; {s.ghata.weekday}; {NAKSHATRA_NAMES[s.ghata.nakshatra - 1]}; {RASHI_NAMES[s.ghata.sign - 1]}.</p>
            <p className="text-[12px] capitalize">Avakahada: {NAKSHATRA_NAMES[s.avakahada.nakshatra - 1]} pada {s.avakahada.pada}; {RASHI_NAMES[s.avakahada.rashi - 1]}; Varna {s.avakahada.varna}; Vashya {s.avakahada.vashya}; Yoni {s.avakahada.yoni}; Gana {s.avakahada.gana}; Nadi {s.avakahada.nadi}; {s.avakahada.element}{s.avakahada.paya ? `; Paya ${s.avakahada.paya}` : ''}.</p>
          </Section>
          <Section title="Jaimini Karakas and Arudhas">
            <table className="border-collapse"><tbody>
              {s.karakas.chara.map((k) => <tr key={k.planet}><td className={head}>{G[k.planet]}</td><td className={cell}>{k.karaka}</td><td className={cell}>{s.karakas.sthira.find((y) => y.planet === k.planet)?.karaka ?? '—'}</td></tr>)}
            </tbody></table>
            {s.arudhas && <p className="text-[12px]">{s.arudhas.map((a) => `${a.house === 1 ? 'AL' : a.house === 12 ? 'UL' : `A${a.house}`} ${RASHI_NAMES[a.sign - 1]}`).join(' · ')}</p>}
          </Section>
          <Section title="Upagrahas">
            <p className="text-[12px]">{s.upagrahas.map((u) => `${u.name} ${signLon(u.longitude)}`).join(' · ')}</p>
          </Section>
          <Section title="Avasthas">
            <table className="border-collapse"><tbody>
              {s.avasthas.map((a) => <tr key={a.planet}><td className={head}>{G[a.planet]}</td><td className={cell}>{a.baladi}</td><td className={cell}>{a.jagradadi ?? '—'}</td><td className={cell}>{a.deeptadi ?? '—'}</td></tr>)}
            </tbody></table>
          </Section>
          {s.bhavaSpashta && (
            <Section title="Bhava Spashta (Sripati) and Bhava Chalit">
              <p className="text-[12px]">{s.bhavaSpashta.houses.map((h) => `${h.house}: ${signLon(h.madhya)}`).join(' · ')}</p>
              <p className="text-[12px]">{s.bhavaSpashta.chalit.filter((c) => c.house !== c.signHouse).map((c) => `${G[c.planet]} in house ${c.house} by Bhava Chalit (sign house ${c.signHouse})`).join('; ') || 'No planet changes house in the Bhava Chalit.'}</p>
            </Section>
          )}
          {s.ishtaKashta && (
            <Section title="Ishta and Kashta Phala, Bhava Bala">
              <p className="text-[12px]">{s.ishtaKashta.map((r) => `${G[r.planet]} ${r.ishta} / ${r.kashta}`).join(' · ')}</p>
              {s.bhavaBala && <p className="text-[12px]">House strength (rupas): {s.bhavaBala.map((b) => `${b.house}: ${b.rupas}`).join(' · ')}</p>}
            </Section>
          )}
          <Section title="Dasha support indices">
            <table className="border-collapse"><thead><tr><th className={head}>Planet</th>{s.dashaSupport.areas.map((a) => <th key={a.id} className={head}>{a.label}</th>)}</tr></thead><tbody>
              {s.dashaSupport.rows.map((r) => <tr key={r.planet}><td className={head}>{G[r.planet]}</td>{s.dashaSupport.areas.map((a) => <td key={a.id} className={cell}>{r.scores[a.id]}</td>)}</tr>)}
            </tbody></table>
            <p className="text-[11px] text-neutral-500">From -100 to +100. Our own score from placement and meaning; not percentages and not Shadbala.</p>
          </Section>
          <Section title="Shodasha Varga">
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
