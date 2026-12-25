/**
 * Gaganyaan Docking — looks to pick: your capsule's paint, the crew's suits
 * (seen through the capsule's window) and a mission patch. They only change
 * how things look: every docking can be done with the first capsule, and a
 * daily, weekly or group docking is the same for everyone. The capsule,
 * suits and patches are made up: no real agency's logo or design.
 */
import type { PickGroup } from '../arcade/settings';

export const CAPSULES: Record<string, [string, string]> = { white: ['#f8fafc', '#f97316'], saffron: ['#f8fafc', '#ea580c'], silver: ['#cbd5e1', '#1d4ed8'], gold: ['#facc15', '#78350f'], blue: ['#1d4ed8', '#f8fafc'], black: ['#1f2937', '#f59e0b'] };
export const SUITS: Record<string, string> = { orange: '#f97316', white: '#f1f5f9', blue: '#2563eb', green: '#16a34a', purple: '#7c3aed' };
export const PATCHES: Record<string, string> = { star: '#facc15', moon: '#e2e8f0', comet: '#38bdf8', planet: '#f472b6', sun: '#fb923c' };
const opens = (ids: string[], at: number[]) => ids.map((id, i) => ({ id, opensAt: at[i] }));
export const CAPSULE_GROUP: PickGroup = { key: 'capsule', options: opens(Object.keys(CAPSULES), [0, 20, 60, 150, 350, 800]).map((o) => ({ ...o, swatch: CAPSULES[o.id] })) };
export const SUIT_GROUP: PickGroup = { key: 'suit', options: opens(Object.keys(SUITS), [0, 15, 50, 120, 300]).map((o) => ({ ...o, swatch: [SUITS[o.id]] })) };
export const PATCH_GROUP: PickGroup = { key: 'patch', options: opens(Object.keys(PATCHES), [0, 30, 90, 200, 500]).map((o) => ({ ...o, swatch: [PATCHES[o.id]] })) };
export const LOOK_GROUPS = [CAPSULE_GROUP, SUIT_GROUP, PATCH_GROUP];

export function looksOf(picks: Record<string, string>) {
  const [paint, band] = CAPSULES[picks.capsule] ?? CAPSULES.white;
  return { paint, band, suit: SUITS[picks.suit] ?? SUITS.orange, patch: PATCHES[picks.patch] ?? PATCHES.star };
}
