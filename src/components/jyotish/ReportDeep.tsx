/**
 * Jyotish Mitra round 42 — the rest of the full report.
 *
 * The PDF now carries everything the app works out for a chart, not only the
 * first screens: doshas and remedies, every Dasha (with Antardasha dates),
 * Ashtakavarga tables, KP, Nadi, Lal Kitab, the 100-year outline, today's
 * transits, this year's Varshaphal, the chakras, functional planets, Argala,
 * Nabhasa and all the divisional charts. Each part opens with a short "What
 * this means for you" in plain words (catalog keys report.why.*), the way an
 * astrologer would explain it across the table.
 *
 * Everything is fetched from the same endpoints the screens use; any part that
 * fails to load is simply left out, so the report still prints.
 */
import React from 'react';
import { KundliChart } from './KundliChart';
import { TONE_LABEL } from './ExplainSheet';
import {
  formatDay, formatDegrees, formatMonthYear, getBookExtras, getChakras, getChartBasics, getDashas, getDoshas, getForecast100,
  getLalKitab, getNadi, getPanchangPlace, getSignDashas, getTransits, getVarshaphalFull, getYearAhead, todayIn, vargaAsChart,
  NAKSHATRA_NAMES, RASHI_NAMES,
  type BirthChart, type BookExtras, type ChartBasics, type ChakrasReport, type DashaReport, type DoshaReport, type ExplainText,
  type ExtrasReport, type ForecastYear, type FullReport, type LalKitabReport, type NadiReading, type SignDashasReport,
  type TajakaYear, type TransitReport, type Varshaphal, type YearAhead,
} from '../../lib/jyotishApi';

export const GRAHA_LABEL: Record<string, string> = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu',
};
export const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th'}`;
const G = (g: string) => GRAHA_LABEL[g] ?? g.charAt(0).toUpperCase() + g.slice(1);
const R = (s: number) => RASHI_NAMES[s - 1] ?? '—';
const range = (a: string, b: string) => `${formatMonthYear(a)} to ${formatMonthYear(b)}`;

export interface DeepData {
  doshas: DoshaReport | null;
  dashas: DashaReport | null;
  signDashas: SignDashasReport | null;
  book: BookExtras | null;
  basics: ChartBasics | null;
  chakras: ChakrasReport | null;
  transits: TransitReport | null;
  varsha: { varshaphal: Varshaphal; tajaka: TajakaYear | null } | null;
  nadi: NadiReading | null;
  lalKitab: LalKitabReport | null;
  forecast: ForecastYear[] | null;
  /** Round 47: twelve months from this month. */
  yearAhead: YearAhead | null;
}

const quiet = <T,>(p: Promise<T>): Promise<T | null> => p.catch(() => null);

/** Everything the deeper parts need, fetched side by side. A part that fails is left out. */
export async function loadDeep(id: string, now = new Date()): Promise<DeepData> {
  const place = getPanchangPlace();
  const [doshas, dashas, signDashas, book, basics, chakras, transits, varsha, nadi, lalKitab, forecast, yearAhead] = await Promise.all([
    quiet(getDoshas(id).then((x) => x.report)),
    quiet(getDashas(id)),
    quiet(getSignDashas(id)),
    quiet(getBookExtras(id).then((x) => x.extras)),
    quiet(getChartBasics(id)),
    quiet(getChakras(id)),
    quiet(getTransits(id, undefined, 3)),
    quiet(getVarshaphalFull(id, now.getFullYear())),
    quiet(getNadi(id).then((x) => x.nadi)),
    quiet(getLalKitab(id).then((x) => x.lalKitab)),
    quiet(getForecast100(id).then((x) => x.years)),
    quiet(getYearAhead(id, todayIn(place.timeZone), place)),
  ]);
  return { doshas, dashas, signDashas, book, basics, chakras, transits, varsha, nadi, lalKitab, forecast, yearAhead };
}

/** The explanation keys the deeper parts show, to fetch with the report's own keys. */
export function deepKeys(d: DeepData, x: ExtrasReport | null): string[] {
  const k = new Set<string>();
  const add = (v: string | undefined | null) => { if (v) k.add(v); };
  d.doshas?.doshas.forEach((s) => s.keys.forEach(add));
  d.doshas?.weakPlanets.forEach((w) => w.keys.forEach(add));
  if (d.nadi) {
    d.nadi.keys.forEach(add);
    d.nadi.combinations.forEach((c) => add(c.key));
    d.nadi.year.links.forEach((c) => add(c.key));
    d.nadi.karakas.forEach((c) => add(c.key));
  }
  d.lalKitab?.planets.forEach((p) => p.keys.forEach(add));
  if (d.basics) {
    d.basics.functional.keys.forEach(add);
    add(d.basics.badhaka.key);
  }
  if (d.signDashas?.dashas) Object.values(d.signDashas.dashas).forEach((s) => add(s.key));
  d.signDashas?.kalachakra?.keys.forEach(add);
  if (d.book) {
    add(d.book.argala.key);
    add(d.book.ashtottari.key);
    add(d.book.kp?.marriage.key);
  }
  if (d.chakras) {
    add(d.chakras.sarvatobhadra.key);
    d.chakras.sudarshana.keys.forEach(add);
    add(d.chakras.kota.key);
    d.chakras.kota.keys?.forEach(add);
  }
  if (d.varsha?.tajaka) {
    const tj = d.varsha.tajaka;
    Object.values(tj.keys).forEach(add);
    add(tj.muntha.key);
    add(tj.yearLord.key);
    tj.yogas.forEach((y) => add(y.key));
  }
  d.yearAhead?.keys.forEach(add);
  x?.rudraksha.forEach((r) => add(r.key));
  x?.lucky.keys.forEach(add);
  return [...k];
}

// ---------------------------------------------------------------- building blocks

export function Words({ k, texts, heading }: { k: string; texts: Record<string, ExplainText>; heading?: boolean }) {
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

/** "What this means for you": the plain-words opening of a part. */
export function Why({ id, texts }: { id: string; texts: Record<string, ExplainText> }) {
  const t = texts[`report.why.${id}`];
  if (!t) return null;
  return (
    <div className="report-why rounded-xl bg-violet-50 border border-violet-200 px-3 py-2 flex flex-col gap-1">
      <p className="text-[11px] font-bold tracking-wide text-violet-800 uppercase">{t.title || 'What this means for you'}</p>
      <p className="text-[13px] leading-relaxed text-neutral-800">{t.simple}</p>
      {t.detail && <p className="text-[12px] leading-relaxed text-neutral-600">{t.detail}</p>}
    </div>
  );
}

/**
 * Round 48: what time a part of the report covers ("Whole life", "Next 12
 * months: January 2027 to December 2027" …). The report screen provides it,
 * so every Section shows its label without each call passing one.
 */
export const SpanContext = React.createContext<(id: string) => string | null>(() => null);

export function Section({ id, title, why, texts, lead, children }: { id?: string; title: string; why?: string; texts?: Record<string, ExplainText>; lead?: React.ReactNode; children: React.ReactNode }) {
  const spanFor = React.useContext(SpanContext);
  const span = id ? spanFor(id) : null;
  return (
    <section id={id ? `report-${id}` : undefined} className="report-section flex flex-col gap-3 py-4 border-b border-neutral-200">
      <h2 className="text-lg font-bold text-violet-800 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>{title}</span>
        {span && <span className="report-span text-[10px] font-bold px-2 py-0.5 rounded-full border border-violet-200 bg-violet-50 text-violet-700">{span}</span>}
      </h2>
      {lead && <div className="report-lead text-neutral-600 -mt-1">{lead}</div>}
      {why && texts && <Why id={why} texts={texts} />}
      {children}
    </section>
  );
}

const cell = 'border border-neutral-200 px-1.5 py-0.5 text-[11px]';
const head = `${cell} bg-neutral-100 font-bold`;
const PLANETS7 = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'] as const;

/** The table of contents: which deeper parts this chart has. */
export function deepContents(d: DeepData, r: FullReport): Array<{ id: string; title: string }> {
  const out: Array<{ id: string; title: string }> = [];
  const push = (ok: unknown, id: string, title: string) => { if (ok) out.push({ id, title }); };
  push(d.yearAhead?.months.length, 'year_ahead', 'This year, month by month');
  push(d.doshas, 'doshas', 'Doshas');
  push(d.doshas, 'remedies', 'Remedies');
  push(r.vimshottari.mahadashas.length, 'antardasha', 'Antardasha dates');
  push(d.dashas?.yogini.length, 'yogini', 'Yogini Dasha');
  push(d.dashas?.char?.length, 'char', 'Chara Dasha');
  push(d.signDashas?.dashas, 'sign_dashas', 'Narayana, Kendradi, Sudasa and Drig Dashas');
  push(d.signDashas?.kalachakra, 'kalachakra', 'Kalachakra Dasha');
  push(d.book?.ashtottari, 'ashtottari', 'Ashtottari Dasha');
  push(true, 'ashtakavarga', 'Ashtakavarga');
  push(r.analysis.kp, 'kp', 'KP: cusps, significators and ruling planets');
  push(d.nadi, 'nadi', 'Nadi reading');
  push(d.lalKitab, 'lal_kitab', 'Lal Kitab');
  push(d.forecast?.length, 'forecast100', 'Your 100-year outline');
  push(d.transits, 'transits', 'Transits now');
  push(d.varsha, 'varshaphal', `Varshaphal ${d.varsha?.varshaphal.year ?? ''}`.trim());
  push(d.chakras, 'chakras', 'Chakras');
  push(d.basics, 'functional', 'Functional planets and Yogakaraka');
  push(d.book, 'argala', 'Argala');
  push(d.book?.nabhasa.length, 'nabhasa', 'Nabhasa yogas');
  push(r.analysis.vargas.length > 2, 'vargas', 'Divisional charts');
  return out;
}

function chartStyle(): 'north' | 'south' {
  try { return localStorage.getItem('skrim_jyotish_chart_style') === 'south' ? 'south' : 'north'; } catch { return 'north'; }
}

function SmallChart({ chart, label }: { chart: BirthChart; label: string }) {
  return (
    <div className="report-chart rounded-xl bg-[#12121c] p-2">
      <p className="text-center text-xs text-white/70 mb-1">{label}</p>
      <KundliChart chart={chart} style={chartStyle()} onHouse={() => undefined} />
    </div>
  );
}

const VARGA_MEANING: Record<string, string> = {
  D2: 'wealth', D3: 'brothers and sisters', D4: 'home and property', D7: 'children', D10: 'career', D12: 'parents',
  D16: 'vehicles and comforts', D20: 'spiritual practice', D24: 'learning', D27: 'strengths and weaknesses',
  D30: 'troubles to guard against', D40: "mother's side", D45: "father's side", D60: 'past karma',
};

// ---------------------------------------------------------------- the parts

export function DeepSections({ d, r, texts, now = Date.now() }: { d: DeepData; r: FullReport; texts: Record<string, ExplainText>; now?: number }) {
  const c = r.chart;
  const W = (k: string, heading = false) => <Words k={k} texts={texts} heading={heading} />;
  const active = (a: string, b: string) => now >= Date.parse(a) && now < Date.parse(b);

  return (
    <>
      {d.doshas && (
        <Section id="doshas" title="Doshas" why="doshas" texts={texts}>
          {d.doshas.doshas.map((s) => (
            <div key={s.id} className="flex flex-col gap-1">
              <p className="text-[13px]"><b>{s.label}:</b> {s.present ? 'present' : 'not present'}. {s.detail}</p>
              {s.present && s.softenedBy.length > 0 && <p className="text-[12px] text-emerald-800">Softened by: {s.softenedBy.join('; ')}.</p>}
              {s.keys.map((k) => <React.Fragment key={k}>{W(k)}</React.Fragment>)}
            </div>
          ))}
          {d.doshas.notes.map((n, i) => <p key={i} className="text-[12px] text-neutral-600">{n}</p>)}
        </Section>
      )}

      {d.doshas && (
        <Section id="remedies" title="Remedies" why="remedies" texts={texts}>
          {d.doshas.weakPlanets.length === 0 && <p className="text-[13px]">No planet in your chart is weak enough to need a special remedy. Regular prayer and good habits are enough.</p>}
          {d.doshas.weakPlanets.map((w) => (
            <div key={w.planet} className="flex flex-col gap-1">
              <p className="text-[13px]"><b>{G(w.planet)}:</b> {w.why}</p>
              {w.keys.map((k) => <React.Fragment key={k}>{W(k)}</React.Fragment>)}
            </div>
          ))}
          <p className="text-[11px] text-neutral-500">Remedies support your own effort; they are not a cure and promise no result. Please ask a qualified astrologer before wearing any gemstone.</p>
        </Section>
      )}

      <Section id="antardasha" title="Antardasha dates">
        <p className="text-[12px] text-neutral-600">Each planet period (Mahadasha) is split into nine sub-periods (Antardashas). The one running now is marked.</p>
        {r.vimshottari.mahadashas.map((m) => (
          <div key={m.lord + m.start} className="report-keep">
            <p className={`text-[12px] font-bold ${active(m.start, m.end) ? 'text-violet-800' : ''}`}>{G(m.lord)} Mahadasha, {range(m.start, m.end)}</p>
            <p className="text-[11px] leading-relaxed">
              {m.antardashas.map((a, i) => (
                <span key={i} className={active(a.start, a.end) ? 'font-bold bg-violet-100' : ''}>{i ? ' · ' : ''}{G(a.lord)} to {formatDay(a.end)}</span>
              ))}
            </p>
          </div>
        ))}
      </Section>

      {d.dashas && d.dashas.yogini.length > 0 && (
        <Section id="yogini" title="Yogini Dasha" why="yogini" texts={texts}>
          <table className="border-collapse"><tbody>
            {d.dashas.yogini.map((y, i) => (
              <tr key={i} className={active(y.start, y.end) ? 'bg-violet-50 font-semibold' : ''}>
                <td className={head}>{y.lord}</td><td className={cell}>{G(y.planet)}</td><td className={cell}>{range(y.start, y.end)}</td>
              </tr>
            ))}
          </tbody></table>
        </Section>
      )}

      {d.dashas?.char && d.dashas.char.length > 0 && (
        <Section id="char" title="Chara Dasha (Jaimini)" why="char" texts={texts}>
          <table className="border-collapse"><tbody>
            {d.dashas.char.map((p, i) => (
              <tr key={i} className={active(p.start, p.end) ? 'bg-violet-50 font-semibold' : ''}>
                <td className={head}>{R(p.sign)}</td><td className={cell}>{p.years} years</td><td className={cell}>{range(p.start, p.end)}</td>
              </tr>
            ))}
          </tbody></table>
        </Section>
      )}

      {d.signDashas?.dashas && (
        <Section id="sign_dashas" title="Narayana, Kendradi, Sudasa and Drig Dashas" why="sign_dashas" texts={texts}>
          {(['narayana', 'kendradi', 'sudasa', 'drig'] as const).map((id) => {
            const s = d.signDashas!.dashas![id];
            return (
              <div key={id} className="report-keep flex flex-col gap-1">
                <p className="text-[13px] font-bold capitalize">{id} Dasha{s.running ? `: now ${R(s.running.sign)} until ${formatMonthYear(s.running.end)}` : ''}</p>
                <p className="text-[11px] leading-relaxed">
                  {s.periods.filter((p) => p.cycle === 1).map((p, i) => (
                    <span key={i} className={active(p.start, p.end) ? 'font-bold bg-violet-100' : ''}>{i ? ' · ' : ''}{R(p.sign)} {range(p.start, p.end)}</span>
                  ))}
                </p>
                {W(s.key)}
              </div>
            );
          })}
        </Section>
      )}

      {d.signDashas?.kalachakra && (
        <Section id="kalachakra" title="Kalachakra Dasha" why="kalachakra" texts={texts}>
          <p className="text-[12px]">
            {d.signDashas.kalachakra.group === 'savya' ? 'Savya (forward)' : 'Apasavya (backward)'} group, from {NAKSHATRA_NAMES[d.signDashas.kalachakra.nakshatra - 1]} pada {d.signDashas.kalachakra.pada}. Deha (body): {R(d.signDashas.kalachakra.deha)}. Jeeva (life): {R(d.signDashas.kalachakra.jeeva)}.
          </p>
          <table className="border-collapse"><tbody>
            {d.signDashas.kalachakra.periods.map((p, i) => (
              <tr key={i} className={active(p.start, p.end) ? 'bg-violet-50 font-semibold' : ''}>
                <td className={head}>{R(p.sign)}</td><td className={cell}>{G(p.lord)}</td><td className={cell}>{p.years} yrs</td><td className={cell}>{range(p.start, p.end)}</td>
                <td className={cell}>{p.gati ? `${p.gati} jump` : ''}{p.deha ? ' Deha' : ''}{p.jeeva ? ' Jeeva' : ''}</td>
              </tr>
            ))}
          </tbody></table>
          {d.signDashas.kalachakra.keys.map((k) => <React.Fragment key={k}>{W(k)}</React.Fragment>)}
        </Section>
      )}

      {d.book?.ashtottari && (
        <Section id="ashtottari" title="Ashtottari Dasha" why="ashtottari" texts={texts}>
          <table className="border-collapse"><tbody>
            {d.book.ashtottari.mahadashas.map((m, i) => (
              <tr key={i} className={active(m.start, m.end) ? 'bg-violet-50 font-semibold' : ''}>
                <td className={head}>{G(m.lord)}</td><td className={cell}>{m.years} yrs</td><td className={cell}>{range(m.start, m.end)}</td>
              </tr>
            ))}
          </tbody></table>
        </Section>
      )}

      <Section id="ashtakavarga" title="Ashtakavarga" why="ashtakavarga" texts={texts}>
        <table className="border-collapse">
          <thead><tr><th className={head}>Planet</th>{RASHI_NAMES.map((n) => <th key={n} className={head}>{n.slice(0, 3)}</th>)}<th className={head}>Total</th></tr></thead>
          <tbody>
            {PLANETS7.map((p) => {
              const row = r.analysis.ashtakavarga.bhinna[p];
              return <tr key={p}><td className={head}>{G(p)}</td>{row.map((v, i) => <td key={i} className={cell}>{v}</td>)}<td className={head}>{row.reduce((a, b) => a + b, 0)}</td></tr>;
            })}
            <tr><td className={head}>All (Sarva)</td>{r.analysis.ashtakavarga.sarva.map((v, i) => <td key={i} className={`${cell} font-bold ${v >= 28 ? 'text-emerald-800' : v < 25 ? 'text-rose-800' : ''}`}>{v}</td>)}<td className={head}>{r.analysis.ashtakavarga.sarva.reduce((a, b) => a + b, 0)}</td></tr>
          </tbody>
        </table>
        <p className="text-[11px] text-neutral-500">Columns are signs from Aries to Pisces. Green: 28 or more (strong). Red: under 25 (needs effort).</p>
      </Section>

      {r.analysis.kp && (
        <Section id="kp" title="KP: cusps, significators and ruling planets" why="kp" texts={texts}>
          <table className="border-collapse">
            <thead><tr><th className={head}>Cusp</th><th className={head}>Position</th><th className={head}>Sign lord</th><th className={head}>Star lord</th><th className={head}>Sub lord</th></tr></thead>
            <tbody>
              {r.analysis.kp.cusps.map((k) => (
                <tr key={k.house}><td className={head}>{k.house}</td><td className={cell}>{R(Math.floor(k.longitude / 30) + 1)} {formatDegrees(k.longitude % 30)}</td><td className={cell}>{G(k.signLord)}</td><td className={cell}>{G(k.starLord)}</td><td className={cell}>{G(k.subLord)}</td></tr>
              ))}
            </tbody>
          </table>
          <table className="border-collapse">
            <thead><tr><th className={head}>Planet</th><th className={head}>House</th><th className={head}>Star lord</th><th className={head}>Sub lord</th></tr></thead>
            <tbody>
              {r.analysis.kp.planets.map((k) => (
                <tr key={k.id}><td className={head}>{G(k.id)}</td><td className={cell}>{k.house}</td><td className={cell}>{G(k.starLord)}</td><td className={cell}>{G(k.subLord)}</td></tr>
              ))}
            </tbody>
          </table>
          <table className="border-collapse">
            <thead><tr><th className={head}>House</th><th className={head}>Strongest</th><th className={head}>Strong</th><th className={head}>Medium</th><th className={head}>Weaker</th></tr></thead>
            <tbody>
              {r.analysis.kp.significators.map((s) => (
                <tr key={s.house}><td className={head}>{s.house}</td>{s.levels.map((l, i) => <td key={i} className={cell}>{l.map(G).join(', ') || '—'}</td>)}</tr>
              ))}
            </tbody>
          </table>
          {d.book?.kp && (
            <>
              <p className="text-[12px]">Ruling planets at birth: {d.book.kp.rulingAtBirth.list.map((x) => `${x.role} ${G(x.planet)}`).join(' · ')}.</p>
              <p className="text-[12px]">Marriage (7th cusp sub lord {G(d.book.kp.marriage.subLord)}): {d.book.kp.marriage.promised ? 'promised' : 'needs care'}; it signifies houses {d.book.kp.marriage.signifies.join(', ') || '—'}.</p>
              {W(d.book.kp.marriage.key)}
            </>
          )}
          <p className="text-[11px] text-neutral-500">{r.analysis.kp.ayanamsha === 'krishnamurti' ? 'Krishnamurti' : 'Lahiri'} ayanamsha, {r.analysis.kp.houseSystem} houses.</p>
        </Section>
      )}

      {d.nadi && (
        <Section id="nadi" title="Nadi reading" why="nadi" texts={texts}>
          {d.nadi.keys.map((k) => <React.Fragment key={k}>{W(k)}</React.Fragment>)}
          {d.nadi.combinations.map((x, i) => (
            <div key={i} className="flex flex-col gap-1">
              <p className="text-[12px] font-bold">{G(x.a)} and {G(x.b)}{x.viaRetrograde ? ' (through retrograde motion)' : ''}</p>
              {W(x.key)}
            </div>
          ))}
          {d.nadi.year.links.length > 0 && <p className="text-[12px] font-bold">This year, with Jupiter in {R(d.nadi.year.jupiterSign)}</p>}
          {d.nadi.year.links.map((x, i) => <React.Fragment key={i}>{W(x.key)}</React.Fragment>)}
        </Section>
      )}

      {d.lalKitab && (
        <Section id="lal_kitab" title="Lal Kitab" why="lal_kitab" texts={texts}>
          <table className="border-collapse"><tbody>
            {d.lalKitab.planets.map((p) => (
              <tr key={p.graha}><td className={head}>{G(p.graha)}</td><td className={cell}>House {p.house}</td><td className={cell}>{p.pakkaGhar ? 'In its own (pakka) house' : ''}{p.sleeping ? ' Sleeping' : ''}</td></tr>
            ))}
          </tbody></table>
          {d.lalKitab.sleepingHouses.length > 0 && <p className="text-[12px]">Sleeping houses: {d.lalKitab.sleepingHouses.join(', ')}.</p>}
          {d.lalKitab.planets.flatMap((p) => p.keys).map((k) => <React.Fragment key={k}>{W(k)}</React.Fragment>)}
          {d.lalKitab.notes.map((n, i) => <p key={i} className="text-[12px] text-neutral-600">{n}</p>)}
        </Section>
      )}

      {d.forecast && d.forecast.length > 0 && (
        <Section id="forecast100" title="Your 100-year outline" why="forecast100" texts={texts}>
          <table className="border-collapse">
            <thead><tr><th className={head}>Age</th><th className={head}>From</th><th className={head}>Period</th><th className={head}>Jupiter</th><th className={head}>Saturn</th><th className={head}>Saturn spell</th><th className={head}>Overall</th></tr></thead>
            <tbody>
              {d.forecast.map((y) => (
                <tr key={y.age} className={active(y.from, y.to) ? 'bg-violet-50 font-semibold' : ''}>
                  <td className={head}>{y.age}</td><td className={cell}>{formatMonthYear(y.from)}</td>
                  <td className={cell}>{G(y.mahadasha)} / {y.antardashas.map(G).join(', ')}</td>
                  <td className={cell}>{ord(y.jupiterHouse)}</td><td className={cell}>{ord(y.saturnHouse)}</td>
                  <td className={cell}>{y.sadeSati ? 'Sade Sati' : y.dhaiya ? 'Dhaiya' : ''}</td>
                  <td className={`${cell} ${y.lean === 'supportive' ? 'text-emerald-800' : y.lean === 'challenging' ? 'text-rose-800' : 'text-amber-800'}`}>{TONE_LABEL[y.lean].label}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[11px] text-neutral-500">Jupiter and Saturn houses are counted from the Moon sign. A long life is not promised by this table; it is a planning map.</p>
        </Section>
      )}

      {d.transits && (
        <Section id="transits" title="Transits now" why="transits" texts={texts}>
          <table className="border-collapse">
            <thead><tr><th className={head}>Planet</th><th className={head}>Sign</th><th className={head}>From Moon</th><th className={head}>From Lagna</th><th className={head}>Effect</th></tr></thead>
            <tbody>
              {d.transits.gochar.map((g) => (
                <tr key={g.graha}><td className={head}>{G(g.graha)}{g.retrograde ? ' (R)' : ''}</td><td className={cell}>{R(g.rashi)}</td><td className={cell}>{ord(g.houseFromMoon)}</td><td className={cell}>{g.houseFromLagna ? ord(g.houseFromLagna) : '—'}</td><td className={`${cell} ${g.supportive ? 'text-emerald-800' : 'text-rose-800'}`}>{g.supportive ? 'Supportive' : 'Needs care'}</td></tr>
              ))}
            </tbody>
          </table>
          <ul className="text-[12px] list-disc ps-5">
            {d.transits.slow.map((s, i) => <li key={i}>{G(s.graha)} in {R(s.rashi)} ({ord(s.houseFromMoon)} from the Moon), {range(s.start, s.end)}</li>)}
          </ul>
        </Section>
      )}

      {d.varsha && (
        <Section id="varshaphal" title={`Varshaphal ${d.varsha.varshaphal.year} (age ${d.varsha.varshaphal.age})`} why="varshaphal" texts={texts}>
          <p className="text-[12px]">Solar return: {formatDay(d.varsha.varshaphal.returnUtc)}. Muntha in {R(d.varsha.varshaphal.muntha.rashi)}{d.varsha.varshaphal.muntha.houseFromVarshaLagna ? `, the ${ord(d.varsha.varshaphal.muntha.houseFromVarshaLagna)} house of the year` : ''}.</p>
          {(d.varsha.varshaphal.chart.houses?.length ?? 0) > 0 && <div className="grid sm:grid-cols-2 gap-3"><SmallChart chart={d.varsha.varshaphal.chart} label={`Year chart ${d.varsha.varshaphal.year}`} /></div>}
          {d.varsha.tajaka && (
            <>
              <p className="text-[13px]"><b>Lord of the year:</b> {G(d.varsha.tajaka.yearLord.lord)}</p>
              {W(d.varsha.tajaka.yearLord.key)}
              {W(d.varsha.tajaka.muntha.key)}
              {d.varsha.tajaka.yogas.length > 0 && <p className="text-[12px] font-bold">Yogas in the year chart</p>}
              {d.varsha.tajaka.yogas.map((y, i) => (
                <div key={i} className="flex flex-col gap-1">
                  <p className="text-[12px]">{y.yoga.replace(/_/g, ' ')}: {y.planets.map(G).join(' and ')}{y.note ? ` (${y.note})` : ''}</p>
                  {W(y.key)}
                </div>
              ))}
              <p className="text-[12px] font-bold">Month by month</p>
              <p className="text-[11px] leading-relaxed">{d.varsha.tajaka.months.map((m) => `Month ${m.month} from ${formatDay(m.start)}: ${R(m.lagnaRashi)} rising, lord ${G(m.lord)}`).join(' · ')}</p>
              <p className="text-[12px] font-bold">Mudda Dasha for the year</p>
              <p className="text-[11px] leading-relaxed">{d.varsha.tajaka.mudda.map((p) => `${G(p.planet)} to ${formatDay(p.end)}`).join(' · ')}</p>
            </>
          )}
        </Section>
      )}

      {d.chakras && (
        <Section id="chakras" title="Chakras" why="chakras" texts={texts}>
          <p className="text-[13px] font-bold">Sarvatobhadra today: {TONE_LABEL[d.chakras.sarvatobhadra.lean].label}</p>
          <ul className="text-[12px] list-disc ps-5">
            {d.chakras.sarvatobhadra.points.map((p) => (
              <li key={p.what}>{p.label}: {p.benefics.length ? `helped by ${p.benefics.map(G).join(', ')}` : 'no benefic touch'}{p.malefics.length ? `; pressed by ${p.malefics.map(G).join(', ')}` : ''}</li>
            ))}
          </ul>
          {W(d.chakras.sarvatobhadra.key)}
          <p className="text-[13px] font-bold">Sudarshana chakra: year {d.chakras.sudarshana.year.number}, the {ord(d.chakras.sudarshana.year.house)} house</p>
          <p className="text-[12px]">
            From the Moon: {TONE_LABEL[d.chakras.sudarshana.year.fromMoon.tone].label} · From the Sun: {TONE_LABEL[d.chakras.sudarshana.year.fromSun.tone].label}
            {d.chakras.sudarshana.year.fromLagna ? ` · From the Lagna: ${TONE_LABEL[d.chakras.sudarshana.year.fromLagna.tone].label}` : ''}
          </p>
          {d.chakras.sudarshana.keys.map((k) => <React.Fragment key={k}>{W(k)}</React.Fragment>)}
          <p className="text-[13px] font-bold">Kota chakra (birth star {d.chakras.kota.birthNakshatra})</p>
          <p className="text-[12px]">
            Kota Swami {G(d.chakras.kota.kotaSwami.planet)} ({d.chakras.kota.kotaSwami.ringName ?? d.chakras.kota.kotaSwami.ring})
            {d.chakras.kota.kotaPala ? ` · Kota Pala ${G(d.chakras.kota.kotaPala.planet)} (${d.chakras.kota.kotaPala.ringName ?? d.chakras.kota.kotaPala.ring})` : ''}
            {d.chakras.kota.caution.length ? ` · Care with ${d.chakras.kota.caution.map(G).join(', ')}` : ''}
            {d.chakras.kota.protection.length ? ` · Protected by ${d.chakras.kota.protection.map(G).join(', ')}` : ''}.
          </p>
          {W(d.chakras.kota.key)}
        </Section>
      )}

      {d.basics && (
        <Section id="functional" title="Functional planets and Yogakaraka" why="functional" texts={texts}>
          <p className="text-[12px]">
            For {R(d.basics.functional.lagna)} {d.basics.functional.fromLagna ? 'rising' : 'Moon'}:
            {d.basics.functional.yogakaraka.length ? ` Yogakaraka ${d.basics.functional.yogakaraka.map(G).join(', ')} ·` : ''}
            {' '}Friends {d.basics.functional.benefic.map(G).join(', ') || '—'} · Neutral {d.basics.functional.neutral.map(G).join(', ') || '—'} · Need care {d.basics.functional.malefic.map(G).join(', ') || '—'}.
          </p>
          {d.basics.functional.moonNote && <p className="text-[12px] text-neutral-600">{d.basics.functional.moonNote}</p>}
          {d.basics.functional.keys.map((k) => <React.Fragment key={k}>{W(k)}</React.Fragment>)}
          <p className="text-[12px]">Badhaka (house of obstacles): the {ord(d.basics.badhaka.house)} house, {R(d.basics.badhaka.sign)}, lord {d.basics.badhaka.lords.map(G).join(', ')}.</p>
          {W(d.basics.badhaka.key)}
          {d.basics.sreeLagna && <p className="text-[12px]">Sree Lagna (wealth point): {R(d.basics.sreeLagna.rashi)}, the {ord(d.basics.sreeLagna.house)} house.</p>}
        </Section>
      )}

      {d.book && (
        <Section id="argala" title="Argala" why="argala" texts={texts}>
          <table className="border-collapse"><tbody>
            {d.book.argala.houses.map((h) => {
              const holds = h.argala.filter((a) => a.holds);
              return (
                <tr key={h.house}>
                  <td className={head}>House {h.house}</td>
                  <td className={cell}>{holds.length ? holds.map((a) => `${a.by.map(G).join(', ')} from the ${ord(a.from)}`).join('; ') : 'No outside help that holds'}</td>
                </tr>
              );
            })}
          </tbody></table>
          {W(d.book.argala.key)}
        </Section>
      )}

      {d.book && d.book.nabhasa.length > 0 && (
        <Section id="nabhasa" title="Nabhasa yogas" why="nabhasa" texts={texts}>
          {d.book.nabhasa.map((n) => <p key={n.id} className="text-[12px]"><b>{n.name}</b> ({n.group}): {n.because}</p>)}
          {d.book.specialLagnas && (
            <p className="text-[12px]">Special Lagnas: Bhava {R(d.book.specialLagnas.bhava.rashi)} · Hora {R(d.book.specialLagnas.hora.rashi)} · Ghati {R(d.book.specialLagnas.ghati.rashi)}.</p>
          )}
        </Section>
      )}

      {r.analysis.vargas.length > 2 && (
        <Section id="vargas" title="Divisional charts" why="vargas" texts={texts}>
          <div className="grid sm:grid-cols-2 gap-3">
            {[...r.analysis.vargas]
              .filter((v) => v.varga !== 'D1' && v.varga !== 'D9')
              .sort((a, b) => (a.varga === 'D10' ? -1 : b.varga === 'D10' ? 1 : 0))
              .map((v) => <SmallChart key={v.varga} chart={vargaAsChart(c, v)} label={`${v.varga}${VARGA_MEANING[v.varga] ? `: ${VARGA_MEANING[v.varga]}` : ''}`} />)}
          </div>
        </Section>
      )}
    </>
  );
}
