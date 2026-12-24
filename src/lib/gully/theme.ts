/**
 * Gully Cricket Super Over — the 10 gullies and their colours. Only gully 1
 * (the housing society lane) has overs so far; the others come in later rounds.
 */
export interface Gully {
  gully: number;
  emoji: string;
  sky: [string, string];
  ground: string;
  /** house fronts along the lane, in turn */
  houses: string[];
  roof: string;
  accent: string;
  /** 0 day … 1 night */
  night: number;
}

export const GULLIES: Gully[] = [
  { gully: 1, emoji: '🏘️', sky: ['#8ec5ff', '#dff1ff'], ground: '#a8a29e', houses: ['#fde68a', '#fca5a5', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#fed7aa'], roof: '#b45309', accent: '#facc15', night: 0 },
  { gully: 2, emoji: '🏚️', sky: ['#93c5fd', '#e0f2fe'], ground: '#9ca3af', houses: ['#e5e7eb', '#a5b4fc', '#fcd34d', '#c4b5fd'], roof: '#78350f', accent: '#a5b4fc', night: 0 },
  { gully: 3, emoji: '🌾', sky: ['#7dd3fc', '#f0f9ff'], ground: '#a3743f', houses: ['#d6a86a', '#c08457', '#e7c08b'], roof: '#7c2d12', accent: '#bef264', night: 0 },
  { gully: 4, emoji: '🏢', sky: ['#60a5fa', '#dbeafe'], ground: '#d4d4d8', houses: ['#e4e4e7', '#a1a1aa'], roof: '#52525b', accent: '#67e8f9', night: 0.1 },
  { gully: 5, emoji: '🏖️', sky: ['#fb923c', '#fde68a'], ground: '#e8d5a3', houses: ['#fef3c7', '#fde68a'], roof: '#92400e', accent: '#fdba74', night: 0.35 },
  { gully: 6, emoji: '🚂', sky: ['#93c5fd', '#e0e7ff'], ground: '#8b8f7a', houses: ['#fca5a5', '#fde68a', '#d9f99d'], roof: '#7f1d1d', accent: '#fca5a5', night: 0 },
  { gully: 7, emoji: '🌧️', sky: ['#64748b', '#cbd5e1'], ground: '#6b7280', houses: ['#a7f3d0', '#bae6fd', '#fde68a'], roof: '#374151', accent: '#7dd3fc', night: 0.3 },
  { gully: 8, emoji: '⛰️', sky: ['#a5f3fc', '#ecfeff'], ground: '#78716c', houses: ['#fecaca', '#bfdbfe', '#fef9c3'], roof: '#1e3a8a', accent: '#86efac', night: 0.05 },
  { gully: 9, emoji: '🏫', sky: ['#fdba74', '#ffedd5'], ground: '#b45309', houses: ['#fef3c7', '#fde68a'], roof: '#9a3412', accent: '#fde047', night: 0.25 },
  { gully: 10, emoji: '🪔', sky: ['#1e1b4b', '#4c1d95'], ground: '#57534e', houses: ['#f0abfc', '#fda4af', '#fde68a', '#a5b4fc'], roof: '#581c87', accent: '#f0abfc', night: 0.85 },
];

export function gullyTheme(g: number): Gully { return GULLIES[Math.max(0, Math.min(GULLIES.length - 1, g - 1))]; }
