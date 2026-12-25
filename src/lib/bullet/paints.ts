/** Bullet Train Sprint — train colours to pick (made-up liveries, no real railway's). Every station can be won with any of them. */
import type { PickGroup } from '../arcade/settings';

export const PAINTS: Record<string, { body: string; stripe: string; nose: string }> = {
  classic: { body: '#f8fafc', stripe: '#38bdf8', nose: '#e2e8f0' },
  saffron: { body: '#fff7ed', stripe: '#f97316', nose: '#ffedd5' },
  green: { body: '#f0fdf4', stripe: '#16a34a', nose: '#dcfce7' },
  royal: { body: '#1e3a8a', stripe: '#facc15', nose: '#1e40af' },
  peacock: { body: '#0f766e', stripe: '#38bdf8', nose: '#115e59' },
  festival: { body: '#fdf2f8', stripe: '#db2777', nose: '#fbcfe8' },
  night: { body: '#18181b', stripe: '#a855f7', nose: '#27272a' },
  gold: { body: '#fef3c7', stripe: '#b45309', nose: '#fde68a' },
};
export const PAINT_GROUP: PickGroup = {
  key: 'paint',
  options: [
    { id: 'classic', opensAt: 0 }, { id: 'saffron', opensAt: 30 }, { id: 'green', opensAt: 80 }, { id: 'royal', opensAt: 150 },
    { id: 'peacock', opensAt: 300 }, { id: 'festival', opensAt: 600 }, { id: 'night', opensAt: 1_200 }, { id: 'gold', opensAt: 2_500 },
  ].map((o) => ({ ...o, swatch: [PAINTS[o.id].body, PAINTS[o.id].stripe] })),
};
export const paintOf = (id: string | undefined) => PAINTS[id ?? 'classic'] ?? PAINTS.classic;
