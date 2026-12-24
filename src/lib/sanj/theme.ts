/**
 * Sanjeevani — the 10 regions and their colours. The look is low-poly and
 * warm: flat colours, soft light, a little haze. Every town, street and
 * person in the game is made up; only the regions are real parts of India.
 */
export interface Region {
  region: number;
  emoji: string;
  /** sky top and bottom (the haze) */
  sky: [string, string];
  ground: string;
  road: string;
  /** walls of houses and shops */
  walls: string[];
  /** roofs and awnings */
  roofs: string[];
  /** 0 day … 1 night */
  night: number;
}
export const REGIONS: Region[] = [
  { region: 1, emoji: '🏙️', sky: ['#f6c48b', '#fde9cc'], ground: '#c9a978', road: '#a8957c', walls: ['#f1dfc0', '#e8c89a', '#f6e7d0', '#d9b48a'], roofs: ['#b45309', '#0f766e', '#be123c', '#7c2d12'], night: 0 },
  { region: 2, emoji: '🌾', sky: ['#c7d99a', '#f0f4dc'], ground: '#b59a63', road: '#a08560', walls: ['#f5ead2', '#e6d3a8', '#f0e0c0'], roofs: ['#9a3412', '#a16207', '#78350f'], night: 0 },
  { region: 3, emoji: '⛵', sky: ['#9ed3c8', '#e3f5ef'], ground: '#8fae6b', road: '#a6967a', walls: ['#f2e8d5', '#e7dcc0', '#d4e6d0'], roofs: ['#b91c1c', '#15803d', '#92400e'], night: 0 },
  { region: 4, emoji: '🛶', sky: ['#7fb7a8', '#d6ece3'], ground: '#5f8f4e', road: '#8a8270', walls: ['#f4f0e6', '#e2d9c3', '#cfe3d6'], roofs: ['#991b1b', '#7c2d12', '#166534'], night: 0.1 },
  { region: 5, emoji: '🚂', sky: ['#9bb7c9', '#e1ebf0'], ground: '#6e8d55', road: '#8f8676', walls: ['#efe6d6', '#e0cfb2', '#f4e9d8'], roofs: ['#b45309', '#9f1239', '#065f46'], night: 0.1 },
  { region: 6, emoji: '🏜️', sky: ['#f2b56b', '#fbe3bd'], ground: '#e0b77a', road: '#c9a26d', walls: ['#f0c98f', '#e6b578', '#f4d6a6'], roofs: ['#be123c', '#c2410c', '#a16207'], night: 0 },
  { region: 7, emoji: '🚜', sky: ['#f0d58c', '#fdf3d0'], ground: '#c8ad62', road: '#a79268', walls: ['#f3e6c8', '#e9d4a6', '#f7ecd4'], roofs: ['#b45309', '#1d4ed8', '#9a3412'], night: 0 },
  { region: 8, emoji: '🐅', sky: ['#a9c9a1', '#e6f0dc'], ground: '#5b7f46', road: '#857a64', walls: ['#efe6d0', '#dccfae', '#e9e1cc'], roofs: ['#9a3412', '#166534', '#7f1d1d'], night: 0.15 },
  { region: 9, emoji: '🍃', sky: ['#8fa9b8', '#dde7ea'], ground: '#5e8a4a', road: '#7f7868', walls: ['#eee5d2', '#dcd0b5', '#e6e0cf'], roofs: ['#7c2d12', '#065f46', '#92400e'], night: 0.2 },
  { region: 10, emoji: '🏔️', sky: ['#b9cfe6', '#f1f5fa'], ground: '#9fb0b8', road: '#8f8f8a', walls: ['#efe8dc', '#d8cbb6', '#e9e4da'], roofs: ['#7f1d1d', '#1e3a8a', '#a16207'], night: 0.05 },
];
export function regionTheme(r: number): Region { return REGIONS[Math.max(0, Math.min(REGIONS.length - 1, r - 1))]; }
