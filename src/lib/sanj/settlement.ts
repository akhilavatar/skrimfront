/**
 * Sanjeevani — the settlement. The chai stall where rescued people are
 * brought grows into a camp. Each mission's first win brings its rescued
 * people and supply crates here (replays bring nothing, so the camp can't be
 * farmed). Supplies build and improve buildings; some buildings need enough
 * people living in the camp first.
 *
 * Buildings only help, a little: every mission can still be won without any
 * of them (the checker plays with none). Kept on this device for now.
 */
import type { LevelDef } from './engine';

export type BuildingId = 'kitchen' | 'clinic' | 'workshop' | 'store' | 'tower' | 'tank' | 'farm' | 'school' | 'radio';
export interface BuildingDef {
  id: BuildingId;
  emoji: string;
  /** supplies for levels 1, 2 and 3 */
  cost: [number, number, number];
  /** people living in the camp needed before it can be built */
  people: number;
  /** where it stands in the yard (grid cell) */
  at: [number, number];
}
export const BUILDINGS: BuildingDef[] = [
  { id: 'kitchen', emoji: '🍲', cost: [3, 8, 16], people: 1, at: [0, 0] },
  { id: 'clinic', emoji: '🩺', cost: [4, 10, 20], people: 2, at: [1, 0] },
  { id: 'store', emoji: '📦', cost: [4, 10, 20], people: 3, at: [2, 0] },
  { id: 'workshop', emoji: '🔧', cost: [5, 12, 24], people: 4, at: [0, 1] },
  { id: 'tower', emoji: '🗼', cost: [5, 12, 24], people: 5, at: [2, 1] },
  { id: 'tank', emoji: '💧', cost: [6, 14, 28], people: 6, at: [0, 2] },
  { id: 'farm', emoji: '🌾', cost: [6, 14, 28], people: 8, at: [1, 2] },
  { id: 'school', emoji: '📚', cost: [8, 18, 36], people: 10, at: [2, 2] },
  { id: 'radio', emoji: '📻', cost: [10, 22, 44], people: 12, at: [1, 1] },
];
export const MAX_LEVEL = 3;

export interface Settlement {
  supplies: number;
  people: number;
  built: Partial<Record<BuildingId, number>>;
  /** missions whose first win has been counted, as a bit string */
  counted: string;
}
const KEY = 'sanj_settlement_v1';
export const EMPTY: Settlement = { supplies: 0, people: 0, built: {}, counted: '' };

export function loadSettlement(): Settlement {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...EMPTY, ...JSON.parse(raw) }; } catch { /* ignore */ }
  return { ...EMPTY, built: {} };
}
export function saveSettlement(st: Settlement) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* ignore */ } }

/** Bits kept as hex, 4 missions to a character. */
const isCounted = (bits: string, n: number) => { const i = Math.floor((n - 1) / 4), b = (n - 1) % 4; return i < bits.length && ((parseInt(bits[i], 16) >> b) & 1) === 1; };
const withCounted = (bits: string, n: number) => {
  const i = Math.floor((n - 1) / 4), b = (n - 1) % 4;
  const arr = bits.padEnd(i + 1, '0').split('');
  arr[i] = (parseInt(arr[i], 16) | (1 << b)).toString(16);
  return arr.join('');
};

/** A mission's first win: its rescued people move into the camp, its crates go to the store. Returns what was added (zero on a replay). */
export function countMission(st: Settlement, mission: number, rescued: number, supplies: number): { st: Settlement; people: number; supplies: number } {
  if (!Number.isInteger(mission) || mission < 1 || isCounted(st.counted, mission)) return { st, people: 0, supplies: 0 };
  // every win brings at least one crate's worth of supplies, so clear and survive missions help too
  const sup = Math.max(1, supplies);
  return { st: { ...st, people: st.people + rescued, supplies: st.supplies + sup, counted: withCounted(st.counted, mission) }, people: rescued, supplies: sup };
}
export const levelOf = (st: Settlement, id: BuildingId) => st.built[id] ?? 0;
export function nextCost(st: Settlement, id: BuildingId): number | null {
  const lv = levelOf(st, id);
  if (lv >= MAX_LEVEL) return null;
  return BUILDINGS.find((b) => b.id === id)!.cost[lv];
}
export interface BuildCheck { ok: boolean; why?: 'max' | 'people' | 'supplies'; need: number; cost: number }
export function canBuild(st: Settlement, id: BuildingId): BuildCheck {
  const def = BUILDINGS.find((b) => b.id === id)!;
  const cost = nextCost(st, id);
  if (cost === null) return { ok: false, why: 'max', need: 0, cost: 0 };
  if (st.people < def.people) return { ok: false, why: 'people', need: def.people, cost };
  if (st.supplies < cost) return { ok: false, why: 'supplies', need: cost, cost };
  return { ok: true, need: 0, cost };
}
export function build(st: Settlement, id: BuildingId): Settlement {
  const c = canBuild(st, id);
  if (!c.ok) return st;
  return { ...st, supplies: st.supplies - c.cost, built: { ...st.built, [id]: levelOf(st, id) + 1 } };
}

/**
 * What the camp gives each mission:
 * - clinic: the doctor's first aid charges 15% faster for each level.
 * - store room: one more firecracker for each level (from mission 11, when firecrackers come).
 * - workshop: one more bamboo trap for each level (when the engineer is in the team).
 * - watchtower: crawlers are seen a little farther away.
 * - kitchen, water tank, farm, school and radio: the camp grows and looks lived in; the radio brings the daily outbreak (round 6).
 */
export function boostLevel(l: LevelDef, st: Settlement): LevelDef {
  const clinic = levelOf(st, 'clinic'), store = levelOf(st, 'store'), shop = levelOf(st, 'workshop'), tower = levelOf(st, 'tower');
  if (!clinic && !store && !shop && !tower) return l;
  const items = l.items ? { crackers: (l.items.crackers ?? 0) + store, traps: (l.items.traps ?? 0) + (l.team.includes('engineer') ? shop : 0) } : l.items;
  return { ...l, items, boost: { specialRate: clinic ? { doctor: 1 + 0.15 * clinic } : undefined, crawlerSeen: tower ? 2.6 + 0.4 * tower : undefined } };
}
