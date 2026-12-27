/**
 * Awaaz Uchhal — heroes you can play as. They all run and jump the same way
 * (so levels stay fair); they only look different. New heroes open with stars.
 */
export interface HeroInfo { id: string; name: string; emoji: string; stars: number; line: string }

export const HEROES: HeroInfo[] = [
  { id: 'kukdi', name: 'Kukdi', emoji: '🐔', stars: 0, line: 'The hen who started it all' },
  { id: 'bablu', name: 'Bablu', emoji: '👦🏽', stars: 30, line: 'A village boy in a bright kurta' },
  { id: 'bakri', name: 'Bakri', emoji: '🐐', stars: 90, line: 'A goat who loves to climb' },
  { id: 'motu', name: 'Motu', emoji: '🐃', stars: 180, line: 'A round little buffalo calf' },
  { id: 'auto', name: 'Chhotu Auto', emoji: '🛺', stars: 300, line: 'A tiny auto-rickshaw' },
  { id: 'bandar', name: 'Bandar', emoji: '🐒', stars: 450, line: 'A cheeky little monkey' },
];

const KEY = 'awaaz_hero_v1';
export function loadHero(): string { try { const v = localStorage.getItem(KEY); return HEROES.some((h) => h.id === v) ? v! : 'kukdi'; } catch { return 'kukdi'; } }
export function saveHero(id: string) { try { localStorage.setItem(KEY, id); } catch { /* ignore */ } }
export function heroUnlocked(id: string, totalStars: number): boolean { const h = HEROES.find((x) => x.id === id); return !!h && totalStars >= h.stars; }

// ---- picture quality (this phone only)
export type QualityPref = 'auto' | 'low' | 'medium' | 'high';
const QKEY = 'awaaz_quality_v1';
export function loadQuality(): QualityPref { try { const v = localStorage.getItem(QKEY) as QualityPref | null; return v && ['auto', 'low', 'medium', 'high'].includes(v) ? v : 'auto'; } catch { return 'auto'; } }
export function saveQuality(q: QualityPref) { try { localStorage.setItem(QKEY, q); } catch { /* ignore */ } }
const HQ_OK_KEY = 'awaaz_hq_ok_v1';
/**
 * High quality: set once the speed check passed on this device, or the player chose
 * to keep it after a slow check. Picking High quality again clears it, so the check runs again.
 */
export function loadHqOk(): boolean { try { return localStorage.getItem(HQ_OK_KEY) === '1'; } catch { return false; } }
export function saveHqOk(on: boolean) { try { localStorage.setItem(HQ_OK_KEY, on ? '1' : '0'); } catch { /* ignore */ } }

// ---- speed tools (this phone only)
const FPS_KEY = 'awaaz_show_fps_v1';
/** "Show speed": frames per second in the corner of the game, for testing. */
export function loadShowFps(): boolean { try { return localStorage.getItem(FPS_KEY) === '1'; } catch { return false; } }
export function saveShowFps(on: boolean) { try { localStorage.setItem(FPS_KEY, on ? '1' : '0'); } catch { /* ignore */ } }
const LIGHT_KEY = 'awaaz_auto_lighter_v1';
/** Set when the game had to make the picture lighter on this phone (shown in settings). */
export function loadAutoLighter(): boolean { try { return localStorage.getItem(LIGHT_KEY) === '1'; } catch { return false; } }
export function saveAutoLighter(on: boolean) { try { localStorage.setItem(LIGHT_KEY, on ? '1' : '0'); } catch { /* ignore */ } }
