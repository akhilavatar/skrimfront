/**
 * Turns the Ludo engine's events into a timeline the 2D and 3D views both
 * play: tokens pop out of the yard, hop square by square, zip over ⚡,
 * knocked-out tokens fly back to their yard, finished tokens jump into the
 * centre. Effects (capture, home, six…) fire at the right moment.
 *
 * View coordinates: the 15×15 board is turned so that YOUR yard (red) is
 * bottom-left, like every Ludo app; x → right, y → down, 0..15.
 */
import { tokenCell, type Color, type Ev, type State } from './engine';

export interface Piece { x: number; y: number; h: number; s: number; spin: number }
export interface FxNow { kind: Ev['k'] | 'land'; p?: number; t?: number; vp?: number; x?: number; y?: number; at: number }

/** Board position of a token, in view coordinates (centre of its square). */
export function boardXY(color: Color, rel: number, k: number) {
  const c = tokenCell(color, rel, k);
  const gx = c.x + 0.5, gy = c.y + 0.5;
  return { x: gy, y: 15 - gx };           // turn the board: red yard → bottom-left
}
/** A grid square [col,row] in view coordinates. */
export function gridXY(c: number, r: number) { return { x: r + 0.5, y: 15 - (c + 0.5) }; }

interface Seg { p: number; t: number; dur: number; at?: (k: number) => Piece; fx?: FxNow['kind']; vp?: number; x?: number; y?: number }

const arc = (A: { x: number; y: number }, B: { x: number; y: number }, h: number, spin = 0) => (k: number): Piece =>
  ({ x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k, h: Math.sin(Math.PI * k) * h, s: 1, spin: spin * k });

export class Animator {
  pieces: Piece[][];
  private shown: number[][];
  private queue: Seg[] = [];
  private cur: Seg | null = null;
  private t0 = 0;
  focus: [number, number] = [-1, -1];

  constructor(s: State) { this.shown = []; this.pieces = []; this.snap(s); }

  snap(s: State) {
    this.shown = s.players.map((pl) => [...pl.tokens]);
    this.pieces = s.players.map((pl) => pl.tokens.map((r, k) => ({ ...boardXY(pl.color, r, k), h: 0, s: 1, spin: 0 })));
    this.queue = []; this.cur = null;
  }

  get busy() { return !!this.cur || this.queue.length > 0; }

  push(evs: Ev[], s: State) {
    const col = (p: number) => s.players[p].color;
    for (const e of evs) {
      if (!('p' in e)) { this.queue.push({ p: -1, t: -1, dur: 0.1, fx: e.k }); continue; }
      const p = e.p;
      switch (e.k) {
        case 'enter': {
          const A = boardXY(col(p), -1, e.t), B = boardXY(col(p), 0, e.t);
          this.queue.push({ p, t: e.t, dur: 0.42, at: arc(A, B, 1.1), fx: 'enter', ...B });
          this.shown[p][e.t] = 0; break;
        }
        case 'step': {
          const A = boardXY(col(p), this.shown[p][e.t], e.t), B = boardXY(col(p), e.to, e.t);
          this.queue.push({ p, t: e.t, dur: 0.16, at: arc(A, B, 0.45), fx: 'land', ...B });
          this.shown[p][e.t] = e.to; break;
        }
        case 'boost': {
          const A = boardXY(col(p), this.shown[p][e.t], e.t), B = boardXY(col(p), e.to, e.t);
          this.queue.push({ p, t: e.t, dur: 0.1, fx: 'boost', ...A });
          this.queue.push({ p, t: e.t, dur: 0.38, at: arc(A, B, 0.9) });
          this.shown[p][e.t] = e.to; break;
        }
        case 'capture': {
          const A = boardXY(col(e.vp), this.shown[e.vp][e.vt], e.vt), B = boardXY(col(e.vp), -1, e.vt);
          this.queue.push({ p, t: e.t, dur: 0.25, fx: 'capture', vp: e.vp, ...A });
          this.queue.push({ p: e.vp, t: e.vt, dur: 0.7, at: arc(A, B, 3, Math.PI * 4) });
          this.shown[e.vp][e.vt] = -1; break;
        }
        case 'home': {
          const A = boardXY(col(p), this.shown[p][e.t], e.t);
          this.queue.push({ p, t: e.t, dur: 0.5, fx: 'home', at: (k) => ({ ...A, h: Math.sin(Math.PI * k) * 0.8, s: 1, spin: k * Math.PI * 2 }), ...A });
          break;
        }
        case 'six': case 'again': case 'nomove': case 'threesix':
          this.queue.push({ p, t: -1, dur: e.k === 'nomove' || e.k === 'threesix' ? 0.6 : 0.25, fx: e.k }); break;
      }
    }
  }

  /** Advance to game time `now` (seconds). Returns effects that started. */
  update(now: number): FxNow[] {
    const fired: FxNow[] = [];
    for (let guard = 0; guard < 60; guard++) {
      if (!this.cur) {
        const n = this.queue.shift(); if (!n) break;
        this.cur = n; this.t0 = now;
        if (n.fx) fired.push({ kind: n.fx, p: n.p, t: n.t, vp: n.vp, x: n.x, y: n.y, at: now });
        if (n.p >= 0 && n.t >= 0) this.focus = [n.p, n.t];
      }
      const c = this.cur;
      const k = c.dur > 0 ? Math.min(1, (now - this.t0) / c.dur) : 1;
      if (c.at && c.p >= 0) this.pieces[c.p][c.t] = c.at(k);
      if (k < 1) break;
      if (c.p >= 0 && c.at) { const e = c.at(1); this.pieces[c.p][c.t] = { ...e, h: 0, spin: 0 }; }
      this.t0 += c.dur; this.cur = null;
      if (now - this.t0 < 0) break;
    }
    return fired;
  }
}

/** Several tokens on one square stand side by side (small offsets). */
export function spread(pieces: Piece[][]): { p: number; t: number; x: number; y: number; h: number; s: number; spin: number; n: number }[] {
  const out: { p: number; t: number; x: number; y: number; h: number; s: number; spin: number; n: number }[] = [];
  const groups = new Map<string, number[]>();
  pieces.forEach((row, p) => row.forEach((pc, t) => {
    const i = out.push({ p, t, ...pc, n: 1 }) - 1;
    if (pc.h > 0.02) return;
    const key = `${Math.round(pc.x * 4)},${Math.round(pc.y * 4)}`;
    const g = groups.get(key); if (g) g.push(i); else groups.set(key, [i]);
  }));
  const OFF = [[0, 0], [-0.2, -0.16], [0.2, 0.16], [0.2, -0.16], [-0.2, 0.16], [0, 0.22], [0, -0.22], [0.24, 0], [-0.24, 0]];
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    g.forEach((i, k) => { const o = OFF[(k + 1) % OFF.length]; out[i].x += o[0]; out[i].y += o[1]; out[i].n = g.length; });
  }
  return out;
}
