/**
 * Kheti Duniya — the village map. A small Indian village drawn as a grid of
 * tiles: grass and paths you can walk on, your plot, the well, the Pathshala
 * hall, the seed keeper's house, the mandi, the bus stand and more. Places
 * ("spots") are rectangles on the map with a door tile in front, where the
 * player stands to go in or talk.
 *
 * Pure code (no drawing), so the tests and both pictures use the same map.
 */

/**
 * '.' grass  '=' path  '~' stream  't' tree  'F' your plot  'X' try-it plots
 * Buildings and things you can't walk through: H home, P Pathshala hall,
 * S seed keeper, M mandi, B bus stand, C cowshed, E bee boxes, W well,
 * K compost pit, D farm pond.
 */
export const LAYOUT: string[] = [
  'tt.......=.......t~~tt',
  't.HHH....=..PPPP..~~.t',
  '..HHH....=..PPPP...~~.',
  '..===W...=..==.....~~.',
  '...=.....=====....~~..',
  '.FFFFFF..=...SSS..~~..',
  '.FFFFFF..=...SSS..~~.t',
  '.FFFFFF..======...~~..',
  '.FFFFFF..=....=....~~.',
  '...=.....=..MMM....~~.',
  'KK.=CCC..=..MMM...D~~.',
  '...=CCC..=........DD~~',
  'XXX=.....=====BB...~~.',
  'XXX=..EE.....=BB..t~~.',
  '....t.......====...~~t',
  'tt.....t......=.....~~',
];

export const MAP_W = LAYOUT[0].length;
export const MAP_H = LAYOUT.length;

export type Cell = '.' | '=' | '~' | 't' | 'F' | 'X' | 'H' | 'P' | 'S' | 'M' | 'B' | 'C' | 'E' | 'W' | 'K' | 'D';

export const cellAt = (x: number, y: number): Cell | null =>
  x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? null : (LAYOUT[y][x] as Cell);

/** Grass, paths and fields can be walked on; buildings, trees, water and the well can't. */
export const walkable = (x: number, y: number): boolean => {
  const c = cellAt(x, y);
  return c === '.' || c === '=' || c === 'F' || c === 'X';
};

export type SpotId = 'home' | 'plot' | 'well' | 'pathshala' | 'seedKeeper' | 'mandi' | 'busStand' | 'cowshed' | 'bees' | 'compost' | 'pond' | 'trials';

export interface Spot {
  id: SpotId;
  /** the letter on the map */
  cell: Cell;
  emoji: string;
  /** where the player stands to go in */
  door: { x: number; y: number };
  /** the round that fills it (earlier, it shows only what it is) */
  round: number;
}

export const SPOTS: Spot[] = [
  { id: 'home', cell: 'H', emoji: '🏡', door: { x: 3, y: 3 }, round: 2 },
  { id: 'plot', cell: 'F', emoji: '🌱', door: { x: 3, y: 4 }, round: 2 },
  { id: 'well', cell: 'W', emoji: '🪣', door: { x: 5, y: 4 }, round: 3 },
  { id: 'pathshala', cell: 'P', emoji: '🏫', door: { x: 13, y: 3 }, round: 4 },
  { id: 'seedKeeper', cell: 'S', emoji: '🧺', door: { x: 14, y: 7 }, round: 4 },
  { id: 'mandi', cell: 'M', emoji: '⚖️', door: { x: 13, y: 11 }, round: 7 },
  { id: 'busStand', cell: 'B', emoji: '🚌', door: { x: 13, y: 13 }, round: 8 },
  { id: 'cowshed', cell: 'C', emoji: '🐄', door: { x: 5, y: 12 }, round: 7 },
  { id: 'bees', cell: 'E', emoji: '🐝', door: { x: 6, y: 14 }, round: 7 },
  { id: 'compost', cell: 'K', emoji: '♻️', door: { x: 1, y: 11 }, round: 7 },
  { id: 'pond', cell: 'D', emoji: '💧', door: { x: 17, y: 10 }, round: 7 },
  { id: 'trials', cell: 'X', emoji: '🧪', door: { x: 3, y: 13 }, round: 6 },
];

export const spotOf = (id: SpotId): Spot => SPOTS.find((s) => s.id === id)!;

/** The tiles a spot covers on the map. */
export function spotCells(s: Spot): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (LAYOUT[y][x] === s.cell) out.push({ x, y });
  return out;
}

/** The middle of a spot (for labels and the camera). */
export function spotCentre(s: Spot): { x: number; y: number } {
  const c = spotCells(s);
  return { x: c.reduce((a, p) => a + p.x, 0) / c.length + 0.5, y: c.reduce((a, p) => a + p.y, 0) / c.length + 0.5 };
}

/** The spot whose door is the tile the player stands on (or right next to it), if any. */
export function spotNear(x: number, y: number): Spot | null {
  let best: Spot | null = null, bestD = 99;
  for (const s of SPOTS) {
    const d = Math.abs(s.door.x - x) + Math.abs(s.door.y - y);
    if (d <= 1 && d < bestD) { best = s; bestD = d; }
  }
  return best;
}

/** The tile of your plot under (x, y) as a plot index 0..23 (6 wide, 4 high), or -1. */
export const PLOT = { x: 1, y: 5, w: 6, h: 4 };
export const PLOT_TILES = PLOT.w * PLOT.h;
export function plotIndex(x: number, y: number): number {
  const px = x - PLOT.x, py = y - PLOT.y;
  return px < 0 || py < 0 || px >= PLOT.w || py >= PLOT.h ? -1 : py * PLOT.w + px;
}
export const plotTile = (i: number) => ({ x: PLOT.x + (i % PLOT.w), y: PLOT.y + Math.floor(i / PLOT.w) });

/** The try-it beds: the X tiles, left to right, top to bottom (6 beds, 3 pairs). */
export const TRIAL_TILES: { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (LAYOUT[y][x] === 'X') out.push({ x, y });
  return out;
})();
export const trialIndex = (x: number, y: number) => TRIAL_TILES.findIndex((t) => t.x === x && t.y === y);

/** The start tile: in front of home. */
export const START = { x: 3, y: 3 };

/**
 * The shortest walk from one tile to another over walkable tiles (4 ways),
 * not counting the start. When the goal can't be walked on (a building),
 * the walk ends next to it. Empty when already there or no way exists.
 */
export function findPath(from: { x: number; y: number }, to: { x: number; y: number }): { x: number; y: number }[] {
  const key = (x: number, y: number) => y * MAP_W + x;
  const goals = new Set<number>();
  if (walkable(to.x, to.y)) goals.add(key(to.x, to.y));
  else for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) if (walkable(to.x + dx, to.y + dy)) goals.add(key(to.x + dx, to.y + dy));
  if (!goals.size || goals.has(key(from.x, from.y))) return [];
  const prev = new Map<number, number>();
  const queue = [key(from.x, from.y)];
  prev.set(queue[0], -1);
  while (queue.length) {
    const k = queue.shift()!;
    if (goals.has(k)) {
      const out: { x: number; y: number }[] = [];
      for (let c = k; c !== key(from.x, from.y); c = prev.get(c)!) out.unshift({ x: c % MAP_W, y: Math.floor(c / MAP_W) });
      return out;
    }
    const x = k % MAP_W, y = Math.floor(k / MAP_W);
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const nx = x + dx, ny = y + dy, nk = key(nx, ny);
      if (walkable(nx, ny) && !prev.has(nk)) { prev.set(nk, k); queue.push(nk); }
    }
  }
  return [];
}
