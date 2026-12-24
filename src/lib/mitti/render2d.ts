/**
 * Mitti — a plain 2D drawing of the farm for phones and browsers without
 * WebGL. Same rules, simpler pictures: tilted diamonds for tiles.
 */
import { cropOf } from './crops';
import type { SeasonDef, State } from './sim';
import { regionTheme } from './regions';
import type { DrawOptions, Renderer } from './render3d';

export function create2D(canvas: HTMLCanvasElement, season: SeasonDef): Renderer {
  const th = regionTheme(season.region);
  const ctx = canvas.getContext('2d')!;
  const W = season.layout[0].length, H = season.layout.length;
  let tw = 40, th2 = 20, ox = 0, oy = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round((canvas.clientWidth || 360) * dpr);
    canvas.height = Math.round((canvas.clientHeight || 360) * dpr);
    tw = Math.min(canvas.width / (W + H) * 1.9, canvas.height / (W + H) * 3.6);
    th2 = tw / 2;
    ox = canvas.width / 2 - ((W - H) * tw) / 4;
    oy = canvas.height / 2 - ((W + H) * th2) / 4;
  }
  resize();
  /** centre of tile (x, y) on the canvas */
  const at = (x: number, y: number) => [ox + ((x - y) * tw) / 2, oy + ((x + y) * th2) / 2] as const;
  function diamond(cx: number, cy: number, fill: string) {
    ctx.beginPath(); ctx.moveTo(cx, cy - th2 / 2); ctx.lineTo(cx + tw / 2, cy); ctx.lineTo(cx, cy + th2 / 2); ctx.lineTo(cx - tw / 2, cy); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.stroke();
  }
  const lerp = (a: string, b: string, t: number) => {
    const p = (c: string) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
    const [x, y] = [p(a), p(b)]; const k = Math.max(0, Math.min(1, t));
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
  };
  function draw(s: State, o: DrawOptions) {
    const g = ctx.createLinearGradient(0, 0, 0, canvas.height); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (o.night > 0) { ctx.fillStyle = `rgba(30,27,75,${o.night * 0.4})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, t = s.tiles[i], [cx, cy] = at(x, y), ch = season.layout[y][x];
      diamond(cx, cy, t.kind === 'field' ? lerp(th.soilDry, th.soilWet, t.water / 80) : t.kind === 'pond' ? '#0ea5e9' : ch === '.' ? th.path : th.grass);
      if (t.kind === 'field' && t.bund) { ctx.strokeStyle = th.soilDry; ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 1; }
      if (t.kind === 'field' && t.drip) { ctx.strokeStyle = '#1f2937'; ctx.beginPath(); ctx.moveTo(cx - tw * 0.3, cy + th2 * 0.1); ctx.lineTo(cx + tw * 0.3, cy + th2 * 0.1); ctx.stroke(); }
      if (i === o.selected) { ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 1; }
      ctx.font = `${Math.round(tw * 0.45)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (t.perch) ctx.fillText('🪶', cx + tw * 0.25, cy - th2 * 0.6);
      if (ch === 'H') {
        ctx.fillText('🏠', cx, cy - th2 * 0.4);
        const a = season.animals ?? {};
        const pets = [a.cow ? '🐄' : '', a.bullock ? '🐂' : '', a.goat ? '🐐' : '', a.hen ? '🐔' : '', a.bees ? '🐝' : ''].filter(Boolean).join('');
        if (pets) { ctx.font = `${Math.round(tw * 0.28)}px sans-serif`; ctx.fillText(pets, cx, cy + th2 * 0.45); }
      }
      else if (ch === 'W') ctx.fillText('🪣', cx, cy - th2 * 0.3);
      else if (ch === 'T') ctx.fillText('🌳', cx, cy - th2 * 0.5);
      if (t.kind === 'field' && t.mulch > 0) { ctx.globalAlpha = 0.3 + t.mulch / 200; diamond(cx, cy, '#d6b98c'); ctx.globalAlpha = 1; }
      if (t.kind === 'field' && t.plant) {
        const c = cropOf(t.plant.crop), gr = t.plant.growth;
        ctx.fillStyle = t.withered ? '#78716c' : gr >= 1 ? c.ripe : c.green;
        const hgt = (4 + gr * tw * 0.5) * c.height;
        for (let k = -1; k <= 1; k++) ctx.fillRect(cx + k * tw * 0.15 - 1.5, cy - hgt, 3, hgt);
        if (t.pest > 0) { ctx.fillStyle = '#1c1917'; for (let k = 0; k < Math.ceil(t.pest / 15); k++) ctx.fillRect(cx + ((k * 37) % 20 - 10) * tw / 50, cy - hgt * (((k * 53) % 80) / 100), 2, 2); }
      } else if (t.kind === 'field' && t.tilled) {
        ctx.strokeStyle = th.soilWet; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(cx - tw * 0.25, cy + k * th2 * 0.2); ctx.lineTo(cx + tw * 0.25, cy + k * th2 * 0.2); ctx.stroke(); }
      }
    }
    if (o.raining) { ctx.strokeStyle = 'rgba(186,230,253,0.7)'; for (let k = 0; k < 60; k++) { const x = (k * 97 + performance.now() / 3) % canvas.width, y = (k * 53 + performance.now() / 2) % canvas.height; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 8); ctx.stroke(); } }
  }
  function pick(px: number, py: number): number {
    const X = px * dpr - ox, Y = py * dpr - oy;
    const fx = (X / (tw / 2) + Y / (th2 / 2)) / 2, fy = (Y / (th2 / 2) - X / (tw / 2)) / 2;
    const x = Math.floor(fx + 0.5), y = Math.floor(fy + 0.5);
    return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
  }
  return { draw, pick, resize, dispose() {} };
}
