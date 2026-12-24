/**
 * Gully Cricket Super Over — the season event switch. During the cricket
 * season the lanes get bunting and the map shows a "Big Cricket Season"
 * banner. It changes only the look, never the rules, scores or coins. Turn it
 * off by setting SEASON_ON to false, or change the dates (India dates).
 * Plain names only: no real tournament, league or team.
 */
export const SEASON_ON = true;
export const SEASONS = [
  { id: 'big', from: '2027-03-15', to: '2027-05-31' },
  { id: 'big', from: '2028-03-15', to: '2028-05-31' },
];
const istDate = (d: Date) => new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
/** The season event on this day, or null. */
export function seasonNow(now = new Date()): { id: string; to: string } | null {
  if (!SEASON_ON) return null;
  const day = istDate(now);
  const s = SEASONS.find((x) => day >= x.from && day <= x.to);
  return s ? { id: s.id, to: s.to } : null;
}
