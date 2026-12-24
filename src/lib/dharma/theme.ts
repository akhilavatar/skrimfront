/**
 * Dharmakshetra — the 10 parts of the story and their colours. The look is
 * painted: flat colours with dark outlines, inspired by Kalamkari,
 * Pattachitra and miniature painting.
 */
export interface Part {
  part: number;
  emoji: string;
  /** sky top and bottom */
  sky: [string, string];
  ground: string;
  /** the painted border pattern around the arena */
  border: [string, string];
  accent: string;
  /** 0 day … 1 night */
  night: number;
}
export const PARTS: Part[] = [
  { part: 1, emoji: '🏛️', sky: ['#f4c27a', '#fbe6c2'], ground: '#d9b27a', border: ['#7f1d1d', '#1e3a8a'], accent: '#facc15', night: 0 },
  { part: 2, emoji: '🌲', sky: ['#6b8f71', '#c9dcc2'], ground: '#7c6a46', border: ['#14532d', '#713f12'], accent: '#86efac', night: 0.25 },
  { part: 3, emoji: '🏹', sky: ['#f0a6a6', '#fde2d8'], ground: '#e0c28f', border: ['#9f1239', '#854d0e'], accent: '#fda4af', night: 0 },
  { part: 4, emoji: '🎲', sky: ['#9fb6cf', '#e1e8f0'], ground: '#a68a64', border: ['#1e3a8a', '#7c2d12'], accent: '#93c5fd', night: 0.1 },
  { part: 5, emoji: '🐄', sky: ['#e9c46a', '#f7e7b4'], ground: '#c9a46b', border: ['#92400e', '#065f46'], accent: '#fcd34d', night: 0 },
  { part: 6, emoji: '🐚', sky: ['#c4b5fd', '#ede9fe'], ground: '#b8a27c', border: ['#4c1d95', '#a16207'], accent: '#c4b5fd', night: 0.15 },
  { part: 7, emoji: '⚔️', sky: ['#e8a87c', '#f6d7c3'], ground: '#a07850', border: ['#7f1d1d', '#1f2937'], accent: '#fb923c', night: 0.2 },
  { part: 8, emoji: '🌀', sky: ['#d97757', '#f2c7b0'], ground: '#946b47', border: ['#991b1b', '#0f172a'], accent: '#f97316', night: 0.3 },
  { part: 9, emoji: '🌘', sky: ['#5b5f8f', '#a9abd0'], ground: '#7b6648', border: ['#312e81', '#78350f'], accent: '#a5b4fc', night: 0.55 },
  { part: 10, emoji: '🕊️', sky: ['#f6d58e', '#fff7e0'], ground: '#cfb68b', border: ['#a16207', '#f8fafc'], accent: '#fde68a', night: 0 },
];
export function partTheme(p: number): Part { return PARTS[Math.max(0, Math.min(PARTS.length - 1, p - 1))]; }
