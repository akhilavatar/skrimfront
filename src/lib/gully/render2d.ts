/**
 * Gully Cricket Super Over in plain 2D, for phones where WebGL doesn't
 * work: the same tilted view down the lane, drawn with a simple perspective.
 */
import { CATCH_REACH, endHOf, LANE, sideHOf, type OverDef } from './sim';
import { gullyTheme } from './theme';
import { anyBowler } from './maker';
import { BALL_COLOUR, KID_COLOURS, type KitLook, type Renderer, type View } from './view';
import { lookFor, myLook, type Look } from './people';
import { stumpShake } from './cam';
import { reducedMotion } from '../threeD';

export function create2D(canvas: HTMLCanvasElement, over: OverDef, kit?: KitLook, size?: { w: number; h: number }, lefty = false): Renderer {
  const th = gullyTheme(over.gully);
  const half = over.lane.width / 2, end = over.lane.end;
  const SH = sideHOf(over), EH = endHOf(over);
  let W = 1, H = 1, dpr = 1;
  const ctx = canvas.getContext('2d')!;
  const still = reducedMotion();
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
  /**
   * A person, drawn flat but whole: legs in their trousers, shoes, a shirt
   * or kurta, arms, a head with hair. `pose`: up (arms up), crouch, or a
   * running step (a phase in radians).
   */
  const person = (x: number, y: number, look: Look, pose: { up?: boolean; crouch?: boolean; step?: number } = {}) => {
    const f = pr(x, y, 0), s = f.s * look.height;
    const low = pose.crouch ? 0.55 : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(f.x, f.y, s * 0.28, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    const hipY = f.y - s * 0.9 * low, shY = f.y - s * (pose.crouch ? 1.0 : 1.42), headY = f.y - s * (pose.crouch ? 1.18 : 1.6);
    const w = s * (look.woman ? 0.17 : 0.19) * look.build;
    ctx.lineCap = 'round';
    // legs
    const st = pose.step !== undefined ? Math.sin(pose.step) * s * 0.18 : 0;
    ctx.strokeStyle = look.bottom; ctx.lineWidth = s * 0.11;
    ctx.beginPath(); ctx.moveTo(f.x - s * 0.06, hipY); ctx.lineTo(f.x - s * 0.08 - st, f.y - s * 0.05); ctx.moveTo(f.x + s * 0.06, hipY); ctx.lineTo(f.x + s * 0.08 + st, f.y - s * 0.05); ctx.stroke();
    ctx.fillStyle = look.chappals ? look.skin : look.shoes;
    ctx.fillRect(f.x - s * 0.15 - st, f.y - s * 0.06, s * 0.12, s * 0.06); ctx.fillRect(f.x + s * 0.03 + st, f.y - s * 0.06, s * 0.12, s * 0.06);
    // body: a kurta falls to the knees
    ctx.fillStyle = look.top;
    const bottom = look.topKind === 'kurta' ? f.y - s * 0.45 * low : hipY + s * 0.04;
    ctx.beginPath(); ctx.moveTo(f.x - w, shY); ctx.lineTo(f.x + w, shY); ctx.lineTo(f.x + w * (look.topKind === 'kurta' ? 1.25 : 0.9), bottom); ctx.lineTo(f.x - w * (look.topKind === 'kurta' ? 1.25 : 0.9), bottom); ctx.closePath(); ctx.fill();
    if (look.dupatta) { ctx.strokeStyle = look.dupatta; ctx.lineWidth = s * 0.05; ctx.beginPath(); ctx.moveTo(f.x - w, shY); ctx.lineTo(f.x + w * 0.8, hipY); ctx.stroke(); }
    // arms
    ctx.strokeStyle = look.skin; ctx.lineWidth = s * 0.075;
    ctx.beginPath();
    if (pose.up) { ctx.moveTo(f.x - w, shY); ctx.lineTo(f.x - w - s * 0.12, shY - s * 0.5); ctx.moveTo(f.x + w, shY); ctx.lineTo(f.x + w + s * 0.12, shY - s * 0.5); }
    else { ctx.moveTo(f.x - w, shY + s * 0.04); ctx.lineTo(f.x - w - s * 0.04 + st * 0.6, shY + s * 0.52); ctx.moveTo(f.x + w, shY + s * 0.04); ctx.lineTo(f.x + w + s * 0.04 - st * 0.6, shY + s * 0.52); }
    ctx.stroke();
    // head and hair
    ctx.fillStyle = look.skin; ctx.beginPath(); ctx.ellipse(f.x, headY, s * 0.1, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = look.cap ?? look.hair; ctx.beginPath(); ctx.ellipse(f.x, headY - s * 0.03, s * 0.105, s * 0.1, 0, Math.PI, Math.PI * 2); ctx.fill();
    if (look.hairStyle === 'braid' || look.hairStyle === 'long') { ctx.fillStyle = look.hair; ctx.fillRect(f.x - s * 0.04, headY, s * 0.08, s * 0.3); }
    if (look.hairStyle === 'bun') { ctx.fillStyle = look.hair; ctx.beginPath(); ctx.arc(f.x, headY - s * 0.13, s * 0.05, 0, Math.PI * 2); ctx.fill(); }
  };
  // posters on the walls (colour blocks), placed the same on every phone
  const POSTERS = [0, 1, 2, 3].map((i) => ({ side: i % 2 ? 1 : -1, y: 3 + i * 5.5, w: 0.8, h: 1, col: ['#dc2626', '#2563eb', '#f59e0b', '#16a34a'][i] })).filter((p) => p.y < end - 2);
  const ME = myLook(kit?.me, kit?.cap);
  const BUDDY = lookFor(kit?.buddyName ?? 'Raju', kit?.buddy ?? '#0891b2');
  const BOWLER = lookFor(over.bowler);
  const FIELD = over.fielders.map((f, i) => lookFor(f.name, KID_COLOURS[(over.id + i + 1) % KID_COLOURS.length]));
  const KEEPER = lookFor(`keeper-${over.id % 7}`);
  const UMPIRE: Look = { ...lookFor('Chakri Chacha'), topKind: 'kurta', top: '#f5f5f4', bottom: '#f5f5f4', hairStyle: 'grey', hair: '#9ca3af' };

  return {
    render(v: View) {
      // a left-hander sees the lane the other way round
      if (lefty) ctx.setTransform(-dpr, 0, 0, dpr, W * dpr, 0); else ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // a small shake when the stumps go (not for people who turned motion down)
      const shake = v.hit && !still ? stumpShake(v.hit) * 140 : 0;
      if (shake) ctx.translate(Math.sin(v.t * 53) * shake, Math.cos(v.t * 47) * shake);
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.5);
      sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]);
      ctx.fillStyle = sky; ctx.fillRect(-10, -10, W + 20, H + 20);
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
      // round 8: soft shade at the foot of the walls, posters, and the wires overhead
      for (const side of [-1, 1]) {
        quad([pr(side * half, -3, 0), pr(side * half, end, 0), pr(side * half, end, 0.45), pr(side * half, -3, 0.45)], 'rgba(0,0,0,0.16)');
        quad([pr(side * half, -3, 0), pr(side * half, end, 0), pr(side * (half - 0.5), end, 0), pr(side * (half - 0.5), -3, 0)], 'rgba(0,0,0,0.12)');
      }
      POSTERS.forEach((p) => quad([pr(p.side * half, p.y, 0.6), pr(p.side * half, p.y + p.w, 0.6), pr(p.side * half, p.y + p.w, 0.6 + p.h), pr(p.side * half, p.y, 0.6 + p.h)], p.col));
      if (over.gully !== 4 && over.gully !== 5) {
        ctx.strokeStyle = 'rgba(31,41,55,0.8)'; ctx.lineWidth = 1;
        for (const y of [4.5, 11, 17.5]) {
          if (y > end - 2) continue;
          ctx.beginPath();
          for (let i = 0; i <= 10; i++) { const u = i / 10, p = pr(-half + u * 2 * half, y, SH + 0.5 - Math.sin(u * Math.PI) * 0.55); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
          ctx.stroke();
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
      // where the fielders can catch, before the ball is bowled
      if (!v.hit && !v.cam && v.bowler < 1.6) {
        ctx.strokeStyle = `rgba(254,243,199,${0.45 * Math.min(1, 1.6 - v.bowler)})`; ctx.lineWidth = 1.5;
        for (const f of over.fielders) {
          const c = pr(f.x, f.y, 0), e = pr(f.x + CATCH_REACH, f.y, 0), n = pr(f.x, f.y + CATCH_REACH, 0);
          ctx.beginPath(); ctx.ellipse(c.x, c.y, Math.abs(e.x - c.x), Math.max(2, Math.abs(c.y - n.y)), 0, 0, Math.PI * 2); ctx.stroke();
        }
      }
      // the people, far to near: the umpire, the bowler and your team-mate, the fielders
      person(-1.1, LANE.pitch + 1.2, UMPIRE, { up: v.hit?.how === 'six' && v.hit.t > 0.7 });
      const run = Math.min(1, v.bowler);
      const bst = anyBowler(over.bowler).style;
      const runLen = bst === 'fast' ? 7 : bst === 'spin' || bst === 'slow' ? 3 : 5;
      person(0.35, LANE.pitch + runLen * (1 - run), BOWLER, { step: v.bowler < 0.82 && v.bowler > 0 ? v.bowler * runLen * 5.5 : undefined });
      person(1.0, LANE.pitch - 0.6 - run * 1.2, BUDDY, { up: !!v.cheer });
      over.fielders.map((f, i) => ({ f, i })).sort((a, b) => b.f.y - a.f.y).forEach(({ f, i }) => person(f.x, f.y, FIELD[i], { up: v.catcher === i }));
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
      person(2.0, -1.0, KEEPER, { crouch: true, up: v.hit?.how === 'bowled' || v.hit?.how === 'stumped' });
      const stepY = (v.step ?? 0) * 0.9;
      person(-0.42, stepY, ME);
      const hand = pr(-0.3, stepY + 0.05, 0.95);
      const a = (v.defend && !v.hit) || v.hit?.how === 'defended' ? 0.2 : (v.loading ? -2.4 : -1.5) + v.swing * 3;
      const tip = pr(-0.3 + Math.sin(a) * 0.3, stepY + 0.05 - Math.sin(a) * 0.85, 0.95 - Math.cos(a) * 0.85);
      ctx.strokeStyle = kit?.bat ?? '#c8a165'; ctx.lineWidth = Math.max(3, hand.s * 0.1); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
      // round 8: a soft dark edge round the picture (darker at night) draws the eye to the middle
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const vg = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${0.28 + th.night * 0.25})`);
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    },
    resize,
    dispose() { /* nothing to free */ },
  };
}
