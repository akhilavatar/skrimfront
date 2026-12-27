/**
 * Awaaz Uchhal — a long level's place, saved on this phone at each rest spot,
 * so a player who leaves (or whose phone locks) can carry on from there.
 * Only one saved place is kept. Nothing here is sent anywhere.
 */
const KEY = 'awaaz_resume_v1';
export interface SavedPlace { key: string; rest: number; got: number[]; at: number }

/** The saved place for this level (`key`: level number, or "d" + date for today's run), if any. */
export function loadPlace(key: string): SavedPlace | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null') as SavedPlace | null;
    // a saved place is kept for 7 days
    if (v && v.key === key && typeof v.rest === 'number' && Array.isArray(v.got) && Date.now() - v.at < 7 * 86_400_000) return v;
  } catch { /* ignore */ }
  return null;
}
export function savePlace(key: string, rest: number, collected: boolean[]) {
  const got: number[] = [];
  collected.forEach((c, i) => { if (c) got.push(i); });
  try { localStorage.setItem(KEY, JSON.stringify({ key, rest, got, at: Date.now() })); } catch { /* ignore */ }
}
export function clearPlace(key: string) {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v?.key === key) localStorage.removeItem(KEY); } catch { /* ignore */ }
}
/** The saved shells as one yes/no per shell of the level. */
export function gotList(p: SavedPlace, shells: number): boolean[] {
  const out = Array.from({ length: shells }, () => false);
  for (const i of p.got) if (i >= 0 && i < shells) out[i] = true;
  return out;
}
