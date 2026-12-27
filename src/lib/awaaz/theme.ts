/**
 * Awaaz Uchhal — how each world looks: sky, ground, water, the things in the
 * background, and the colours of its houses and trees.
 */
/** Which background a world draws (decor.ts). */
export const DECOR_KINDS = ['village', 'fields', 'mela', 'railway', 'ghat', 'city', 'hills', 'desert', 'backwaters', 'future'] as const;
export type DecorKind = (typeof DECOR_KINDS)[number];

export interface WorldTheme {
  world: number;
  name: string;
  /** short line shown on the world card */
  tagline: string;
  emoji: string;
  sky: [string, string];
  fog: string;
  groundSide: string;
  groundTop: string;
  water: string;
  /** background builder (decor.ts) */
  decor: DecorKind;
  houseColors: string[];
  treeColor: string;
  /** what chases you on every 100th level */
  chaser: string;
  /** colour of the slow patches (mud in the village) */
  mud?: string;
  /** card gradient (Tailwind classes) */
  card: string;
}

export const THEMES: WorldTheme[] = [
  {
    world: 1, name: 'Gaon ki Gali', tagline: 'Village lanes, hay carts and sleeping dogs', emoji: '🐔',
    sky: ['#7dd3fc', '#fde68a'], fog: '#fde9b8', groundSide: '#9a6a3c', groundTop: '#c79a5b', water: '#3f6b5a',
    decor: 'village', houseColors: ['#f9a8d4', '#fde68a', '#93c5fd', '#fdba74', '#a7f3d0', '#fca5a5'], treeColor: '#4d7c0f',
    chaser: 'bull', card: 'from-amber-500 via-orange-400 to-yellow-300',
  },
  {
    world: 2, name: 'Khet aur Nahar', tagline: 'Green fields, canals and tractors', emoji: '🌾',
    sky: ['#60a5fa', '#fef9c3'], fog: '#e7f5c8', groundSide: '#6b4f2a', groundTop: '#65a30d', water: '#2f7fa3',
    decor: 'fields', houseColors: ['#fef3c7', '#fde68a', '#e7e5e4', '#fed7aa'], treeColor: '#3f6212',
    chaser: 'buffalo', card: 'from-lime-500 via-green-400 to-yellow-300',
  },
  {
    world: 3, name: 'Mela', tagline: 'Giant wheels, balloon sellers and toy stalls', emoji: '🎡',
    sky: ['#f472b6', '#fde68a'], fog: '#fbd5e0', groundSide: '#8a5a3c', groundTop: '#d6a76c', water: '#7c3aed',
    decor: 'mela', houseColors: ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e', '#a855f7', '#ec4899'], treeColor: '#4d7c0f',
    chaser: 'elephant', mud: '#be185d', card: 'from-pink-500 via-fuchsia-400 to-amber-300',
  },
  {
    world: 4, name: 'Railway Platform', tagline: 'Tea sellers, luggage carts and trains rushing past', emoji: '🚂',
    sky: ['#fbbf24', '#fde68a'], fog: '#f5deb3', groundSide: '#57534e', groundTop: '#d6d3d1', water: '#44403c',
    decor: 'railway', houseColors: ['#fca5a5', '#fdba74', '#e7e5e4', '#fde68a'], treeColor: '#3f6212',
    chaser: 'dogs', mud: '#a16207', card: 'from-yellow-500 via-amber-400 to-red-400',
  },
  {
    world: 5, name: 'Ghat', tagline: 'River steps, boats, kites and diyas', emoji: '🪔',
    sky: ['#fb923c', '#fde68a'], fog: '#fcd9b0', groundSide: '#a47551', groundTop: '#e3c39d', water: '#0e7490',
    decor: 'ghat', houseColors: ['#fef3c7', '#fed7aa', '#fecaca', '#e9d5ff', '#fde68a'], treeColor: '#4d7c0f',
    chaser: 'cows', mud: '#6b5b4b', card: 'from-orange-500 via-amber-400 to-cyan-400',
  },
  {
    world: 6, name: 'Monsoon Mumbai', tagline: 'Rooftops, rain, flooded roads and umbrellas', emoji: '☔',
    sky: ['#64748b', '#cbd5e1'], fog: '#94a3b8', groundSide: '#475569', groundTop: '#78838f', water: '#334155',
    decor: 'city', houseColors: ['#e2e8f0', '#fde68a', '#bfdbfe', '#fecaca', '#d9f99d', '#e9d5ff'], treeColor: '#166534',
    chaser: 'bus', mud: '#5b7b8a', card: 'from-slate-500 via-sky-400 to-yellow-300',
  },
  {
    world: 7, name: 'Pahadi Raste', tagline: 'Himalayan roads, landslides, yaks and snow', emoji: '🏔️',
    sky: ['#38bdf8', '#e0f2fe'], fog: '#e0f2fe', groundSide: '#57534e', groundTop: '#9ca3af', water: '#0c4a6e',
    decor: 'hills', houseColors: ['#fca5a5', '#93c5fd', '#fde68a', '#a7f3d0', '#f5f5f4'], treeColor: '#14532d',
    chaser: 'yaks', mud: '#e0f2fe', card: 'from-sky-500 via-cyan-300 to-white',
  },
  {
    world: 8, name: 'Thar', tagline: 'Sand dunes, camels, sandstorms and forts', emoji: '🐪',
    sky: ['#f59e0b', '#fef3c7'], fog: '#fde7b0', groundSide: '#c2924f', groundTop: '#e6c07b', water: '#92400e',
    decor: 'desert', houseColors: ['#e7c48d', '#f5deb3', '#d6a35c'], treeColor: '#65a30d',
    chaser: 'camels', mud: '#cf9a45', card: 'from-amber-600 via-orange-400 to-yellow-200',
  },
  {
    world: 9, name: 'Backwaters', tagline: 'Houseboats, coconut trees and snake boat races', emoji: '🛶',
    sky: ['#22d3ee', '#ecfccb'], fog: '#d9f99d', groundSide: '#6b4f2a', groundTop: '#4d7c0f', water: '#0e7490',
    decor: 'backwaters', houseColors: ['#fef3c7', '#fde68a', '#bfdbfe', '#fbcfe8', '#ffffff'], treeColor: '#15803d',
    chaser: 'snakeboat', mud: '#4d5d3a', card: 'from-teal-500 via-emerald-400 to-lime-200',
  },
  {
    world: 10, name: 'Navabharat 2047', tagline: 'Future city, metro trains, drones and solar roofs', emoji: '🚀',
    sky: ['#818cf8', '#e0e7ff'], fog: '#e0e7ff', groundSide: '#334155', groundTop: '#e2e8f0', water: '#1e3a8a',
    decor: 'future', houseColors: ['#e0f2fe', '#ccfbf1', '#f1f5f9', '#ede9fe', '#fef9c3'], treeColor: '#16a34a',
    chaser: 'robots', mud: '#94a3b8', card: 'from-indigo-500 via-sky-400 to-emerald-300',
  },
];

export function themeFor(world: number): WorldTheme {
  return THEMES[Math.max(0, Math.min(THEMES.length - 1, world - 1))];
}

/** 0 in the morning parts of a world (1 to 4), rising to 1 by its last part (the day goes on). */
export function eveningOf(levelId: number): number {
  if (levelId < 1 || levelId > 10_000) return 0.2; // today's run: a soft afternoon
  const part = Math.floor(((levelId - 1) % 1000) / 100);
  return Math.max(0, Math.min(1, (part - 3) / 6));
}
