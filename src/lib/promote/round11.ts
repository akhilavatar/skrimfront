// Round 11 helpers for Promote (COI-I04, COI-I06, COI-I07).

export interface DayStat { date: string; impressions: number; clicks: number }

/** The last 7 days ending `today` (YYYY-MM-DD, UTC), missing days filled with zeros. */
export function last7Days(perDay: DayStat[], today = new Date().toISOString().slice(0, 10)): DayStat[] {
  const byDate = new Map(perDay.map((d) => [d.date.slice(0, 10), d]));
  const end = Date.parse(`${today}T00:00:00Z`);
  const out: DayStat[] = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date(end - i * 86_400_000).toISOString().slice(0, 10);
    const d = byDate.get(date);
    out.push({ date, impressions: d?.impressions ?? 0, clicks: d?.clicks ?? 0 });
  }
  return out;
}

/** SVG polyline points for a sparkline `w` x `h`. A flat line sits at the bottom. */
export function sparkPoints(values: number[], w: number, h: number): string {
  if (values.length === 0) return '';
  const max = Math.max(...values, 0);
  const step = values.length > 1 ? w / (values.length - 1) : 0;
  return values
    .map((v, i) => {
      const y = max > 0 ? h - (v / max) * h : h;
      return `${Math.round(i * step * 10) / 10},${Math.round(y * 10) / 10}`;
    })
    .join(' ');
}

/** COI-I06: what the Undo button does after a pause or resume. */
export function undoAction(statusAfter: string): 'pause' | 'resume' | null {
  if (statusAfter === 'paused') return 'resume';
  if (statusAfter === 'active') return 'pause';
  return null;
}
export const UNDO_MS = 5000;

// ---------------------------------------------------------------- COI-I07 sponsored card

/** Which Vibe gets the small Sponsored card: the 4th one (index 3). */
export const VIBES_AD_INDEX = 3;
export function showsVibesAd(index: number): boolean {
  return index === VIBES_AD_INDEX;
}
