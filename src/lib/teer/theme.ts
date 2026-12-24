/**
 * Swayamvar Teer — the look of each arena. Round 1 has the first arena; the
 * others are added in rounds 7 to 9.
 */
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
}

export const ARENAS: ArenaTheme[] = [
  { arena: 1, name: 'Village courtyard', emoji: '🏡', sky: ['#ffe9c2', '#bfe3f0'], ground: '#c9a66b', stone: '#a88752', pillar: '#e8dcc4', water: '#5d9db3', light: '#fff4dc', fish: ['#e8902c', '#d9534f', '#3fa7a0'] },
];

export function arenaTheme(arena: number): ArenaTheme {
  return ARENAS[Math.max(0, Math.min(ARENAS.length - 1, arena - 1))];
}
