/**
 * 2D drawing for Gilli Danda (side view, canvas 400×600). Only DRAWS —
 * rules live in engine.ts. The camera follows the gilli down the ground.
 * The power meter and timing bar are drawn by the screen (HTML), so both the
 * 2D and 3D views share them.
 */
import { DANDA, popHeight, needleAt, type State } from './engine';
import { SKY, type Theme } from './theme';

export const W = 400, H = 600;
const PX = 9;           // pixels per metre
const GROUND = 470;     // ground line (px)
const ORIGIN = 80;      // screen x of the pit when the camera is at the start

export interface Trail { x: number; y: number }
export interface View { camX: number; trail: Trail[]; sparks: { x: number; y: number; vx: number; vy: number; life: number; c: string }[] }
export const freshView = (): View => ({ camX: 0, trail: [], sparks: [] });

const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const PROP: Record<Theme['info']['props'], string[]> = {
  huts: ['🛖', '🌳', '🛖', '🌴'], school: ['🏫', '🌳', '🌳'], paddy: ['🌾', '🌾', '🌴', '🛖'], temple: ['🛕', '🌳', '🌳'],
  palms: ['🌴', '🌴', '⛵'], ghat: ['🛕', '🛶', '🌳'], desert: ['🐪', '🌵', '🛖'], pines: ['🌲', '🌲', '🏔️'],
  tea: ['🌳', '🍃', '🌲'], mango: ['🌳', '🥭', '🌳'], town: ['🏢', '🏠', '🌳'], lamps: ['🏮', '🪔', '🏮'],
};

/** Screen x of a point on the ground, metres from the pit. */
const sx = (m: number, cam: number) => ORIGIN + m * PX - cam;
const sy = (h: number) => GROUND - h * PX;

function kid(g: CanvasRenderingContext2D, x: number, shirt: string, pose: 'stand' | 'run' | 'catch' | 'bat', t: number, flip = false) {
  g.save(); g.translate(x, GROUND); if (flip) g.scale(-1, 1);
  const leg = pose === 'run' ? Math.sin(t / 60) * 6 : 0;
  g.strokeStyle = '#7c4a22'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-3, -16); g.lineTo(-3 - leg, 0); g.moveTo(3, -16); g.lineTo(3 + leg, 0); g.stroke();
  g.fillStyle = '#1e3a8a'; g.fillRect(-7, -22, 14, 8);
  g.fillStyle = shirt; g.beginPath(); g.roundRect(-8, -40, 16, 20, 5); g.fill();
  g.strokeStyle = '#c68642'; g.lineWidth = 3.5;
  if (pose === 'catch') { g.beginPath(); g.moveTo(-6, -36); g.lineTo(-10, -52); g.moveTo(6, -36); g.lineTo(10, -52); g.stroke(); }
  else if (pose !== 'bat') { g.beginPath(); g.moveTo(-7, -36); g.lineTo(-11, -24 - leg); g.moveTo(7, -36); g.lineTo(11, -24 + leg); g.stroke(); }
  g.fillStyle = '#c68642'; g.beginPath(); g.arc(0, -48, 8, 0, 7); g.fill();
  g.fillStyle = '#1f1209'; g.beginPath(); g.arc(0, -50, 8.2, Math.PI, 0); g.fill();
  g.fillStyle = '#111'; g.beginPath(); g.arc(4, -48, 1.2, 0, 7); g.fill();
  g.restore();
}

function gilliShape(g: CanvasRenderingContext2D, x: number, y: number, rot: number, scale = 1) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(scale, scale);
  const gr = g.createLinearGradient(0, -3, 0, 3); gr.addColorStop(0, '#fde68a'); gr.addColorStop(1, '#a16207');
  g.fillStyle = gr; g.beginPath(); g.moveTo(-11, 0); g.lineTo(-5, -3); g.lineTo(5, -3); g.lineTo(11, 0); g.lineTo(5, 3); g.lineTo(-5, 3); g.closePath(); g.fill();
  g.strokeStyle = '#78350f'; g.lineWidth = 0.8; g.stroke();
  g.restore();
}

export function drawFrame(g: CanvasRenderingContext2D, s: State, th: Theme, view: View, now: number) {
  const cfg = s.cfg, sky = SKY[th.sky], gl = s.gilli;
  // camera: follow the gilli once it flies, glide back for the next hit
  const want = s.phase === 'fly' || s.phase === 'done' ? Math.max(0, gl.x * PX - 140) : 0;
  view.camX += (want - view.camX) * (s.phase === 'aim' ? 0.12 : 0.18);
  const cam = view.camX;
  // sky
  const sg = g.createLinearGradient(0, 0, 0, GROUND); sg.addColorStop(0, sky.top); sg.addColorStop(1, sky.bottom);
  g.fillStyle = sg; g.fillRect(0, 0, W, GROUND);
  g.fillStyle = th.sky === 'night' ? '#f1f5f9' : th.sky === 'sunset' ? '#fde68a' : '#fff7cc';
  g.beginPath(); g.arc(320 - cam * 0.02, 90, th.sky === 'night' ? 16 : 22, 0, 7); g.fill();
  // far hills (slow parallax)
  g.fillStyle = th.info.far; g.globalAlpha = 0.55;
  g.beginPath(); g.moveTo(0, GROUND - 40);
  for (let x = 0; x <= W; x += 20) { const wx = x + cam * 0.25; g.lineTo(x, GROUND - 60 - Math.sin(wx / 70) * 22 - Math.sin(wx / 23) * 6); }
  g.lineTo(W, GROUND); g.lineTo(0, GROUND); g.fill(); g.globalAlpha = 1;
  // props (parallax 0.6)
  g.textAlign = 'center'; g.textBaseline = 'bottom';
  const props = PROP[th.info.props];
  for (let i = -2; i < 40; i++) {
    const wx = i * 110 + ((i * 37) % 50), x = wx - cam * 0.6;
    if (x < -60 || x > W + 60) continue;
    const e = props[((i % props.length) + props.length) % props.length];
    g.font = `${34 + ((i * 13) % 14)}px ${EMOJI}`; g.fillText(e, x, GROUND - 26);
  }
  // ground
  g.fillStyle = th.info.grass; g.fillRect(0, GROUND - 26, W, 26);
  const lg = g.createLinearGradient(0, GROUND, 0, H); lg.addColorStop(0, th.info.lane); lg.addColorStop(1, '#3b2614');
  g.fillStyle = lg; g.fillRect(0, GROUND, W, H - GROUND);
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, GROUND); g.lineTo(W, GROUND); g.stroke();
  // gold zone
  if (cfg.goal === 'zone') {
    const a = sx(cfg.zoneFrom, cam), b = sx(cfg.zoneTo, cam);
    g.fillStyle = 'rgba(250,204,21,0.35)'; g.fillRect(a, GROUND - 4, b - a, 30);
    g.strokeStyle = '#facc15'; g.lineWidth = 2; g.setLineDash([5, 4]); g.strokeRect(a, GROUND - 4, b - a, 30); g.setLineDash([]);
    g.fillStyle = '#fde047'; g.font = 'bold 12px sans-serif'; g.textBaseline = 'middle'; g.fillText('GOLD ZONE', (a + b) / 2, GROUND + 40);
  }
  // puddles
  for (const p of cfg.puddles) { g.fillStyle = 'rgba(80,110,140,0.8)'; g.beginPath(); g.ellipse(sx(p.x + p.w / 2, cam), GROUND + 3, (p.w * PX) / 2, 5, 0, 0, 7); g.fill(); }
  // distance stakes every 5 danda
  g.textBaseline = 'top'; g.font = 'bold 11px sans-serif';
  for (let d = 5; d <= 80; d += 5) {
    const x = sx(d * DANDA, cam); if (x < -20 || x > W + 20) continue;
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(x - 1, GROUND, 2, 12);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.roundRect(x - 13, GROUND + 14, 26, 15, 6); g.fill();
    g.fillStyle = '#fff'; g.fillText(String(d), x, GROUND + 16);
  }
  if (cfg.goal !== 'zone') { // the target mark
    const best = cfg.goal === 'longest' ? cfg.target : null;
    if (best) { const x = sx(best, cam); g.strokeStyle = '#facc15'; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(x, GROUND - 70); g.lineTo(x, GROUND + 6); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#facc15'; g.font = 'bold 11px sans-serif'; g.textBaseline = 'bottom'; g.fillText(`🎯 ${Math.round(best / DANDA)} danda`, x, GROUND - 72); }
  }
  // obstacles
  for (const o of cfg.obstacles) {
    const x = sx(o.x, cam), w = o.w * PX, hgt = o.h * PX; if (x > W + 80 || x + w < -80) continue;
    if (o.kind === 'tree') { g.fillStyle = '#5b3a1e'; g.fillRect(x, GROUND - hgt, w, hgt); g.fillStyle = '#2f6b2a'; g.beginPath(); g.arc(x + w / 2, GROUND - hgt, 22, 0, 7); g.arc(x + w / 2 - 14, GROUND - hgt + 10, 16, 0, 7); g.arc(x + w / 2 + 14, GROUND - hgt + 10, 16, 0, 7); g.fill(); }
    else if (o.kind === 'wall') { g.fillStyle = '#c2703d'; g.fillRect(x, GROUND - hgt, w, hgt); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; for (let y = GROUND - hgt; y < GROUND; y += 6) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke(); } }
    else if (o.kind === 'cart') { g.fillStyle = '#92400e'; g.fillRect(x, GROUND - hgt, w, hgt * 0.45); g.strokeStyle = '#451a03'; g.lineWidth = 3; g.beginPath(); g.arc(x + w * 0.3, GROUND - 8, 8, 0, 7); g.arc(x + w * 0.75, GROUND - 8, 8, 0, 7); g.stroke(); }
    else { g.font = `${hgt * 1.4}px ${EMOJI}`; g.textBaseline = 'bottom'; g.save(); g.translate(x + w / 2, GROUND + 2); g.scale(-1, 1); g.fillText('🐃', 0, 0); g.restore(); }
  }
  // fielders (with the area they can catch in)
  cfg.fielders.forEach((f, i) => {
    const runner = s.runner?.i === i ? s.runner.x : f.x;
    const x = sx(runner, cam); if (x < -40 || x > W + 40) return;
    g.fillStyle = 'rgba(239,68,68,0.18)'; g.beginPath(); g.ellipse(x, GROUND + 2, f.reach * PX + 6, 6, 0, 0, 7); g.fill();
    const flying = s.phase === 'fly' && !gl.landed && s.runner?.i === i;
    kid(g, x, ['#22c55e', '#0ea5e9', '#a855f7'][i % 3], flying ? (Math.abs(gl.x - runner) < 4 ? 'catch' : 'run') : 'stand', now, true);
  });
  // pit + batter + danda
  const px = sx(0.4, cam);
  g.fillStyle = '#1a0d07'; g.beginPath(); g.ellipse(px, GROUND + 2, 13, 3.5, 0, 0, 7); g.fill();
  const bx = sx(-1.6, cam);
  if (bx > -60) {
    kid(g, bx, th.shirt, 'bat', now);
    // danda: down at the gilli while aiming, swung through after the strike
    let ang = 0.55;
    if (s.phase === 'pop') ang = 0.55 - needleAt(s) * 1.6;
    if (s.phase === 'fly' || s.phase === 'done') ang = -1.9;
    g.save(); g.translate(bx + 8, GROUND - 32); g.rotate(ang);
    const dg = g.createLinearGradient(0, -3, 0, 3); dg.addColorStop(0, '#d97706'); dg.addColorStop(1, '#78350f');
    g.fillStyle = dg; g.beginPath(); g.roundRect(0, -3, 46, 6, 3); g.fill(); g.restore();
  }
  // gilli + its flight trail
  if (s.phase === 'fly' && !gl.landed) { view.trail.push({ x: gl.x, y: gl.y }); if (view.trail.length > 140) view.trail.shift(); }
  if (s.phase === 'aim') view.trail.length = 0;
  g.fillStyle = 'rgba(255,255,255,0.85)';
  view.trail.forEach((p, i) => { if (i % 3) return; g.beginPath(); g.arc(sx(p.x, cam), sy(p.y), 1.8, 0, 7); g.fill(); });
  let gy = gl.y, rot = 0.15;
  if (s.phase === 'pop') { gy = popHeight(needleAt(s)); rot = needleAt(s) * 9; }
  else if (s.phase === 'fly' && !gl.landed) rot = (now / 1000) * gl.spin;
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(sx(gl.x, cam), GROUND + 2, 9, 2.5, 0, 0, 7); g.fill();
  gilliShape(g, sx(gl.x, cam), sy(gy) - 3, rot, 1.4);
  // where the last hit stopped
  const last = s.results[s.hit];
  if (s.phase === 'done' && last && !last.caught && last.rating !== 'MISS') {
    const x = sx(gl.x, cam);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, GROUND); g.lineTo(x, GROUND - 34); g.stroke();
    g.fillStyle = last.inZone ? '#facc15' : '#22c55e'; g.beginPath(); g.moveTo(x, GROUND - 34); g.lineTo(x + 16, GROUND - 28); g.lineTo(x, GROUND - 22); g.fill();
  }
  // sparks
  for (const p of view.sparks) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.c; g.beginPath(); g.arc(sx(p.x, cam), sy(p.y), 2 + p.life * 2, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  // time of day + rain
  g.fillStyle = sky.tint; g.fillRect(0, 0, W, H);
  if (th.rain) { g.strokeStyle = 'rgba(200,220,255,0.4)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 70; i++) { const x = (i * 97 + now * 0.06) % W, y = (i * 53 + now * 0.5) % H; g.moveTo(x, y); g.lineTo(x - 2, y + 9); } g.stroke(); }
}

export function addEffects(s: State, view: View) {
  for (const e of s.effects) {
    const n = e.kind === 'strike' ? (e.rating === 'PERFECT' ? 26 : 14) : e.kind === 'zone' ? 30 : e.kind === 'pop' ? 6 : 8;
    const c = e.kind === 'zone' || e.rating === 'PERFECT' ? '#fde047' : e.kind === 'block' || e.kind === 'catch' ? '#ef4444' : e.kind === 'land' || e.kind === 'bounce' ? '#c8a27a' : '#ffffff';
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 0.04 + Math.random() * 0.12; view.sparks.push({ x: e.x, y: e.y + 0.2, vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v, life: 1, c }); }
  }
}
export function stepEffects(view: View) {
  for (const p of view.sparks) { p.x += p.vx; p.y += p.vy; p.vy -= 0.006; p.life -= 0.03; }
  view.sparks = view.sparks.filter((p) => p.life > 0 && p.y > -0.5);
}
