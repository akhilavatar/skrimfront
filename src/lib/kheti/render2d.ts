/**
 * Kheti Duniya in plain 2D, for phones where WebGL doesn't work or the
 * "Simple" picture is picked: the same village as flat tilted tiles with
 * emoji for the places. Same View and Renderer as render3d.ts.
 */
import { LAYOUT, MAP_H, MAP_W, PLOT, PLOT_TILES, SPOTS, TRIAL_TILES, spotCentre } from './map';
import type { BedLook, Renderer, View } from './view';

const WALL: Record<string, string> = { H: '#f5e6c8', P: '#fef3c7', S: '#e7d9b0', M: '#fdba74', B: '#7dd3fc', C: '#d6b98c', E: '#fef3c7', W: '#a8a29e', K: '#9a3412', D: '#38bdf8' };

function lerpColour(a: string, b: string, t: number): string {
  const p = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
}

export function create2D(canvas: HTMLCanvasElement): Renderer {
  const ctx = canvas.getContext('2d')!;
  let s = 30, cx = 0, cy = 0, camX = MAP_W / 2, camY = MAP_H / 2, zoom = 6;
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    const w = canvas.clientWidth || 360, h = canvas.clientHeight || 360;
    canvas.width = Math.round(w * dpr()); canvas.height = Math.round(h * dpr());
    s = Math.max(14, Math.min(w, h * 1.6) / (2.1 * zoom));
    cx = w / 2; cy = h / 2;
  }
  resize();

  const toScreen = (x: number, y: number) => ({ sx: cx + (x - y - (camX - camY)) * s, sy: cy + (x + y - (camX + camY)) * (s / 2) });

  function diamond(x: number, y: number, fill: string, lift = 0) {
    const a = toScreen(x, y), b = toScreen(x + 1, y), c = toScreen(x + 1, y + 1), d = toScreen(x, y + 1);
    ctx.beginPath(); ctx.moveTo(a.sx, a.sy - lift); ctx.lineTo(b.sx, b.sy - lift); ctx.lineTo(c.sx, c.sy - lift); ctx.lineTo(d.sx, d.sy - lift); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  }

  function drawBed(x: number, y: number, L: BedLook | undefined, soilDry: string, soilWet: string) {
    const b = L ?? { wet: 0.3, tilled: false, mulch: false, weeds: 0, plant: null };
    diamond(x, y, b.mulch ? '#d6b98c' : lerpColour(soilDry, soilWet, b.wet));
    const m = toScreen(x + 0.5, y + 0.5);
    if (b.weeds > 0.25) { ctx.fillStyle = '#65a30d'; for (let k = 0; k < 3; k++) ctx.fillRect(m.sx - s * 0.4 + k * s * 0.35, m.sy - s * 0.12, 2, -s * 0.25); }
    if (b.plant) {
      const p = b.plant;
      const hgt = Math.max(3, s * 0.9 * p.height * (0.15 + 0.85 * p.growth));
      ctx.fillStyle = p.growth >= 1 ? p.ripe : p.thirsty ? '#a8a29e' : p.green;
      for (let k = -1; k <= 1; k++) ctx.fillRect(m.sx + k * s * 0.3 - 1.5, m.sy - hgt, 3, hgt);
      if (b.pests) { ctx.fillStyle = '#1c1917'; for (let k = 0; k < 4; k++) ctx.fillRect(m.sx - 6 + k * 4, m.sy - hgt - 4 - (k % 2) * 3, 2, 2); }
    } else if (b.tilled && !b.mulch) {
      ctx.strokeStyle = soilWet; ctx.lineWidth = 1;
      for (let k = 1; k < 3; k++) { const a = toScreen(x + k / 3, y), c = toScreen(x + k / 3, y + 1); ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(c.sx, c.sy); ctx.stroke(); }
    }
  }

  function draw(v: View) {
    if (Math.abs(zoom - v.zoom) > 0.01) { zoom = v.zoom; resize(); }
    camX = v.player.x + 0.5; camY = v.player.y + 0.5;
    const k = dpr();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const w = canvas.clientWidth || 360, h = canvas.clientHeight || 360;
    const dusk = 1 - Math.max(0, Math.min(1, v.light));
    ctx.fillStyle = lerpColour(lerpColour(v.palette.sky[1], v.palette.sky[0], 0.3), '#1e1b4b', dusk * 0.7);
    ctx.fillRect(0, 0, w, h);
    const pal = v.palette;
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const ch = LAYOUT[y][x];
      if (ch === 'F') { const i = (y - PLOT.y) * PLOT.w + (x - PLOT.x); drawBed(x, y, i >= 0 && i < PLOT_TILES ? v.plot[i] : undefined, pal.soilDry, pal.soilWet); continue; }
      if (ch === 'X') { const i = TRIAL_TILES.findIndex((t) => t.x === x && t.y === y); drawBed(x, y, v.trials[i], pal.soilDry, pal.soilWet); continue; }
      if (ch === '~') { diamond(x, y, '#38bdf8'); continue; }
      if (ch === 'D') { diamond(x, y, lerpColour('#a16207', '#38bdf8', 0.3 + 0.7 * v.pond)); continue; }
      diamond(x, y, ch === '=' ? pal.path : pal.grass);
      if (ch === 't') { const m = toScreen(x + 0.5, y + 0.5); ctx.fillStyle = pal.tree; ctx.fillRect(m.sx - 2, m.sy - s * 0.6, 4, s * 0.6); ctx.fillStyle = pal.leaf; ctx.beginPath(); ctx.arc(m.sx, m.sy - s * 0.8, s * 0.42, 0, Math.PI * 2); ctx.fill(); }
      else if (WALL[ch]) diamond(x, y, WALL[ch], s * 0.25);
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(s * 0.9)}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    for (const sp of SPOTS) { if (sp.cell === 'F' || sp.cell === 'X') continue; const c = spotCentre(sp); const m = toScreen(c.x, c.y); ctx.fillText(sp.emoji, m.sx, m.sy - s * 0.45); }
    if (v.selected >= 0) {
      const x = PLOT.x + (v.selected % PLOT.w), y = PLOT.y + Math.floor(v.selected / PLOT.w);
      const a = toScreen(x, y), b = toScreen(x + 1, y), c = toScreen(x + 1, y + 1), d = toScreen(x, y + 1);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.lineTo(c.sx, c.sy); ctx.lineTo(d.sx, d.sy); ctx.closePath(); ctx.stroke();
    }
    const figure = (x: number, y: number, shirt: string, skin: string) => {
      const m = toScreen(x + 0.5, y + 0.5);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(m.sx, m.sy, s * 0.3, s * 0.15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shirt; ctx.fillRect(m.sx - s * 0.18, m.sy - s * 0.7, s * 0.36, s * 0.6);
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(m.sx, m.sy - s * 0.85, s * 0.17, 0, Math.PI * 2); ctx.fill();
    };
    for (const p of v.people) figure(p.x, p.y, p.shirt, p.skin);
    if (v.target) { const m = toScreen(v.target.x + 0.5, v.target.y + 0.5); ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(m.sx, m.sy, s * 0.4, s * 0.2, 0, 0, Math.PI * 2); ctx.stroke(); }
    figure(v.player.x, v.player.y, '#f97316', '#a0673f');
    if (v.rain > 0.02) {
      ctx.strokeStyle = 'rgba(186,230,253,0.7)'; ctx.lineWidth = 1;
      const t = performance.now() / 6, n = Math.floor(120 * v.rain);
      for (let i = 0; i < n; i++) { const x = (i * 97 + t * 0.3) % w, y = (i * 53 + t) % h; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 8); ctx.stroke(); }
    }
    if (dusk > 0.05) { ctx.fillStyle = `rgba(15,10,40,${dusk * 0.35})`; ctx.fillRect(0, 0, w, h); }
  }

  function pick(px: number, py: number) {
    const a = (px - cx) / s, b = (py - cy) / (s / 2);
    const x = Math.floor((a + b) / 2 + camX), y = Math.floor((b - a) / 2 + camY);
    return x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? null : { x, y };
  }
  function project(x: number, y: number, h: number) { const m = toScreen(x, y); return { px: m.sx, py: m.sy - h * s }; }

  return { draw, pick, project, resize, dispose: () => {} };
}
