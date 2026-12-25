/**
 * Shaadi Plate Stack — your plate, your outfit and the "veg only" switch,
 * kept on this phone. Plates and outfits open as you finish more plates;
 * every plate in the game can be won with the steel plate you start with.
 * Outfits only change how you look.
 */
import { PLATES, VEG_TWIN, type PlateKind } from './dishes';
import type { PlateDef } from './sim';

export interface Outfit { id: string; name: string; top: string; bottom: string; extra?: string; opensAt: number }
export const OUTFITS: Outfit[] = [
  { id: 'kurta', name: 'Blue kurta', top: '#2563eb', bottom: '#f8fafc', opensAt: 0 },
  { id: 'saree', name: 'Silk saree', top: '#be185d', bottom: '#be185d', extra: '#facc15', opensAt: 20 },
  { id: 'sherwani', name: 'Cream sherwani', top: '#fef3c7', bottom: '#fef3c7', extra: '#b45309', opensAt: 60 },
  { id: 'lehenga', name: 'Green lehenga', top: '#16a34a', bottom: '#15803d', extra: '#f472b6', opensAt: 100 },
  { id: 'veshti', name: 'Veshti and shirt', top: '#f8fafc', bottom: '#f8fafc', extra: '#ca8a04', opensAt: 180 },
  { id: 'bandhgala', name: 'Black bandhgala', top: '#111827', bottom: '#111827', extra: '#d4af37', opensAt: 300 },
  { id: 'anarkali', name: 'Peach anarkali', top: '#fdba74', bottom: '#fdba74', extra: '#fef3c7', opensAt: 450 },
  { id: 'jodhpuri', name: 'Royal jodhpuri', top: '#7c3aed', bottom: '#f8fafc', extra: '#fbbf24', opensAt: 700 },
];

export type Quality = 'auto' | 'low' | 'medium' | 'high';
export interface Gear { plate: PlateKind; outfit: string; vegOnly: boolean; quality?: Quality }
const KEY = 'plate_gear_v1';
export function loadGear(): Gear {
  try { const g = JSON.parse(localStorage.getItem(KEY) || '{}'); return { plate: g.plate in PLATES ? g.plate : 'steel', outfit: typeof g.outfit === 'string' ? g.outfit : 'kurta', vegOnly: !!g.vegOnly, quality: ['auto', 'low', 'medium', 'high'].includes(g.quality) ? g.quality : 'auto' }; }
  catch { return { plate: 'steel', outfit: 'kurta', vegOnly: false }; }
}
export function saveGear(g: Gear) { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* ignore */ } }

/** The picture quality to use: "auto" picks Light on phones with few cores or little memory. */
export function qualityOf(g: Gear): 'low' | 'medium' | 'high' {
  if (g.quality && g.quality !== 'auto') return g.quality;
  const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
  const mem = (typeof navigator !== 'undefined' && (navigator as Navigator & { deviceMemory?: number }).deviceMemory) || 4;
  return cores <= 4 || mem <= 2 ? 'low' : cores >= 8 && mem >= 6 ? 'high' : 'medium';
}

export const plateOpen = (k: PlateKind, done: number) => done >= PLATES[k].opensAt;
export const outfitOpen = (o: Outfit, done: number) => done >= o.opensAt;
export const outfitOf = (id: string) => OUTFITS.find((o) => o.id === id) ?? OUTFITS[0];

/**
 * The plate as you play it: your plate (if it's open) and, with "veg only",
 * veg twins in place of non-veg dishes. The daily plate always uses the
 * steel plate, because the server checks it that way.
 */
export function withGear(p: PlateDef, g: Gear, done: number, daily = false): PlateDef {
  const plate = !daily && plateOpen(g.plate, done) ? g.plate : 'steel';
  const dishes = g.vegOnly ? p.dishes.map((d) => ({ ...d, kind: VEG_TWIN[d.kind] ?? d.kind })) : p.dishes;
  return plate === p.plate && dishes === p.dishes ? p : { ...p, plate, dishes };
}
