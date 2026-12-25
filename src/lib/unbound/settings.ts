/**
 * India Unbound — settings kept on this device.
 * - Show blood (on by default): blood in fights and blood stains at crime scenes. Off removes all of it.
 * - Easier fights: opponents attack slower and hit softer; a skip appears after 3 lost fights either way.
 * - Auto-drive: tap a place on the map and the officer gets there on their own.
 * - Picture quality and sound.
 */
export type Quality = 'auto' | 'low' | 'medium' | 'high';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const flag = (k: string, dflt: boolean) => { const v = get(k); return v === null ? dflt : v === '1'; };
export const loadBlood = () => flag('unbound_blood', true);
export const saveBlood = (on: boolean) => set('unbound_blood', on ? '1' : '0');
export const loadEasyFights = () => flag('unbound_easy', false);
export const saveEasyFights = (on: boolean) => set('unbound_easy', on ? '1' : '0');
export const loadAutoDrive = () => flag('unbound_autodrive', false);
export const saveAutoDrive = (on: boolean) => set('unbound_autodrive', on ? '1' : '0');
export const loadSound = () => flag('unbound_sound', true);
export const saveSound = (on: boolean) => set('unbound_sound', on ? '1' : '0');
export const loadMusic = () => flag('unbound_music', true);
export const saveMusic = (on: boolean) => set('unbound_music', on ? '1' : '0');
export const loadQuality = (): Quality => { const q = get('unbound_quality'); return q === 'low' || q === 'medium' || q === 'high' ? q : 'auto'; };
export const saveQuality = (q: Quality) => set('unbound_quality', q);
export const ageSeen = () => get('unbound_age_ok') === '1';
export const markAgeSeen = () => set('unbound_age_ok', '1');
/** The picture quality to use now (auto picks by how strong the phone is). */
export function qualityNow(): 'low' | 'medium' | 'high' {
  const q = loadQuality();
  if (q !== 'auto') return q;
  if (slowPhone()) return 'low';
  const nav: any = typeof navigator !== 'undefined' ? navigator : {};
  const cores = nav.hardwareConcurrency || 4, mem = nav.deviceMemory || 4;
  if (cores <= 4 || mem <= 3) return 'low';
  if (cores <= 6) return 'medium';
  return 'high';
}

/**
 * Cheap-phone tuning (round 22): on "auto" picture quality, if the 3D views
 * run slower than about 22 frames a second for a few seconds, the game drops
 * to low quality for the rest of the session (the next view opens lighter).
 */
const SLOW_KEY = 'unbound_slow_session';
export function slowPhone(): boolean { try { return sessionStorage.getItem(SLOW_KEY) === '1'; } catch { return false; } }
/** Call once per frame with the seconds the frame took; returns true the moment the phone is found slow. */
export function frameWatch(): (dt: number) => boolean {
  let n = 0, sum = 0, done = false;
  return (dt: number) => {
    if (done || dt <= 0 || loadQuality() !== 'auto' || slowPhone() || (typeof document !== 'undefined' && document.visibilityState !== 'visible')) return false;
    n++; sum += dt;
    if (n < 180) return false;
    const slow = sum / n > 1 / 22;
    n = 0; sum = 0;
    if (slow) { done = true; try { sessionStorage.setItem(SLOW_KEY, '1'); } catch { /* ignore */ } }
    return slow;
  };
}

/**
 * The officer's review score for today (India time): a near miss with a
 * person or a hard crash adds a point. At 8 points the driving licence is
 * taken away until tomorrow: walk, or take the train (round 5).
 */
export const REVIEW_LIMIT = 8;
const istDay = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
export function reviewToday(): number {
  try { const v = JSON.parse(get('unbound_review') || 'null'); return v && v.day === istDay() ? Number(v.points) || 0 : 0; } catch { return 0; }
}
export function addReview(n = 1): number {
  const p = reviewToday() + n;
  set('unbound_review', JSON.stringify({ day: istDay(), points: p }));
  return p;
}
export const noDrivingToday = () => reviewToday() >= REVIEW_LIMIT;

/** The chosen officer outfit (an index into OUTFITS; only owned ones can be picked). */
export const loadOutfit = (): number => { const v = Number(get('unbound_outfit')); return Number.isFinite(v) && v >= 0 ? v : 0; };
export const saveOutfit = (i: number) => { try { localStorage.setItem('unbound_outfit', String(i)); } catch { /* ignore */ } };
