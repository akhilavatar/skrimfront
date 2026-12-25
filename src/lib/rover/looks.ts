/**
 * Chandrayaan Rover Run — rover parts to pick: the body's colour, the solar
 * panel and the wheels. They only change how the rover looks: every drive
 * can be done with the first rover, and a daily, weekly or group drive is
 * the same for everyone. The rover is made up: no real agency's logo or
 * design.
 */
import type { PickGroup } from '../arcade/settings';

export const BODIES: Record<string, string> = { white: '#e5e7eb', gold: '#d4a017', saffron: '#f97316', silver: '#94a3b8', green: '#16a34a', black: '#1f2937' };
export const PANELS: Record<string, string> = { blue: '#1e40af', black: '#111827', teal: '#0f766e', purple: '#6d28d9', copper: '#b45309' };
export const WHEELS: Record<string, string> = { grey: '#475569', black: '#111827', silver: '#cbd5e1', orange: '#ea580c', blue: '#2563eb' };
const opens = (ids: string[], at: number[]) => ids.map((id, i) => ({ id, opensAt: at[i] }));
export const BODY_GROUP: PickGroup = { key: 'body', options: opens(Object.keys(BODIES), [0, 20, 60, 150, 350, 800]).map((o) => ({ ...o, swatch: [BODIES[o.id]] })) };
export const PANEL_GROUP: PickGroup = { key: 'panel', options: opens(Object.keys(PANELS), [0, 15, 50, 120, 300]).map((o) => ({ ...o, swatch: [PANELS[o.id]] })) };
export const WHEEL_GROUP: PickGroup = { key: 'wheel', options: opens(Object.keys(WHEELS), [0, 30, 90, 200, 500]).map((o) => ({ ...o, swatch: [WHEELS[o.id]] })) };
export const LOOK_GROUPS = [BODY_GROUP, PANEL_GROUP, WHEEL_GROUP];

export function looksOf(picks: Record<string, string>) {
  return { body: BODIES[picks.body] ?? BODIES.white, panel: PANELS[picks.panel] ?? PANELS.blue, wheel: WHEELS[picks.wheel] ?? WHEELS.grey };
}
