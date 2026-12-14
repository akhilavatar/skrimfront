/**
 * Turns the engine's events into a timeline the 2D and 3D views both play:
 * pieces hop square by square, climb ladders rung by rung, get swallowed and
 * slide down snakes, zip through portals; effects (bite, star, shield, six,
 * finish…) fire at the right moment. Time is the game clock (stops on pause).
 */
import { cellXY, snakePath, type Ev, type State } from './engine';

export interface Piece { x: number; y: number; h: number; s: number }
export interface FxNow { kind: Ev['k'] | 'land'; p?: number; cell?: number; from?: number; to?: number; at: number }

interface Seg { p: number; dur: number; at?: (t: number) => Piece; fx?: FxNow['kind']; cell?: number; from?: number; to?: number }

const hop = (a: number, b: number) => (t: number): Piece => {
  const A = cellXY(a), B = cellXY(b);
  return { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t, h: Math.sin(Math.PI * t) * 0.45, s: 1 };
};

export class Animator {
  pieces: Piece[];
  private queue: Seg[] = [];
  private cur: Seg | null = null;
  private t0 = 0;
  private fired: FxNow[] = [];
  focus = -1;

  constructor(s: State) { this.pieces = s.players.map((pl) => ({ ...cellXY(pl.pos), h: 0, s: 1 })); }

  /** Snap to the state (after loading a saved game). */
  snap(s: State) { this.pieces = s.players.map((pl) => ({ ...cellXY(pl.pos), h: 0, s: 1 })); this.queue = []; this.cur = null; }

  get busy() { return !!this.cur || this.queue.length > 0; }

  push(evs: Ev[], s: State) {
    const posOf: number[] = [];
    // piece square at the start of these events = where it was before; track as we go
    for (const e of evs) {
      if (!('p' in e)) { this.queue.push({ p: -1, dur: 0.1, fx: e.k }); continue; }
      const p = e.p;
      const from = posOf[p] ?? this.cellOf(p, s);
      switch (e.k) {
        case 'step': case 'bounce': this.queue.push({ p, dur: 0.17, at: hop(from, e.to), fx: 'land', cell: e.to }); posOf[p] = e.to; break;
        case 'ladder': {
          const A = cellXY(e.from), B = cellXY(e.to), rows = Math.abs(B.y - A.y);
          this.queue.push({ p, dur: 0.15, fx: 'ladder', from: e.from, to: e.to });
          this.queue.push({ p, dur: 0.35 + rows * 0.12, at: (t) => { const k = t * t * (3 - 2 * t); return { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k, h: 0.35 + Math.abs(Math.sin(t * rows * Math.PI)) * 0.15, s: 1 }; } });
          posOf[p] = e.to; break;
        }
        case 'snake': {
          const path = snakePath(e.from, e.to, 40);
          this.queue.push({ p, dur: 0.45, fx: 'snake', from: e.from, to: e.to, at: () => { const A = cellXY(e.from); return { ...A, h: 0.2, s: 0.75 }; } });
          this.queue.push({ p, dur: 0.6 + path.length * 0.012, at: (t) => { const k = t * t; const i = Math.min(path.length - 1, Math.floor(k * (path.length - 1))); const q = path[i]; return { x: q.x, y: q.y, h: 0.08, s: 0.75 + 0.25 * t }; } });
          posOf[p] = e.to; break;
        }
        case 'boost': this.queue.push({ p, dur: 0.1, fx: 'boost', cell: e.from }); this.queue.push({ p, dur: 0.35, at: hop(e.from, e.to) }); posOf[p] = e.to; break;
        case 'portal': {
          const A = cellXY(e.from), B = cellXY(e.to);
          this.queue.push({ p, dur: 0.3, fx: 'portal', from: e.from, to: e.to, at: (t) => ({ ...A, h: t * 0.6, s: 1 - t }) });
          this.queue.push({ p, dur: 0.3, at: (t) => ({ ...B, h: (1 - t) * 0.6, s: t }) });
          posOf[p] = e.to; break;
        }
        case 'shield': case 'getshield': case 'mud': case 'star':
          this.queue.push({ p, dur: e.k === 'star' ? 0.05 : 0.35, fx: e.k, cell: e.at }); break;
        case 'skip': case 'six': case 'finish':
          this.queue.push({ p, dur: e.k === 'finish' ? 0.5 : 0.3, fx: e.k }); break;
      }
    }
  }

  private cellOf(p: number, s: State) {
    // the square the piece shows now (closest square to its drawn position)
    const pc = this.pieces[p];
    let best = s.players[p].pos, bd = 1e9;
    for (let n = 0; n <= 100; n++) { const c = cellXY(n); const d = (c.x - pc.x) ** 2 + (c.y - pc.y) ** 2; if (d < bd) { bd = d; best = n; } }
    return best;
  }

  /** Advance to game time `now` (seconds). Returns effects that started. */
  update(now: number): FxNow[] {
    this.fired = [];
    for (let guard = 0; guard < 50; guard++) {
      if (!this.cur) {
        const n = this.queue.shift(); if (!n) break;
        this.cur = n; this.t0 = now;
        if (n.fx) this.fired.push({ kind: n.fx, p: n.p, cell: n.cell, from: n.from, to: n.to, at: now });
        if (n.p >= 0) this.focus = n.p;
      }
      const c = this.cur;
      const t = c.dur > 0 ? Math.min(1, (now - this.t0) / c.dur) : 1;
      if (c.at && c.p >= 0) this.pieces[c.p] = c.at(t);
      if (t < 1) break;
      if (c.p >= 0 && c.at) { const e = c.at(1); this.pieces[c.p] = { ...e, h: 0, s: e.s < 0.99 ? e.s : 1 }; }
      this.t0 += c.dur; this.cur = null;
      if (now - this.t0 < 0) break;
    }
    return this.fired;
  }
}
