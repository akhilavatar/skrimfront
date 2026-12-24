/**
 * Sanjeevani in plain 2D, for phones where WebGL doesn't work: the same view
 * as the 3D picture (from the front right, at an angle), with boxes for
 * buildings and discs for people.
 */
import { CLOUD_R, CRUMBLE_T, KHOKHLE, SPECIALS, WEAPONS, seen, type LevelDef } from './engine';
import { regionTheme } from './theme';
import { mapToScreen, type Renderer, type View } from './view';

export function create2D(canvas: HTMLCanvasElement, level: LevelDef, size?: { w: number; h: number }): Renderer {
  const th = regionTheme(level.region), M = level.map;
  const ctx = canvas.getContext('2d')!;
  let W = 1, H = 1, dpr = 1;
  const resize = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = size?.w ?? (canvas.clientWidth || 1); H = size?.h ?? (canvas.clientHeight || 1); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); };
  resize();
  const tilt = 0.66;
  let cam = mapToScreen(M.start.x, M.start.z);
  return {
    render(v: View) {
      const s = v.s, h = s.team[s.active], Wp = WEAPONS[h.weapon];
      const across = W / H < 0.8 ? 13 : Math.min(26, 13 * (W / H));
      const sc = W / across;
      const want = mapToScreen(h.x, h.z);
      cam = { sx: cam.sx + (want.sx - cam.sx) * 0.1, sy: cam.sy + (want.sy - cam.sy) * 0.1 };
      const P = (x: number, z: number, y = 0) => { const p = mapToScreen(x, z); return { x: W / 2 + (p.sx - cam.sx) * sc, y: H / 2 + (p.sy - cam.sy) * sc * tilt - y * sc }; };
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = th.ground; ctx.fillRect(0, 0, W, H);
      const quad = (x0: number, z0: number, x1: number, z1: number, fill: string, y = 0) => {
        const a = P(x0, z0, y), b = P(x1, z0, y), c = P(x1, z1, y), d = P(x0, z1, y);
        ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
      };
      quad(4.5, 2.2, M.w, M.h - 2.2, th.road);
      quad(M.safe.x0, M.safe.z0, M.safe.x1, M.safe.z1, '#e7d3a7');
      ctx.strokeStyle = 'rgba(34,197,94,0.7)'; ctx.lineWidth = 3;
      { const a = P(M.safe.x0, M.safe.z0), b = P(M.safe.x1, M.safe.z0), c = P(M.safe.x1, M.safe.z1), d = P(M.safe.x0, M.safe.z1); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.stroke(); }
      const flatDiscV = (x: number, z: number, fill: string) => { const p = P(x, z); ctx.fillStyle = fill; ctx.fillRect(p.x - 0.6 * sc, p.y - 0.4 * sc, 1.2 * sc, 0.8 * sc); };
      for (const b of level.puddles ?? []) quad(b.x0, b.z0, b.x1, b.z1, 'rgba(96,165,250,0.45)');
      (level.vehicles ?? []).forEach((veh, i) => { const at = s.ride > 0 && s.rideOn === i ? h : veh; flatDiscV(at.x, at.z, veh.kind === 'tractor' ? '#b91c1c' : veh.kind === 'boat' || veh.kind === 'cart' ? '#92400e' : '#15803d'); });
      // dust clouds and traps on the ground
      const flatDisc = (x: number, z: number, r: number, fill: string) => { const p = P(x, z); ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * sc, r * sc * tilt, 0, 0, Math.PI * 2); ctx.fill(); };
      for (const c of s.clouds) flatDisc(c.x, c.z, CLOUD_R, `rgba(168,162,158,${Math.min(0.4, c.t * 0.2)})`);
      for (const tr of s.traps) { const p = P(tr.x, tr.z); ctx.strokeStyle = '#a16207'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.5 * sc, 0.5 * sc * tilt, 0, 0, Math.PI * 2); ctx.stroke(); }
      for (const lu of s.lures) flatDisc(lu.x, lu.z, 0.15, Math.floor(v.t * 12) % 2 ? '#dc2626' : '#fde047');
      // things drawn back to front
      type Item = { depth: number; draw: () => void };
      const items: Item[] = [];
      const depth = (x: number, z: number) => mapToScreen(x, z).sy;
      M.blocks.forEach((b, i) => {
        const hgt = b.kind === 'house' ? 2.2 : b.kind === 'shop' ? 1.8 : b.kind === 'tree' ? 1.6 : b.kind === 'water' ? 0 : b.kind === 'wall' ? 1.1 : 0.8;
        const col = b.kind === 'water' ? '#3b82f6' : b.kind === 'tree' ? '#3f7d20' : b.kind === 'auto' ? '#15803d' : b.kind === 'crates' || b.kind === 'cart' ? '#b45309' : th.walls[i % th.walls.length];
        items.push({ depth: depth(b.x1, b.z1), draw: () => {
          quad(b.x0, b.z0, b.x1, b.z1, col, 0);
          if (hgt > 0) { quad(b.x0, b.z0, b.x1, b.z1, b.kind === 'house' || b.kind === 'shop' ? th.roofs[i % th.roofs.length] : col, hgt); }
        } });
      });
      const disc = (x: number, z: number, r: number, fill: string, alpha = 1, ring?: string) => {
        const p = P(x, z); ctx.globalAlpha = alpha; ctx.fillStyle = fill; ctx.strokeStyle = ring ?? '#1c1917'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(p.x, p.y - r * sc, r * sc, r * sc * 1.25, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
      };
      for (const c of s.crates) if (!c.taken) items.push({ depth: depth(c.x, c.z), draw: () => disc(c.x, c.z, 0.3, '#d97706', 1, '#16a34a') });
      for (const p of s.people) if (p.state !== 'safe') items.push({ depth: depth(p.x, p.z), draw: () => disc(p.x, p.z, 0.3, p.state === 'waiting' ? '#38bdf8' : '#7dd3fc', p.scared > 0 ? 0.6 : 1) });
      for (const k of s.khokhle) {
        const def = KHOKHLE[k.kind];
        items.push({ depth: depth(k.x, k.z), draw: () => {
          if (k.state === 'windup') { const p = P(k.x, k.z); ctx.strokeStyle = 'rgba(239,68,68,0.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.55 * sc, 0.55 * sc * tilt, 0, 0, Math.PI * 2); ctx.stroke(); }
          const col = k.kind === 'raat' ? '#4b5563' : k.kind === 'jal' ? '#7d9a9e' : k.kind === 'helmet' ? '#6b7280' : k.kind === 'bloated' ? '#a3ab92' : k.kind === 'screamer' ? '#a5a1b8' : k.kind === 'crawler' ? '#7f8a80' : '#9aa39b';
          disc(k.x, k.z, def.r, col, k.state === 'crumble' ? Math.max(0, 1 - k.t / CRUMBLE_T) : seen(s, k) ? 1 : 0.12);
        } });
      }
      s.team.forEach((sv, i) => { if (sv.invuln === 0 || Math.floor(v.t * 14) % 2 === 0) items.push({ depth: depth(sv.x, sv.z), draw: () => disc(sv.x, sv.z, 0.38, sv.hp <= 0 ? '#94a3b8' : sv.role === 'doctor' ? '#f8fafc' : sv.role === 'farmer' ? '#84cc16' : '#f59e0b', sv.hp <= 0 ? 0.5 : 1, i === s.active ? '#facc15' : undefined) }); });
      items.sort((a, b) => a.depth - b.depth).forEach((it) => it.draw());
      // night: dark all round, lit around the team's lantern; fog: a pale veil
      if (level.night) {
        const p = P(h.x, h.z), g = ctx.createRadialGradient(p.x, p.y, sc * 1.5, p.x, p.y, sc * 6);
        g.addColorStop(0, 'rgba(5,10,25,0)'); g.addColorStop(1, 'rgba(5,10,25,0.78)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      if (level.weather === 'fog' || level.weather === 'snow') { ctx.fillStyle = 'rgba(226,232,240,0.28)'; ctx.fillRect(0, 0, W, H); }
      if (level.weather === 'sand') { ctx.fillStyle = 'rgba(232,194,138,0.35)'; ctx.fillRect(0, 0, W, H); }
      for (const sh of s.shots) { const p = P(sh.x, sh.z, 0.9); ctx.fillStyle = '#57534e'; ctx.beginPath(); ctx.arc(p.x, p.y, 0.08 * sc, 0, Math.PI * 2); ctx.fill(); }
      if (h.swing >= 0 && !Wp.ranged) {
        const p = P(h.x, h.z), reach = (h.big ? Wp.big.reach : Wp.reach) * sc;
        ctx.strokeStyle = 'rgba(234,179,8,0.85)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(p.x, p.y, reach, reach * tilt, 0, 0, Math.PI * 2); ctx.stroke();
      }
      for (const e of v.fx) {
        const age = v.t - e.at;
        if ((e.kind === 'smash' || e.kind === 'spin' || e.kind === 'heal' || e.kind === 'flare') && age < 0.5) {
          const full = e.kind === 'smash' ? Wp.big.reach : SPECIALS[e.kind === 'heal' ? 'doctor' : e.kind === 'spin' ? 'farmer' : 'engineer'].r;
          const p = P(e.x, e.z), r = full * sc * (0.3 + 1.4 * age);
          ctx.strokeStyle = e.kind === 'heal' ? `rgba(74,222,128,${1 - age * 2})` : `rgba(253,230,138,${1 - age * 2})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * tilt, 0, 0, Math.PI * 2); ctx.stroke();
        }
      }
    },
    resize,
    dispose() { /* nothing to free */ },
  };
}
