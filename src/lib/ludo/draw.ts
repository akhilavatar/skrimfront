/**
 * Ludo 2D view (canvas) — also paints the board texture the 3D view uses.
 * Board in view coordinates (anim.ts): your red yard bottom-left.
 */
import { COLORS, SAFE, TRACK, colorsFor, type Color, type State } from './engine';
import { boardXY, gridXY, spread, type FxNow, type Piece } from './anim';
import { TOKEN } from './theme';

export const W = 600, H = 600, S = 40;

export interface Highlight { tokens: { p: number; t: number }[]; targets: { x: number; y: number; good: boolean }[] }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }
interface Floater { x: number; y: number; text: string; t0: number }
export interface View2D { parts: Particle[]; floats: Floater[]; shake: number; last: number }
export const freshView = (): View2D => ({ parts: [], floats: [], shake: 0, last: 0 });

const START_ABS: Record<Color, number> = { red: 0, green: 13, yellow: 26, blue: 39 };
const HOME_GRID: Record<Color, [number, number][]> = {
  red: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]], green: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  yellow: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]], blue: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
};
const YARD_GRID: Record<Color, [number, number]> = { red: [0, 0], green: [9, 0], yellow: [9, 9], blue: [0, 9] };

/** Paint the board (no tokens). `u` = pixels per square; `active` = colours playing. */
export function drawBoard(g: CanvasRenderingContext2D, u: number, active: Color[], boosts: number[], night = false) {
  const sq = (c: number, r: number, fill: string) => { const p = gridXY(c, r); g.fillStyle = fill; g.fillRect((p.x - 0.5) * u, (p.y - 0.5) * u, u, u); g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = Math.max(1, u / 30); g.strokeRect((p.x - 0.5) * u, (p.y - 0.5) * u, u, u); };
  const icon = (c: number, r: number, txt: string, color = '#475569', scale = 0.62) => { const p = gridXY(c, r); g.fillStyle = color; g.font = `900 ${u * scale}px system-ui, "Noto Color Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, p.x * u, p.y * u + u * 0.04); };
  g.fillStyle = night ? '#e2e8f0' : '#fffdf7'; g.fillRect(0, 0, 15 * u, 15 * u);
  // yards
  for (const c of COLORS) {
    const on = active.includes(c), [c0, r0] = YARD_GRID[c];
    const a = gridXY(c0, r0), b = gridXY(c0 + 5, r0 + 5);
    const x0 = Math.min(a.x, b.x) - 0.5, y0 = Math.min(a.y, b.y) - 0.5;
    g.fillStyle = on ? TOKEN[c].main : '#cbd5e1'; g.fillRect(x0 * u, y0 * u, 6 * u, 6 * u);
    g.fillStyle = '#ffffff'; roundRect(g, (x0 + 0.8) * u, (y0 + 0.8) * u, 4.4 * u, 4.4 * u, u * 0.5); g.fill();
    for (let k = 0; k < 4; k++) { const p = boardXY(c, -1, k); g.beginPath(); g.arc(p.x * u, p.y * u, u * 0.62, 0, 7); g.fillStyle = on ? TOKEN[c].light : '#e2e8f0'; g.fill(); g.lineWidth = u * 0.06; g.strokeStyle = on ? TOKEN[c].main : '#cbd5e1'; g.stroke(); }
  }
  // track
  TRACK.forEach(([c, r], i) => {
    const startOf = COLORS.find((k) => START_ABS[k] === i);
    sq(c, r, startOf ? (active.includes(startOf) ? TOKEN[startOf].main : '#cbd5e1') : '#ffffff');
    if (startOf) icon(c, r, '➜', '#ffffff', 0.55);
    else if (SAFE.has(i)) icon(c, r, '★', '#94a3b8', 0.7);
    if (boosts.includes(i)) icon(c, r, '⚡', '#f59e0b', 0.66);
  });
  for (const c of COLORS) HOME_GRID[c].forEach(([x, y]) => sq(x, y, active.includes(c) ? TOKEN[c].main : '#cbd5e1'));
  // centre: a triangle toward each colour's lane
  const cx = 7.5, cy = 7.5;
  const corners: Record<string, [number, number][]> = { bottom: [[6, 9], [9, 9]], left: [[6, 6], [6, 9]], top: [[6, 6], [9, 6]], right: [[9, 6], [9, 9]] };
  for (const c of COLORS) {
    const lane = boardXY(c, 52, 0);
    const side = Math.abs(lane.x - cx) > Math.abs(lane.y - cy) ? (lane.x < cx ? 'left' : 'right') : (lane.y < cy ? 'top' : 'bottom');
    const [[ax, ay], [bx, by]] = corners[side];
    g.beginPath(); g.moveTo(ax * u, ay * u); g.lineTo(bx * u, by * u); g.lineTo(cx * u, cy * u); g.closePath();
    g.fillStyle = active.includes(c) ? TOKEN[c].main : '#cbd5e1'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = u / 30; g.stroke();
  }
  g.font = `${u * 0.9}px "Noto Color Emoji", "Apple Color Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🏠', cx * u, cy * u + u * 0.05);
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = u / 15; g.strokeRect(0, 0, 15 * u, 15 * u);
}
function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

let boardCache: { key: string; c: HTMLCanvasElement } | null = null;

export function drawFrame(ctx: CanvasRenderingContext2D, s: State, v: View2D, pieces: Piece[][], fx: FxNow[], now: number, hl: Highlight, labels: string[][], night = false) {
  const dt = Math.min(0.05, v.last ? now - v.last : 0.016); v.last = now;
  const active = s.players.map((p) => p.color);
  const key = `${active.join()}|${s.cfg.boosts.join()}|${night}`;
  if (!boardCache || boardCache.key !== key) { const c = document.createElement("canvas"); c.width = W * 2; c.height = H * 2; drawBoard(c.getContext("2d")!, S * 2, active.length ? active : colorsFor(2), s.cfg.boosts, night); boardCache = { key, c }; }
  for (const f of fx) {
    const x = (f.x ?? 7.5) * S, y = (f.y ?? 7.5) * S;
    if (f.kind === 'capture') { burst(v, x, y, 34, ['#ef4444', '#fde047', '#ffffff']); v.shake = 0.3; v.floats.push({ x, y, text: '💥', t0: now }); }
    else if (f.kind === 'home') { burst(v, x, y, 30, ['#fde047', '#22c55e', '#ffffff']); v.floats.push({ x, y, text: '🏠', t0: now }); }
    else if (f.kind === 'enter') burst(v, x, y, 14, [TOKEN[s.players[f.p ?? 0].color].main, '#ffffff']);
    else if (f.kind === 'boost') { burst(v, x, y, 20, ['#facc15', '#38bdf8']); v.floats.push({ x, y, text: '⚡', t0: now }); }
    else if (f.kind === 'six') v.floats.push({ x: W / 2, y: H / 2, text: '6️⃣', t0: now });
    else if (f.kind === 'won') for (let i = 0; i < 5; i++) burst(v, W * (0.15 + i * 0.17), H * 0.4, 50, ['#fde047', '#f472b6', '#22d3ee', '#a3e635', '#ffffff']);
    else if (f.kind === 'lost') v.shake = 0.25;
  }
  v.shake = Math.max(0, v.shake - dt);
  ctx.save();
  if (v.shake > 0) ctx.translate((Math.random() - 0.5) * v.shake * 18, (Math.random() - 0.5) * v.shake * 18);
  ctx.drawImage(boardCache.c, 0, 0, W, H);
  // where each movable token would land
  for (const t of hl.targets) {
    ctx.beginPath(); ctx.arc(t.x * S, t.y * S, S * (0.38 + Math.sin(now * 6) * 0.05), 0, 7);
    ctx.fillStyle = t.good ? 'rgba(34,197,94,.35)' : 'rgba(250,204,21,.35)'; ctx.fill();
    ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.strokeStyle = t.good ? '#16a34a' : '#ca8a04'; ctx.stroke(); ctx.setLineDash([]);
  }
  const hiSet = new Set(hl.tokens.map((x) => `${x.p}:${x.t}`));
  const list = spread(pieces).filter((q) => !s.players[q.p]?.left).sort((a, b) => a.h - b.h || a.y - b.y);
  for (const q of list) {
    const col = TOKEN[s.players[q.p].color], r = S * 0.36 * (q.n > 2 ? 0.8 : 1) * q.s;
    const x = q.x * S, y = (q.y - q.h * 0.55) * S;
    ctx.beginPath(); ctx.ellipse(q.x * S, q.y * S + r * 0.55, r * (1 - Math.min(0.5, q.h * 0.2)), r * 0.35, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fill();
    if (hiSet.has(`${q.p}:${q.t}`)) { ctx.beginPath(); ctx.arc(x, y, r + 6 + Math.sin(now * 7) * 2, 0, 7); ctx.lineWidth = 4; ctx.strokeStyle = '#fde047'; ctx.stroke(); }
    const gr = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col.main); gr.addColorStop(1, col.dark);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = gr; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    const lab = labels[q.p]?.[q.t];
    if (lab) { ctx.fillStyle = '#ffffff'; ctx.font = `900 ${r * 0.95}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lab, x, y + 1); }
  }
  // particles + floating icons
  for (const p of v.parts) { p.life -= dt * 1.1; p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.life > 0) { ctx.globalAlpha = Math.min(1, p.life * 1.5); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); } }
  ctx.globalAlpha = 1; v.parts = v.parts.filter((p) => p.life > 0);
  for (const f of v.floats) { const k = (now - f.t0) / 1.1; if (k > 1) continue; ctx.globalAlpha = 1 - k; ctx.font = `${S * (1.2 + k * 0.8)}px "Noto Color Emoji", "Apple Color Emoji", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.text, f.x, f.y - k * S * 1.5); }
  ctx.globalAlpha = 1; v.floats = v.floats.filter((f) => now - f.t0 < 1.1);
  ctx.restore();
}
function burst(v: View2D, x: number, y: number, n: number, colors: string[]) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, sp = 80 + Math.random() * 220; v.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 180, life: 0.7 + Math.random() * 0.5, color: colors[i % colors.length], size: 3 + Math.random() * 4 }); }
}

/** The token nearest to board point (x, y) among `cands`, within reach. */
export function nearestToken(pieces: Piece[][], cands: { p: number; t: number }[], x: number, y: number, reach = 0.9) {
  const sp = spread(pieces);
  let best: { p: number; t: number } | null = null, bd = reach * reach;
  for (const c of cands) { const q = sp.find((o) => o.p === c.p && o.t === c.t); if (!q) continue; const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; best = c; } }
  return best;
}
