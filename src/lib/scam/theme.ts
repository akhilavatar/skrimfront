/**
 * UPI Scam Buster — the 10 worlds, each a kind of message on the practice
 * phone, with its colours.
 */
export interface World { world: number; emoji: string; wall: [string, string]; accent: string }

export const WORLDS: World[] = [
  { world: 1, emoji: '💬', wall: ['#1e3a5f', '#2d6a8f'], accent: '#7dd3fc' },
  { world: 2, emoji: '📨', wall: ['#14532d', '#1f7a4a'], accent: '#86efac' },
  { world: 3, emoji: '💸', wall: ['#4a1d6b', '#6d3a9c'], accent: '#d8b4fe' },
  { world: 4, emoji: '🔳', wall: ['#3f3f46', '#57575f'], accent: '#e4e4e7' },
  { world: 5, emoji: '📞', wall: ['#7c2d12', '#a8481f'], accent: '#fdba74' },
  { world: 6, emoji: '🪪', wall: ['#1e3a8a', '#3151b0'], accent: '#93c5fd' },
  { world: 7, emoji: '💼', wall: ['#713f12', '#996a1e'], accent: '#fde68a' },
  { world: 8, emoji: '🎁', wall: ['#831843', '#ad2f66'], accent: '#f9a8d4' },
  { world: 9, emoji: '📦', wall: ['#292524', '#4a403c'], accent: '#fca5a5' },
  { world: 10, emoji: '👪', wall: ['#0f172a', '#1e2a4a'], accent: '#fbbf24' },
];

export function worldTheme(world: number): World { return WORLDS[Math.max(0, Math.min(WORLDS.length - 1, world - 1))]; }
