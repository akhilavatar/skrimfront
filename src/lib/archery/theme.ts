/**
 * Archery shot (kept from the removed Swayamvar Teer game because Dharmakshetra's fish-eye levels use it) — the look and the weather of each arena. Weather that only
 * changes the picture (mist, rain on the water, a rocking boat, fireflies,
 * kites' shadows) makes aiming harder without changing where the fish really
 * is; weather that changes the shot (gusting wind, cold hands that draw the
 * bow slower) is in the rules and the checker.
 */
export interface ArenaEffects {
  /** fog over the courtyard, 0 to 1 */
  mist?: number;
  /** oil lamps around the hall (night) */
  lamps?: boolean;
  /** raindrops breaking the water, 0 to 1 */
  rain?: number;
  /** sand blowing across, 0 to 1 */
  sand?: number;
  /** snow falling, 0 to 1 */
  snow?: number;
  /** kites' shadows crossing the water */
  kites?: boolean;
  /** bunting and a crowd */
  crowd?: boolean;
  /** the bowl rocks on a boat, bowl units */
  rock?: number;
  /** fireflies glowing in the water */
  fireflies?: number;
  /** the great hall: gold and a red carpet */
  grand?: boolean;
}
export interface ArenaRules {
  /** wind is this many times stronger (0 = still air) */
  wind: number;
  /** gusts, 0 to 1 */
  gust: number;
  /** extra ripple on the water, 0 to 1 */
  ripple: number;
  /** drawing the bow takes this many times longer (cold hands) */
  draw: number;
}
export interface ArenaTheme {
  arena: number;
  name: string;
  emoji: string;
  sky: [string, string];
  ground: string;
  stone: string;
  pillar: string;
  water: string;
  light: string;
  fish: string[];
  /** 0 day … 1 deep night */
  night: number;
  fx: ArenaEffects;
  rules: ArenaRules;
}

const R = (o: Partial<ArenaRules> = {}): ArenaRules => ({ wind: 1, gust: 0, ripple: 0, draw: 1, ...o });

export const ARENAS: ArenaTheme[] = [
  { arena: 1, name: 'Village courtyard', emoji: '🏡', sky: ['#ffe9c2', '#bfe3f0'], ground: '#c9a66b', stone: '#a88752', pillar: '#e8dcc4', water: '#5d9db3', light: '#fff4dc', fish: ['#e8902c', '#d9534f', '#3fa7a0'], night: 0, fx: {}, rules: R() },
  { arena: 2, name: 'River ghat at dawn', emoji: '🌅', sky: ['#f7c9a3', '#c7d8e8'], ground: '#b59a7a', stone: '#9a8166', pillar: '#d8c8b0', water: '#6e8fa6', light: '#ffd9b0', fish: ['#d9534f', '#e8902c', '#8e6cc2'], night: 0.1, fx: { mist: 0.55 }, rules: R({ wind: 0.8, ripple: 0.08 }) },
  { arena: 3, name: 'Palace hall of lamps', emoji: '🪔', sky: ['#2a1a2e', '#3b2a44'], ground: '#5a3a2a', stone: '#7a5236', pillar: '#c9a46a', water: '#2e4a5e', light: '#ffb86b', fish: ['#ffcf5a', '#ff8a5a', '#f2f2f2'], night: 0.85, fx: { lamps: true }, rules: R({ wind: 0.4 }) },
  { arena: 4, name: 'Monsoon terrace', emoji: '🌧️', sky: ['#8a9aa8', '#b8c4cc'], ground: '#8a8478', stone: '#6e685c', pillar: '#c8c0b0', water: '#4f6f7f', light: '#dfe8ee', fish: ['#e8902c', '#f2d16b', '#d9534f'], night: 0.25, fx: { rain: 0.8 }, rules: R({ wind: 1.2, ripple: 0.25 }) },
  { arena: 5, name: 'Desert fort', emoji: '🏜️', sky: ['#f6d7a0', '#f3e2c0'], ground: '#d9b77e', stone: '#c49a5a', pillar: '#d9a86a', water: '#4f8aa0', light: '#fff0cf', fish: ['#d9534f', '#3fa7a0', '#7b4fa8'], night: 0, fx: { sand: 0.8 }, rules: R({ wind: 1.5, gust: 0.6 }) },
  { arena: 6, name: 'Snowy hill yard', emoji: '🏔️', sky: ['#dfe9f2', '#f4f8fb'], ground: '#eef3f7', stone: '#b8c4cc', pillar: '#8a6a4a', water: '#5f8fae', light: '#ffffff', fish: ['#e8902c', '#d9534f', '#2f6fa8'], night: 0.05, fx: { snow: 0.7 }, rules: R({ wind: 0, draw: 1.25, ripple: 0.02 }) },
  { arena: 7, name: 'Festival ground', emoji: '🎪', sky: ['#ffe0a3', '#ffd0e0'], ground: '#c99a5a', stone: '#a8784a', pillar: '#f2c230', water: '#4f9ab3', light: '#fff4dc', fish: ['#c2185b', '#f2c230', '#1f8a8c'], night: 0, fx: { kites: true, crowd: true }, rules: R({ wind: 1.1, gust: 0.3, ripple: 0.05 }) },
  { arena: 8, name: 'Boat on the lake', emoji: '⛵', sky: ['#cfe8f2', '#e8f4f8'], ground: '#7a4a26', stone: '#6a3e20', pillar: '#e8dcc4', water: '#3f7f9a', light: '#ffffff', fish: ['#e8902c', '#d9534f', '#f2c230'], night: 0.05, fx: { rock: 0.05 }, rules: R({ wind: 1.1, ripple: 0.15 }) },
  { arena: 9, name: 'Firefly forest', emoji: '🌳', sky: ['#1f2a24', '#2e3f34'], ground: '#3a4a2a', stone: '#4a5a3a', pillar: '#5a3a24', water: '#284a4e', light: '#c8e6a0', fish: ['#ffcf5a', '#ff8a5a', '#9fe0ff'], night: 0.7, fx: { fireflies: 0.8 }, rules: R({ wind: 0.6, ripple: 0.05 }) },
  { arena: 10, name: 'The great contest hall', emoji: '🏛️', sky: ['#3a2416', '#5a3a24'], ground: '#e8e0d0', stone: '#c9b89a', pillar: '#d9b45a', water: '#3b6e7e', light: '#ffe6b0', fish: ['#ffd54a', '#d9534f', '#ffffff'], night: 0.35, fx: { grand: true, lamps: true }, rules: R({ wind: 1.2, gust: 0.4, ripple: 0.05 }) },
];

export function arenaTheme(arena: number): ArenaTheme {
  return ARENAS[Math.max(0, Math.min(ARENAS.length - 1, arena - 1))];
}
