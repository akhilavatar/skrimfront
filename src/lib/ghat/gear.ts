/**
 * Ghat Road Rider — bikes, helmets and jackets to pick. All made up (no real
 * maker's models or names), and they change only how you look: every ride
 * can be won on the first bike, and a daily, weekly or group ride is the same
 * for everyone whatever they ride. The helmet is always on.
 */
import type { PickGroup } from '../arcade/settings';

export type BikeStyle = 'commuter' | 'trail' | 'cruiser' | 'sport' | 'tourer';
export const BIKES: Record<string, { color: string; style: BikeStyle }> = {
  pahadi: { color: '#dc2626', style: 'commuter' },
  scout: { color: '#16a34a', style: 'trail' },
  monsoon: { color: '#1e3a8a', style: 'cruiser' },
  ridge: { color: '#f59e0b', style: 'trail' },
  valley: { color: '#0ea5e9', style: 'sport' },
  classic: { color: '#111827', style: 'cruiser' },
  snowline: { color: '#e5e7eb', style: 'tourer' },
  summit: { color: '#7c3aed', style: 'tourer' },
};
export const HELMETS: Record<string, string[]> = {
  white: ['#f8fafc', '#0f172a'], red: ['#dc2626', '#0f172a'], yellow: ['#facc15', '#0f172a'], black: ['#111827', '#f97316'],
  tricolour: ['#f97316', '#16a34a'], silver: ['#cbd5e1', '#1d4ed8'],
};
export const JACKETS: Record<string, string> = {
  blue: '#1d4ed8', black: '#1f2937', red: '#b91c1c', green: '#15803d', orange: '#ea580c', hiviz: '#a3e635',
};
const opens = (ids: string[], at: number[]) => ids.map((id, i) => ({ id, opensAt: at[i] }));
export const BIKE_GROUP: PickGroup = { key: 'bike', options: opens(Object.keys(BIKES), [0, 25, 60, 120, 250, 500, 1_000, 2_000]).map((o) => ({ ...o, swatch: [BIKES[o.id].color] })) };
export const HELMET_GROUP: PickGroup = { key: 'helmet', options: opens(Object.keys(HELMETS), [0, 15, 40, 90, 200, 400]).map((o) => ({ ...o, swatch: HELMETS[o.id] })) };
export const JACKET_GROUP: PickGroup = { key: 'jacket', options: opens(Object.keys(JACKETS), [0, 20, 50, 100, 300, 700]).map((o) => ({ ...o, swatch: [JACKETS[o.id]] })) };

export function gearOf(picks: Record<string, string>) {
  const b = BIKES[picks.bike] ?? BIKES.pahadi, h = HELMETS[picks.helmet] ?? HELMETS.white;
  return { bike: b.color, style: b.style, helmet: h[0], stripe: h[1], jacket: JACKETS[picks.jacket] ?? JACKETS.blue };
}
