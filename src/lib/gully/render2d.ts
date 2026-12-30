/**
 * Gully Cricket Super Over in plain 2D, for phones where WebGL doesn't
 * work: the same tilted view down the lane, drawn with a simple perspective.
 */
import { endHOf, LANE, sideHOf, type OverDef } from './sim';
import { gullyTheme } from './theme';
import { anyBowler } from './maker';
import { BALL_COLOUR, KID_COLOURS, type KitLook, type Renderer, type View } from './view';

export function create2D(canvas: HTMLCanvasElement, over: OverDef, kit?: KitLook, size?: { w: number; h: number }, lefty = false): Renderer {
  const th = gullyTheme(over.gully);
  const half = over.lane.width / 2, end = over.lane.end;
  const SH = sideHOf(over), EH = endHOf(over);
  let W = 1, H = 1, dpr = 1;
  const ctx = canvas.getContext('2d')!;
  const resize = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = size?.w ?? (canvas.clientWidth || 1); H = size?.h ?? (canvas.clientHeight || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  };
  resize();
  // camera behind the batter: depth from the camera is y + 4.3, height 2.5
  const pr = (x: number, y: number, h = 0) => {
    const z = y + 4.3, f = Math.min(W, H * 0.8) * 1.15;
    return { x: W / 2 + ((x - 0.4) * f) / z, y: H * 0.3 + ((2.5 - h) * f) / z - H * 0.02, s: f / z };
  };
  const quad = (pts: { x: number; y: number }[], fill: string) => {
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };
  const kid = (x: number, y: number, colour: string, up = false) => {
    const feet = pr(x, y, 0), head = pr(x, y, 1.25), s = feet.s;
    ctx.fillStyle = '#1f2937'; ctx.fillRect(feet.x - s * 0.08, pr(x, y, 0.62).y, s * 0.16, feet.y - pr(x, y, 0.62).y);
    ctx.fillStyle = colour; ctx.fillRect(feet.x - s * 0.16, pr(x, y, 1.1).y, s * 0.32, pr(x, y, 0.62).y - pr(x, y, 1.1).y);
    if (up) { ctx.strokeStyle = '#c68642'; ctx.lineWidth = s * 0.06; ctx.beginPath(); ctx.moveTo(feet.x - s * 0.15, pr(x, y, 1.05).y); ctx.lineTo(feet.x - s * 0.25, pr(x, y, 1.6).y); ctx.moveTo(feet.x + s * 0.15, pr(x, y, 1.05).y); ctx.lineTo(feet.x + s * 0.25, pr(x, y, 1.6).y); ctx.stroke(); }
    ctx.fillStyle = '#c68642'; ctx.beginPath(); ctx.arc(head.x, head.y, s * 0.13, 0, Math.PI * 2); ctx.fill();
  };

  return {
    render(v: View) {
      // a left-hander sees the lane the other way round
      if (lefty) ctx.setTransform(-dpr, 0, 0, dpr, W * dpr, 0); else ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.5);
      sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      // ground
      quad([pr(-half, -3), pr(half, -3), pr(half, end), pr(-half, end)], th.ground);
      quad([pr(-0.8, -0.5), pr(0.8, -0.5), pr(0.8, LANE.pitch), pr(-0.8, LANE.pitch)], '#c2b8a3');
      // end house wall and roof
      quad([pr(-half - 2, end, 0), pr(half + 2, end, 0), pr(half + 2, end, EH), pr(-half - 2, end, EH)], th.houses[2 % th.houses.length]);
      quad([pr(-half - 2.2, end, EH), pr(half + 2.2, end, EH), pr(half + 2.2, end + LANE.roof, EH + 1.5), pr(-half - 2.2, end + LANE.roof, EH + 1.5)], th.roof);
      // side walls in house-sized pieces, far to near
      for (const side of [-1, 1]) {
        let k = side === -1 ? 0 : 3;
        const pieces: [number, number, number][] = [];
        for (let y = -4; y < end; y += 5, k++) pieces.push([y, Math.min(y + 5, end), k]);
        for (const [y0, y1, kk] of pieces.reverse()) {
          quad([pr(side * half, y0, 0), pr(side * half, y1, 0), pr(side * half, y1, SH), pr(side * half, y0, SH)], th.houses[kk % th.houses.length]);
        }
      }
      for (const w of over.windows) {
        const broken = !!v.glass && v.glass.side === w.side && v.glass.y >= w.from - 0.01 && v.glass.y <= w.to + 0.01;
        quad([pr(w.side * half, w.from, w.low), pr(w.side * half, w.to, w.low), pr(w.side * half, w.to, w.high), pr(w.side * half, w.from, w.high)], broken ? '#0f172a' : '#7dd3fc');
      }
      // things in the lane (a box drawn from its near face up)
      const OBJ: Record<string, string> = { scooter: '#dc2626', cow: '#f5f5f4', stall: '#92400e', well: '#78716c', puddle: '#1e3a5f' };
      for (const ob of [...(over.objects ?? [])].sort((a, b) => b.y - a.y)) {
        if (ob.kind === 'line') {
          const a = pr(-half, ob.y, ob.h), b = pr(half, ob.y, ob.h);
          ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          for (let i = 0; i < 5; i++) { const c = pr(-half + 0.8 + (i * (2 * half - 1.6)) / 4, ob.y, ob.h); ctx.fillStyle = ['#f472b6', '#60a5fa', '#facc15', '#4ade80', '#f97316'][i]; ctx.fillRect(c.x - c.s * 0.25, c.y, c.s * 0.5, c.s * 0.6); }
          continue;
        }
        const y0 = ob.y - ob.d / 2;
        if (ob.kind === 'puddle') { quad([pr(ob.x - ob.w / 2, y0, 0.01), pr(ob.x + ob.w / 2, y0, 0.01), pr(ob.x + ob.w / 2, y0 + ob.d, 0.01), pr(ob.x - ob.w / 2, y0 + ob.d, 0.01)], '#1e3a5f'); continue; }
        quad([pr(ob.x - ob.w / 2, y0, 0), pr(ob.x + ob.w / 2, y0, 0), pr(ob.x + ob.w / 2, y0, ob.h), pr(ob.x - ob.w / 2, y0, ob.h)], OBJ[ob.kind] ?? '#78716c');
      }
      // kids, far to near
      over.fielders.map((f, i) => ({ f, i })).sort((a, b) => b.f.y - a.f.y).forEach(({ f, i }) => kid(f.x, f.y, KID_COLOURS[(over.id + i + 1) % KID_COLOURS.length], v.catcher === i));
      const run = Math.min(1, v.bowler);
      const bst = anyBowler(over.bowler).style;
      kid(0.35, LANE.pitch + (bst === 'fast' ? 7 : bst === 'spin' || bst === 'slow' ? 3 : 5) * (1 - run), KID_COLOURS[over.id % KID_COLOURS.length]);
      // ball and its shadow
      if (v.ball) {
        const g = pr(v.ball.x, v.ball.y, 0), b = pr(v.ball.x, v.ball.y, v.ball.h);
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(g.x, g.y, g.s * 0.12, g.s * 0.05, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = BALL_COLOUR[over.ball] ?? '#ef4444'; ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(2, b.s * 0.09), 0, Math.PI * 2); ctx.fill();
      }
      // stumps and batter
      const st = pr(0, -0.7, 0);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = Math.max(2, st.s * 0.035);
      for (const dx of [-0.11, 0, 0.11]) {
        const top = v.stumpsDown ? pr(dx * 3, -1.2, 0.3) : pr(dx, -0.7, 0.7);
        const bot = pr(dx, -0.7, 0);
        ctx.beginPath(); ctx.moveTo(bot.x, bot.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      }
      kid(half - 0.7, -1.6, kit?.buddy ?? '#0891b2', !!v.cheer);
      kid(-0.45, 0, '#f8fafc');
      const hand = pr(-0.3, 0.05, 0.95);
      const a = (v.loading ? -2.4 : -1.5) + v.swing * 3;
      const tip = pr(-0.3 + Math.sin(a) * 0.3, 0.05 - Math.sin(a) * 0.85, 0.95 - Math.cos(a) * 0.85);
      ctx.strokeStyle = kit?.bat ?? '#c8a165'; ctx.lineWidth = Math.max(3, hand.s * 0.1); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    },
    resize,
    dispose() { /* nothing to free */ },
  };
}
