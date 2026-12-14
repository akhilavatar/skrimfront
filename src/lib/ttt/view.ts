/**
 * Shared by the Tic Tac Toe 2D and 3D views: where each square is on the
 * board (board units −4.5..4.5, y down), which square a tap hits, and a
 * small tracker that notices pieces appearing (drop-in), disappearing
 * (bomb) or changing owner (swap) so both views can animate them.
 */
import type { State } from './engine';

export const HALF = 4.5;
const GAP = 0.32;

export interface Cell { x: number; y: number; size: number }
/** Centre and size of square i. Ultimate: 9 small boards with gaps between them. */
export function cellRect(s: Pick<State, 'cfg'>, i: number): Cell {
  if (s.cfg.ultimate) {
    const b = Math.floor(i / 9), c = i % 9;
    const sub = (2 * HALF - 2 * GAP) / 3, cs = sub / 3;
    const ox = -HALF + (b % 3) * (sub + GAP), oy = -HALF + Math.floor(b / 3) * (sub + GAP);
    return { x: ox + ((c % 3) + 0.5) * cs, y: oy + (Math.floor(c / 3) + 0.5) * cs, size: cs };
  }
  const n = s.cfg.n, cs = (2 * HALF) / n;
  return { x: -HALF + ((i % n) + 0.5) * cs, y: -HALF + (Math.floor(i / n) + 0.5) * cs, size: cs };
}
/** Centre/size of ultimate small board b. */
export function subRect(b: number): Cell {
  const sub = (2 * HALF - 2 * GAP) / 3;
  return { x: -HALF + (b % 3) * (sub + GAP) + sub / 2, y: -HALF + Math.floor(b / 3) * (sub + GAP) + sub / 2, size: sub };
}
/** The square under board point (x, y), or −1. */
export function cellAt(s: State, x: number, y: number): number {
  const n = s.board.length;
  for (let i = 0; i < n; i++) { const r = cellRect(s, i); if (Math.abs(x - r.x) <= r.size / 2 && Math.abs(y - r.y) <= r.size / 2) return i; }
  return -1;
}

export interface PieceAnim { p: number; t0: number; from: number }
export interface Gone { c: number; p: number; t0: number }
export class Tracker {
  cells: PieceAnim[] = [];
  gone: Gone[] = [];
  private size = -1;
  sync(board: number[], now: number) {
    if (board.length !== this.size) { this.size = board.length; this.cells = board.map((p) => ({ p, t0: -10, from: 0 })); this.gone = []; return; }
    board.forEach((p, i) => {
      const cur = this.cells[i];
      if (cur.p === p) return;
      if (cur.p && !p) this.gone.push({ c: i, p: cur.p, t0: now });
      this.cells[i] = { p, t0: now, from: cur.p };
    });
    this.gone = this.gone.filter((g) => now - g.t0 < 1);
  }
  /** A new game started (match rounds): forget animations. */
  reset() { this.size = -1; }
}

/** Bounce-out easing 0 → 1 (pieces land and bounce a little). */
export function bounceOut(t: number) {
  if (t <= 0) return 0; if (t >= 1) return 1;
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
}
