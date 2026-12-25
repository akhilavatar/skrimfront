/**
 * Auto Wala — looks to pick for your auto: its paint, the seat covers and a
 * small toy on the dashboard. They change only how the auto looks: every
 * shift can be won with the first auto, and a daily, weekly or group shift
 * is the same for everyone.
 */
import type { PickGroup } from '../arcade/settings';

export const PAINTS: Record<string, [string, string]> = {
  classic: ['#16a34a', '#facc15'], black: ['#111827', '#facc15'], blue: ['#2563eb', '#f8fafc'], electric: ['#0ea5e9', '#a3e635'],
  pink: ['#db2777', '#fde68a'], orange: ['#ea580c', '#111827'], purple: ['#7c3aed', '#fbbf24'], gold: ['#ca8a04', '#7f1d1d'],
};
export const SEATS: Record<string, string> = { brown: '#7c2d12', red: '#b91c1c', checks: '#1d4ed8', leopard: '#d97706', green: '#15803d', silver: '#9ca3af' };
export const TOYS: Record<string, string | undefined> = { none: undefined, elephant: '#94a3b8', parrot: '#22c55e', dog: '#d6d3d1', mango: '#f59e0b', star: '#facc15' };
const opens = (ids: string[], at: number[]) => ids.map((id, i) => ({ id, opensAt: at[i] }));
export const PAINT_GROUP: PickGroup = { key: 'paint', options: opens(Object.keys(PAINTS), [0, 25, 60, 120, 250, 500, 1_000, 2_000]).map((o) => ({ ...o, swatch: PAINTS[o.id] })) };
export const SEAT_GROUP: PickGroup = { key: 'seat', options: opens(Object.keys(SEATS), [0, 15, 40, 90, 200, 400]).map((o) => ({ ...o, swatch: [SEATS[o.id]] })) };
export const TOY_GROUP: PickGroup = { key: 'toy', options: opens(Object.keys(TOYS), [0, 20, 50, 100, 300, 700]).map((o) => ({ ...o, swatch: TOYS[o.id] ? [TOYS[o.id]!] : ['#00000000'] })) };

export function looksOf(picks: Record<string, string>) {
  const p = PAINTS[picks.paint] ?? PAINTS.classic;
  return { bike: p[0], hood: p[1], seat: SEATS[picks.seat] ?? SEATS.brown, toy: TOYS[picks.toy], helmet: '#000', jacket: '#e7e5e4' };
}
