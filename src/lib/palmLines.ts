/**
 * Palm line finder (palmistry round P4, Jan 2027).
 *
 * Finds the heart, head and life lines (and the fate line when it is clear) on
 * the user's own photo with plain image maths: no AI model, nothing uploaded.
 * The photo stays in memory; only the matching drawing for each line is kept.
 *
 * How it works:
 *  1. The hand finder's points give a "palm frame" (index knuckle (0, 0),
 *     little-finger knuckle (1, 0), wrist (0.45, 1); smaller x is the thumb
 *     side), the same frame the line drawings use. The palm is resampled into
 *     a small grid in that frame, so hand size, angle and left or right hand
 *     no longer matter.
 *  2. Creases are narrow dark valleys. A second-derivative (Hessian) filter at
 *     two sizes marks them, scaled by the local brightness so light and dark
 *     skin and uneven light read alike.
 *  3. Each line is traced as the strongest smooth path through the area where
 *     that line normally runs (a shortest-path style search), then the strong
 *     part of the path gives its length, slope and any gap.
 *  4. The shape is matched to the nearest drawing. A line that is too weak or
 *     too short comes back with no match, and the user picks it by eye.
 */

export type Pt = [number, number];
export type FoundField = 'heart' | 'head' | 'life' | 'fate';
export interface FoundLine {
  /** The matching drawing, or null when the line wasn't clear enough to match. */
  value: string | null;
  /** The strong part of the traced line, in palm-frame units. */
  path: Pt[];
  /** How clear the line is compared with the rest of the palm (about 0–3). */
  strength: number;
}
export type FoundLines = Partial<Record<FoundField, FoundLine>>;

/** Grayscale picture, 0–1, row by row. */
export interface Gray { w: number; h: number; data: Float32Array }

// ---- the grid in palm-frame units ----
const STEP = 1 / 160;
const X0 = -0.3;
const X1 = 1.1;
const Y0 = -0.05;
const Y1 = 1.05;
export const GW = Math.round((X1 - X0) / STEP) + 1;
export const GH = Math.round((Y1 - Y0) / STEP) + 1;
const gx = (fx: number) => Math.round((fx - X0) / STEP);
const gy = (fy: number) => Math.round((fy - Y0) / STEP);
const fxOf = (i: number) => X0 + i * STEP;
const fyOf = (j: number) => Y0 + j * STEP;

function bilinear(g: Gray, x: number, y: number): number {
  if (x < 0 || y < 0 || x > g.w - 1 || y > g.h - 1) return NaN;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(x0 + 1, g.w - 1);
  const y1 = Math.min(y0 + 1, g.h - 1);
  const ax = x - x0;
  const ay = y - y0;
  const d = g.data;
  const top = d[y0 * g.w + x0] * (1 - ax) + d[y0 * g.w + x1] * ax;
  const bot = d[y1 * g.w + x0] * (1 - ax) + d[y1 * g.w + x1] * ax;
  return top * (1 - ay) + bot * ay;
}

/** Resample the palm into the grid; `toPx` maps palm frame to picture pixels. Off-picture cells are NaN. */
export function sampleGrid(g: Gray, toPx: (p: Pt) => Pt): Float32Array {
  const out = new Float32Array(GW * GH);
  const sub = [-STEP / 3, 0, STEP / 3];
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      let s = 0;
      let n = 0;
      for (const dy of sub) for (const dx of sub) {
        const [px, py] = toPx([fxOf(i) + dx, fyOf(j) + dy]);
        const v = bilinear(g, px, py);
        if (!Number.isNaN(v)) { s += v; n++; }
      }
      out[j * GW + i] = n ? s / n : NaN;
    }
  }
  return out;
}

function fillGaps(a: Float32Array): Float32Array {
  let s = 0;
  let n = 0;
  for (const v of a) if (!Number.isNaN(v)) { s += v; n++; }
  const mean = n ? s / n : 0.5;
  return a.map((v) => (Number.isNaN(v) ? mean : v));
}

/** Box blur, run three times: close to a Gaussian with sigma about sqrt(r(r+1)). */
function blur(a: Float32Array, r: number): Float32Array {
  let cur = a;
  for (let pass = 0; pass < 3; pass++) {
    const tmp = new Float32Array(cur.length);
    for (let j = 0; j < GH; j++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += cur[j * GW + Math.min(GW - 1, Math.max(0, k))];
      for (let i = 0; i < GW; i++) {
        tmp[j * GW + i] = s / (2 * r + 1);
        s += cur[j * GW + Math.min(GW - 1, i + r + 1)] - cur[j * GW + Math.max(0, i - r)];
      }
    }
    const out = new Float32Array(cur.length);
    for (let i = 0; i < GW; i++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += tmp[Math.min(GH - 1, Math.max(0, k)) * GW + i];
      for (let j = 0; j < GH; j++) {
        out[j * GW + i] = s / (2 * r + 1);
        s += tmp[Math.min(GH - 1, j + r + 1) * GW + i] - tmp[Math.max(0, j - r) * GW + i];
      }
    }
    cur = out;
  }
  return cur;
}

/** Crease strength: the larger Hessian eigenvalue (dark valleys are positive), at two sizes, over local brightness. */
export function creaseMap(grid: Float32Array): Float32Array {
  const g = fillGaps(grid);
  const bright = blur(g, 8);
  const out = new Float32Array(g.length);
  for (const r of [1, 2]) {
    const s = blur(g, r);
    const d = r; // difference step grows with the size
    const norm = (r * (r + 1)) / (d * d);
    for (let j = d; j < GH - d; j++) {
      for (let i = d; i < GW - d; i++) {
        const c = s[j * GW + i];
        const xx = s[j * GW + i + d] - 2 * c + s[j * GW + i - d];
        const yy = s[(j + d) * GW + i] - 2 * c + s[(j - d) * GW + i];
        const xy = (s[(j + d) * GW + i + d] - s[(j + d) * GW + i - d] - s[(j - d) * GW + i + d] + s[(j - d) * GW + i - d]) / 4;
        const lam = (xx + yy) / 2 + Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
        const v = (Math.max(0, lam) * norm) / (bright[j * GW + i] + 0.03);
        if (v > out[j * GW + i]) out[j * GW + i] = v;
      }
    }
  }
  for (let k = 0; k < grid.length; k++) if (Number.isNaN(grid[k])) out[k] = 0;
  return out;
}

// ---- tracing ----

type Axis = 'col' | 'row';
interface Corridor {
  axis: Axis;
  /** Primary coordinate (frame units) where the trace starts and ends. */
  from: number;
  to: number;
  /** Allowed secondary range at each primary value (frame units). */
  range: (t: number) => [number, number];
  /** Allowed secondary range at the start. */
  start?: [number, number];
  maxStep: number;
  penalty: number;
}

/** The strongest smooth path through a corridor, as frame points in tracing order. */
function trace(R: Float32Array, c: Corridor): Pt[] {
  const prim = c.axis === 'col' ? gx : gy;
  const sec = c.axis === 'col' ? gy : gx;
  const secOf = c.axis === 'col' ? fyOf : fxOf;
  const primOf = c.axis === 'col' ? fxOf : fyOf;
  const secN = c.axis === 'col' ? GH : GW;
  const a = prim(c.from);
  const b = prim(c.to);
  const dir = b >= a ? 1 : -1;
  const n = Math.abs(b - a) + 1;
  const at = (t: number, s: number) => (c.axis === 'col' ? R[s * GW + t] : R[t * GW + s]);
  let score = new Float64Array(secN).fill(-Infinity);
  const back: Int16Array[] = [];
  for (let k = 0; k < n; k++) {
    const t = a + k * dir;
    let [lo, hi] = c.range(primOf(t));
    if (k === 0 && c.start) [lo, hi] = [Math.max(lo, c.start[0]), Math.min(hi, c.start[1])];
    const sLo = Math.max(1, sec(lo));
    const sHi = Math.min(secN - 2, sec(hi));
    const next = new Float64Array(secN).fill(-Infinity);
    const bk = new Int16Array(secN).fill(-1);
    for (let s = sLo; s <= sHi; s++) {
      const v = at(t, s);
      if (k === 0) { next[s] = v; continue; }
      let best = -Infinity;
      let arg = -1;
      for (let d = -c.maxStep; d <= c.maxStep; d++) {
        const p = s + d;
        if (p < 0 || p >= secN) continue;
        const cand = score[p] - c.penalty * Math.abs(d);
        if (cand > best) { best = cand; arg = p; }
      }
      if (arg >= 0 && best > -Infinity) { next[s] = best + v; bk[s] = arg; }
    }
    back.push(bk);
    score = next;
  }
  let s = -1;
  let best = -Infinity;
  for (let i = 0; i < secN; i++) if (score[i] > best) { best = score[i]; s = i; }
  if (s < 0) return [];
  const secs: number[] = [];
  for (let k = n - 1; k >= 0; k--) {
    secs.push(s);
    s = back[k][s];
    if (k > 0 && s < 0) return [];
  }
  secs.reverse();
  return secs.map((sv, k) => {
    const t = a + k * dir;
    return c.axis === 'col' ? [primOf(t), secOf(sv)] : [secOf(sv), primOf(t)];
  });
}

/** Strength along a path (the best of the cell and its two neighbours across), lightly smoothed. */
function profile(R: Float32Array, path: Pt[], axis: Axis): number[] {
  const raw = path.map(([fx, fy]) => {
    const i = gx(fx);
    const j = gy(fy);
    let m = 0;
    for (let d = -1; d <= 1; d++) {
      const ii = axis === 'col' ? i : i + d;
      const jj = axis === 'col' ? j + d : j;
      if (ii >= 0 && jj >= 0 && ii < GW && jj < GH) m = Math.max(m, R[jj * GW + ii]);
    }
    return m;
  });
  return raw.map((_, k) => {
    let s = 0;
    let n = 0;
    for (let d = -3; d <= 3; d++) if (raw[k + d] !== undefined) { s += raw[k + d]; n++; }
    return s / n;
  });
}

interface Extent { start: number; end: number; gaps: Array<[number, number]>; mean: number }

/**
 * The strong stretch of a path: runs above `thr`, joined across short weak
 * gaps. The longest joined run wins; wider gaps inside it are reported.
 */
function extent(p: number[], thr: number, joinGap: number, reportGap: number): Extent | null {
  const runs: Array<[number, number]> = [];
  let s = -1;
  p.forEach((v, k) => {
    if (v >= thr && s < 0) s = k;
    if ((v < thr || k === p.length - 1) && s >= 0) { runs.push([s, v >= thr ? k : k - 1]); s = -1; }
  });
  if (!runs.length) return null;
  const groups: Array<Array<[number, number]>> = [[runs[0]]];
  for (const r of runs.slice(1)) {
    const g = groups[groups.length - 1];
    if (r[0] - g[g.length - 1][1] - 1 <= joinGap) g.push(r);
    else groups.push([r]);
  }
  const len = (g: Array<[number, number]>) => g[g.length - 1][1] - g[0][0];
  const g = groups.reduce((x, y) => (len(y) > len(x) ? y : x));
  const gaps: Array<[number, number]> = [];
  for (let k = 1; k < g.length; k++) if (g[k][0] - g[k - 1][1] - 1 >= reportGap) gaps.push([g[k - 1][1] + 1, g[k][0] - 1]);
  let sum = 0;
  let n = 0;
  for (const [a, b] of g) for (let k = a; k <= b; k++) { sum += p[k]; n++; }
  return { start: g[0][0], end: g[g.length - 1][1], gaps, mean: sum / n };
}

const cells = (frame: number) => Math.round(frame / STEP);
/** Least crease strength (valley depth over brightness) for a line to count. */
const FLOOR = 0.03;

// ---- matching to the drawings ----

/** Heart line, traced from the little-finger side towards the index finger. */
export function matchHeart(path: Pt[], broken: boolean): string {
  const s = path[0];
  const e = path[path.length - 1];
  if (e[0] > 0.5) return 'short';
  if (broken) return 'broken';
  if (e[0] < 0.03) return 'long_to_index';
  if (e[1] < 0.13 && s[1] - e[1] > 0.07) return 'curved_up';
  return 'straight';
}

/** Head line, traced from the thumb side towards the little-finger side. */
export function matchHead(path: Pt[]): string {
  const s = path[0];
  const e = path[path.length - 1];
  if (e[0] < 0.58) return 'short';
  if (e[1] > 0.68) return 'sloping';
  // Bend: how far the middle sits from the straight chord.
  const mid = path[Math.floor(path.length / 2)];
  const chordY = s[1] + ((mid[0] - s[0]) / (e[0] - s[0] || 1)) * (e[1] - s[1]);
  if (e[1] - s[1] > 0.14 || Math.abs(mid[1] - chordY) > 0.035) return 'curved';
  return 'straight';
}

/** Life line, traced from the top down around the thumb. */
export function matchLife(path: Pt[], broken: boolean, faint: boolean): string {
  const e = path[path.length - 1];
  if (e[1] < 0.74) return 'short';
  if (broken) return 'broken';
  return faint ? 'faint' : 'long_deep';
}

// ---- the whole search ----

/**
 * Find the main lines in a palm grid. `thumb` is the thumb side's edge in the
 * palm frame (the hand finder's thumb points 2 and 1, then the wrist); the
 * life line runs inside it.
 */
export function findLinesInGrid(grid: Float32Array, thumb: Pt[]): FoundLines {
  const R = creaseMap(grid);
  // Typical crease strength across the palm, for relative thresholds.
  const vals: number[] = [];
  for (let j = gy(0.05); j <= gy(0.95); j++) for (let i = gx(0.02); i <= gx(0.98); i++) vals.push(R[j * GW + i]);
  vals.sort((x, y) => x - y);
  const p90 = vals[Math.floor(vals.length * 0.9)] || 1e-6;
  // Relative to this palm, with a floor so a smooth palm with no creases finds nothing.
  const thr = Math.max(p90 * 0.75, FLOOR * 0.75);
  const out: FoundLines = {};

  const thumbX = (fy: number) => {
    for (let k = 1; k < thumb.length; k++) {
      const [a, b] = [thumb[k - 1], thumb[k]];
      if ((fy - a[1]) * (fy - b[1]) <= 0 && a[1] !== b[1]) return a[0] + ((fy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
    }
    return -Infinity;
  };

  // Each traced line is taken out of the map before the next is traced, so
  // one crease never counts as two lines.
  const work = R.slice();
  const takeOut = (path: Pt[]) => {
    for (const [fx, fy] of path) {
      const i0 = gx(fx);
      const j0 = gy(fy);
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
        const i = i0 + di;
        const j = j0 + dj;
        if (i >= 0 && j >= 0 && i < GW && j < GH) work[j * GW + i] = 0;
      }
    }
  };

  // Heart: right to left across the top of the palm.
  const heartPath = trace(work, { axis: 'col', from: 1.0, to: -0.08, range: () => [0.02, 0.3], start: [0.05, 0.3], maxStep: 2, penalty: p90 * 0.7 });
  const heartY = (fx: number) => {
    if (!heartPath.length) return 0.15;
    const k = Math.min(heartPath.length - 1, Math.max(0, Math.round((1.0 - fx) / STEP)));
    return heartPath[k][1];
  };
  out.heart = finish(work, heartPath, 'col', thr, p90, (p, ext) => matchHeart(p, ext.gaps.length > 0), 0.3);
  if (out.heart?.value) takeOut(out.heart.path);

  // Fate: bottom to top through the middle, nearly upright; reported only when clear.
  const fatePath = trace(work, { axis: 'row', from: 0.95, to: 0.12, range: () => [0.18, 0.65], maxStep: 1, penalty: p90 * 0.6 });
  const fateExt = fatePath.length ? extent(profile(work, fatePath, 'row'), thr * 1.1, cells(0.05), cells(0.08)) : null;
  if (fateExt) {
    const sub = fatePath.slice(fateExt.start, fateExt.end + 1);
    const span = (fateExt.end - fateExt.start) * STEP;
    const strength = fateExt.mean / p90;
    // A fate line runs nearly upright; a long slant is another line.
    const upright = Math.abs(sub[sub.length - 1][0] - sub[0][0]) <= 0.35 * Math.abs(sub[sub.length - 1][1] - sub[0][1]);
    const clear = span >= 0.5 && strength >= 1.2 && fateExt.mean >= FLOOR && upright;
    out.fate = { value: clear ? (fateExt.gaps.length ? 'broken' : 'strong') : null, path: clear ? smooth(sub, 'row') : [], strength };
    if (clear) takeOut(sub);
  }
  // Life and head often start together and can share a crease, so both are
  // traced on the same map first. Where they overlap, a mostly sideways
  // stretch is the head line and a mostly downward one is the life line; the
  // other is then traced again without it.
  const lifeCorridor: Corridor = {
    axis: 'row', from: 0.2, to: 0.95,
    range: (fy) => [Math.max(-0.3, thumbX(fy) + 0.05), Math.min(0.65, 0.3 + Math.max(0, fy - 0.3))], start: [-0.3, 0.3], maxStep: 3, penalty: p90 * 0.3,
  };
  const headCorridor: Corridor = {
    axis: 'col', from: -0.15, to: 1.0,
    range: (fx) => [Math.max(0.1, heartY(fx) + 0.05), Math.min(0.85, 0.5 + 0.45 * Math.max(0, fx))], start: [0.12, 0.5], maxStep: 1, penalty: p90 * 0.5,
  };
  const refMean = out.heart?.value ? [out.heart.strength] : [];
  const lifeMatch = (p: Pt[], ext: Extent) => matchLife(p, ext.gaps.length > 0, refMean.length > 0 && ext.mean / p90 < refMean[0] * 0.6);
  const traceLife = () => finish(work, trace(work, lifeCorridor), 'row', thr, p90, lifeMatch, 0.25);
  const traceHead = () => finish(work, trace(work, headCorridor), 'col', thr, p90, (p) => matchHead(p), 0.3);
  let life = traceLife();
  let head = traceHead();
  const shared = life?.value && head?.value ? life.path.filter(([x, y]) => head!.path.some(([hx, hy]) => Math.abs(hx - x) <= 3 * STEP && Math.abs(hy - y) <= 3 * STEP)) : [];
  if (life && head && shared.length > 0.3 * Math.min(life.path.length, head.path.length)) {
    const dx = Math.abs(shared[shared.length - 1][0] - shared[0][0]);
    const dy = Math.abs(shared[shared.length - 1][1] - shared[0][1]);
    if (dx > dy * 0.8) { takeOut(head.path); life = traceLife(); }
    else { takeOut(life.path); head = traceHead(); }
  }
  out.life = life;
  out.head = head;
  return out;
}

/** Smooth the cross-wise wobble of a traced path so it draws as a clean line. */
function smooth(path: Pt[], axis: Axis): Pt[] {
  const k = axis === 'col' ? 1 : 0;
  return path.map((p, i) => {
    let s = 0;
    let n = 0;
    for (let d = -5; d <= 5; d++) if (path[i + d]) { s += path[i + d][k]; n++; }
    const q: Pt = [p[0], p[1]];
    q[k] = s / n;
    return q;
  });
}

function finish(R: Float32Array, path: Pt[], axis: Axis, thr: number, p90: number, match: (p: Pt[], e: Extent) => string, minSpan: number): FoundLine | undefined {
  if (!path.length) return undefined;
  const prof = profile(R, path, axis);
  const ext = extent(prof, thr, cells(0.05), cells(0.06));
  if (!ext) return { value: null, path: [], strength: 0 };
  const sub = path.slice(ext.start, ext.end + 1);
  const strength = ext.mean / p90;
  const span = (ext.end - ext.start) * STEP;
  const ok = span >= minSpan && strength >= 1.1 && ext.mean >= FLOOR;
  return { value: ok ? match(sub, ext) : null, path: smooth(sub, axis), strength };
}

/** Palm frame to picture pixels, from the hand finder's points (0–1) and the picture size. */
export function frameToPx(points: Array<{ x: number; y: number }>, w: number, h: number): (p: Pt) => Pt {
  const I = points[5];
  const P = points[17];
  const W = points[0];
  const ex = [P.x - I.x, P.y - I.y];
  const ey = [W.x - I.x - 0.45 * ex[0], W.y - I.y - 0.45 * ex[1]];
  return ([fx, fy]) => [(I.x + fx * ex[0] + fy * ey[0]) * w, (I.y + fx * ex[1] + fy * ey[1]) * h];
}

/** Picture point (0–1) to the palm frame: the inverse of the map above. */
export function toFrame(points: Array<{ x: number; y: number }>, p: { x: number; y: number }): Pt {
  const I = points[5];
  const P = points[17];
  const W = points[0];
  const ex = [P.x - I.x, P.y - I.y];
  const ey = [W.x - I.x - 0.45 * ex[0], W.y - I.y - 0.45 * ex[1]];
  const det = ex[0] * ey[1] - ex[1] * ey[0] || 1e-9;
  const dx = p.x - I.x;
  const dy = p.y - I.y;
  return [(dx * ey[1] - dy * ey[0]) / det, (ex[0] * dy - ex[1] * dx) / det];
}

/** Find the lines in a grayscale picture with the hand finder's 21 points. */
export function findPalmLines(g: Gray, points: Array<{ x: number; y: number }>): FoundLines {
  const grid = sampleGrid(g, frameToPx(points, g.w, g.h));
  const thumb = [points[2], points[1], points[0]].map((p) => toFrame(points, p));
  return findLinesInGrid(grid, thumb);
}

/**
 * Browser helper: read the palm area of a photo or camera frame into a small
 * grayscale picture (about 450 px across the palm) and find the lines.
 * Nothing leaves the phone.
 */
export function findPalmLinesInImage(img: HTMLCanvasElement | HTMLImageElement, points: Array<{ x: number; y: number }>): FoundLines {
  const iw = 'naturalWidth' in img ? img.naturalWidth : img.width;
  const ih = 'naturalHeight' in img ? img.naturalHeight : img.height;
  const full = frameToPx(points, iw, ih);
  const corners = ([[X0, Y0], [X1, Y0], [X0, Y1], [X1, Y1]] as Pt[]).map(full);
  const minX = Math.max(0, Math.floor(Math.min(...corners.map((c) => c[0]))));
  const minY = Math.max(0, Math.floor(Math.min(...corners.map((c) => c[1]))));
  const maxX = Math.min(iw, Math.ceil(Math.max(...corners.map((c) => c[0]))));
  const maxY = Math.min(ih, Math.ceil(Math.max(...corners.map((c) => c[1]))));
  const palmPx = Math.hypot((points[17].x - points[5].x) * iw, (points[17].y - points[5].y) * ih) || 1;
  const scale = Math.min(1, 450 / palmPx);
  const cw = Math.max(1, Math.round((maxX - minX) * scale));
  const ch = Math.max(1, Math.round((maxY - minY) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || maxX <= minX || maxY <= minY) return {};
  ctx.drawImage(img, minX, minY, maxX - minX, maxY - minY, 0, 0, cw, ch);
  const rgba = ctx.getImageData(0, 0, cw, ch).data;
  const data = new Float32Array(cw * ch);
  for (let k = 0; k < data.length; k++) data[k] = (0.299 * rgba[k * 4] + 0.587 * rgba[k * 4 + 1] + 0.114 * rgba[k * 4 + 2]) / 255;
  canvas.width = 0; // drop the pixels
  const local = points.map((p) => (p ? { x: ((p.x * iw - minX) * scale) / cw, y: ((p.y * ih - minY) * scale) / ch } : p));
  return findPalmLines({ w: cw, h: ch, data }, local);
}
