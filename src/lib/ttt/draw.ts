/**
 * Tic Tac Toe 2D view (canvas): neon marks on a dark glass board, special
 * squares, the bot's last move, hints, the small board you must play in
 * (Ultimate), drop-in/bomb/swap animations, the winning-line laser,
 * sparks and confetti.
 */
import { K_BLOCK, K_BOMB, K_LOCK, K_STAR, K_SWAP, type Ev, type State } from './engine';
import { bounceOut, cellRect, HALF, subRect, Tracker } from './view';
import { MARK, type Theme } from './theme';

export const W = 600, H = 600;
const PAD = 18, U = (W - 2 * PAD) / (2 * HALF);
const px = (x: number) => W / 2 + x * U, py = (y: number) => H / 2 + y * U;

export interface Highlight { hint: number; allowed: number[]; legal: boolean }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }
export interface View2D { tr: Tracker; parts: Particle[]; shake: number; last: number; line: { cells: number[]; p: number; t0: number } | null; subs: Map<number, { p: number; t0: number }>; flash: number }
export const freshView = (): View2D => ({ tr: new Tracker(), parts: [], shake: 0, last: 0, line: null, subs: new Map(), flash: 0 });

const ICON: Record<number, string> = { [K_BLOCK]: '🧱', [K_BOMB]: '💣', [K_SWAP]: '🌀', [K_STAR]: '⭐', [K_LOCK]: '🔒' };

function mark(g: CanvasRenderingContext2D, p: number, x: number, y: number, r: number, alpha = 1, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = alpha;
  const m = MARK[p as 1 | 2];
  g.shadowColor = m.glow; g.shadowBlur = r * 0.6; g.strokeStyle = m.main; g.lineCap = 'round'; g.lineWidth = r * 0.32;
  if (p === 1) { g.beginPath(); g.moveTo(-r * 0.7, -r * 0.7); g.lineTo(r * 0.7, r * 0.7); g.moveTo(r * 0.7, -r * 0.7); g.lineTo(-r * 0.7, r * 0.7); g.stroke(); }
  else { g.beginPath(); g.arc(0, 0, r * 0.68, 0, 7); g.stroke(); }
  g.restore();
}

export function drawFrame(g: CanvasRenderingContext2D, s: State, v: View2D, evs: Ev[], now: number, hl: Highlight, theme: Theme) {
  const dt = Math.min(0.05, v.last ? now - v.last : 0.016); v.last = now;
  for (const e of evs) {
    if (e.k === 'place') { const r = cellRect(s, e.c); burst(v, px(r.x), py(r.y), 10, [MARK[e.p as 1 | 2].main, '#ffffff'], 140); }
    else if (e.k === 'bomb') { const r = cellRect(s, e.c); burst(v, px(r.x), py(r.y), 60, ['#f97316', '#facc15', '#ef4444', '#ffffff'], 380); v.shake = 0.45; v.flash = 1; }
    else if (e.k === 'swap') { const r = cellRect(s, e.flipped); burst(v, px(r.x), py(r.y), 24, ['#a78bfa', '#f0abfc'], 200); }
    else if (e.k === 'sub') v.subs.set(e.b, { p: e.p, t0: now });
    else if (e.k === 'line') v.line = { cells: e.cells, p: e.p, t0: now };
    else if (e.k === 'round') { v.line = null; v.subs.clear(); }
    else if (e.k === 'won') for (let i = 0; i < 6; i++) burst(v, W * (0.1 + i * 0.16), H * 0.35, 45, ['#fde047', '#f472b6', '#22d3ee', '#a3e635', '#ffffff'], 420);
    else if (e.k === 'lost') v.shake = 0.3;
  }
  if (!s.board.some((x) => x) && !s.winLine) { v.line = null; v.subs.clear(); }
  v.tr.sync(s.board, now);
  v.shake = Math.max(0, v.shake - dt); v.flash = Math.max(0, v.flash - dt * 3);
  g.save();
  if (v.shake > 0) g.translate((Math.random() - 0.5) * v.shake * 22, (Math.random() - 0.5) * v.shake * 22);
  // backdrop + board
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, theme.night ? '#0b1026' : shade(theme.top, -0.55)); bg.addColorStop(1, shade(theme.bottom, -0.7));
  g.fillStyle = bg; g.fillRect(-30, -30, W + 60, H + 60);
  g.fillStyle = shade(theme.frame, -0.1); rr(g, PAD - 10, PAD - 10, W - 2 * PAD + 20, H - 2 * PAD + 20, 22); g.fill();
  g.fillStyle = '#0b1020'; rr(g, PAD - 2, PAD - 2, W - 2 * PAD + 4, H - 2 * PAD + 4, 16); g.fill();
  const n = s.board.length;
  // allowed small boards (Ultimate) + sub-board panels
  if (s.cfg.ultimate) for (let b = 0; b < 9; b++) {
    const r = subRect(b);
    const ok = hl.allowed.includes(b);
    g.fillStyle = ok ? `rgba(250,204,21,${0.12 + Math.sin(now * 5) * 0.05})` : 'rgba(255,255,255,0.03)';
    rr(g, px(r.x - r.size / 2), py(r.y - r.size / 2), r.size * U, r.size * U, 10); g.fill();
    if (ok) { g.strokeStyle = 'rgba(250,204,21,.8)'; g.lineWidth = 3; g.stroke(); }
  }
  // grid lines
  g.save(); g.shadowColor = '#38bdf8'; g.shadowBlur = 8; g.strokeStyle = 'rgba(125,211,252,.55)'; g.lineWidth = s.cfg.ultimate ? 2 : 3;
  const lines = (cx: number, cy: number, size: number, k: number) => { for (let i = 1; i < k; i++) { const o = -size / 2 + (size / k) * i; g.beginPath(); g.moveTo(px(cx + o), py(cy - size / 2 + 0.1)); g.lineTo(px(cx + o), py(cy + size / 2 - 0.1)); g.moveTo(px(cx - size / 2 + 0.1), py(cy + o)); g.lineTo(px(cx + size / 2 - 0.1), py(cy + o)); g.stroke(); } };
  if (s.cfg.ultimate) for (let b = 0; b < 9; b++) { const r = subRect(b); lines(r.x, r.y, r.size, 3); }
  else lines(0, 0, 2 * HALF, s.cfg.n);
  g.restore();
  // special squares
  for (let i = 0; i < n; i++) {
    const k = s.kinds[i]; if (!k) continue;
    const r = cellRect(s, i);
    if (k === K_BLOCK) { g.fillStyle = '#57534e'; rr(g, px(r.x - r.size * 0.42), py(r.y - r.size * 0.42), r.size * 0.84 * U, r.size * 0.84 * U, 8); g.fill(); }
    if (s.board[i] && k !== K_STAR) continue;
    g.globalAlpha = s.board[i] ? 0.35 : 1;
    g.font = `${r.size * U * 0.5}px "Noto Color Emoji", "Apple Color Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(ICON[k], px(r.x), py(r.y) + 2);
    if (k === K_LOCK && s.totalMoves < s.unlockAt[i]) { g.fillStyle = '#fde047'; g.font = `900 ${r.size * U * 0.28}px system-ui`; g.fillText(String(s.unlockAt[i] - s.totalMoves), px(r.x + r.size * 0.3), py(r.y + r.size * 0.3)); }
    g.globalAlpha = 1;
  }
  // last move + hint
  if (s.lastMove >= 0 && s.board[s.lastMove]) { const r = cellRect(s, s.lastMove); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; rr(g, px(r.x - r.size * 0.46), py(r.y - r.size * 0.46), r.size * 0.92 * U, r.size * 0.92 * U, 8); g.stroke(); }
  if (hl.hint >= 0) { const r = cellRect(s, hl.hint); g.fillStyle = `rgba(250,204,21,${0.25 + Math.sin(now * 8) * 0.15})`; rr(g, px(r.x - r.size * 0.45), py(r.y - r.size * 0.45), r.size * 0.9 * U, r.size * 0.9 * U, 10); g.fill(); }
  // marks
  v.tr.cells.forEach((c, i) => {
    if (!c.p) return;
    const r = cellRect(s, i), k = Math.min(1, (now - c.t0) / 0.4);
    const sc = 1 + (1 - bounceOut(k)) * 0.8;
    const inLine = !s.cfg.ultimate && v.line?.cells.includes(i) && now - v.line.t0 > 0.2;
    mark(g, c.p, px(r.x), py(r.y), r.size * U * 0.42 * sc * (inLine ? 1 + Math.sin(now * 10) * 0.08 : 1), Math.min(1, k * 2), c.from ? (1 - k) * Math.PI : 0);
  });
  for (const gn of v.tr.gone) { const r = cellRect(s, gn.c), k = (now - gn.t0) / 0.6; if (k < 1) mark(g, gn.p, px(r.x), py(r.y), r.size * U * 0.42 * (1 + k), 1 - k, k * 3); }
  // won small boards
  for (const [b, w] of v.subs) {
    const r = subRect(b), k = Math.min(1, (now - w.t0) / 0.4);
    g.fillStyle = 'rgba(11,16,32,.55)'; rr(g, px(r.x - r.size / 2), py(r.y - r.size / 2), r.size * U, r.size * U, 10); g.fill();
    if (w.p !== 3) mark(g, w.p, px(r.x), py(r.y), r.size * U * 0.42 * (0.6 + 0.4 * bounceOut(k)), 0.95);
  }
  // winning laser
  if (v.line) {
    const macro = s.cfg.ultimate && isMacroLine(v.line.cells);
    const A = macro ? subRect(v.line.cells[0]) : cellRect(s, v.line.cells[0]);
    const B = macro ? subRect(v.line.cells[v.line.cells.length - 1]) : cellRect(s, v.line.cells[v.line.cells.length - 1]);
    const k = Math.min(1, (now - v.line.t0) / 0.45);
    const EX = A.x + (B.x - A.x) * k, EY = A.y + (B.y - A.y) * k;
    g.save(); g.lineCap = 'round'; g.shadowColor = '#fde047'; g.shadowBlur = 24; g.strokeStyle = '#fef08a'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(px(A.x), py(A.y)); g.lineTo(px(EX), py(EY)); g.stroke(); g.restore();
  }
  // particles
  for (const p of v.parts) { p.life -= dt * 1.1; p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.life > 0) { g.globalAlpha = Math.min(1, p.life * 1.5); g.fillStyle = p.color; g.fillRect(p.x, p.y, p.size, p.size); } }
  g.globalAlpha = 1; v.parts = v.parts.filter((p) => p.life > 0);
  if (v.flash > 0) { g.fillStyle = `rgba(255,200,120,${v.flash * 0.35})`; g.fillRect(0, 0, W, H); }
  g.restore();
}
/** On Ultimate, a win line lists small boards (0–8), not squares. */
export function isMacroLine(cells: number[]) { return cells.length === 3 && cells.every((c) => c < 9); }
function burst(v: View2D, x: number, y: number, n: number, colors: string[], sp: number) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = sp * (0.3 + Math.random()); v.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - sp * 0.4, life: 0.6 + Math.random() * 0.5, color: colors[i % colors.length], size: 3 + Math.random() * 4 }); }
}
function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  const m = (c: number) => Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f);
  return `rgb(${m(r)},${m(gg)},${m(b)})`;
}
