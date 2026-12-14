/**
 * 2D drawing for Kancha (canvas). Only DRAWS — rules live in engine.ts.
 * The ground (with the circle / pit, the shooting line and puddles) is drawn
 * once per level by `renderBackground`; the 3D view uses the same picture as
 * its ground texture.
 */
import { CIRCLE, dangerPos, EDGE, H, LINE_Y, PIT, striker, W, type Marble, type State } from './engine';
import { SKY_LIGHT, type Theme } from './theme';

export interface Spark { x: number; y: number; vx: number; vy: number; life: number; c: string }
export interface Flyer { x: number; y: number; vx: number; vy: number; life: number; colour: string; r: number }
export interface View {
  /** aim to show: angle (radians) + power 0..1, or null */
  aim: { angle: number; power: number } | null;
  sparks: Spark[];
  /** golis knocked out / potted (a short "collected" animation) */
  flyers: Flyer[];
}
export const freshView = (): View => ({ aim: null, sparks: [], flyers: [] });

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** The ground of a level, drawn once (2× resolution). */
export function renderBackground(th: Theme, s: State, scale = 2): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = W * scale; cv.height = H * scale;
  const g = cv.getContext('2d')!; g.scale(scale, scale);
  const r = mulberry(s.cfg.level * 7 + 3), info = th.info;
  // ground
  if (info.pattern === 'tiles') {
    for (let y = 0; y < H; y += 48) for (let x = 0; x < W; x += 48) { g.fillStyle = ((x + y) / 48) % 2 ? info.ground[0] : info.ground[1]; g.fillRect(x, y, 48, 48); g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 1.5; g.strokeRect(x, y, 48, 48); }
  } else {
    const gr = g.createRadialGradient(W / 2, H * 0.4, 40, W / 2, H * 0.4, H * 0.8); gr.addColorStop(0, info.ground[0]); gr.addColorStop(1, info.ground[1]);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (info.pattern === 'concrete') { g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1; for (let y = 0; y < H; y += 100) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } for (let x = 0; x < W; x += 100) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } }
    if (info.pattern === 'sand') { g.strokeStyle = 'rgba(120,80,30,0.12)'; g.lineWidth = 2; for (let y = 10; y < H; y += 22) { g.beginPath(); for (let x = 0; x <= W; x += 20) g.lineTo(x, y + Math.sin(x / 30 + y) * 4); g.stroke(); } }
    if (info.pattern === 'grass') { for (let i = 0; i < 700; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '40,90,20' : '140,190,90'},0.35)`; g.lineWidth = 1; const x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 4 - r() * 4); g.stroke(); } }
  }
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,20,5' : '255,240,210'},${0.05 + r() * 0.07})`; g.beginPath(); g.arc(r() * W, r() * H, r() * 1.6, 0, 7); g.fill(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(90,80,70,0.45)'; g.beginPath(); g.ellipse(r() * W, r() * H, 1.5 + r() * 3, 1 + r() * 2, r() * 3, 0, 7); g.fill(); }
  if (info.pattern === 'mud' || info.pattern === 'sand') { g.strokeStyle = 'rgba(60,35,15,0.2)'; g.lineWidth = 1.2; for (let i = 0; i < 16; i++) { const x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 50, y + (r() - 0.5) * 50); g.stroke(); } }
  // puddles
  for (const p of s.puddles) {
    const pg = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.rx); pg.addColorStop(0, 'rgba(70,95,120,0.85)'); pg.addColorStop(1, 'rgba(70,95,120,0.55)');
    g.fillStyle = pg; g.beginPath(); g.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(60,40,20,0.5)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.ellipse(p.x - p.rx * 0.3, p.y - p.ry * 0.3, p.rx * 0.3, p.ry * 0.18, 0, 0, 7); g.fill();
  }
  const ink = info.chalk ? 'rgba(255,255,255,0.85)' : 'rgba(60,32,12,0.8)', ink2 = info.chalk ? 'rgba(255,255,255,0.3)' : 'rgba(255,230,190,0.35)';
  // circle or pit
  if (s.cfg.mode === 'pit') {
    g.fillStyle = 'rgba(70,30,15,0.5)'; g.beginPath(); g.arc(PIT.x, PIT.y, PIT.r + 7, 0, 7); g.fill();
    const hg = g.createRadialGradient(PIT.x, PIT.y - 3, 2, PIT.x, PIT.y, PIT.r); hg.addColorStop(0, '#000'); hg.addColorStop(1, '#2a1409');
    g.fillStyle = hg; g.beginPath(); g.arc(PIT.x, PIT.y, PIT.r, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,230,190,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(PIT.x, PIT.y + 1, PIT.r + 4, 0.2, Math.PI - 0.2); g.stroke();
  } else {
    g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.arc(CIRCLE.x, CIRCLE.y, CIRCLE.r, 0, 7); g.stroke();
    g.strokeStyle = ink2; g.lineWidth = 1.5; g.beginPath(); g.arc(CIRCLE.x, CIRCLE.y + 2, CIRCLE.r, 0, 7); g.stroke();
  }
  // shooting line (lakeer)
  g.strokeStyle = ink; g.lineWidth = 3; g.setLineDash([14, 9]); g.beginPath(); g.moveTo(EDGE + 14, LINE_Y); g.lineTo(W - EDGE - 14, LINE_Y); g.stroke(); g.setLineDash([]);
  // low wall around the ground
  g.strokeStyle = info.wall; g.lineWidth = EDGE * 2; g.strokeRect(0, 0, W, H);
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.strokeRect(EDGE, EDGE, W - 2 * EDGE, H - 2 * EDGE);
  // time of day
  g.fillStyle = SKY_LIGHT[th.sky].tint; g.fillRect(0, 0, W, H);
  return cv;
}

/** A glass goli: tinted glass, a coloured cat's-eye swirl and a shine. */
export function drawGoli(g: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string, kind: Marble['kind'], spin = 0) {
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(x + r * 0.35, y + r * 0.5, r * 0.95, r * 0.6, 0, 0, 7); g.fill();
  if (kind === 'king') {
    const kg = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r); kg.addColorStop(0, '#fff7cc'); kg.addColorStop(0.35, '#fbbf24'); kg.addColorStop(1, '#a16207');
    g.fillStyle = kg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.font = `${r * 1.25}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('👑', x, y - r * 1.15);
    return;
  }
  const base = kind === 'striker' ? '#bfdbfe' : colour;
  const bg = g.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r);
  bg.addColorStop(0, 'rgba(255,255,255,0.95)'); bg.addColorStop(0.35, kind === 'striker' ? 'rgba(191,219,254,0.75)' : 'rgba(255,255,255,0.45)'); bg.addColorStop(1, 'rgba(200,220,240,0.55)');
  g.fillStyle = bg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  // swirl
  g.save(); g.beginPath(); g.arc(x, y, r * 0.92, 0, 7); g.clip();
  g.translate(x, y); g.rotate(spin);
  g.strokeStyle = kind === 'striker' ? '#1d4ed8' : base; g.lineWidth = r * 0.36; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-r * 0.7, r * 0.35); g.quadraticCurveTo(0, -r * 0.9, r * 0.7, r * 0.35); g.stroke();
  g.lineWidth = r * 0.22; g.globalAlpha = 0.8;
  g.beginPath(); g.moveTo(-r * 0.6, -r * 0.25); g.quadraticCurveTo(0, r * 0.75, r * 0.6, -r * 0.3); g.stroke();
  if (kind === 'striker') { g.strokeStyle = '#ffffff'; g.lineWidth = r * 0.16; g.beginPath(); g.arc(0, 0, r * 0.5, 0.4, 2.6); g.stroke(); }
  g.restore();
  g.strokeStyle = kind === 'striker' ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.55)'; g.lineWidth = kind === 'striker' ? 1.6 : 1; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * 0.38, y - r * 0.42, r * 0.22, 0, 7); g.fill();
}

const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

export function drawFrame(g: CanvasRenderingContext2D, s: State, th: Theme, bg: HTMLCanvasElement, view: View, now: number) {
  g.drawImage(bg, 0, 0, W, H);
  // planks
  for (const b of s.blocks) {
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(b.x + 3, b.y + 4, b.w, b.h);
    const wg = g.createLinearGradient(0, b.y, 0, b.y + b.h); wg.addColorStop(0, '#b07a45'); wg.addColorStop(1, '#7c4a22');
    g.fillStyle = wg; g.fillRect(b.x, b.y, b.w, b.h); g.strokeStyle = 'rgba(60,30,10,0.7)'; g.lineWidth = 1; g.strokeRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = 'rgba(60,30,10,0.35)'; for (let x = b.x + 12; x < b.x + b.w; x += 18) { g.beginPath(); g.moveTo(x, b.y + 2); g.lineTo(x + 6, b.y + b.h - 2); g.stroke(); }
  }
  // stones
  for (const st of s.stones) {
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(st.x + 3, st.y + 4, st.r, st.r * 0.8, 0, 0, 7); g.fill();
    const sg = g.createRadialGradient(st.x - st.r * 0.3, st.y - st.r * 0.4, 1, st.x, st.y, st.r); sg.addColorStop(0, '#d6d3d1'); sg.addColorStop(1, '#6b6560');
    g.fillStyle = sg; g.beginPath();
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, rr = st.r * (0.86 + ((i * 37 + Math.round(st.x)) % 7) / 40); g.lineTo(st.x + Math.cos(a) * rr, st.y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }
  // moving dangers (on a red lane)
  for (const d of s.dangers) {
    g.fillStyle = 'rgba(239,68,68,0.13)'; g.fillRect(EDGE, d.y - d.r - 4, W - 2 * EDGE, d.r * 2 + 8);
    const p = dangerPos(d, s.t);
    g.save(); g.translate(p.x, p.y);
    if (d.kind === 'tyre') {
      g.rotate((p.x / d.r) * (p.vx > 0 ? 1 : -1) * 0.5);
      g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, d.r - 3, 0, 7); g.stroke();
      g.strokeStyle = '#444'; g.lineWidth = 1.5; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * (d.r - 6), Math.sin(a) * (d.r - 6)); g.stroke(); }
    } else {
      if (p.vx < 0) g.scale(-1, 1);
      g.font = `${d.r * 2}px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(d.kind === 'hen' ? '🐓' : '🏏', 0, Math.sin(now / 90) * 1.5);
    }
    g.restore();
  }
  // golis
  for (const m of s.marbles) {
    if (m.gone) continue;
    const spin = (m.x + m.y) / (m.r * 2);
    drawGoli(g, m.x, m.y, m.r, th.colours[m.colour % th.colours.length], m.kind, spin);
  }
  // collected golis flying away
  for (const f of view.flyers) { g.globalAlpha = Math.max(0, f.life); drawGoli(g, f.x, f.y, f.r * (0.6 + f.life * 0.4), f.colour, 'target'); g.globalAlpha = 1; }
  // aim
  const st = striker(s);
  if (view.aim && s.phase === 'aim') {
    const len = 40 + view.aim.power * 190, n = 12;
    for (let i = 1; i <= n; i++) {
      const k = (i / n) * len;
      g.fillStyle = `rgba(255,255,255,${0.95 - i * 0.05})`;
      g.beginPath(); g.arc(st.x + Math.cos(view.aim.angle) * k, st.y + Math.sin(view.aim.angle) * k, 3 - i * 0.12, 0, 7); g.fill();
    }
    // pull band behind the striker
    g.strokeStyle = 'rgba(253,230,138,0.9)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(st.x, st.y); g.lineTo(st.x - Math.cos(view.aim.angle) * (14 + view.aim.power * 40), st.y - Math.sin(view.aim.angle) * (14 + view.aim.power * 40)); g.stroke();
  }
  if (s.phase === 'aim' && !view.aim) {
    // a soft ring shows whose turn it is
    g.strokeStyle = `rgba(255,255,255,${0.45 + Math.sin(now / 250) * 0.25})`; g.lineWidth = 2; g.beginPath(); g.arc(st.x, st.y, st.r + 6, 0, 7); g.stroke();
  }
  for (const p of view.sparks) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, 1.5 + p.life * 1.8, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  // rain
  if (th.rain) { g.strokeStyle = 'rgba(200,220,255,0.35)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 60; i++) { const x = (i * 97 + now * 0.06) % W, y = (i * 53 + now * 0.5) % H; g.moveTo(x, y); g.lineTo(x - 2, y + 9); } g.stroke(); }
}

/** Effects for this tick's hits (sparks, flyers); call every tick, then the engine's hits are cleared. */
export function addEffects(s: State, view: View, th: Theme) {
  for (const h of s.hits) {
    if (h.kind === 'goli' || h.kind === 'stone' || h.kind === 'wall' || h.kind === 'danger') {
      const n = 3 + Math.round(h.power * 8);
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3 * (0.5 + h.power); view.sparks.push({ x: h.x, y: h.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + Math.random() * 0.3, c: h.kind === 'goli' ? '#fff7c2' : 'rgba(210,180,140,0.9)' }); }
    }
    if (h.kind === 'out' || h.kind === 'pit') {
      for (let i = 0; i < 18; i++) { const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3; view.sparks.push({ x: h.x, y: h.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c: ['#fde047', '#f472b6', '#ffffff'][i % 3] }); }
      view.flyers.push({ x: h.x, y: h.y, vx: 0, vy: -1.2, life: 1, colour: th.colours[(view.flyers.length * 3) % th.colours.length], r: 11 });
    }
  }
}

export function stepEffects(view: View) {
  for (const p of view.sparks) { p.x += p.vx; p.y += p.vy; p.vx *= 0.93; p.vy *= 0.93; p.life -= 0.03; }
  view.sparks = view.sparks.filter((p) => p.life > 0);
  for (const f of view.flyers) { f.y += f.vy; f.life -= 0.025; }
  view.flyers = view.flyers.filter((f) => f.life > 0);
}
