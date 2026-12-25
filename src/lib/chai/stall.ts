/**
 * Chai Tapri Tycoon — growing your stall. Upgrades open as you clear rush
 * hours and you pick them in settings: another stove, a faster kettle,
 * benches so customers wait longer, and a helper who puts snacks on the
 * tray. Helpers are paid fairly and get their tea break; there are no child
 * workers. Upgrades make your own rush hours easier; a daily, weekly or group
 * rush is the same for everyone, so they don't count there. Every rush can be
 * won with the first stall.
 */
import type { PickGroup, Settings } from '../arcade/settings';
import type { ChaiLevel } from './sim';

const opens = (ids: string[], at: number[]) => ids.map((id, i) => ({ id, opensAt: at[i] }));
export const STOVE_GROUP: PickGroup = { key: 'stove', options: opens(['base', 'two', 'three'], [0, 40, 300]).map((o, i) => ({ ...o, swatch: ['#374151', '#f97316', '#ef4444'].slice(0, i + 1) })) };
export const KETTLE_GROUP: PickGroup = { key: 'kettle', options: opens(['steel', 'brass', 'copper'], [0, 80, 600]).map((o, i) => ({ ...o, swatch: [['#9ca3af', '#ca8a04', '#b45309'][i]] })) };
export const BENCH_GROUP: PickGroup = { key: 'bench', options: opens(['none', 'bench', 'shade'], [0, 20, 200]).map((o, i) => ({ ...o, swatch: [['#00000000', '#78350f', '#16a34a'][i]] })) };
export const HELPER_GROUP: PickGroup = { key: 'helper', options: opens(['none', 'helper'], [0, 120]).map((o, i) => ({ ...o, swatch: [['#00000000', '#2563eb'][i]] })) };
export const UPGRADE_GROUPS = [STOVE_GROUP, KETTLE_GROUP, BENCH_GROUP, HELPER_GROUP];

/** Applies your upgrades to one of your own rush hours. */
export function withStall(l: ChaiLevel, picks: Record<string, string>): ChaiLevel {
  const extra = picks.stove === 'three' ? 2 : picks.stove === 'two' ? 1 : 0;
  const brewPct = picks.kettle === 'copper' ? 75 : picks.kettle === 'brass' ? 85 : 100;
  const wait = picks.bench === 'shade' ? 140 : picks.bench === 'bench' ? 120 : 100;
  return {
    ...l,
    stoves: Math.min(5, l.stoves + extra),
    brewPct,
    helper: picks.helper === 'helper',
    customers: wait === 100 ? l.customers : l.customers.map((c) => ({ ...c, patience: Math.floor((c.patience * wait) / 100) })),
  };
}

export function applyStall(l: ChaiLevel, s: Settings, _done: number, fixed: boolean): ChaiLevel {
  return fixed ? l : withStall(l, s.picks);
}
