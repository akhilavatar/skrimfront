/**
 * Snakes & Ladders 2D view (canvas) — used when 3D is off or not available.
 * Same board, snakes, ladders, stars and effects as the 3D view, from above.
 */
import { cellXY, snakeHead, snakePath, type State } from './engine';
import type { FxNow, Piece } from './anim';
import { PIECE_COLORS, SPECIAL_ICON, type Theme } from './theme';

export const W = 440, H = 440;
const C = 40, OX = 20, OY = 20; // square size, board offset
const px = (x: number) => OX + (x + 4.5) * C + C / 2;
const py = (y: number) => OY + (9 - (y + 4.5)) * C + C / 2;

interface P { x: number; y: number; vx: number; vy: number; life: number; c: string }
export interface View2D { parts: P[]; shake: number; last: number; bites: Map<number, number>; winT: number; boardImg: HTMLCanvasElement | null }
export const freshView = (): View2D => ({ parts: [], shake: 0, last: 0, bites: new Map(), winT: -1, boardImg: null });

function burst(v: View2D, x: number, y: number, n: number, colors: string[], sp = 3) {
  for (let i = 0; i < n; i++) v.parts.push({ x, y, vx: (Math.random() - 0.5) * sp * 2, vy: -Math.random() * sp * 1.5, life: 1, c: colors[i % colors.length] });
  if (v.parts.length > 600) v.parts.splice(0, v.parts.length - 600);
}

function boardImage(s: State, th: Theme) {
  const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
  const g = c.getContext('2d')!; g.scale(2, 2);
  g.fillStyle = th.frame; rr(g, 6, 6, W - 12, H - 12, 14); g.fill();
  for (let n = 1; n <= 100; n++) {
    const { x, y } = cellXY(n), row = Math.floor((n - 1) / 10), col = (n - 1) % 10;
    g.fillStyle = (row + col) % 3 === 0 ? th.cellC : (row + col) % 2 ? th.cellB : th.cellA;
    g.fillRect(px(x) - C / 2, py(y) - C / 2, C, C);
    g.fillStyle = th.num; g.globalAlpha = 0.7; g.font = '800 10px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText(String(n), px(x) - C / 2 + 3, py(y) - C / 2 + 2); g.globalAlpha = 1;
    const sp = s.cfg.board.specials[n];
    if (sp && sp !== 'star') { g.font = '18px "Noto Color Emoji", "Apple Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SPECIAL_ICON[sp], px(x), py(y) + 3); }
  }
  g.font = '20px "Noto Color Emoji", "Apple Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const f = cellXY(100); g.fillText('🏁', px(f.x), py(f.y) + 3);
  // ladders
  for (const l of s.cfg.board.ladders) {
    const A = cellXY(l.foot), B = cellXY(l.top);
    const ax = px(A.x), ay = py(A.y), bx = px(B.x), by = py(B.y);
    const len = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / len * 7, ny = (bx - ax) / len * 7;
    g.strokeStyle = th.ladder; g.lineWidth = 4; g.lineCap = 'round';
    for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(ax + nx * sg, ay + ny * sg); g.lineTo(bx + nx * sg, by + ny * sg); g.stroke(); }
    g.lineWidth = 3; g.strokeStyle = '#d97706';
    for (let d = 10; d < len; d += 12) { const t = d / len, x = ax + (bx - ax) * t, y = ay + (by - ay) * t; g.beginPath(); g.moveTo(x - nx, y - ny); g.lineTo(x + nx, y + ny); g.stroke(); }
  }
  return c;
}

export function drawFrame(g: CanvasRenderingContext2D, s: State, th: Theme, v: View2D, pieces: Piece[], fx: FxNow[], now: number, highlight: { cell: number; good: boolean }[], labels: string[] = []) {
  const dt = Math.min(0.05, v.last ? now - v.last : 0.016); v.last = now;
  if (!v.boardImg) v.boardImg = boardImage(s, th);
  for (const f of fx) {
    const at = f.cell ? cellXY(f.cell) : null;
    if (f.kind === 'snake') { v.bites.set(f.from!, now); v.shake = 8; }
    else if (f.kind === 'star' && at) burst(v, px(at.x), py(at.y), 30, ['#facc15', '#fde047', '#fff'], 3);
    else if ((f.kind === 'shield' || f.kind === 'getshield' || f.kind === 'boost') && at) burst(v, px(at.x), py(at.y), 22, ['#38bdf8', '#fff', '#facc15'], 3);
    else if (f.kind === 'ladder') { const a = cellXY(f.from!); burst(v, px(a.x), py(a.y), 14, ['#fde047', '#fff'], 2); }
    else if (f.kind === 'won') { v.winT = now; for (let i = 0; i < 5; i++) burst(v, 60 + i * 80, 140, 50, ['#fde047', '#f472b6', '#22d3ee', '#a3e635', '#fff'], 6); }
    else if (f.kind === 'lost') v.shake = 6;
  }
  v.shake = Math.max(0, v.shake - dt * 25);
  g.save();
  g.translate((Math.random() - 0.5) * v.shake, (Math.random() - 0.5) * v.shake);
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, th.top); gr.addColorStop(1, th.bottom);
  g.fillStyle = gr; g.fillRect(-10, -10, W + 20, H + 20);
  g.drawImage(v.boardImg, 0, 0, W, H);
  for (const h of highlight) { const p = cellXY(h.cell); g.fillStyle = h.good ? 'rgba(34,197,94,.45)' : 'rgba(239,68,68,.45)'; g.globalAlpha = 0.6 + Math.sin(now * 6) * 0.3; g.fillRect(px(p.x) - C / 2, py(p.y) - C / 2, C, C); g.globalAlpha = 1; }
  // snakes
  s.cfg.board.snakes.forEach((sn, i) => {
    const head = snakeHead(s, sn);
    const pts = snakePath(head, sn.tail, 30).map((q) => ({ x: px(q.x), y: py(q.y) }));
    const col = th.snakes[i % th.snakes.length];
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 11; g.beginPath(); pts.forEach((q, k) => (k ? g.lineTo(q.x + 2, q.y + 3) : g.moveTo(q.x + 2, q.y + 3))); g.stroke();
    for (let k = 1; k < pts.length; k++) { g.strokeStyle = col; g.lineWidth = 10 - (k / pts.length) * 6; g.beginPath(); g.moveTo(pts[k - 1].x, pts[k - 1].y); g.lineTo(pts[k].x, pts[k].y); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 2; k < pts.length - 2; k += 3) { g.beginPath(); g.arc(pts[k].x, pts[k].y, 2, 0, 7); g.fill(); }
    const bt = v.bites.has(head) ? now - v.bites.get(head)! : 99, lunge = bt < 0.45 ? Math.sin((bt / 0.45) * Math.PI) : 0;
    const hx = pts[0].x, hy = pts[0].y, r = 8 * (1 + lunge * 0.6);
    g.fillStyle = col; g.beginPath(); g.ellipse(hx, hy, r * 1.15, r, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(hx - r * 0.4, hy - r * 0.3, r * 0.3, 0, 7); g.arc(hx + r * 0.4, hy - r * 0.3, r * 0.3, 0, 7); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(hx - r * 0.4, hy - r * 0.3, r * 0.14, 0, 7); g.arc(hx + r * 0.4, hy - r * 0.3, r * 0.14, 0, 7); g.fill();
    g.strokeStyle = '#dc2626'; g.lineWidth = 2; g.beginPath(); g.moveTo(hx, hy + r * 0.8); g.lineTo(hx, hy + r * 1.5 + Math.sin(now * 8) * 2); g.stroke();
  });
  // stars
  for (const c of s.stars) { const p = cellXY(c); g.font = `${20 + Math.sin(now * 3 + c) * 2}px "Noto Color Emoji", "Apple Color Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('⭐', px(p.x), py(p.y) + 2); }
  // pieces
  const counts = new Map<string, number>();
  pieces.forEach((pc, i) => {
    if (s.players[i]?.left) return;
    const key = `${Math.round(pc.x * 2)},${Math.round(pc.y * 2)}`; const k = counts.get(key) ?? 0; counts.set(key, k + 1);
    const off = pc.h > 0.01 ? 0 : [0, 9, -9, 4][k] ?? 0;
    const x = px(pc.x) + off, y = py(pc.y) - pc.h * 30 + (k ? 6 : 0), r = 10 * pc.s;
    if (r < 0.5) return;
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(px(pc.x) + off, py(pc.y) + 8, r * 0.9, r * 0.4, 0, 0, 7); g.fill();
    if (s.players[i].shield) { g.strokeStyle = 'rgba(56,189,248,.7)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 5, 0, 7); g.stroke(); }
    g.fillStyle = PIECE_COLORS[i]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = s.players[i].bot ? 'rgba(0,0,0,.4)' : '#fff'; g.lineWidth = s.players[i].bot ? 1.5 : 3; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.3, 0, 7); g.fill();
    const lb = labels[i] ?? String(i + 1);
    g.fillStyle = i === 3 ? '#111' : '#fff'; g.font = `900 ${lb.length > 1 ? 8 : 11}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lb, x, y + 1);
  });
  for (const p of v.parts) { p.life -= dt; p.vy += 9 * dt; p.x += p.vx; p.y += p.vy; }
  v.parts = v.parts.filter((p) => p.life > 0);
  for (const p of v.parts) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.c; g.fillRect(p.x, p.y, 3, 3); }
  g.globalAlpha = 1;
  if (th.night) { g.fillStyle = 'rgba(10,20,60,.12)'; g.fillRect(0, 0, W, H); }
  g.restore();
}

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
