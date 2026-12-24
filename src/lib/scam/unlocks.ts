/**
 * UPI Scam Buster — something new every 10 rounds: a new trick joining the
 * world (when one does), otherwise a phone wallpaper or a badge, in turn.
 * Wallpapers only change the phone's look; nothing makes the game easier.
 */
import { worldPatterns } from './content';
import { WORLD_SIZE } from './maker';

export interface Wallpaper { id: string; name: string; wall: [string, string] }
export const WALLPAPERS: Wallpaper[] = [
  { id: 'night', name: 'Night sky', wall: ['#0f172a', '#1e3a8a'] },
  { id: 'mango', name: 'Mango', wall: ['#b45309', '#f59e0b'] },
  { id: 'peacock', name: 'Peacock', wall: ['#065f46', '#0e7490'] },
  { id: 'rani', name: 'Rani pink', wall: ['#9d174d', '#db2777'] },
  { id: 'monsoon', name: 'Monsoon', wall: ['#334155', '#64748b'] },
  { id: 'mehendi', name: 'Mehendi', wall: ['#3f6212', '#65a30d'] },
  { id: 'diya', name: 'Diya glow', wall: ['#7c2d12', '#ea580c'] },
  { id: 'indigo', name: 'Indigo dye', wall: ['#312e81', '#4f46e5'] },
  { id: 'chai', name: 'Chai', wall: ['#78350f', '#a16207'] },
  { id: 'sea', name: 'Arabian Sea', wall: ['#0c4a6e', '#0284c7'] },
  { id: 'saffron', name: 'Saffron dawn', wall: ['#c2410c', '#fbbf24'] },
  { id: 'jamun', name: 'Jamun', wall: ['#4c1d95', '#7e22ce'] },
];
export const BADGES = [
  'Sharp Eye', 'OTP Guard', 'Link Checker', 'Calm Head', 'Number Sleuth', 'PIN Keeper', 'Fast Thinker', 'Family Shield',
  'QR Watcher', 'Call Screener', 'Fee Spotter', 'Prize Doubter', 'Rush Breaker', 'Look-alike Hunter', 'Scam Buster',
];

export type Unlock =
  | { kind: 'trick'; title: string }
  | { kind: 'wallpaper'; item: Wallpaper }
  | { kind: 'badge'; name: string };

/** What clearing round n (overall) opens, if anything: one thing every 10 rounds. */
export function unlockForRound(n: number): Unlock | null {
  if (n % 10 !== 0) return null;
  const world = Math.ceil(n / WORLD_SIZE), local = n - (world - 1) * WORLD_SIZE;
  // a trick that joins at the next round of this world comes first
  const trick = worldPatterns(world).find((p) => (p.from_round ?? 1) > local - 10 && (p.from_round ?? 1) <= local + 1 && (p.from_round ?? 1) > 1);
  if (trick) return { kind: 'trick', title: trick.title };
  const k = n / 10;
  return k % 2 === 1 ? { kind: 'wallpaper', item: WALLPAPERS[Math.floor(k / 2) % WALLPAPERS.length] } : { kind: 'badge', name: BADGES[Math.floor(k / 2) % BADGES.length] };
}

/** Wallpapers opened by the highest round cleared (overall). */
export function wallpapersOpen(highest: number): Wallpaper[] {
  const out = new Map<string, Wallpaper>();
  for (let n = 10; n <= highest; n += 10) { const u = unlockForRound(n); if (u?.kind === 'wallpaper') out.set(u.item.id, u.item); }
  return [...out.values()];
}
export function badgesWon(highest: number): string[] {
  const out = new Set<string>();
  for (let n = 10; n <= highest; n += 10) { const u = unlockForRound(n); if (u?.kind === 'badge') out.add(u.name); }
  return [...out];
}

const WALL_KEY = 'scam_wallpaper';
export function loadWallpaper(): string | null { try { return localStorage.getItem(WALL_KEY); } catch { return null; } }
export function saveWallpaper(id: string | null) { try { if (id) localStorage.setItem(WALL_KEY, id); else localStorage.removeItem(WALL_KEY); } catch { /* ignore */ } }
