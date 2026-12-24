/**
 * Swayamvar Teer — bows and gear. Something new every 10 levels across the
 * whole game (1,000 unlocks): 10 bows, 10 kinds of arrow, 10 thumb rings,
 * 10 sets of clothes, and between them grip wraps, fletchings and banners to
 * dress your bow.
 *
 * Bows change the feel a little (a quicker draw, arms that stay steady a bit
 * longer), and rings let you hold your breath a little longer. Nothing changes
 * where an arrow lands or how big the eye is, and every level can be won with
 * the first bamboo bow (the checker never looks at gear).
 * Gear is earned by playing; nothing can be bought.
 */

export type GearKind = 'bow' | 'arrow' | 'ring' | 'clothes' | 'wrap';

export interface Bow { id: string; name: string; colour: string; draw: number; steady: number; sway: number }
export interface Arrow { id: string; name: string; shaft: string; fletch: string }
export interface Ring { id: string; name: string; colour: string; breath: number }
export interface Clothes { id: string; name: string; top: string; turban: string }
export interface Wrap { id: string; name: string; colour: string; ci: number; ki: number }

export const BOWS: Bow[] = [
  { id: 'bamboo', name: 'Bamboo bow', colour: '#c9a15a', draw: 0.7, steady: 2.0, sway: 1 },
  { id: 'cane', name: 'Cane bow', colour: '#b08850', draw: 0.68, steady: 2.05, sway: 0.98 },
  { id: 'teak', name: 'Teak longbow', colour: '#8b5a2b', draw: 0.67, steady: 2.1, sway: 0.97 },
  { id: 'horn', name: 'Horn bow', colour: '#3e2f25', draw: 0.65, steady: 2.15, sway: 0.95 },
  { id: 'sheesham', name: 'Sheesham recurve', colour: '#6b3a1f', draw: 0.64, steady: 2.2, sway: 0.94 },
  { id: 'lacquer', name: 'Red lacquer bow', colour: '#b23a2a', draw: 0.62, steady: 2.25, sway: 0.92 },
  { id: 'peacock', name: 'Peacock bow', colour: '#1f6e8c', draw: 0.61, steady: 2.3, sway: 0.91 },
  { id: 'silver', name: 'Silver-thread bow', colour: '#b8c2cc', draw: 0.6, steady: 2.35, sway: 0.9 },
  { id: 'sinew', name: 'Sinew composite bow', colour: '#5a4632', draw: 0.58, steady: 2.4, sway: 0.88 },
  { id: 'contest', name: 'Golden contest bow', colour: '#e0b23a', draw: 0.56, steady: 2.5, sway: 0.86 },
];
export const ARROWS: Arrow[] = [
  { id: 'reed', name: 'Reed arrow', shaft: '#d9c89a', fletch: '#ffffff' },
  { id: 'bamboo', name: 'Bamboo arrow', shaft: '#c9a15a', fletch: '#e8e0c8' },
  { id: 'heron', name: 'Heron-feather arrow', shaft: '#bfa67a', fletch: '#9fb4c4' },
  { id: 'kite', name: 'Kite-feather arrow', shaft: '#a8865a', fletch: '#7a5230' },
  { id: 'parrot', name: 'Parrot-green arrow', shaft: '#c9a15a', fletch: '#3fae49' },
  { id: 'peacock', name: 'Peacock-feather arrow', shaft: '#8b6a3a', fletch: '#1f8a8c' },
  { id: 'saffron', name: 'Saffron arrow', shaft: '#e8902c', fletch: '#ffd54a' },
  { id: 'night', name: 'Night arrow', shaft: '#2a2a3a', fletch: '#6a6aa8' },
  { id: 'brass', name: 'Brass-tipped arrow', shaft: '#d9b45a', fletch: '#ff7043' },
  { id: 'gold', name: 'Golden arrow', shaft: '#ffd54a', fletch: '#fff3c4' },
];
export const RINGS: Ring[] = [
  { id: 'leather', name: 'Leather thumb ring', colour: '#8b5a2b', breath: 2 },
  { id: 'brass', name: 'Brass thumb ring', colour: '#c9a13a', breath: 2.05 },
  { id: 'copper', name: 'Copper thumb ring', colour: '#b87333', breath: 2.1 },
  { id: 'bone', name: 'Carved bone ring', colour: '#e8dcc4', breath: 2.15 },
  { id: 'silver', name: 'Silver thumb ring', colour: '#c0c8d0', breath: 2.2 },
  { id: 'agate', name: 'Agate thumb ring', colour: '#b5523b', breath: 2.25 },
  { id: 'jade', name: 'Jade thumb ring', colour: '#3fa77a', breath: 2.3 },
  { id: 'lapis', name: 'Lapis thumb ring', colour: '#26619c', breath: 2.35 },
  { id: 'enamel', name: 'Meenakari thumb ring', colour: '#c2185b', breath: 2.4 },
  { id: 'gold', name: 'Gold thumb ring', colour: '#e0b23a', breath: 2.5 },
];
export const CLOTHES: Clothes[] = [
  { id: 'village', name: 'Village kurta', top: '#f1e6cf', turban: '#d9534f' },
  { id: 'saffron', name: 'Saffron angarkha', top: '#f39c3d', turban: '#ffffff' },
  { id: 'indigo', name: 'Indigo kurta', top: '#3b4a8c', turban: '#f1e6cf' },
  { id: 'bandhani', name: 'Bandhani turban and kurta', top: '#f6eedd', turban: '#c2185b' },
  { id: 'green', name: 'Leaf-green angarkha', top: '#4f8a3a', turban: '#ffd54a' },
  { id: 'kanjeevaram', name: 'Silk veshti and angavastram', top: '#fff8e1', turban: '#b23a2a' },
  { id: 'phulkari', name: 'Phulkari shawl', top: '#b71c1c', turban: '#ff9800' },
  { id: 'mekhela', name: 'Muga silk jacket', top: '#d9b45a', turban: '#7b1f1f' },
  { id: 'night', name: 'Moonlight sherwani', top: '#1f2a44', turban: '#c0c8d0' },
  { id: 'contest', name: 'Contest champion’s robe', top: '#fff3c4', turban: '#e0b23a' },
];

const WRAP_COLOURS: [string, string][] = [
  ['Red', '#c62828'], ['Saffron', '#ef8a17'], ['Turmeric', '#f2c230'], ['Leaf', '#4f8a3a'], ['Peacock', '#1f8a8c'],
  ['Indigo', '#3b4a8c'], ['Rani pink', '#c2185b'], ['Clay', '#a0522d'], ['Ivory', '#f1e6cf'], ['Night', '#2a2a3a'],
];
const WRAP_KINDS = ['grip wrap', 'fletching', 'string tassel', 'quiver', 'arm guard', 'banner', 'bow tip bells', 'string wax', 'quiver tassel'];

/** The gear won at unlock k (k = 1 at level 10, k = 2 at level 20, …, k = 1,000 at level 10,000). */
export type Unlock = { kind: 'bow'; item: Bow } | { kind: 'arrow'; item: Arrow } | { kind: 'ring'; item: Ring } | { kind: 'clothes'; item: Clothes } | { kind: 'wrap'; item: Wrap };

/** When each of the 9 later bows, arrows, rings and clothes is won (unlock numbers). */
const AT = {
  bow: [3, 60, 160, 260, 360, 460, 560, 700, 900],
  arrow: [1, 40, 120, 220, 320, 420, 520, 640, 800],
  ring: [5, 80, 180, 280, 380, 480, 600, 740, 850],
  clothes: [2, 20, 100, 240, 340, 440, 540, 660, 990],
};
export const UNLOCK_EVERY = 10;

export function unlockAt(k: number): Unlock {
  for (const [kind, list] of Object.entries(AT) as [keyof typeof AT, number[]][]) {
    const i = list.indexOf(k);
    if (i >= 0) {
      if (kind === 'bow') return { kind, item: BOWS[i + 1] };
      if (kind === 'arrow') return { kind, item: ARROWS[i + 1] };
      if (kind === 'ring') return { kind, item: RINGS[i + 1] };
      return { kind, item: CLOTHES[i + 1] };
    }
  }
  const ci = k % WRAP_COLOURS.length, ki = Math.floor(k / WRAP_COLOURS.length) % WRAP_KINDS.length;
  const [cName, colour] = WRAP_COLOURS[ci];
  return { kind: 'wrap', item: { id: `wrap${k}`, name: `${cName} ${WRAP_KINDS[ki]}`, colour, ci, ki } };
}

/** The unlock (if any) for clearing a level (overall number). */
export function unlockForLevel(level: number): Unlock | null {
  return level % UNLOCK_EVERY === 0 ? unlockAt(level / UNLOCK_EVERY) : null;
}

/** Everything won by the time you've cleared `highest` levels. */
export function wonBy(highest: number): { bow: Bow[]; arrow: Arrow[]; ring: Ring[]; clothes: Clothes[]; wrap: Wrap[] } {
  const k = Math.floor(highest / UNLOCK_EVERY);
  const got = (list: number[]) => list.filter((x) => x <= k).length;
  const wraps: Wrap[] = [];
  for (let i = 1; i <= k; i++) { const u = unlockAt(i); if (u.kind === 'wrap') wraps.push(u.item); }
  return {
    bow: BOWS.slice(0, 1 + got(AT.bow)), arrow: ARROWS.slice(0, 1 + got(AT.arrow)),
    ring: RINGS.slice(0, 1 + got(AT.ring)), clothes: CLOTHES.slice(0, 1 + got(AT.clothes)), wrap: wraps,
  };
}

/** The level at which each item is won (for the locked tiles). */
export function levelFor(kind: Exclude<GearKind, 'wrap'>, index: number): number {
  if (index === 0) return 0;
  return AT[kind][index - 1] * UNLOCK_EVERY;
}

// ---------------------------------------------------------------- what you carry

const KEY = 'teer_gear_v1';
export interface Kit { bow: string; arrow: string; ring: string; clothes: string; wrap: string | null }
export const START_KIT: Kit = { bow: 'bamboo', arrow: 'reed', ring: 'leather', clothes: 'village', wrap: null };
export function loadKit(): Kit { try { return { ...START_KIT, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return START_KIT; } }
export function saveKit(k: Kit) { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* ignore */ } }

/** The kit you can actually use: anything not yet won falls back to the first item. */
export function usableKit(kit: Kit, highest: number) {
  const w = wonBy(highest);
  const pick = <T extends { id: string }>(list: T[], id: string | null) => list.find((x) => x.id === id) ?? list[0];
  return {
    bow: pick(w.bow, kit.bow), arrow: pick(w.arrow, kit.arrow), ring: pick(w.ring, kit.ring), clothes: pick(w.clothes, kit.clothes),
    wrap: kit.wrap ? w.wrap.find((x) => x.id === kit.wrap) ?? null : null,
  };
}

/** An item's name in the player's language (English names are the fallback). */
export function gearName(t: (k: string) => string, u: Unlock): string {
  if (u.kind === 'wrap') { const a = t(`wc_${u.item.ci}`), b = t(`wk_${u.item.ki}`); return a.startsWith('wc_') ? u.item.name : `${a} ${b}`; }
  const key = `${u.kind}_${u.item.id}`, v = t(key);
  return v === key ? u.item.name : v;
}
