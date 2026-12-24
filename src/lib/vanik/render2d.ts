/**
 * Vanik — a plain 2D drawing of the map for phones and browsers without
 * WebGL. Same rules, simpler pictures: towns as huts, roads as lines, carts
 * as dots that roll along them.
 */
import { closed, type ScenarioDef, type Trip } from './sim';
import { regionOf } from './regions';
import { GOOD_COLOURS, OWNER_COLOURS, type DrawOptions, type Renderer } from './render3d';

export function create2D(canvas: HTMLCanvasElement, def: ScenarioDef, flag?: string): Renderer {
  const COLOURS = [flag ?? OWNER_COLOURS[0], ...OWNER_COLOURS.slice(1)];
  const ctx = canvas.getContext('2d')!;
  const look = regionOf(def.region);
  const xs = def.towns.map((t) => t.x), ys = def.towns.map((t) => t.y);
  const minX = Math.min(...xs) - 1, maxX = Math.max(...xs) + 1, minY = Math.min(...ys) - 1, maxY = Math.max(...ys) + 1;
  let scale = 30, ox = 0, oy = 0, dpr = 1, t = 0;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round((canvas.clientWidth || 360) * dpr);
    canvas.height = Math.round((canvas.clientHeight || 360) * dpr);
    scale = Math.min(canvas.width / (maxX - minX), canvas.height / ((maxY - minY) * 0.75));
    ox = (canvas.width - (maxX - minX) * scale) / 2;
    oy = (canvas.height - (maxY - minY) * scale * 0.75) / 2;
  }
  resize();
  const P = (x: number, y: number) => [ox + (x - minX) * scale, oy + (y - minY) * scale * 0.75] as const;
  const townP = (id: number) => { const tw = def.towns.find((x) => x.id === id)!; return P(tw.x, tw.y); };
  interface Cart { pts: (readonly [number, number])[]; t: number; who: number; good: string }
  const carts: Cart[] = [];

  return {
    draw(s, o: DrawOptions, dt) {
      t += dt;
      ctx.fillStyle = look.ground; ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (s.card.monsoon === 'dry') { ctx.fillStyle = 'rgba(255,220,150,0.08)'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      for (const l of def.links) {
        const [ax, ay] = townP(l.a), [bx, by] = townP(l.b);
        ctx.setLineDash(l.kind === 'boat' ? [] : [6 * dpr, 6 * dpr]);
        ctx.strokeStyle = l.kind === 'boat' ? (s.card.monsoon === 'heavy' ? 'rgba(120,113,108,0.9)' : 'rgba(56,189,248,0.8)') : closed(s, l.id) ? 'rgba(120,113,108,0.35)' : 'rgba(214,211,209,0.5)';
        ctx.lineWidth = (l.kind === 'boat' ? 8 : 2) * dpr;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      }
      ctx.setLineDash([]);
      for (const p of s.players) for (const lid of p.routes) {
        const l = def.links.find((x) => x.id === lid)!;
        const [ax, ay] = townP(l.a), [bx, by] = townP(l.b);
        const off = (p.id - 1.5) * 3 * dpr;
        ctx.strokeStyle = COLOURS[p.id % 4]; ctx.lineWidth = 3 * dpr;
        ctx.beginPath(); ctx.moveTo(ax + off, ay + off); ctx.lineTo(bx + off, by + off); ctx.stroke();
      }
      for (const p of s.players) for (const lid of p.rails) {
        const l = def.links.find((x) => x.id === lid)!;
        const [ax, ay] = townP(l.a), [bx, by] = townP(l.b);
        const off = (p.id - 1.5) * 3 * dpr;
        ctx.strokeStyle = '#292524'; ctx.lineWidth = 5 * dpr; ctx.setLineDash([2 * dpr, 3 * dpr]);
        ctx.beginPath(); ctx.moveTo(ax + off, ay + off); ctx.lineTo(bx + off, by + off); ctx.stroke(); ctx.setLineDash([]);
      }
      for (const tid of Object.keys(s.solar)) { const [x, y] = townP(Number(tid)); ctx.fillStyle = '#1d4ed8'; ctx.fillRect(x + 12 * dpr, y - 20 * dpr, 12 * dpr, 7 * dpr); }
      for (const tw of def.towns) {
        const [x, y] = P(tw.x, tw.y);
        if (o.reach.has(tw.id)) { ctx.fillStyle = 'rgba(249,115,22,0.3)'; ctx.beginPath(); ctx.arc(x, y, 18 * dpr, 0, Math.PI * 2); ctx.fill(); }
        if (o.selected === tw.id) { ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3 * dpr; ctx.beginPath(); ctx.arc(x, y, (21 + Math.sin(t * 4)) * dpr, 0, Math.PI * 2); ctx.stroke(); }
        ctx.fillStyle = '#fef3c7'; ctx.fillRect(x - 8 * dpr, y - 6 * dpr, 16 * dpr, 10 * dpr);
        ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.moveTo(x - 10 * dpr, y - 6 * dpr); ctx.lineTo(x, y - 14 * dpr); ctx.lineTo(x + 10 * dpr, y - 6 * dpr); ctx.fill();
      }
      const slots = new Map<number, number>();
      for (const w of s.workshops) {
        const k = slots.get(w.town) ?? 0; slots.set(w.town, k + 1);
        const [x, y] = townP(w.town);
        const wx = x + (k === 0 ? -16 : k === 1 ? 16 : 0) * dpr, wy = y + (k === 2 ? -18 : 10) * dpr;
        ctx.fillStyle = COLOURS[w.owner % 4]; ctx.fillRect(wx - 6 * dpr, wy - 6 * dpr, 12 * dpr, 12 * dpr);
        ctx.fillStyle = GOOD_COLOURS[w.good] ?? '#fff'; ctx.beginPath(); ctx.arc(wx + 6 * dpr, wy + 6 * dpr, (2 + Math.min(4, w.stock)) * dpr, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = carts.length - 1; i >= 0; i--) {
        const c = carts[i]; c.t += dt * 1.4;
        if (c.t >= c.pts.length - 1) { carts.splice(i, 1); continue; }
        const seg = Math.floor(c.t), f = c.t - seg;
        const [ax, ay] = c.pts[seg], [bx, by] = c.pts[seg + 1];
        ctx.fillStyle = COLOURS[c.who % 4];
        ctx.beginPath(); ctx.arc(ax + (bx - ax) * f, ay + (by - ay) * f, 6 * dpr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = GOOD_COLOURS[c.good] ?? '#fff';
        ctx.beginPath(); ctx.arc(ax + (bx - ax) * f, ay + (by - ay) * f - 5 * dpr, 3 * dpr, 0, Math.PI * 2); ctx.fill();
      }
    },
    pick(x, y) {
      let best = -1, bestD = 34;
      for (const tw of def.towns) { const [px, py] = P(tw.x, tw.y); const d = Math.hypot(px / dpr - x, py / dpr - y); if (d < bestD) { best = tw.id; bestD = d; } }
      return best;
    },
    labels() { return def.towns.map((tw) => { const [x, y] = P(tw.x, tw.y); return { id: tw.id, x: x / dpr, y: y / dpr + 16 }; }); },
    send(trip: Trip) { if (trip.path.length > 1) carts.push({ pts: trip.path.map(townP), t: 0, who: trip.who, good: trip.good }); },
    busy() { return carts.length > 0; },
    resize,
    dispose() { /* nothing to free */ },
  };
}
