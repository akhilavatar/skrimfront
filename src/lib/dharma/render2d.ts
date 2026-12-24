/**
 * Dharmakshetra in plain 2D, for phones where WebGL doesn't work: the arena
 * from above at a tilt, figures as painted discs with outlines.
 */
import { KNEEL_T, weaponOf, type LevelDef } from './engine';
import { partTheme } from './theme';
import type { Renderer, View } from './view';

export function create2D(canvas: HTMLCanvasElement, level: LevelDef, size?: { w: number; h: number }): Renderer {
  const th = partTheme(level.part), R = level.arenaR;
  const ctx = canvas.getContext('2d')!;
  let W = 1, H = 1, dpr = 1;
  const resize = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = size?.w ?? (canvas.clientWidth || 1); H = size?.h ?? (canvas.clientHeight || 1); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); };
  resize();
  const tilt = 0.62;
  return {
    render(v: View) {
      const s = v.s, h = s.hero, Wp = weaponOf(level, s);
      const sc = Math.min(W / (R * 2.3), H / (R * 2.3 * tilt));
      const cx = W / 2, cy = H / 2;
      const P = (x: number, z: number) => ({ x: cx + x * sc, y: cy + z * sc * tilt });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.ground);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = level.night ? '#8b7d64' : '#e9cf9f'; ctx.beginPath(); ctx.ellipse(cx, cy, R * sc, R * sc * tilt, 0, 0, Math.PI * 2); ctx.fill();
      if (s.camp > 0) { const p = P(0, 0); ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = '#1c1410'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(p.x - 0.9 * sc, p.y); ctx.lineTo(p.x, p.y - 1.5 * sc); ctx.lineTo(p.x + 0.9 * sc, p.y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      if (s.goal) { const p = P(s.goal.x, s.goal.z); ctx.fillStyle = '#facc15'; ctx.fillRect(p.x, p.y - 2.2 * sc, 0.8 * sc, 0.5 * sc); ctx.fillStyle = '#78350f'; ctx.fillRect(p.x - 2, p.y - 2.4 * sc, 4, 2.4 * sc); }
      for (const f of s.foes) if (f.kind === 'sentry') { const p = P(f.x, f.z); ctx.fillStyle = 'rgba(253,224,71,0.2)'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.ellipse(p.x, p.y, 4.2 * sc, 4.2 * sc * tilt, 0, f.face - 0.55, f.face + 0.55); ctx.closePath(); ctx.fill(); }
      for (const [r, c] of [[R, th.border[0]], [R * 0.66, th.border[1]], [R * 0.33, th.border[0]]] as const) { ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy, r * sc, r * sc * tilt, 0, 0, Math.PI * 2); ctx.stroke(); }
      const disc = (x: number, z: number, r: number, fill: string, alpha = 1) => {
        const p = P(x, z); ctx.globalAlpha = alpha; ctx.fillStyle = fill; ctx.strokeStyle = '#1c1410'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(p.x, p.y - r * sc, r * sc, r * sc * 1.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
      };
      for (const f of [...s.foes].sort((a, b) => a.z - b.z)) {
        const def = s.defs[f.kind];
        if (h.foresight > 0 && f.state === 'walk' && def.speed > 0 && Math.hypot(f.x - h.x, f.z - h.z) < def.reach + 1.4) { const p = P(f.x, f.z); ctx.strokeStyle = 'rgba(167,139,250,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.6 * sc, 0.6 * sc * tilt, 0, 0, Math.PI * 2); ctx.stroke(); }
        if (f.state === 'windup') { const p = P(f.x, f.z); ctx.strokeStyle = 'rgba(239,68,68,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.6 * sc, 0.6 * sc * tilt, 0, 0, Math.PI * 2); ctx.stroke(); }
        const a = f.state === 'kneel' && !def.yields ? Math.max(0, 1 - f.t / KNEEL_T) : 1;
        disc(f.x, f.z, def.r, f.kind === 'sentry' ? '#7c2d12' : f.kind === 'champion' ? '#facc15' : f.kind === 'elephant' ? '#9ca3af' : f.kind === 'chariot' ? '#b45309' : f.kind === 'archer' ? '#065f46' : f.kind === 'dummy' || f.kind === 'target' ? '#eab308' : f.kind === 'shield' ? '#1e3a8a' : '#4b5563', a);
      }
      if (h.invuln === 0 || Math.floor(v.t * 14) % 2 === 0) disc(h.x, h.z, 0.45, ({ bhima: '#b91c1c', arjuna: '#f8fafc', yudhishthira: '#fde68a', nakula: '#0f766e', sahadeva: '#6d28d9' } as Record<string, string>)[h.brother] ?? '#b91c1c');
      ctx.strokeStyle = '#3f2a14'; ctx.lineWidth = 2;
      for (const a of [...s.arrows, ...s.foeArrows]) { const p = P(a.x, a.z), sp = Math.hypot(a.vx, a.vz) || 1, q = P(a.x - (a.vx / sp) * 0.6, a.z - (a.vz / sp) * 0.6); ctx.beginPath(); ctx.moveTo(q.x, q.y - 0.8 * sc); ctx.lineTo(p.x, p.y - 0.8 * sc); ctx.stroke(); }
      // the gada's swing
      if (h.swing >= 0) {
        const p = P(h.x, h.z), reach = (h.big ? Wp.big.reach : Wp.reach) * sc;
        ctx.strokeStyle = 'rgba(234,179,8,0.85)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(p.x, p.y, reach, reach * tilt, 0, h.face - 0.9, h.face + 0.9); ctx.stroke();
      }
      for (const e of v.fx) {
        const age = v.t - e.at;
        if ((e.kind === 'smash' || e.kind === 'special') && age < 0.5) {
          const p = P(e.x, e.z), r = (e.kind === 'special' ? Wp.special.r : Wp.big.reach) * sc * (0.3 + 1.4 * age);
          ctx.strokeStyle = `rgba(253,230,138,${1 - age * 2})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * tilt, 0, 0, Math.PI * 2); ctx.stroke();
        }
      }
    },
    resize,
    dispose() { /* nothing to free */ },
  };
}
