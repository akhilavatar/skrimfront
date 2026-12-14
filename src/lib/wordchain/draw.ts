/**
 * Word Chain 2D view (canvas) — used when 3D is off or not available.
 * Same picture as the 3D view: letter tiles (newest word at the bottom),
 * the burning fuse with sparks, the next letter, and particle bursts.
 */
import type { State } from './engine';
import type { Theme } from './theme';

export const W = 400, H = 400;
interface P { x: number; y: number; vx: number; vy: number; life: number; c: string }
interface RowAnim { born: number }
export interface View { parts: P[]; rows: RowAnim[]; fxSeen: number; shake: number; last: number; endT: number }
export const freshView = (): View => ({ parts: [], rows: [], fxSeen: 0, shake: 0, last: 0, endT: -1 });

function burst(v: View, x: number, y: number, n: number, colors: string[], sp = 3) {
  for (let i = 0; i < n; i++) v.parts.push({ x, y, vx: (Math.random() - 0.5) * sp * 2, vy: -Math.random() * sp * 1.6, life: 1, c: colors[i % colors.length] });
  if (v.parts.length > 500) v.parts.splice(0, v.parts.length - 500);
}

export function drawFrame(g: CanvasRenderingContext2D, s: State, th: Theme, v: View, now: number) {
  const dt = Math.min(0.05, v.last ? (now - v.last) / 1000 : 0.016); v.last = now;
  while (v.rows.length < s.chain.length) v.rows.push({ born: now });
  // effects
  while (v.fxSeen < s.fx.length) {
    const f = s.fx[v.fxSeen++];
    if (f.kind === 'word') burst(v, W / 2, 330, 24, th.you);
    else if (f.kind === 'combo' || f.kind === 'long' || f.kind === 'rare') burst(v, W / 2, 320, 60, ['#fde047', '#f97316', '#fff', '#f472b6'], 6);
    else if (f.kind === 'timeout') { v.shake = 10; burst(v, 30, 40, 50, ['#ef4444', '#f97316', '#fde047'], 5); }
    else if (f.kind === 'won') { v.endT = now; for (let i = 0; i < 4; i++) burst(v, 60 + i * 95, 120, 50, ['#fde047', '#f472b6', '#22d3ee', '#a3e635'], 6); }
    else if (f.kind === 'lost') { v.endT = now; v.shake = 8; }
    else if (f.kind === 'bad') v.shake = Math.max(v.shake, 4);
  }
  v.shake = Math.max(0, v.shake - dt * 25);
  g.save();
  g.translate((Math.random() - 0.5) * v.shake, (Math.random() - 0.5) * v.shake);
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, th.top); gr.addColorStop(1, th.bottom);
  g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
  g.fillStyle = th.floor2; g.fillRect(-20, 250, W + 40, 200);
  g.fillStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i < 6; i++) g.fillRect(-20, 262 + i * 26, W + 40, 2);

  // fuse
  const live = s.phase === 'you' || s.phase === 'p2';
  const frac = live ? Math.max(0, 1 - s.turnT / s.cfg.fuse) : s.phase === 'bot' ? 1 : 0;
  const fx0 = 30, fx1 = W - 30, fy = 40;
  g.lineCap = 'round'; g.lineWidth = 5;
  g.strokeStyle = '#d6d3d1'; g.beginPath(); g.moveTo(fx0, fy); g.lineTo(fx0 + (fx1 - fx0) * frac, fy); g.stroke();
  g.strokeStyle = '#1c1917'; g.beginPath(); g.moveTo(fx0 + (fx1 - fx0) * frac, fy); g.lineTo(fx1, fy); g.stroke();
  if (live) {
    const sx = fx0 + (fx1 - fx0) * frac, danger = frac < 0.3;
    g.fillStyle = danger ? '#ef4444' : '#fb923c'; g.shadowColor = g.fillStyle; g.shadowBlur = 18;
    g.beginPath(); g.arc(sx, fy, 6 + Math.random() * 3, 0, 7); g.fill(); g.shadowBlur = 0;
    if (Math.random() < 0.8) burst(v, sx, fy, 1, danger ? ['#ef4444', '#fde047'] : ['#fde047', '#fb923c'], 1.5);
  }
  // next letter
  if (s.phase !== 'won' && s.phase !== 'lost') {
    const by = 92 + Math.sin(now / 500) * 3;
    g.fillStyle = '#7c3aed'; g.shadowColor = '#a78bfa'; g.shadowBlur = 20; rr(g, W / 2 - 30, by - 30, 60, 60, 12); g.fill(); g.shadowBlur = 0;
    g.fillStyle = '#fff'; g.font = '900 40px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.letter.toUpperCase(), W / 2, by + 2);
  }
  // rows (newest at the bottom)
  const show = s.chain.slice(-5);
  const lost = v.endT > 0 && s.phase === 'lost';
  show.forEach((link, i) => {
    const idx = s.chain.length - show.length + i;
    const age = show.length - 1 - i;
    const y = 340 - age * 44;
    const born = v.rows[idx]?.born ?? now;
    if (link.broke) { g.globalAlpha = 0.9; g.font = '800 16px system-ui'; g.fillStyle = '#fca5a5'; g.textAlign = 'center'; g.fillText(link.by === 'bot' ? '🤯 bot stumped' : '💔 chain broken', W / 2, y); g.globalAlpha = 1; return; }
    const n = link.word.length, size = Math.min(36, 340 / n), gap = size + 3;
    const pal = link.by === 'you' ? th.you : th.bot;
    const col = pal[idx % pal.length];
    [...link.word].forEach((ch, k) => {
      const t = (now - born) / 1000 - k * 0.06;
      if (t < 0) return;
      const drop = t < 0.4 ? (1 - (t / 0.4) ** 2) * 160 : -Math.abs(Math.sin((t - 0.4) * 9)) * 8 * Math.exp(-(t - 0.4) * 6);
      let x = W / 2 + (k - (n - 1) / 2) * gap, yy = y - drop;
      if (lost) { const e = (now - v.endT) / 1000; x += Math.sin(k * 3 + idx) * e * 60; yy += e * e * 300; }
      g.save(); g.translate(x, yy); if (t < 0.4) g.rotate((1 - t / 0.4) * (k % 2 ? 0.6 : -0.6));
      g.fillStyle = 'rgba(0,0,0,.3)'; rr(g, -size / 2 + 2, -size / 2 + 4, size, size, 6); g.fill();
      g.fillStyle = col; rr(g, -size / 2, -size / 2, size, size, 6); g.fill();
      g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-size / 2 + 3, -size / 2 + 2, size - 6, 4);
      g.fillStyle = '#fff'; g.font = `900 ${size * 0.62}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch.toUpperCase(), 0, 2);
      g.restore();
    });
  });
  // particles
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
