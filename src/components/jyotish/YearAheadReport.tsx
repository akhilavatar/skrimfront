// -----------------------------------------------------------------------------
// Jyotish Mitra round 47 — "This year, month by month" in the full report.
//
// Twelve months from the month the report is made: a summary table of good
// and careful months for each life area, then one page per month with the
// month's feel, the planet periods and their changes, the year-chart period,
// sky events, Saturn, the six areas, good and careful dates, and the planet
// to support. Everything comes from the server; this only lays it out.
// -----------------------------------------------------------------------------
import React from 'react';
import { TONE_LABEL } from './ExplainSheet';
import { formatDay, RASHI_NAMES, type ExplainText, type YearAhead, type YearAheadMonth } from '../../lib/jyotishApi';
import { GRAHA_LABEL, ord, Section, Words } from './ReportDeep';

const G = (g: string) => GRAHA_LABEL[g] ?? g.charAt(0).toUpperCase() + g.slice(1);

/** "December 2026" from "2026-12". */
export function monthName(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}
const shortMonth = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
};
/** "5 Dec" from "2026-12-05", read as a calendar date (no time zone shift). */
const dayMonth = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const AREA_LABEL: Record<string, string> = {
  career: 'Career', money: 'Money', marriage: 'Marriage and partner', health: 'Health', education: 'Studies', property: 'Home and property',
};
const AREA_TONE: Record<string, { label: string; className: string }> = {
  good: { label: 'Good', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  steady: { label: 'Steady', className: 'bg-neutral-50 text-neutral-700 border-neutral-200' },
  careful: { label: 'Careful', className: 'bg-rose-50 text-rose-800 border-rose-200' },
};
const LEVEL: Record<string, string> = { mahadasha: 'Mahadasha', antardasha: 'Antardasha', pratyantar: 'Pratyantar' };

export function eventLine(e: YearAheadMonth['events'][number]): string {
  const when = dayMonth(e.date);
  if (e.kind === 'ingress' && e.graha && e.toSign) return `${when}: ${G(e.graha)} moves into ${RASHI_NAMES[e.toSign - 1]}, your ${ord(e.houseFromMoon ?? 1)} house from the Moon`;
  if (e.kind === 'retrograde' && e.graha) return `${when}: ${G(e.graha)} turns retrograde`;
  if (e.kind === 'direct' && e.graha) return `${when}: ${G(e.graha)} turns direct`;
  if (e.kind === 'eclipse') return `${when}: ${e.eclipse === 'solar' ? 'Solar' : 'Lunar'} eclipse${e.visibleHere === false ? ' (not seen from your place)' : ''}`;
  return when;
}

/** The text keys the section asks for, to fetch with the rest of the report. */
export function yearAheadKeys(y: YearAhead | null): string[] {
  return y ? y.keys : [];
}

function Summary({ y, texts }: { y: YearAhead; texts: Record<string, ExplainText> }) {
  const cell = 'border border-neutral-200 px-1.5 py-1 text-[11px] align-top';
  const head = `${cell} bg-neutral-100 font-bold`;
  const list = (ms: string[]) => (ms.length ? ms.map(shortMonth).join(', ') : '—');
  return (
    <div className="report-keep flex flex-col gap-2">
      <Words k="yearahead.summary" texts={texts} heading />
      <table className="border-collapse w-full">
        <thead><tr><th className={head}>Area</th><th className={head}>Good months</th><th className={head}>Careful months</th></tr></thead>
        <tbody>
          {y.summary.areas.map((a) => (
            <tr key={a.id}><td className={head}>{AREA_LABEL[a.id] ?? a.label}</td><td className={`${cell} text-emerald-800`}>{list(a.good)}</td><td className={`${cell} text-rose-800`}>{list(a.careful)}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="text-[12px]">
        <b>Strongest months:</b> {y.summary.bestMonths.length ? y.summary.bestMonths.map(monthName).join(', ') : 'no single month stands out; most are mixed'}.{' '}
        <b>Months to go gently:</b> {y.summary.gentleMonths.length ? y.summary.gentleMonths.map(monthName).join(', ') : 'none stand out'}.
      </p>
    </div>
  );
}

function Month({ m, texts }: { m: YearAheadMonth; texts: Record<string, ExplainText> }) {
  const W = (k: string, heading = false) => <Words k={k} texts={texts} heading={heading} />;
  return (
    <div className="report-month flex flex-col gap-2 pt-3">
      <h3 className="text-[16px] font-bold flex items-center gap-2 flex-wrap">
        {monthName(m.month)}
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${TONE_LABEL[m.lean].className}`}>{TONE_LABEL[m.lean].label}</span>
      </h3>
      {W(`yearahead.month.${m.lean}`)}

      {m.dasha && (
        <p className="text-[13px]">
          <b>Planet period:</b> {G(m.dasha.mahadasha)} Mahadasha, {G(m.dasha.antardasha)} Antardasha, {G(m.dasha.pratyantar)} Pratyantar.
        </p>
      )}
      {m.dashaChanges.length > 0 && (
        <div className="flex flex-col gap-1">
          <ul className="text-[12px] list-disc ps-5">
            {m.dashaChanges.map((c, i) => <li key={i}>{formatDay(c.start)}: {G(c.lord)} {LEVEL[c.level]} begins</li>)}
          </ul>
          {W('yearahead.dasha.change')}
        </div>
      )}
      {m.mudda && <p className="text-[12px]"><b>Year-chart period (Mudda Dasha):</b> {G(m.mudda.planet)}, {formatDay(m.mudda.start)} to {formatDay(m.mudda.end)}.</p>}

      {m.events.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-[13px] font-bold">In the sky this month</p>
          {m.events.map((e, i) => (
            <div key={i} className="report-keep flex flex-col gap-1">
              <p className="text-[12px] font-semibold">{eventLine(e)}</p>
              {W(e.key)}
              {e.gocharKey && W(e.gocharKey)}
            </div>
          ))}
        </div>
      )}

      {m.saturn && (
        <p className="text-[12px] text-amber-800">
          <b>Saturn:</b> {m.saturn === 'sade_sati' ? 'Sade Sati is running.' : `Dhaiya is running (Saturn ${m.saturn === 'dhaiya_4' ? '4th' : '8th'} from your Moon).`}
        </p>
      )}

      <div className="report-keep flex flex-col gap-1.5">
        <p className="text-[13px] font-bold">Life areas</p>
        {m.areas.map((a) => (
          <div key={a.id} className="flex flex-col gap-0.5">
            <p className="text-[12px] font-semibold flex items-center gap-2">
              {AREA_LABEL[a.id]}
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${AREA_TONE[a.tone].className}`}>{AREA_TONE[a.tone].label}</span>
            </p>
            {a.tone !== 'steady' && <p className="text-[12px] leading-relaxed">{texts[a.key]?.simple}</p>}
          </div>
        ))}
      </div>

      {(m.bestDays.length > 0 || m.gentleDays.length > 0) && (
        <p className="text-[12px]">
          <b className="text-emerald-800">Good dates:</b> {m.bestDays.length ? m.bestDays.map(dayMonth).join(', ') : '—'}{'  ·  '}
          <b className="text-rose-800">Careful dates:</b> {m.gentleDays.length ? m.gentleDays.map(dayMonth).join(', ') : '—'}
        </p>
      )}

      <div className="report-keep rounded-xl bg-amber-50 border border-amber-200 px-3 py-2">{W(m.tip.key, true)}</div>
    </div>
  );
}

export function YearAheadSection({ y, texts }: { y: YearAhead; texts: Record<string, ExplainText> }) {
  return (
    <Section id="year_ahead" title={`This year, month by month (${monthName(y.months[0].month)} to ${monthName(y.months[y.months.length - 1].month)})`} why="year_ahead" texts={texts}>
      <Words k="yearahead.intro" texts={texts} heading />
      <Summary y={y} texts={texts} />
      <Words k="yearahead.dates" texts={texts} />
      {y.months.map((m) => <Month key={m.month} m={m} texts={texts} />)}
      <p className="text-[11px] text-neutral-500">
        Months are read at the place set for Panchang in the app. Remedies support your own effort; they are not a cure and promise no result.
      </p>
    </Section>
  );
}
