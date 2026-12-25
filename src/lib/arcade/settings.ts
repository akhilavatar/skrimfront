/**
 * The arcade kit: each game's settings on this phone: picture quality and
 * the things you picked (a train colour, a helmet, a stall look). Picks open
 * as you clear levels; every level can be won with the first pick.
 */
export type Quality = 'auto' | 'low' | 'medium' | 'high';
export interface Settings { quality: Quality; picks: Record<string, string>; extra?: Record<string, boolean> }
export interface PickOption { id: string; opensAt: number; swatch?: string[] }
export interface PickGroup { key: string; options: PickOption[] }

export function loadSettings(key: string, groups: PickGroup[] = []): Settings {
  let s: Partial<Settings> = {};
  try { s = JSON.parse(localStorage.getItem(key) || '{}') as Partial<Settings>; } catch { /* ignore */ }
  const picks: Record<string, string> = {};
  for (const g of groups) picks[g.key] = typeof s.picks?.[g.key] === 'string' && g.options.some((o) => o.id === s.picks![g.key]) ? s.picks![g.key] : g.options[0].id;
  return { quality: (['auto', 'low', 'medium', 'high'] as Quality[]).includes(s.quality as Quality) ? s.quality as Quality : 'auto', picks, extra: s.extra ?? {} };
}
export function saveSettings(key: string, s: Settings) { try { localStorage.setItem(key, JSON.stringify(s)); } catch { /* ignore */ } }
export const optionOpen = (o: PickOption, done: number) => done >= o.opensAt;
/** The picture quality to draw at: "auto" picks light on small, slow phones. */
export function qualityOf(s: Settings): 'low' | 'medium' | 'high' {
  if (s.quality !== 'auto') return s.quality;
  try {
    const cores = navigator.hardwareConcurrency || 4, mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4;
    return cores <= 4 || mem <= 2 ? 'low' : cores >= 8 && mem >= 6 ? 'high' : 'medium';
  } catch { return 'medium'; }
}
/** A pick, or the first one when the one saved isn't open yet (or in a daily, where everyone plays the same way). */
export function pickOf(s: Settings, g: PickGroup, done: number, fixed = false): PickOption {
  const o = g.options.find((x) => x.id === s.picks[g.key]);
  return !fixed && o && optionOpen(o, done) ? o : g.options[0];
}
