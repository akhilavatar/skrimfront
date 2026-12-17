// Improvements round 7 (Vibes + Discover): the small, testable helpers
// behind the ideas. Screens import from here so the rules live in one place.

export { pushRecent, swipeDirection, isDoubleTap } from '../pulse/round6';

const DAY_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// VIB-I06: empty tabs fall back to something useful
// ---------------------------------------------------------------------------

/** Trending fallback: the newest Vibes from the last `days` days, newest first. */
export function newestWithinDays<T extends { createdAt?: number | string | null }>(list: T[], now = Date.now(), days = 7): T[] {
  const since = now - days * DAY_MS;
  const at = (v: T) => (typeof v.createdAt === 'number' ? v.createdAt : Date.parse(String(v.createdAt || '')) || 0);
  return list.filter((v) => at(v) >= since).sort((a, b) => at(b) - at(a));
}

/** "Warangal, Telangana" from a detected area, for the profile's location. */
export function locationFromArea(area: { village?: string; district?: string; state?: string } | null | undefined): string {
  if (!area) return '';
  const city = (area.district || area.village || '').trim();
  const state = (area.state || '').trim();
  if (!city) return state;
  return state && state.toLowerCase() !== city.toLowerCase() ? `${city}, ${state}` : city;
}

// ---------------------------------------------------------------------------
// VIB-I07: one request at a time, and a short cache so reopening is instant
// ---------------------------------------------------------------------------

export const VIBES_FRESH_MS = 30_000;
export const VIBES_SHOW_MS = 60_000;

/** What a list call should do with a cached copy of `ageMs` (pure, for tests). */
export function vibesCachePlan(ageMs: number | null): 'fresh' | 'show' | 'load' {
  if (ageMs == null || ageMs < 0) return 'load';
  if (ageMs < VIBES_FRESH_MS) return 'fresh';
  if (ageMs < VIBES_SHOW_MS) return 'show';
  return 'load';
}

/** The same key for the same request, whatever order the options came in. */
export function vibesRequestKey(userId: string, options: Record<string, unknown>): string {
  const parts = Object.keys(options)
    .filter((k) => options[k] !== undefined && options[k] !== null && options[k] !== '')
    .sort()
    .map((k) => `${k}=${Array.isArray(options[k]) ? [...(options[k] as unknown[])].map(String).sort().join(',') : String(options[k])}`);
  return `${userId || 'anon'}|${parts.join('&')}`;
}

// ---------------------------------------------------------------------------
// VIB-I09: faster text Vibe
// ---------------------------------------------------------------------------

/** Neon swatches for text Vibes (saved as the hex; shown as a gradient). */
export const NEON_SWATCHES = ['#B026FF', '#00F0FF', '#FF2D95', '#39FF14', '#FFE600', '#FF6B00'];

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** A neon gradient from one colour to a deep version of it. Anything that isn't a hex colour is passed through. */
export function neonGradient(color: string | null | undefined): string | undefined {
  if (!color) return undefined;
  const rgb = hexToRgb(color);
  if (!rgb) return color;
  const [r, g, b] = rgb;
  const deep = `rgb(${Math.round(r * 0.35)}, ${Math.round(g * 0.35)}, ${Math.round(b * 0.35)})`;
  return `linear-gradient(135deg, ${color} 0%, ${deep} 100%)`;
}

/** Black or white text, whichever reads better on the colour. */
export function textOnColor(color: string | null | undefined): '#0D0010' | '#FFFFFF' {
  const rgb = color ? hexToRgb(color) : null;
  if (!rgb) return '#FFFFFF';
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.4 ? '#0D0010' : '#FFFFFF';
}

export interface TextVibeDraft { text: string; bgColor: string | null; mood?: string; at: number }
const DRAFT_KEY = (userId: string) => `skrim_text_vibe_draft:${userId || 'signed-out'}`;
const DRAFT_MAX_AGE = 7 * DAY_MS;

export function readTextVibeDraft(userId: string, now = Date.now()): TextVibeDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY(userId)) || 'null');
    if (!d || typeof d.text !== 'string' || !d.text.trim()) return null;
    if (typeof d.at === 'number' && now - d.at > DRAFT_MAX_AGE) return null;
    return { text: d.text, bgColor: typeof d.bgColor === 'string' ? d.bgColor : null, mood: typeof d.mood === 'string' ? d.mood : undefined, at: Number(d.at) || now };
  } catch { return null; }
}
export function saveTextVibeDraft(userId: string, draft: Omit<TextVibeDraft, 'at'>, now = Date.now()): void {
  try {
    if (!draft.text.trim()) { localStorage.removeItem(DRAFT_KEY(userId)); return; }
    localStorage.setItem(DRAFT_KEY(userId), JSON.stringify({ ...draft, at: now }));
  } catch { /* storage full: the draft just isn't kept */ }
}
export function clearTextVibeDraft(userId: string): void {
  try { localStorage.removeItem(DRAFT_KEY(userId)); } catch { /* ignore */ }
}

// ---------------------------------------------------------------------------
// VIB-I10: one place for tapping #tags and @names, and the card's link
// ---------------------------------------------------------------------------

/** "/hashtag/goa" for "#goa," (the tag without the # and trailing punctuation), or null. */
export function hashtagPath(word: string): string | null {
  const m = String(word || '').match(/^#?([\p{L}\p{M}\p{N}_]+)/u);
  if (!m || !String(word).trim()) return null;
  return `/hashtag/${encodeURIComponent(m[1])}`;
}
/** "/profile/asha" for "@asha." or null. */
export function mentionPath(word: string): string | null {
  const m = String(word || '').match(/^@([A-Za-z0-9_.]{2,30})/);
  if (!m) return null;
  const name = m[1].replace(/\.+$/, '');
  return name ? `/profile/${name}` : null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The server id of a Vibe card, or null for a copy only on this phone. */
export function serverVibeIdOf(vibe: { id?: string; serverVibeId?: string } | null | undefined): string | null {
  if (!vibe) return null;
  if (vibe.serverVibeId && UUID_RE.test(vibe.serverVibeId)) return vibe.serverVibeId;
  return vibe.id && UUID_RE.test(vibe.id) ? vibe.id : null;
}
export function vibeShareLink(origin: string, vibe: { id?: string; serverVibeId?: string }): string | null {
  const id = serverVibeIdOf(vibe);
  return id ? `${origin.replace(/\/$/, '')}/vibes?id=${id}` : null;
}

export const LONG_PRESS_MS = 500;
/** A press counts as a long press only if the finger stayed put. */
export function isLongPress(heldMs: number, movedPx: number): boolean {
  return heldMs >= LONG_PRESS_MS && movedPx <= 10;
}
