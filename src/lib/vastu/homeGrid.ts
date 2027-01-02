/**
 * Home Vastu check (Jan 2027): the compass grid the user fills in. Pure
 * helpers, so they can be tested. The layout is kept on this phone only
 * (localStorage); the server reads it and forgets it.
 */
import type { HomeLayout, VastuDirection, VastuZone } from '../jyotishApi';

/** The grid as drawn, north at the top. */
export const GRID_ORDER: VastuZone[] = ['NW', 'N', 'NE', 'W', 'C', 'E', 'SW', 'S', 'SE'];
export const DIR_NAME: Record<VastuZone, string> = {
  N: 'North', NE: 'North-east', E: 'East', SE: 'South-east', S: 'South', SW: 'South-west', W: 'West', NW: 'North-west', C: 'Centre',
};
export const EIGHT_DIRS: VastuDirection[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export const EMPTY_HOME: HomeLayout = { kind: 'flat', cells: {} };
const KEY = 'skrim_jyotish_vastu_home_v1';

export function toggleRoom(home: HomeLayout, zone: VastuZone, room: string): HomeLayout {
  const now = home.cells[zone] ?? [];
  const next = now.includes(room) ? now.filter((r) => r !== room) : [...now, room].slice(0, 8);
  return { ...home, cells: { ...home.cells, [zone]: next } };
}

/** Mark an outer box as not part of the home (or part of it again). The centre always stays. */
export function toggleMissing(home: HomeLayout, zone: VastuDirection): HomeLayout {
  const now = home.missing ?? [];
  if (now.includes(zone)) return { ...home, missing: now.filter((d) => d !== zone) };
  if (now.length >= 5) return home;
  return { ...home, missing: [...now, zone], cells: { ...home.cells, [zone]: [] } };
}

/** What is sent to the server: empty boxes and answers left out, no plot questions for a flat. */
export function cleanLayout(home: HomeLayout): HomeLayout {
  const missing = new Set(home.missing ?? []);
  const cells: HomeLayout['cells'] = {};
  for (const z of GRID_ORDER) {
    const rooms = home.cells[z] ?? [];
    if (rooms.length && !(z !== 'C' && missing.has(z))) cells[z] = rooms;
  }
  const out: HomeLayout = { kind: home.kind, cells };
  if (missing.size) out.missing = Array.from(missing);
  if (home.doorFacing) out.doorFacing = home.doorFacing;
  const h = home.habits ?? {};
  const habits = Object.fromEntries(Object.entries(h).filter(([, v]) => v)) as HomeLayout['habits'];
  if (habits && Object.keys(habits).length) out.habits = habits;
  if (home.kind !== 'flat' && home.plot) {
    const plot: NonNullable<HomeLayout['plot']> = {};
    if (home.plot.higherSide) plot.higherSide = home.plot.higherSide;
    const roads = (home.plot.roads ?? []).filter((d) => d.length === 1);
    if (roads.length) plot.roads = roads;
    if (Object.keys(plot).length) out.plot = plot;
  }
  if (home.lengthFt && home.lengthFt > 0) out.lengthFt = Math.min(2000, home.lengthFt);
  if (home.widthFt && home.widthFt > 0) out.widthFt = Math.min(2000, home.widthFt);
  return out;
}

export function loadSavedHome(): HomeLayout | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as HomeLayout;
    return v && typeof v === 'object' && v.cells && ['flat', 'house', 'plot'].includes(v.kind) ? v : null;
  } catch {
    return null;
  }
}

export function saveHome(home: HomeLayout | null): void {
  try {
    if (home) localStorage.setItem(KEY, JSON.stringify(home));
    else localStorage.removeItem(KEY);
  } catch { /* private mode: nothing kept */ }
}

/** Round 5: which layout the user last checked (grid or drawing), so the report can show the same one. */
const MODE_KEY = 'skrim_jyotish_vastu_mode_v1';
export function saveLastMode(mode: 'grid' | 'draw'): void {
  try { localStorage.setItem(MODE_KEY, mode); } catch { /* private mode */ }
}
export function loadLastMode(): 'grid' | 'draw' | null {
  try {
    const v = localStorage.getItem(MODE_KEY);
    return v === 'grid' || v === 'draw' ? v : null;
  } catch {
    return null;
  }
}
