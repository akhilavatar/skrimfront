/**
 * Local Train Rush — your moves, outfit and bag, kept on this phone. Moves,
 * outfits and bags open as you clear more stations; every station in the
 * game can be won with walking and the squeeze alone. Outfits only change
 * how you look; bags change how you play a little (a backpack or a guitar
 * can snag on the door post, a big cooking pot makes you heavier but slower).
 */
import type { Bag, Move, StationDef } from './sim';

export interface MoveInfo { id: Move; key: string; opensAt: number }
export const MOVES: MoveInfo[] = [
  { id: 1, key: 'dip', opensAt: 10 },
  { id: 2, key: 'step', opensAt: 30 },
  { id: 3, key: 'wave', opensAt: 60 },
];
export interface Outfit { id: string; top: string; bottom: string; extra?: string; opensAt: number }
export const OUTFITS: Outfit[] = [
  { id: 'office', top: '#f8fafc', bottom: '#1e293b', extra: '#2563eb', opensAt: 0 },
  { id: 'college', top: '#f97316', bottom: '#1d4ed8', opensAt: 15 },
  { id: 'salwar', top: '#db2777', bottom: '#fbcfe8', extra: '#fde047', opensAt: 40 },
  { id: 'raincoat', top: '#facc15', bottom: '#1e293b', opensAt: 80 },
  { id: 'kurta', top: '#fef3c7', bottom: '#f8fafc', extra: '#b45309', opensAt: 150 },
  { id: 'saree', top: '#16a34a', bottom: '#16a34a', extra: '#fbbf24', opensAt: 250 },
  { id: 'jersey', top: '#0ea5e9', bottom: '#f8fafc', opensAt: 400 },
  { id: 'sherwani', top: '#7c3aed', bottom: '#f8fafc', extra: '#fbbf24', opensAt: 700 },
];
export interface BagInfo { id: Bag; opensAt: number }
export const BAGS: BagInfo[] = [
  { id: 'tiffin', opensAt: 0 },
  { id: 'backpack', opensAt: 20 },
  { id: 'guitar', opensAt: 120 },
  { id: 'pot', opensAt: 300 },
];

export type Quality = 'auto' | 'low' | 'medium' | 'high';
export interface Gear { outfit: string; bag: Bag; quality?: Quality; announce?: boolean }
const KEY = 'train_gear_v1';
export function loadGear(): Gear {
  try { const g = JSON.parse(localStorage.getItem(KEY) || '{}'); return { outfit: typeof g.outfit === 'string' ? g.outfit : 'office', bag: BAGS.some((b) => b.id === g.bag) ? g.bag : 'tiffin', quality: ['auto', 'low', 'medium', 'high'].includes(g.quality) ? g.quality : 'auto', announce: g.announce !== false }; }
  catch { return { outfit: 'office', bag: 'tiffin', quality: 'auto', announce: true }; }
}
export function saveGear(g: Gear) { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* ignore */ } }
export const moveOpen = (m: MoveInfo, done: number) => done >= m.opensAt;
export const outfitOpen = (o: Outfit, done: number) => done >= o.opensAt;
export const bagOpen = (b: BagInfo, done: number) => done >= b.opensAt;
export const outfitOf = (id: string) => OUTFITS.find((o) => o.id === id) ?? OUTFITS[0];

/** The station as you play it: with your bag (if it's open). The daily rush always uses the tiffin, because the server checks it that way. */
export function withGear(s: StationDef, g: Gear, done: number, daily = false): StationDef {
  const bag = !daily && BAGS.some((b) => b.id === g.bag && bagOpen(b, done)) ? g.bag : 'tiffin';
  return bag === 'tiffin' ? s : { ...s, youBag: bag };
}

/** The picture quality to use: "auto" picks Light on phones with few cores or little memory. */
export function qualityOf(g: Gear): 'low' | 'medium' | 'high' {
  if (g.quality && g.quality !== 'auto') return g.quality;
  const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
  const mem = (typeof navigator !== 'undefined' && (navigator as Navigator & { deviceMemory?: number }).deviceMemory) || 4;
  return cores <= 4 || mem <= 2 ? 'low' : cores >= 8 && mem >= 6 ? 'high' : 'medium';
}
