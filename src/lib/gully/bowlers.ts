/**
 * Gully Cricket Super Over — the kids who bowl. All made-up children of the
 * lane, each with a style of their own; no real players anywhere. A style
 * sets how fast they bowl, where the ball bounces, how much it turns or
 * seams after the bounce, and how it comes off the pitch.
 */
import type { BallKind, Delivery } from './sim';

export type Style = 'fast' | 'medium' | 'spin' | 'wobble' | 'slow';
export interface Bowler { name: string; style: Style; ball: BallKind; emoji: string }

export const BOWLERS: Bowler[] = [
  { name: 'Bunty', style: 'wobble', ball: 'tape', emoji: '🌀' },
  { name: 'Pinky', style: 'spin', ball: 'tennis', emoji: '🎀' },
  { name: 'Chintu', style: 'fast', ball: 'tape', emoji: '⚡' },
  { name: 'Golu', style: 'slow', ball: 'rubber', emoji: '🍩' },
  { name: 'Munni', style: 'medium', ball: 'tennis', emoji: '🌼' },
  { name: 'Tinku', style: 'fast', ball: 'rubber', emoji: '🚀' },
  { name: 'Sonu', style: 'spin', ball: 'tape', emoji: '🪀' },
  { name: 'Guddu', style: 'wobble', ball: 'plastic', emoji: '🎈' },
  { name: 'Bablu', style: 'medium', ball: 'tape', emoji: '🧢' },
  { name: 'Chotu', style: 'slow', ball: 'plastic', emoji: '🐣' },
  { name: 'Rinku', style: 'fast', ball: 'tennis', emoji: '🔥' },
  { name: 'Dolly', style: 'spin', ball: 'rubber', emoji: '🦋' },
  { name: 'Monu', style: 'medium', ball: 'rubber', emoji: '🎒' },
  { name: 'Lucky', style: 'wobble', ball: 'tennis', emoji: '🍀' },
  { name: 'Sweety', style: 'slow', ball: 'tennis', emoji: '🍬' },
  { name: 'Bittu', style: 'fast', ball: 'tape', emoji: '🐆' },
  { name: 'Gattu', style: 'medium', ball: 'plastic', emoji: '🪁' },
  { name: 'Laddoo', style: 'slow', ball: 'rubber', emoji: '🟠' },
  { name: 'Chikki', style: 'spin', ball: 'plastic', emoji: '🍯' },
  { name: 'Tuktuk', style: 'wobble', ball: 'rubber', emoji: '🛺' },
];

export function bowlerNamed(name: string): Bowler { return BOWLERS.find((b) => b.name === name) ?? BOWLERS[0]; }

/** What each style does with the ball. `hard` (0 to 1) pushes towards the quicker, trickier end. */
const STYLE: Record<Style, { speed: [number, number]; bounce: [number, number]; turn: number; after: [number, number] }> = {
  fast: { speed: [18, 25], bounce: [0.5, 0.8], turn: 0.08, after: [0.98, 1.06] },
  medium: { speed: [15.5, 20], bounce: [0.45, 0.8], turn: 0.18, after: [0.94, 1] },
  spin: { speed: [12.5, 16], bounce: [0.4, 0.75], turn: 0.55, after: [0.78, 0.88] },
  wobble: { speed: [14, 18], bounce: [0.45, 0.8], turn: 0.35, after: [0.86, 0.96] },
  slow: { speed: [11.5, 14.5], bounce: [0.45, 0.85], turn: 0.1, after: [0.92, 1] },
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** One ball from this bowler. `r` gives random numbers from 0 to 1; `hard` is 0 (gentle) to 1 (hardest). */
export function bowl(b: Bowler, r: () => number, hard: number, onStumps: boolean): Delivery {
  const st = STYLE[b.style];
  const speed = Math.round(lerp(st.speed[0], lerp(st.speed[0], st.speed[1], 0.4 + hard * 0.6), r()) * 2) / 2;
  const bounce = Math.round(lerp(st.bounce[0], st.bounce[1], r()) * 100) / 100;
  const line = Math.round((r() * 2 - 1) * (0.3 + hard * 0.6) * 10) / 10;
  const turn = Math.round((r() * 2 - 1) * st.turn * (0.4 + hard * 0.6) * 100) / 100;
  const after = Math.round(lerp(st.after[0], st.after[1], r()) * 100) / 100;
  return { speed, line, bounce, onStumps, turn, after };
}
