/**
 * Chai Tapri Tycoon — looks to pick for your stall: the wood, the awning, the
 * cups and your outfit (also worn by your helper, if you have one). They
 * only change how the stall looks: every rush can be won with the first
 * look, and a daily, weekly or group rush is the same for everyone.
 */
import type { PickGroup } from '../arcade/settings';

export const WOODS: Record<string, string> = { teak: '#b45309', blue: '#1d4ed8', green: '#15803d', red: '#b91c1c', yellow: '#ca8a04', pink: '#be185d' };
export const AWNINGS: Record<string, [string, string]> = { blue: ['#1d4ed8', '#1d4ed8'], stripes: ['#dc2626', '#f8fafc'], marigold: ['#f59e0b', '#ea580c'], leaf: ['#15803d', '#a3e635'], royal: ['#6d28d9', '#facc15'], sky: ['#0ea5e9', '#f8fafc'] };
export const CUPS: Record<string, string> = { glass: '#e5e7eb', kulhad: '#9a3412', steel: '#9ca3af', china: '#f8fafc' };
export const OUTFITS: Record<string, [string, string]> = { kurta: ['#f8fafc', '#e5e7eb'], apron: ['#f8fafc', '#ea580c'], green: ['#d9f99d', '#15803d'], checks: ['#fca5a5', '#1d4ed8'], black: ['#27272a', '#f59e0b'], festive: ['#facc15', '#be123c'] };
const opens = (ids: string[], at: number[]) => ids.map((id, i) => ({ id, opensAt: at[i] }));
export const WOOD_GROUP: PickGroup = { key: 'wood', options: opens(Object.keys(WOODS), [0, 15, 50, 120, 300, 700]).map((o) => ({ ...o, swatch: [WOODS[o.id]] })) };
export const AWNING_GROUP: PickGroup = { key: 'awning', options: opens(Object.keys(AWNINGS), [0, 25, 70, 160, 400, 900]).map((o) => ({ ...o, swatch: AWNINGS[o.id] })) };
export const CUP_GROUP: PickGroup = { key: 'cups', options: opens(Object.keys(CUPS), [0, 35, 150, 500]).map((o) => ({ ...o, swatch: [CUPS[o.id]] })) };
export const OUTFIT_GROUP: PickGroup = { key: 'outfit', options: opens(Object.keys(OUTFITS), [0, 10, 60, 200, 450, 1_000]).map((o) => ({ ...o, swatch: OUTFITS[o.id] })) };
export const LOOK_GROUPS = [WOOD_GROUP, AWNING_GROUP, CUP_GROUP, OUTFIT_GROUP];

export function looksOf(picks: Record<string, string>) {
  return { stall: WOODS[picks.wood] ?? WOODS.teak, cloth: AWNINGS[picks.awning] ?? AWNINGS.blue, cup: CUPS[picks.cups] ?? CUPS.glass, outfit: OUTFITS[picks.outfit] ?? OUTFITS.kurta, helper: picks.helper === 'helper' };
}
