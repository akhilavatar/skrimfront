/**
 * Swayamvar Teer in plain 2D, for phones where WebGL doesn't work: the water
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
    ctx.fillStyle = th.ground; ctx.fillRect(0, 0, w, h);
    // bowl
    ctx.fillStyle = '#b98a2f'; ctx.beginPath(); ctx.arc(cx, cy, scale * 1.12, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(cx, cy, scale * 0.1, cx, cy, scale * 1.05);
    g.addColorStop(0, th.sky[1]); g.addColorStop(1, th.water);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, scale * 1.05, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3424'; ctx.beginPath(); ctx.arc(cx, cy, scale * 0.06, 0, Math.PI * 2); ctx.fill();
    const wob = level.ripple * 0.014;
    level.fish.forEach((f, i) => {
      const p = fishPose(f, v.t);
      ctx.strokeStyle = 'rgba(107,78,46,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, p.radius * scale, 0, Math.PI * 2); ctx.stroke();
      const jx = wob * Math.sin(v.t * 3.1 + i), jy = wob * Math.cos(v.t * 2.7 + i * 2);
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
