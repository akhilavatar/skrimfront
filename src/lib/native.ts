/**
 * Skrim Rail round 13 — the phone apps (Capacitor). On the web every function
 * here says "not native" and nothing native is loaded. Inside the Android or
 * iOS app, the Capacitor bridge is present on window.Capacitor, and native
 * plugins are reached by name with registerPlugin (only @capacitor/core is a
 * web dependency; the plugins themselves live in native/package.json).
 */

type CapGlobal = { isNativePlatform?: () => boolean; getPlatform?: () => string };
const cap = (): CapGlobal | undefined => (typeof window !== 'undefined' ? (window as unknown as { Capacitor?: CapGlobal }).Capacitor : undefined);

export function isNativeApp(): boolean {
  try { return !!cap()?.isNativePlatform?.(); } catch { return false; }
}

export function appPlatform(): 'web' | 'android' | 'ios' {
  const p = isNativeApp() ? cap()?.getPlatform?.() : 'web';
  return p === 'android' || p === 'ios' ? p : 'web';
}

/** The public web address for links people open (share links), also inside the phone apps. */
export function publicWebOrigin(): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_PUBLIC_WEB_URL;
  if (env && /^https:\/\//.test(env)) return env.replace(/\/+$/, '');
  return window.location.origin;
}

// ---- background location (@capacitor-community/background-geolocation) ----

export interface NativeFix {
  latitude: number;
  longitude: number;
  accuracy: number;
  speed: number | null;
  bearing: number | null;
  time: number | null;
}
interface BgError { code?: string; message?: string }
interface BackgroundGeolocationPlugin {
  addWatcher(
    options: { backgroundMessage?: string; backgroundTitle?: string; requestPermissions?: boolean; stale?: boolean; distanceFilter?: number },
    callback: (position?: NativeFix, error?: BgError) => void,
  ): Promise<string>;
  removeWatcher(options: { id: string }): Promise<void>;
  openSettings(): Promise<void>;
}

let bg: Promise<BackgroundGeolocationPlugin> | null = null;
function bgPlugin(): Promise<BackgroundGeolocationPlugin> {
  if (!bg) bg = import('@capacitor/core').then((m) => m.registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation'));
  return bg;
}

/**
 * Watch the phone's place, carrying on with the screen off. Android shows a
 * notification while it runs (that's the system's rule for background
 * location); iOS shows the blue location bar. Returns a function that stops it.
 */
export async function watchBackgroundPlace(
  texts: { title: string; message: string },
  onFix: (f: NativeFix) => void,
  onError: (kind: 'no_permission' | 'error') => void,
): Promise<() => void> {
  const plugin = await bgPlugin();
  const id = await plugin.addWatcher(
    { backgroundTitle: texts.title, backgroundMessage: texts.message, requestPermissions: true, stale: false, distanceFilter: 25 },
    (pos, err) => {
      if (err) { onError(err.code === 'NOT_AUTHORIZED' ? 'no_permission' : 'error'); return; }
      if (pos) onFix(pos);
    },
  );
  return () => { void plugin.removeWatcher({ id }).catch(() => undefined); };
}

export async function openAppSettings(): Promise<void> {
  if (!isNativeApp()) return;
  await (await bgPlugin()).openSettings().catch(() => undefined);
}

// ---- round 14: the phone tower (Android only; native/plugins/skrim-rail-cells) ----

export interface CellIds { radio: 'GSM' | 'UMTS' | 'LTE' | 'NR' | 'CDMA'; mcc: number; mnc: number; lac: number; cid: number }
interface CellsPlugin { servingCell(): Promise<{ cell: CellIds | null }> }
let cells: Promise<CellsPlugin> | null = null;

/** The tower this Android phone is on, or null (not Android, no permission, no tower). */
export async function servingCell(): Promise<CellIds | null> {
  if (appPlatform() !== 'android') return null;
  try {
    if (!cells) cells = import('@capacitor/core').then((m) => m.registerPlugin<CellsPlugin>('SkrimRailCells'));
    const r = await (await cells).servingCell();
    return r.cell ?? null;
  } catch {
    return null;
  }
}
