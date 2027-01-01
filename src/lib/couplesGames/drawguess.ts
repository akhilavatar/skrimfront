/**
 * Couples round 3: "Draw and Guess" — pure rules, no screens.
 *
 * Take turns: one of you draws a word, the other guesses it (three tries).
 * You play as a team: every word guessed is a point for both of you.
 */
export const DRAWGUESS_WORDS: string[] = [
  'heart', 'rose', 'ring', 'moon', 'sun', 'star', 'rainbow', 'umbrella', 'beach', 'mountain',
  'coffee', 'chai', 'cake', 'pizza', 'ice cream', 'samosa', 'mango', 'banana', 'apple', 'popcorn',
  'cat', 'dog', 'fish', 'butterfly', 'bird', 'elephant', 'peacock', 'tree', 'flower', 'cloud',
  'house', 'car', 'bicycle', 'train', 'aeroplane', 'boat', 'kite', 'balloon', 'gift', 'candle',
  'guitar', 'phone', 'camera', 'book', 'glasses', 'shoe', 'clock', 'key', 'lamp', 'chair',
  'cricket bat', 'football', 'crown', 'diya', 'rangoli', 'snowman', 'sunflower', 'cupcake', 'letter', 'teddy bear',
];

export const DRAWGUESS_ROUNDS = 6;
export const DRAWGUESS_TRIES = 3;
export const DRAW_SECONDS = 90;

/** Which player draws in a round (1-based): player 0 draws first, then you take turns. */
export const drawerFor = (round: number): 0 | 1 => ((round - 1) % 2 === 0 ? 0 : 1);

export function randomWord(avoid: string[] = [], rand: () => number = Math.random): string {
  const left = DRAWGUESS_WORDS.filter((w) => !avoid.includes(w));
  const pool = left.length > 0 ? left : DRAWGUESS_WORDS;
  return pool[Math.floor(rand() * pool.length)];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/** A guess counts when it matches the word, ignoring case, spaces and a plural "s". */
export function isRightGuess(guess: string, word: string): boolean {
  const g = norm(guess);
  const w = norm(word);
  if (!g) return false;
  return g === w || g === `${w}s` || `${g}s` === w || (w === 'aeroplane' && (g === 'airplane' || g === 'plane'));
}

/** A stroke: colour, width, and points from 0 to 1 (so any screen size draws it the same). */
export interface Stroke { c: string; w: number; p: [number, number][] }

export const STROKE_COLOURS = ['#ffffff', '#f472b6', '#60a5fa', '#facc15', '#4ade80', '#f87171'];
const MAX_POINTS = 400;

/** A stroke from the other phone, or null if it isn't one. Long strokes are cut to MAX_POINTS. */
export function cleanStroke(v: unknown): Stroke | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as { c?: unknown; w?: unknown; p?: unknown };
  if (typeof s.c !== 'string' || !STROKE_COLOURS.includes(s.c)) return null;
  const w = typeof s.w === 'number' && s.w >= 1 && s.w <= 20 ? s.w : 4;
  if (!Array.isArray(s.p)) return null;
  const p: [number, number][] = [];
  for (const pt of s.p.slice(0, MAX_POINTS)) {
    if (!Array.isArray(pt) || pt.length !== 2) return null;
    const [x, y] = pt;
    if (typeof x !== 'number' || typeof y !== 'number' || x < 0 || x > 1 || y < 0 || y > 1) return null;
    p.push([x, y]);
  }
  return p.length > 0 ? { c: s.c, w, p } : null;
}

/** Rounds a point to 3 decimals, so a stroke stays small to send. */
export const roundPoint = (x: number, y: number): [number, number] =>
  [Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000, Math.round(Math.min(1, Math.max(0, y)) * 1000) / 1000];

/** Splits a long stroke into pieces that each fit in one move. */
export function splitStroke(s: Stroke, max = 250): Stroke[] {
  if (s.p.length <= max) return [s];
  const out: Stroke[] = [];
  for (let i = 0; i < s.p.length; i += max - 1) out.push({ c: s.c, w: s.w, p: s.p.slice(i, i + max) });
  return out.filter((x) => x.p.length > 0);
}
