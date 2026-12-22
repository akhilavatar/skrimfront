/**
 * Jyotish Mitra round 48 — what time each part of the full report covers.
 * Most parts read the birth chart for the whole life; a few cover a set
 * stretch (age 0 to 100, the year chart, the next 12 months, today).
 */
import { formatDay } from '../../lib/jyotishApi';
import type { DeepData } from './ReportDeep';
import { monthName } from './YearAheadReport';

/** Parts with no time label (the how-to-read page). */
const NO_SPAN = new Set(['intro']);

/**
 * Round 48: the small label beside each heading saying what time the part
 * covers. Dates come from the report data (made today), never written in.
 */
export function reportSpans(ui: (key: string, english: string) => string, deep: DeepData | null): (id: string) => string | null {
  return (id: string) => {
    if (NO_SPAN.has(id)) return null;
    switch (id) {
      case 'sade_sati':
      case 'forecast100':
        return ui('ui.span.age_100', 'Age 0 to 100');
      case 'transits':
        return deep?.transits ? `${ui('ui.span.today', 'Today')}, ${formatDay(deep.transits.at)}` : ui('ui.span.today', 'Today');
      case 'varshaphal': {
        const y = deep?.varsha?.varshaphal.year;
        return y ? `${ui('ui.span.year', 'Birthday to birthday')}, ${y}–${String(y + 1).slice(2)}` : ui('ui.span.year', 'Birthday to birthday');
      }
      case 'chakras':
        return ui('ui.span.today_year', 'Today and this year');
      case 'year_ahead': {
        const m = deep?.yearAhead?.months;
        const label = ui('ui.span.next_12', 'Next 12 months');
        return m && m.length ? `${label}: ${monthName(m[0].month)} to ${monthName(m[m.length - 1].month)}` : label;
      }
      default:
        return ui('ui.span.whole_life', 'Whole life');
    }
  };
}
