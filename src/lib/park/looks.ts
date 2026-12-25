/**
 * Gaadi Park Karo — looks to pick for your car: its paint and one small
 * extra. They change only how the car looks, never its size: every spot can
 * be won with the first car, and a daily, weekly or group spot is the same
 * for everyone. The car is a made-up small family hatchback.
 */
import type { PickGroup } from '../arcade/settings';

export const PAINTS: Record<string, string> = {
  orange: '#f97316', white: '#f8fafc', silver: '#a1a1aa', red: '#dc2626', blue: '#2563eb',
  maroon: '#7f1d1d', green: '#15803d', yellow: '#facc15', black: '#18181b', purple: '#7c3aed',
};
export const DECOR = ['none', 'garland', 'roofbox', 'learner', 'lemon', 'stripes'] as const;
export type Decor = (typeof DECOR)[number];
const opens = (ids: readonly string[], at: number[]) => ids.map((id, i) => ({ id, opensAt: at[i] }));
export const PAINT_GROUP: PickGroup = { key: 'paint', options: opens(Object.keys(PAINTS), [0, 0, 20, 45, 80, 140, 250, 450, 800, 1_500]).map((o) => ({ ...o, swatch: [PAINTS[o.id]] })) };
const DECOR_SWATCH: Record<Decor, string[]> = { none: ['#00000000'], garland: ['#f97316', '#facc15'], roofbox: ['#27272a'], learner: ['#f8fafc', '#dc2626'], lemon: ['#facc15', '#16a34a'], stripes: ['#f8fafc', '#111827'] };
export const DECOR_GROUP: PickGroup = { key: 'decor', options: opens(DECOR, [0, 30, 70, 150, 300, 600]).map((o) => ({ ...o, swatch: DECOR_SWATCH[o.id as Decor] })) };

export function looksOf(picks: Record<string, string>): { paint: string; decor: Decor } {
  return { paint: PAINTS[picks.paint] ?? PAINTS.orange, decor: (DECOR as readonly string[]).includes(picks.decor) ? (picks.decor as Decor) : 'none' };
}
