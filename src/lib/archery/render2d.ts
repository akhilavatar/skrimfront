/**
 * The archery shot (kept from the removed Swayamvar Teer game because Dharmakshetra's fish-eye levels use it), drawn in plain 2D, for phones where WebGL doesn't work: the water
 * bowl from above with the reflection of the turning fish. Same View and
 * Renderer as render3d.ts.
 */
import { fishPose, type LevelDef } from './sim';
import { arenaTheme } from './theme';
import type { Renderer, View } from './render3d';

export function create2D(canvas: HTMLCanvasElement, level: LevelDef): Renderer {
  const th = arenaTheme(level.arena);
  const ctx = canvas.getContext('2d')!;
  let scale = 100, cx = 0, cy = 0, dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    scale = Math.min(w, h) * 0.42; cx = w / 2; cy = h * 0.48;
  }
  resize();
  const X = (x: number) => cx + x * scale, Y = (y: number) => cy - y * scale;

  function render(v: View) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = th.fx.rock ? th.water : th.ground; ctx.fillRect(0, 0, w, h);
    if (th.night > 0.4) { ctx.fillStyle = `rgba(10,6,20,${th.night * 0.5})`; ctx.fillRect(0, 0, w, h); }
    // bowl
    ctx.fillStyle = '#b98a2f'; ctx.beginPath(); ctx.arc(cx, cy, scale * 1.12, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(cx, cy, scale * 0.1, cx, cy, scale * 1.05);
    g.addColorStop(0, th.sky[1]); g.addColorStop(1, th.water);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, scale * 1.05, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3424'; ctx.beginPath(); ctx.arc(cx, cy, scale * 0.06, 0, Math.PI * 2); ctx.fill();
    const wob = level.ripple * 0.014;
    const rock = th.fx.rock ?? 0;
    const rx = rock * Math.sin(v.t * 1.1), ry = rock * 0.6 * Math.sin(v.t * 0.9 + 1);
    level.fish.forEach((f, i) => {
      const p = fishPose(f, v.t);
      ctx.strokeStyle = 'rgba(107,78,46,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, p.radius * scale, 0, Math.PI * 2); ctx.stroke();
      const jx = wob * Math.sin(v.t * 3.1 + i) + rx, jy = wob * Math.cos(v.t * 2.7 + i * 2) + ry;
      const mx = (p.head.x + p.tail.x) / 2 + jx, my = (p.head.y + p.tail.y) / 2 + jy;
      const ang = Math.atan2(p.head.y - p.tail.y, p.head.x - p.tail.x);
      ctx.save(); ctx.translate(X(mx), Y(my)); ctx.rotate(-ang);
      const L = f.length * scale;
      ctx.fillStyle = th.fish[i % th.fish.length];
      ctx.beginPath(); ctx.ellipse(0, 0, L / 2, L * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-L * 0.45, 0); ctx.lineTo(-L * 0.72, L * 0.18); ctx.lineTo(-L * 0.72, -L * 0.18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fffdf0'; ctx.beginPath(); ctx.arc(L * 0.3, 0, L * 0.075, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(L * 0.33, 0, L * 0.045, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    // the arena's weather, drawn simply
    const fx = th.fx;
    if (fx.lamps) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; ctx.fillStyle = `rgba(255,217,138,${0.5 + 0.4 * Math.sin(v.t * 7 + i * 1.7)})`; ctx.beginPath(); ctx.arc(X(Math.cos(a) * 0.86), Y(Math.sin(a) * 0.86), 4, 0, Math.PI * 2); ctx.fill(); }
    if (fx.fireflies) for (let i = 0; i < 24; i++) { ctx.fillStyle = `rgba(247,255,138,${0.5 + 0.4 * Math.sin(v.t * 4 + i)})`; ctx.beginPath(); ctx.arc(X(0.8 * Math.sin(v.t * 0.7 + i * 2.3)), Y(0.8 * Math.cos(v.t * 0.6 + i * 1.7)), 2.5, 0, Math.PI * 2); ctx.fill(); }
    if (fx.kites) for (let i = 0; i < 2; i++) { const p = ((v.t * 0.12 + i * 0.5) % 1) * 3 - 1.5; ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.save(); ctx.translate(X(p), Y(0.4 * Math.sin(v.t * 0.8 + i * 2) - 0.2)); ctx.rotate(v.t * 0.5 + i); ctx.fillRect(-12, -12, 24, 24); ctx.restore(); }
    if (fx.mist) { ctx.fillStyle = `rgba(255,255,255,${fx.mist * (0.18 + 0.12 * Math.sin(v.t * 0.5))})`; ctx.fillRect(0, 0, w, h); }
    const parts = fx.rain ? 120 : fx.snow ? 90 : fx.sand ? 90 : 0;
    for (let i = 0; i < parts; i++) {
      const x0 = ((i * 97) % 1000) / 1000 * w, y0 = ((i * 57) % 1000) / 1000 * h;
      if (fx.rain) { const y = (y0 + v.t * 700) % h; ctx.strokeStyle = 'rgba(220,230,240,0.5)'; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 - 2, y + 14); ctx.stroke(); }
      else if (fx.snow) { const y = (y0 + v.t * 40) % h; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(x0 + 6 * Math.sin(v.t + i), y, 2.5, 2.5); }
      else { const x = (x0 + v.t * 260) % w; ctx.fillStyle = 'rgba(230,195,138,0.7)'; ctx.fillRect(x, y0, 2, 2); }
    }
    for (const m of v.marks) {
      ctx.fillStyle = m.hit === 'eye' ? '#ffd54a' : m.hit === 'head' ? '#ff9f43' : m.hit === 'fish' ? '#ffffff' : '#9fb4c4';
      ctx.beginPath(); ctx.arc(X(m.x), Y(m.y), 5, 0, Math.PI * 2); ctx.fill();
    }
    for (const a of v.flying) {
      const k = Math.max(0, Math.min(1, (v.t - a.from) / Math.max(0.05, a.land - a.from)));
      const sx = cx, sy = h;
      ctx.strokeStyle = v.arrowColour ?? '#f5e6c4'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx + (X(a.x) - sx) * k, sy + (Y(a.y) - sy) * k);
      ctx.lineTo(sx + (X(a.x) - sx) * Math.max(0, k - 0.15), sy + (Y(a.y) - sy) * Math.max(0, k - 0.15)); ctx.stroke();
    }
    if (v.aim) {
      ctx.strokeStyle = v.draw >= 1 ? '#ffd54a' : '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X(v.aim.x), Y(v.aim.y), scale * 0.06 * (1.6 - v.draw * 0.6), 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(X(v.aim.x), Y(v.aim.y), 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  function toBowl(clientX: number, clientY: number) {
    const r = canvas.getBoundingClientRect();
    const p = { x: (clientX - r.left - cx) / scale, y: -(clientY - r.top - cy) / scale };
    return Math.hypot(p.x, p.y) <= 1.08 ? p : null;
  }
  return { render, toBowl, resize, dispose: () => {} };
}
