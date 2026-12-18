/**
 * Automatic location (India) — used wherever the app needs a place:
 * Vyapora (area, shop, listings, requests, group buys), profile city,
 * and chat location sharing.
 *
 *   detectArea()      phone/browser location → village, district, state, PIN
 *   lookupPincode()   6-digit PIN → district, state, villages
 *   getStates()       all states/UTs with their districts (for pickers)
 *
 * Privacy: the exact position is sent once to our server to look up the
 * place name and is never stored there. On this device we only remember the
 * place NAME (district/state), never coordinates.
 */
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';
import type { LocationCoords } from './permissions/locationPermission';

export interface Area { village: string; district: string; state: string; pincode: string; source?: string }
/** nameHi / nameLocal (Low SYS-B06): the Hindi name and the name in the state's own language. */
export interface StateInfo { name: string; nameEn?: string; nameHi?: string; nameLocal?: string; districts: string[] }

/** Round 11 (ADM-I08): does a typed search match a state's English, Hindi or local name? */
export function stateMatches(s: StateInfo, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [s.name, s.nameEn, s.nameHi, s.nameLocal].some((n) => !!n && n.toLowerCase().includes(q));
}

/** Picker label: English name plus the local (or, for Hindi readers, the Hindi) name. */
export function stateLabel(s: StateInfo): string {
  const hindiReader = typeof navigator !== 'undefined' && /^hi\b/i.test(navigator.language || '');
  const extra = hindiReader ? s.nameHi : s.nameLocal;
  return extra && extra !== s.name ? `${s.name} · ${extra}` : s.name;
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const base = getSignalingHttpUrl();
  if (!base) throw new Error('Not connected to the server.');
  const t = useAuthStore.getState().accessToken;
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    const err: any = new Error(data?.error || `Something went wrong (HTTP ${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data as T;
}

// ---- states & PIN codes ----
let statesCache: Promise<StateInfo[]> | null = null;
export function getStates(): Promise<StateInfo[]> {
  if (!statesCache) {
    statesCache = call<{ states: StateInfo[] }>('GET', '/geo/states').then((r) => r.states).catch((e) => { statesCache = null; throw e; });
  }
  return statesCache;
}

/** null = unknown PIN; throws if the server couldn't be reached. */
export async function lookupPincode(pin: string): Promise<(Area & { villages: string[] }) | null> {
  if (!/^\d{6}$/.test(pin)) return null;
  try {
    const r = await call<{ pincode: string; district: string; state: string; villages: string[] }>('GET', `/geo/pincode/${pin}`);
    return { pincode: r.pincode, district: r.district, state: r.state, village: '', villages: r.villages };
  } catch (e: any) {
    if (e?.status === 404) return null; // genuinely unknown PIN
    throw e; // server/network problem — caller says "try again"
  }
}

// ---- automatic detection ----
const CACHE_KEY = 'skrim_detected_area';
const CACHE_MS = 24 * 60 * 60 * 1000;

function readCache(): Area | null {
  try {
    const v = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (v && v.at && Date.now() - v.at < CACHE_MS && (v.district || v.state)) return v.area as Area;
  } catch { /* ignore */ }
  return null;
}
function writeCache(area: Area) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), area })); } catch { /* ignore */ }
}

export type DetectResult = { ok: true; area: Area } | { ok: false; reason: 'denied' | 'unsupported' | 'not_found' | 'error'; message: string };

// A fresh, high-accuracy fix (GPS on phones). The browser's quick mode can
// hand back a Wi-Fi/IP guess that is many km off, which gives the wrong
// village or even the wrong district.
function getPosition(): Promise<{ ok: true; coords: LocationCoords } | { ok: false; reason: 'denied' | 'unsupported'; message: string }> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({ ok: false, reason: 'unsupported', message: "This device can't share location. Type your PIN code instead." });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ ok: true, coords: { lat: p.coords.latitude, lon: p.coords.longitude } }),
      (err) => resolve({
        ok: false,
        reason: 'denied',
        message: err.code === 1
          ? 'Location is blocked for this site. Allow it in your browser settings, or type your PIN code.'
          : "Couldn't get a location fix. Turn on GPS / location and try again, or type your PIN code.",
      }),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  });
}

/** Turn exact coordinates into a place name (no caching — used for chat shares). */
export async function placeForCoords(coords: LocationCoords): Promise<Area | null> {
  try {
    return (await call<{ area: Area }>('POST', '/geo/reverse', { lat: coords.lat, lon: coords.lon })).area;
  } catch {
    return null;
  }
}

/**
 * Detect the user's area automatically. Uses a 24-hour cached result first
 * (so we don't ask again on every screen) unless `force` is set.
 */
let inFlight: Promise<DetectResult> | null = null;
export function detectArea(opts: { force?: boolean } = {}): Promise<DetectResult> {
  if (!opts.force) {
    const cached = readCache();
    if (cached) return Promise.resolve({ ok: true, area: cached });
  }
  if (inFlight) return inFlight;
  inFlight = (async (): Promise<DetectResult> => {
    const pos = await getPosition();
    if (pos.ok === false) return { ok: false, reason: pos.reason, message: pos.message };
    try {
      const r = await call<{ area: Area }>('POST', '/geo/reverse', { lat: pos.coords.lat, lon: pos.coords.lon });
      writeCache(r.area);
      return { ok: true, area: r.area };
    } catch (e: any) {
      return e?.status === 404
        ? { ok: false, reason: 'not_found', message: "We couldn't find your area. Type your PIN code instead." }
        : { ok: false, reason: 'error', message: "Couldn't check your location right now. Type your PIN code instead." };
    }
  })().finally(() => { inFlight = null; });
  return inFlight;
}

/** The last detected area on this device (no prompt), if any. */
export const cachedArea = readCache;

/** "Kovur, Nellore, Andhra Pradesh" (skips empty parts and repeats). */
export function areaLabel(a: Partial<Area>): string {
  const parts = [a.village, a.district, a.state].map((x) => (x || '').trim()).filter(Boolean);
  return parts.filter((p, i) => parts.findIndex((q) => q.toLowerCase() === p.toLowerCase()) === i).join(', ');
}
