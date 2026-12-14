/**
 * Lagori drawing. The background (sky, place, ground, festival decorations)
 * is drawn once per level; stones, ball, kids, rain and wind are drawn every
 * frame. Board units: 400 × 600 (see engine.ts).
 */
import {
  BALL_R, BALL_START, dodging, FLOOR, fielderBallAt, fielderPos, H, HORIZON, kidX, KID_Y, nextStone, simulateThrow, stackStoneY,
  stackXAt, W, dragToVelocity, type Obstacle, type State,
} from './engine';
import type { Kid, Theme } from './theme';

function mulberry(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16); const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ---------------------------------------------------------------- sky

const SKY: Record<Theme['sky'], [string, string, string]> = {
  sunrise: ['#3b2a5a', '#f472b6', '#fdba74'],
  noon: ['#1d4ed8', '#60a5fa', '#bfdbfe'],
  sunset: ['#1e3a5f', '#f59e0b', '#fde68a'],
  night: ['#020617', '#0f172a', '#1e293b'],
  monsoon: ['#1f2937', '#4b5563', '#9ca3af'],
  fog: ['#64748b', '#94a3b8', '#cbd5e1'],
};

function drawSky(ctx: CanvasRenderingContext2D, th: Theme, r: () => number) {
  const [a, b, c] = SKY[th.sky];
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, a); g.addColorStop(0.6, b); g.addColorStop(1, c);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON);
  if (th.sky === 'night') {
    for (let i = 0; i < 70; i++) { ctx.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; ctx.beginPath(); ctx.arc(r() * W, r() * HORIZON * 0.8, r() * 1.3, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(310, 120, 22, 0, 7); ctx.fill();
    ctx.fillStyle = SKY.night[1]; ctx.beginPath(); ctx.arc(320, 114, 20, 0, 7); ctx.fill();
  } else if (th.sky === 'sunrise' || th.sky === 'sunset') {
    const y = th.sky === 'sunrise' ? HORIZON - 90 : HORIZON - 120, x = th.sky === 'sunrise' ? 90 : 300;
    ctx.fillStyle = 'rgba(255,237,180,0.18)'; ctx.beginPath(); ctx.arc(x, y, 62, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,237,180,0.95)'; ctx.beginPath(); ctx.arc(x, y, 34, 0, 7); ctx.fill();
  } else if (th.sky === 'noon') {
    ctx.fillStyle = 'rgba(255,255,220,0.95)'; ctx.beginPath(); ctx.arc(330, 70, 26, 0, 7); ctx.fill();
    for (let i = 0; i < 4; i++) cloud(ctx, 40 + r() * 320, 60 + r() * 120, 0.7 + r() * 0.6, 'rgba(255,255,255,0.9)');
  }
  if (th.sky === 'monsoon') for (let i = 0; i < 7; i++) cloud(ctx, r() * W, 30 + r() * 140, 1 + r(), `rgba(${60 + r() * 40},${70 + r() * 40},${85 + r() * 40},0.95)`);
  if (th.sky === 'sunrise' || th.sky === 'sunset') for (let i = 0; i < 3; i++) cloud(ctx, r() * W, 70 + r() * 120, 0.8 + r() * 0.5, 'rgba(255,200,170,0.5)');
}
function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, c: string) {
  ctx.fillStyle = c;
  for (const [dx, dy, rad] of [[0, 0, 18], [18, -6, 16], [34, 0, 15], [16, 6, 16], [-14, 4, 12]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, rad * s, 0, 7); ctx.fill(); }
}

// ---------------------------------------------------------------- places (behind the horizon)

const dark = (th: Theme) => th.sky === 'night';
function hills(ctx: CanvasRenderingContext2D, colour: string, base: number, amp: number, f1: number, f2: number) {
  ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(0, base);
  for (let x = 0; x <= W; x += 10) ctx.lineTo(x, base - amp - Math.sin(x / f1) * amp * 0.5 - Math.sin(x / f2) * amp * 0.25);
  ctx.lineTo(W, HORIZON); ctx.lineTo(0, HORIZON); ctx.closePath(); ctx.fill();
}
function hut(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, wall = '#7c3f1d', roof = '#a16207') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = wall; ctx.fillRect(-22, -26, 44, 26);
  ctx.fillStyle = '#3b1d0b'; ctx.fillRect(-6, -16, 12, 16);
  ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(-30, -24); ctx.lineTo(0, -48); ctx.lineTo(30, -24); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; for (let i = -24; i < 24; i += 6) { ctx.beginPath(); ctx.moveTo(i, -25); ctx.lineTo(i * 0.4, -44); ctx.stroke(); }
  ctx.restore();
}
function tree(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, leaf = '#4d7c0f') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#3f2a1a'; ctx.fillRect(-5, -60, 10, 60);
  for (const [dx, dy, rad, k] of [[-24, -70, 26, -0.15], [22, -72, 24, -0.25], [0, -92, 30, 0], [-8, -66, 20, 0.05]]) { ctx.fillStyle = shade(leaf, k); ctx.beginPath(); ctx.arc(dx, dy, rad, 0, 7); ctx.fill(); }
  ctx.restore();
}
function palm(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, lean = 0.2) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = '#7c5a2b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(lean * 40, -50, lean * 60, -100); ctx.stroke();
  ctx.translate(lean * 60, -100);
  ctx.strokeStyle = '#15803d'; ctx.lineWidth = 4;
  for (let k = 0; k < 7; k++) { const a = -Math.PI + (k / 6) * Math.PI; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(a) * 25, Math.sin(a) * 25 - 8, Math.cos(a) * 42, Math.sin(a) * 20 + 10); ctx.stroke(); }
  ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(3, 4, 4, 0, 7); ctx.arc(-3, 5, 4, 0, 7); ctx.fill();
  ctx.restore();
}
function pine(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, c = '#14532d') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#3f2a1a'; ctx.fillRect(-3, -12, 6, 12);
  ctx.fillStyle = c;
  for (const [w, top] of [[22, -30], [17, -48], [12, -64]]) { ctx.beginPath(); ctx.moveTo(-w, top + 20); ctx.lineTo(0, top); ctx.lineTo(w, top + 20); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

function drawPlace(ctx: CanvasRenderingContext2D, th: Theme, r: () => number) {
  const n = dark(th);
  const hillC = n ? '#111827' : th.sky === 'fog' ? '#94a3b8' : '#5b2a1a';
  switch (th.place) {
    case 'village':
      hills(ctx, hillC, HORIZON - 40, 28, 60, 23);
      hut(ctx, 34, HORIZON - 4, 1); hut(ctx, 96, HORIZON - 6, 0.8); hut(ctx, 360, HORIZON - 4, 0.9);
      tree(ctx, 205, HORIZON - 2, 1, n ? '#1a2e05' : '#4d7c0f');
      break;
    case 'temple': {
      hills(ctx, hillC, HORIZON - 30, 18, 70, 30);
      // gopuram (temple tower)
      const cx = 200, base = HORIZON - 4;
      const tiers = ['#d97706', '#ea580c', '#dc2626', '#a16207', '#d97706', '#ea580c'];
      for (let i = 0; i < tiers.length; i++) {
        const w = 120 - i * 16, y = base - (i + 1) * 22;
        ctx.fillStyle = n ? shade(tiers[i], -0.6) : tiers[i]; ctx.fillRect(cx - w / 2, y, w, 22);
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let k = -w / 2 + 6; k < w / 2 - 4; k += 10) ctx.fillRect(cx + k, y + 6, 5, 12);
      }
      ctx.fillStyle = n ? '#78350f' : '#facc15'; ctx.beginPath(); ctx.arc(cx, base - tiers.length * 22 - 8, 10, 0, 7); ctx.fill();
      ctx.fillStyle = n ? '#57534e' : '#e7e5e4'; ctx.fillRect(0, HORIZON - 28, 120, 24); ctx.fillRect(280, HORIZON - 28, 120, 24);
      ctx.fillStyle = 'rgba(185,28,28,0.6)'; for (let x = 0; x < 120; x += 16) ctx.fillRect(x, HORIZON - 28, 8, 24); for (let x = 280; x < 400; x += 16) ctx.fillRect(x, HORIZON - 28, 8, 24);
      break;
    }
    case 'beach': {
      const sea = ctx.createLinearGradient(0, HORIZON - 60, 0, HORIZON);
      sea.addColorStop(0, n ? '#0c1a2e' : '#0369a1'); sea.addColorStop(1, n ? '#1e3a5f' : '#38bdf8');
      ctx.fillStyle = sea; ctx.fillRect(0, HORIZON - 60, W, 60);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) { const y = HORIZON - 50 + i * 9; ctx.beginPath(); for (let x = 0; x <= W; x += 8) ctx.lineTo(x, y + Math.sin(x / 14 + i) * 2); ctx.stroke(); }
      // a fishing boat
      ctx.fillStyle = n ? '#451a03' : '#b45309'; ctx.beginPath(); ctx.moveTo(150, HORIZON - 40); ctx.lineTo(215, HORIZON - 40); ctx.lineTo(205, HORIZON - 30); ctx.lineTo(160, HORIZON - 30); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#78350f'; ctx.beginPath(); ctx.moveTo(182, HORIZON - 40); ctx.lineTo(182, HORIZON - 78); ctx.stroke();
      ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.moveTo(183, HORIZON - 76); ctx.lineTo(206, HORIZON - 46); ctx.lineTo(183, HORIZON - 46); ctx.closePath(); ctx.fill();
      palm(ctx, 30, HORIZON + 4, 1.1, 0.3); palm(ctx, 370, HORIZON + 2, 1, -0.35); palm(ctx, 330, HORIZON + 4, 0.8, 0.2);
      break;
    }
    case 'paddy':
      hills(ctx, n ? '#0f1f0a' : '#3f6212', HORIZON - 50, 20, 80, 30);
      for (let i = 0; i < 5; i++) { ctx.fillStyle = n ? shade('#365314', -0.5 - i * 0.05) : shade('#65a30d', -0.1 * i); ctx.fillRect(0, HORIZON - 42 + i * 8, W, 8); ctx.fillStyle = 'rgba(186,230,253,0.25)'; ctx.fillRect(0, HORIZON - 42 + i * 8 + 6, W, 1.5); }
      palm(ctx, 60, HORIZON - 4, 0.9, 0.15); palm(ctx, 330, HORIZON - 6, 0.85, -0.2);
      hut(ctx, 250, HORIZON - 8, 0.7, '#d6d3d1', '#78350f');
      break;
    case 'desert':
      hills(ctx, n ? '#3b2a12' : '#d97706', HORIZON - 30, 26, 90, 35);
      hills(ctx, n ? '#4a3416' : '#f59e0b', HORIZON - 10, 16, 50, 20);
      // camel
      ctx.fillStyle = n ? '#1c1917' : '#78350f';
      ctx.beginPath(); ctx.ellipse(110, HORIZON - 36, 16, 8, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(108, HORIZON - 44, 6, 0, 7); ctx.fill();
      ctx.fillRect(122, HORIZON - 50, 4, 16); ctx.fillRect(122, HORIZON - 52, 9, 4);
      for (const lx of [98, 104, 114, 120]) ctx.fillRect(lx, HORIZON - 30, 2.5, 16);
      // khejri tree + small fort
      tree(ctx, 320, HORIZON - 6, 0.7, n ? '#1a2e05' : '#65a30d');
      ctx.fillStyle = n ? '#57534e' : '#fcd34d'; ctx.fillRect(200, HORIZON - 54, 60, 34); ctx.fillRect(194, HORIZON - 64, 12, 44); ctx.fillRect(254, HORIZON - 64, 12, 44);
      break;
    case 'tea':
      for (let k = 0; k < 3; k++) {
        const base = HORIZON - 70 + k * 22;
        hills(ctx, n ? shade('#14532d', -0.6) : shade('#15803d', -0.1 * k), base, 22, 70 + k * 10, 25);
        ctx.strokeStyle = n ? 'rgba(0,0,0,0.3)' : 'rgba(20,83,45,0.6)'; ctx.lineWidth = 2;
        for (let x = 0; x < W; x += 14) { ctx.beginPath(); ctx.moveTo(x, base - 6); ctx.quadraticCurveTo(x + 7, base - 12, x + 14, base - 6); ctx.stroke(); }
      }
      for (const x of [40, 140, 260, 350]) { ctx.strokeStyle = n ? '#292524' : '#e7e5e4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, HORIZON - 10); ctx.lineTo(x, HORIZON - 80); ctx.stroke(); ctx.fillStyle = n ? '#14532d' : '#4d7c0f'; ctx.beginPath(); ctx.arc(x, HORIZON - 84, 12, 0, 7); ctx.fill(); }
      break;
    case 'himalaya': {
      ctx.fillStyle = n ? '#334155' : '#64748b';
      ctx.beginPath(); ctx.moveTo(0, HORIZON - 40); ctx.lineTo(70, HORIZON - 170); ctx.lineTo(130, HORIZON - 90); ctx.lineTo(200, HORIZON - 210); ctx.lineTo(280, HORIZON - 100); ctx.lineTo(340, HORIZON - 160); ctx.lineTo(400, HORIZON - 60); ctx.lineTo(400, HORIZON); ctx.lineTo(0, HORIZON); ctx.fill();
      ctx.fillStyle = n ? '#cbd5e1' : '#f8fafc';
      for (const [px, py, w] of [[70, HORIZON - 170, 26], [200, HORIZON - 210, 34], [340, HORIZON - 160, 24]]) { ctx.beginPath(); ctx.moveTo(px - w, py + w * 1.2); ctx.lineTo(px, py); ctx.lineTo(px + w, py + w * 1.2); ctx.lineTo(px + w * 0.4, py + w * 0.9); ctx.lineTo(px, py + w * 1.3); ctx.lineTo(px - w * 0.4, py + w * 0.9); ctx.closePath(); ctx.fill(); }
      for (const x of [20, 60, 330, 370, 390]) pine(ctx, x, HORIZON + 2, 0.9 + (x % 3) * 0.1, n ? '#052e16' : '#14532d');
      // prayer flags
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(90, HORIZON - 60); ctx.quadraticCurveTo(200, HORIZON - 30, 310, HORIZON - 64); ctx.stroke();
      const flags = ['#2563eb', '#f8fafc', '#dc2626', '#16a34a', '#facc15'];
      for (let i = 0; i < 18; i++) { const u = i / 17, x = 90 + 220 * u, y = (1 - u) * (1 - u) * (HORIZON - 60) + 2 * u * (1 - u) * (HORIZON - 30) + u * u * (HORIZON - 64); ctx.fillStyle = flags[i % 5]; ctx.fillRect(x - 4, y, 8, 9); }
      break;
    }
    case 'rooftop': {
      for (let i = 0; i < 9; i++) {
        const w = 30 + r() * 30, h = 60 + r() * 110, x = i * 46 - 10;
        ctx.fillStyle = n ? '#1e293b' : ['#94a3b8', '#cbd5e1', '#a8a29e', '#fca5a5', '#fde68a'][i % 5]; ctx.fillRect(x, HORIZON - h, w, h);
        ctx.fillStyle = n ? 'rgba(253,224,71,0.85)' : 'rgba(30,41,59,0.35)';
        for (let yy = HORIZON - h + 8; yy < HORIZON - 10; yy += 14) for (let xx = x + 5; xx < x + w - 6; xx += 10) if (r() < 0.7) ctx.fillRect(xx, yy, 5, 7);
        if (r() < 0.5) { ctx.fillStyle = n ? '#0f172a' : '#1e3a8a'; ctx.fillRect(x + 6, HORIZON - h - 12, 14, 12); }
      }
      // the terrace wall
      ctx.fillStyle = n ? '#334155' : '#e5e7eb'; ctx.fillRect(0, HORIZON - 14, W, 14);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, HORIZON - 3, W, 3);
      break;
    }
    case 'school': {
      hills(ctx, hillC, HORIZON - 30, 14, 60, 20);
      ctx.fillStyle = n ? '#44403c' : '#fde68a'; ctx.fillRect(60, HORIZON - 90, 280, 86);
      ctx.fillStyle = n ? '#7f1d1d' : '#b91c1c'; ctx.fillRect(52, HORIZON - 98, 296, 10);
      ctx.fillStyle = n ? 'rgba(253,224,71,0.7)' : '#0ea5e9';
      for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) ctx.fillRect(74 + i * 30, HORIZON - 80 + row * 34, 16, 20);
      ctx.fillStyle = n ? '#292524' : '#78350f'; ctx.fillRect(190, HORIZON - 40, 20, 36);
      // flag pole with the national flag
      ctx.fillStyle = '#9ca3af'; ctx.fillRect(28, HORIZON - 120, 3, 116);
      for (const [c, k] of [['#f97316', 0], ['#ffffff', 1], ['#16a34a', 2]] as [string, number][]) { ctx.fillStyle = c; ctx.fillRect(31, HORIZON - 120 + k * 7, 30, 7); }
      ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(46, HORIZON - 109.5, 2.6, 0, 7); ctx.stroke();
      tree(ctx, 372, HORIZON - 2, 0.9, n ? '#1a2e05' : '#4d7c0f');
      break;
    }
    case 'ghat': {
      const river = ctx.createLinearGradient(0, HORIZON - 70, 0, HORIZON - 20);
      river.addColorStop(0, n ? '#0c1a2e' : '#7dd3fc'); river.addColorStop(1, n ? '#172554' : '#0284c7');
      ctx.fillStyle = river; ctx.fillRect(0, HORIZON - 70, W, 50);
      // temples on the far bank
      for (const [x, h] of [[40, 50], [110, 70], [190, 40], [260, 80], [340, 55]]) {
        ctx.fillStyle = n ? '#57534e' : '#fef3c7'; ctx.fillRect(x - 18, HORIZON - 70 - h, 36, h);
        ctx.fillStyle = n ? '#78350f' : '#f97316'; ctx.beginPath(); ctx.moveTo(x - 14, HORIZON - 70 - h); ctx.quadraticCurveTo(x, HORIZON - 70 - h - 30, x + 14, HORIZON - 70 - h); ctx.fill();
      }
      // boats
      for (const x of [80, 240]) { ctx.fillStyle = n ? '#451a03' : '#92400e'; ctx.beginPath(); ctx.moveTo(x, HORIZON - 44); ctx.lineTo(x + 50, HORIZON - 44); ctx.lineTo(x + 42, HORIZON - 36); ctx.lineTo(x + 8, HORIZON - 36); ctx.closePath(); ctx.fill(); }
      // steps
      for (let i = 0; i < 3; i++) { ctx.fillStyle = n ? shade('#57534e', -0.1 * i) : shade('#d6d3d1', -0.08 * i); ctx.fillRect(0, HORIZON - 20 + i * 7, W, 7); }
      break;
    }
    case 'forest':
      hills(ctx, n ? '#052e16' : '#166534', HORIZON - 60, 30, 40, 17);
      for (let i = 0; i < 14; i++) tree(ctx, r() * W, HORIZON + 2 - r() * 10, 0.6 + r() * 0.6, n ? '#052e16' : ['#166534', '#15803d', '#3f6212'][i % 3]);
      break;
    case 'fort': {
      hills(ctx, hillC, HORIZON - 40, 20, 70, 25);
      const stone = n ? '#44403c' : '#c2a878';
      ctx.fillStyle = stone; ctx.fillRect(20, HORIZON - 100, 360, 96);
      for (let x = 20; x < 380; x += 20) ctx.fillRect(x, HORIZON - 112, 12, 12);
      for (const x of [20, 190, 360]) { ctx.fillRect(x - 6, HORIZON - 150, 32, 146); ctx.fillStyle = n ? '#7c2d12' : '#b45309'; ctx.beginPath(); ctx.moveTo(x - 8, HORIZON - 150); ctx.quadraticCurveTo(x + 10, HORIZON - 186, x + 28, HORIZON - 150); ctx.fill(); ctx.fillStyle = stone; }
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.moveTo(180, HORIZON - 4); ctx.lineTo(180, HORIZON - 40); ctx.quadraticCurveTo(200, HORIZON - 64, 220, HORIZON - 40); ctx.lineTo(220, HORIZON - 4); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1; for (let y = HORIZON - 96; y < HORIZON; y += 10) { ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(380, y); ctx.stroke(); }
      break;
    }
  }
}

// ---------------------------------------------------------------- ground

const GROUND_COL: Record<Theme['ground'], [string, string]> = {
  mud: ['#9a5b2e', '#5e3216'], sand: ['#e3b778', '#b8864b'], grass: ['#4d7c0f', '#2f4f0a'], tiles: ['#a8a29e', '#78716c'],
  snow: ['#f1f5f9', '#cbd5e1'], concrete: ['#9ca3af', '#6b7280'],
};

function drawGround(ctx: CanvasRenderingContext2D, th: Theme, r: () => number) {
  let [a, b] = GROUND_COL[th.ground];
  if (th.sky === 'night') { a = shade(a, -0.55); b = shade(b, -0.6); }
  else if (th.sky === 'monsoon' && th.ground === 'mud') { a = '#6b3f1f'; b = '#3f2410'; }
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, a); g.addColorStop(1, b);
  ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, H - HORIZON);
  ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(0, HORIZON, W, 3);
  const speck = (light: string, darkC: string, n: number, size: number) => {
    for (let i = 0; i < n; i++) { ctx.fillStyle = r() < 0.5 ? light : darkC; ctx.beginPath(); ctx.ellipse(r() * W, HORIZON + 4 + r() * (H - HORIZON), 1 + r() * size, 0.6 + r() * size * 0.4, 0, 0, 7); ctx.fill(); }
  };
  switch (th.ground) {
    case 'mud': speck('rgba(255,220,170,0.09)', 'rgba(40,20,10,0.12)', 380, 2.5); break;
    case 'sand':
      ctx.strokeStyle = 'rgba(120,80,30,0.18)'; ctx.lineWidth = 1.2;
      for (let y = HORIZON + 10; y < H; y += 14) { ctx.beginPath(); for (let x = 0; x <= W; x += 10) ctx.lineTo(x, y + Math.sin(x / 30 + y) * 3); ctx.stroke(); }
      speck('rgba(255,255,255,0.15)', 'rgba(120,80,30,0.12)', 200, 1.5); break;
    case 'grass':
      speck('rgba(190,242,100,0.12)', 'rgba(0,0,0,0.12)', 250, 2);
      ctx.strokeStyle = th.sky === 'night' ? 'rgba(77,124,15,0.5)' : 'rgba(163,230,53,0.55)'; ctx.lineWidth = 1.4;
      for (let i = 0; i < 70; i++) { const x = r() * W, y = HORIZON + 10 + r() * (H - HORIZON - 10); for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + k * 2.2, y - 5 - r() * 4); ctx.stroke(); } }
      break;
    case 'tiles':
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1;
      for (let k = 0; k < 12; k++) { const y = HORIZON + Math.pow(k / 11, 1.6) * (H - HORIZON); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      for (let k = -10; k <= 10; k++) { ctx.beginPath(); ctx.moveTo(W / 2 + k * 30, HORIZON); ctx.lineTo(W / 2 + k * 90, H); ctx.stroke(); }
      break;
    case 'snow':
      speck('rgba(255,255,255,0.7)', 'rgba(148,163,184,0.25)', 220, 2.5); break;
    case 'concrete':
      speck('rgba(255,255,255,0.08)', 'rgba(0,0,0,0.1)', 200, 1.5);
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1;
      for (let i = 0; i < 6; i++) { let x = r() * W, y = HORIZON + 20 + r() * 200; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 30; y += 8 + r() * 10; ctx.lineTo(x, y); } ctx.stroke(); }
      break;
  }
  if (th.sky === 'monsoon' && th.ground !== 'snow') {
    ctx.fillStyle = 'rgba(148,197,255,0.25)';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(r() * W, HORIZON + 40 + r() * 200, 20 + r() * 30, 4 + r() * 4, 0, 0, 7); ctx.fill(); }
  }
}

// ---------------------------------------------------------------- festival decorations (static part)

function drawFestival(ctx: CanvasRenderingContext2D, th: Theme, r: () => number) {
  if (th.festival === 'diwali') {
    // strings of lights
    for (const y0 of [36, 76]) {
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y0); ctx.quadraticCurveTo(W / 2, y0 + 36, W, y0); ctx.stroke();
      for (let i = 0; i <= 24; i++) { const u = i / 24, x = u * W, y = (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * (y0 + 36) + u * u * y0; ctx.fillStyle = ['#fde047', '#f97316', '#f472b6', '#4ade80'][i % 4]; ctx.beginPath(); ctx.arc(x, y + 4, 3, 0, 7); ctx.fill(); }
    }
    // diyas on the ground
    for (let i = 0; i < 8; i++) diya(ctx, 20 + i * 52 + r() * 10, H - 14 - r() * 8);
  } else if (th.festival === 'holi') {
    const cols = ['#f472b6', '#facc15', '#22d3ee', '#a3e635', '#c084fc', '#fb923c'];
    for (let i = 0; i < 14; i++) { ctx.fillStyle = cols[i % cols.length] + '55'; ctx.beginPath(); ctx.ellipse(r() * W, HORIZON + 20 + r() * 240, 20 + r() * 26, 6 + r() * 8, 0, 0, 7); ctx.fill(); }
    for (let i = 0; i < 6; i++) { ctx.fillStyle = cols[i % cols.length] + '33'; ctx.beginPath(); ctx.arc(r() * W, 60 + r() * 200, 30 + r() * 30, 0, 7); ctx.fill(); }
  } else if (th.festival === 'sankranti') {
    for (let i = 0; i < 6; i++) kite(ctx, 30 + r() * 340, 40 + r() * 180, ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#ec4899', '#f97316'][i], r() * 0.6 - 0.3);
  } else if (th.festival === 'onam') {
    // pookalam: a flower rangoli
    const cx = 70, cy = H - 40;
    const rings = ['#f97316', '#facc15', '#dc2626', '#fef3c7', '#16a34a', '#a855f7'];
    rings.forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(cx, cy, 52 - i * 8, 18 - i * 2.8, 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#fde047'; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * 30, cy + Math.sin(a) * 10, 5, 2.5, a, 0, 7); ctx.fill(); }
    // marigold garlands
    ctx.fillStyle = '#f97316'; for (let i = 0; i < 40; i++) { const u = i / 39, x = u * W, y = 18 + Math.sin(u * Math.PI) * 22; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill(); }
  }
}
function diya(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = 'rgba(253,186,116,0.25)'; ctx.beginPath(); ctx.arc(x, y - 6, 14, 0, 7); ctx.fill();
  ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(x, y, 8, 4, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(x, y - 6, 2.5, 5, 0, 0, 7); ctx.fill();
}
function kite(ctx: CanvasRenderingContext2D, x: number, y: number, c: string, rot: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(11, 0); ctx.lineTo(0, 16); ctx.lineTo(-11, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, 16); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.moveTo(0, 16); ctx.quadraticCurveTo(8, 40, -4, 70); ctx.stroke();
  ctx.restore();
}

/** Everything that never moves in a level, drawn once (2× resolution). */
export function renderBackground(th: Theme, level: number): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
  const ctx = cv.getContext('2d')!; ctx.scale(2, 2);
  const r = mulberry(level * 977 + 13);
  drawSky(ctx, th, r);
  drawPlace(ctx, th, r);
  drawGround(ctx, th, r);
  drawFestival(ctx, th, r);
  if (th.sky === 'fog') { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(226,232,240,0.15)'); g.addColorStop(0.55, 'rgba(226,232,240,0.45)'); g.addColorStop(1, 'rgba(226,232,240,0.05)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  return cv;
}

// ---------------------------------------------------------------- stones, ball, obstacles, kids

const STONE_TONES: Record<Theme['stones'], string[]> = {
  river: ['#78716c', '#8b8178', '#6b625a', '#857a6e', '#9a8f84', '#736a61', '#8f857a', '#7d7469', '#948a7f', '#6e665e'],
  painted: ['#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899', '#f43f5e', '#84cc16'],
  sandstone: ['#c2410c', '#b45309', '#d97706', '#c2853f', '#a8622a', '#cf8a4b', '#b8743a', '#d0955a', '#a65f2a', '#c98545'],
  slate: ['#475569', '#52606d', '#3f4b59', '#5b6776', '#4a5562', '#64748b', '#556270', '#4d5866', '#5f6b79', '#465260'],
};

export function drawStone(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, tone: string, seed: number, glow = false, wobble = 0) {
  const r = mulberry(seed);
  ctx.save(); ctx.translate(x + wobble, y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(2, h * 0.55, w / 2, h * 0.3, 0, 0, 7); ctx.fill();
  ctx.beginPath();
  for (let k = 0; k <= 14; k++) {
    const a = (k / 14) * Math.PI * 2, j = 1 + (r() - 0.5) * 0.12;
    const px = Math.cos(a) * (w / 2) * j, py = Math.sin(a) * (h / 2) * j;
    if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, shade(tone, 0.35)); g.addColorStop(0.5, tone); g.addColorStop(1, shade(tone, -0.35));
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
  for (let k = 0; k < 6; k++) { ctx.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},0.14)`; ctx.beginPath(); ctx.arc((r() - 0.5) * w * 0.8, (r() - 0.5) * h * 0.6, 0.8 + r(), 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(-w * 0.15, -h * 0.22, w * 0.22, h * 0.12, 0, 0, 7); ctx.fill();
  if (glow) { ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, w / 2 + 6, h / 2 + 6, 0, 0, 7); ctx.stroke(); }
  ctx.restore();
}

export function drawBall(ctx: CanvasRenderingContext2D, kind: Theme['ball'], x: number, y: number, r = BALL_R) {
  if (kind === 'tennis') {
    const g = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, r); g.addColorStop(0, '#fef9c3'); g.addColorStop(0.4, '#d9f99d'); g.addColorStop(1, '#84cc16');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(x - r * 0.9, y, r * 0.75, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(x + r * 0.9, y, r * 0.75, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
  } else if (kind === 'rubber') {
    const g = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, r); g.addColorStop(0, '#fecaca'); g.addColorStop(0.45, '#ef4444'); g.addColorStop(1, '#991b1b');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  } else {
    const g = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, r); g.addColorStop(0, '#fef3c7'); g.addColorStop(1, '#a16207');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(120,53,15,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
  }
}

function drawObstacle(ctx: CanvasRenderingContext2D, o: Obstacle, th: Theme) {
  const n = th.sky === 'night';
  if (o.kind === 'hay') {
    ctx.fillStyle = n ? '#78350f' : '#ca8a04';
    ctx.beginPath(); ctx.ellipse(o.x, FLOOR, o.w / 2, o.h, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(120,53,15,0.55)'; ctx.lineWidth = 1;
    for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(o.x + i * (o.w / 14), FLOOR); ctx.lineTo(o.x + i * (o.w / 40), FLOOR - o.h * (1 - Math.abs(i) / 9)); ctx.stroke(); }
  } else if (o.kind === 'wall') {
    ctx.fillStyle = n ? '#57534e' : '#d6d3d1'; ctx.fillRect(o.x - o.w / 2, FLOOR - o.h, o.w, o.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    for (let y = FLOOR - o.h + 8; y < FLOOR; y += 9) { ctx.beginPath(); ctx.moveTo(o.x - o.w / 2, y); ctx.lineTo(o.x + o.w / 2, y); ctx.stroke(); }
    ctx.fillStyle = n ? '#78716c' : '#a8a29e'; ctx.fillRect(o.x - o.w / 2 - 3, FLOOR - o.h - 5, o.w + 6, 6);
  } else {
    // bullock cart (side view), the wheel is the tallest part
    const wheelR = Math.min(o.h * 0.5, 30);
    ctx.fillStyle = n ? '#451a03' : '#92400e'; ctx.fillRect(o.x - o.w / 2, FLOOR - o.h, o.w, o.h - wheelR * 0.9);
    ctx.strokeStyle = n ? '#78350f' : '#d97706'; ctx.lineWidth = 2; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(o.x - o.w / 2 + 4 + k * (o.w / 4), FLOOR - o.h); ctx.lineTo(o.x - o.w / 2 + 4 + k * (o.w / 4), FLOOR - wheelR); ctx.stroke(); }
    ctx.strokeStyle = n ? '#292524' : '#3f2a1a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(o.x, FLOOR - wheelR, wheelR, 0, 7); ctx.stroke();
    ctx.lineWidth = 2; for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI; ctx.beginPath(); ctx.moveTo(o.x - Math.cos(a) * wheelR, FLOOR - wheelR - Math.sin(a) * wheelR); ctx.lineTo(o.x + Math.cos(a) * wheelR, FLOOR - wheelR + Math.sin(a) * wheelR); ctx.stroke(); }
  }
}

export type Pose = 'ready' | 'aim' | 'throw' | 'run' | 'jump' | 'hit' | 'cheer';

/** A village kid, feet at (x, y). facing 1 = right, -1 = left. */
export function drawKid(ctx: CanvasRenderingContext2D, k: Kid, x: number, y: number, s: number, pose: Pose, facing: number, now: number, holdBall?: Theme['ball']) {
  const lift = pose === 'jump' ? 26 : 0;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y, 20 * s * (pose === 'jump' ? 0.7 : 1), 5 * s, 0, 0, 7); ctx.fill();
  ctx.translate(x, y - lift * s); ctx.scale(s * facing * 1.35, s * 1.35);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const limb = (pts: number[][], w: number, c: string) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.stroke(); };
  const sw = Math.sin(now / 90) * 8;
  // legs
  const legs = pose === 'run' ? [[[-2, -40], [-10 - sw, -20], [-16 - sw, -2]], [[2, -40], [10 + sw, -22], [16 + sw, -6]]]
    : pose === 'jump' ? [[[-3, -40], [-12, -30], [-6, -18]], [[3, -40], [12, -30], [8, -18]]]
    : pose === 'cheer' ? [[[-3, -40], [-10, -20], [-14, 0]], [[3, -40], [10, -20], [14, 0]]]
    : [[[-3, -40], [-8, -20], [-10, 0]], [[3, -40], [8, -20], [10, 0]]];
  for (const l of legs) limb(l, 6, k.skin);
  // clothes below the waist
  ctx.fillStyle = k.bottomColour;
  if (k.bottom === 'skirt') { ctx.beginPath(); ctx.moveTo(-9, -50); ctx.lineTo(9, -50); ctx.lineTo(15, -26); ctx.lineTo(-15, -26); ctx.closePath(); ctx.fill(); ctx.fillStyle = k.trim; ctx.fillRect(-15, -29, 30, 3); }
  else if (k.bottom === 'lungi') { ctx.beginPath(); ctx.moveTo(-9, -50); ctx.lineTo(9, -50); ctx.lineTo(12, -16); ctx.lineTo(-12, -16); ctx.closePath(); ctx.fill(); ctx.strokeStyle = k.bottomColour === '#f8fafc' ? '#ca8a04' : '#facc15'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-12, -18); ctx.lineTo(12, -18); ctx.stroke(); }
  else if (k.bottom === 'pants') { limb([[-3, -46], [-8, -20], [-10, -3]], 7, k.bottomColour); limb([[3, -46], [8, -20], [10, -3]], 7, k.bottomColour); }
  else { rr(ctx, -9, -50, 18, 14, 4); ctx.fill(); }
  // shirt / kurta
  ctx.fillStyle = pose === 'hit' ? '#fecaca' : k.shirt; rr(ctx, -10, -78, 20, 32, 7); ctx.fill();
  ctx.fillStyle = k.trim; ctx.globalAlpha = 0.7; ctx.fillRect(-10, -52, 20, 2.5); ctx.fillRect(-1.5, -77, 3, 10); ctx.globalAlpha = 1;
  // arms
  let hand: number[] = [12, -48];
  if (pose === 'throw') { limb([[-7, -72], [-22, -64], [-30, -56]], 5, k.skin); limb([[7, -72], [16, -88], [12, -104]], 5, k.skin); hand = [12, -104]; }
  else if (pose === 'aim') { limb([[-7, -72], [-16, -60], [-26, -66]], 5, k.skin); limb([[7, -72], [22, -76], [36, -80]], 5, k.skin); hand = [36, -80]; }
  else if (pose === 'run') { limb([[-7, -72], [-16 + sw * 0.5, -60], [-12 + sw, -50]], 5, k.skin); limb([[7, -72], [16 - sw * 0.5, -80], [24 - sw, -70]], 5, k.skin); }
  else if (pose === 'jump' || pose === 'cheer') { limb([[-7, -72], [-16, -86], [-20, -100]], 5, k.skin); limb([[7, -72], [16, -86], [20, -100]], 5, k.skin); }
  else { limb([[-7, -72], [-14, -58], [-10, -46]], 5, k.skin); limb([[7, -72], [14, -58], [10, -46]], 5, k.skin); }
  // head + hair
  ctx.fillStyle = k.skin; ctx.beginPath(); ctx.arc(0, -90, 10, 0, 7); ctx.fill();
  ctx.fillStyle = k.hairColour;
  if (k.hair === 'cap') { ctx.fillStyle = shade(k.shirt, -0.3); ctx.beginPath(); ctx.arc(0, -93, 10.5, Math.PI, 0); ctx.fill(); ctx.fillRect(0, -95, 15, 3.5); }
  else {
    ctx.beginPath(); ctx.arc(-1, -94, 10, Math.PI * 1.05, Math.PI * 2.05); ctx.fill();
    if (k.hair === 'spiky') for (let i = -8; i <= 6; i += 4) { ctx.beginPath(); ctx.moveTo(i, -100); ctx.lineTo(i + 2, -107); ctx.lineTo(i + 4, -100); ctx.fill(); }
    if (k.hair === 'braid') { ctx.strokeStyle = k.hairColour; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-8, -90); ctx.quadraticCurveTo(-14, -76, -10, -64); ctx.stroke(); ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(-10, -63, 2.4, 0, 7); ctx.fill(); }
    if (k.hair === 'bun') { ctx.beginPath(); ctx.arc(-7, -100, 5.5, 0, 7); ctx.fill(); ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(-4, -104, 1.6, 0, 7); ctx.arc(-10, -103, 1.6, 0, 7); ctx.fill(); }
    if (k.hair === 'ponytail') { ctx.strokeStyle = k.hairColour; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-9, -95); ctx.quadraticCurveTo(-18, -92, -16, -80); ctx.stroke(); }
  }
  if (k.girl) { ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(4, -95, 1.3, 0, 7); ctx.fill(); } // bindi
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(5, -90, 1.4, 0, 7); ctx.fill();
  if (pose === 'cheer' || pose === 'jump') { ctx.strokeStyle = '#111'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(5, -86, 2.5, 0.2, Math.PI - 0.2); ctx.stroke(); }
  ctx.restore();
  if (holdBall) {
    const hx = x + hand[0] * s * facing * 1.35, hy = y - lift * s + hand[1] * s * 1.35;
    drawBall(ctx, holdBall, hx, hy, BALL_R * 0.9);
  }
}

// ---------------------------------------------------------------- one frame

export interface View {
  /** finger drag while aiming (dx, dy from where the drag started), or null */
  drag: { dx: number; dy: number } | null;
  /** last release tick (for the throw pose) */
  thrownAt: number;
  dust: { x: number; y: number; vx: number; vy: number; life: number; c: string }[];
}

export function drawFrame(ctx: CanvasRenderingContext2D, s: State, th: Theme, bg: HTMLCanvasElement, view: View, now: number) {
  const cfg = s.cfg;
  ctx.drawImage(bg, 0, 0, W, H);
  const tones = STONE_TONES[th.stones];

  // chalk circle where the tower stands
  const sx = s.phase === 'aim' || s.phase === 'throw' ? stackXAt(cfg, s.t) : s.towerX;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.setLineDash([6, 5]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(s.phase === 'aim' || s.phase === 'throw' ? cfg.stackX : s.towerX, FLOOR + 4, 56 + cfg.slideAmp, 13, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);

  if (cfg.obstacle) drawObstacle(ctx, cfg.obstacle, th);

  // fielders (the other team) stand behind the stack
  const throwing = s.throws.find((t) => !t.done && s.t >= t.start);
  for (let i = 0; i < cfg.fielders; i++) {
    const f = fielderPos(i as 0 | 1);
    const mine = throwing && throwing.from === i;
    const pose: Pose = mine ? (s.t < throwing!.release ? 'aim' : 'throw') : s.phase === 'won' ? 'ready' : 'ready';
    drawKid(ctx, th.fielders[i], f.x, f.y, i ? 0.5 : 0.85, pose, -1, now + i * 200, mine && s.t < throwing!.release ? th.ball : undefined);
  }

  // stones
  const glowNext = cfg.hint && s.phase === 'rebuild' ? nextStone(s) : -1;
  for (const st of s.stones) {
    const tone = tones[st.id % tones.length];
    let x: number, y: number;
    if (s.phase === 'aim' || s.phase === 'throw') { x = sx; y = stackStoneY(cfg, st.id); }
    else if (s.t < st.t1) {
      const u = Math.max(0, (s.t - st.t0) / (st.t1 - st.t0));
      x = st.fx + (st.tx - st.fx) * u; y = st.fy + (st.ty - st.fy) * u - Math.sin(u * Math.PI) * (st.placed ? 40 : 90);
    } else { x = st.placed ? s.towerX : st.x; y = st.placed ? stackStoneY(cfg, st.id) : st.y; }
    const wob = st.shake ? Math.sin(st.shake * 1.6) * 5 : 0;
    // draw the tower bottom-up later; field stones now
    if (!(st.placed && s.t >= st.t1) || s.phase === 'aim' || s.phase === 'throw') drawStone(ctx, x, y, st.w, st.h, tone, st.id * 31 + 7, st.id === glowNext, wob);
  }
  if (s.phase !== 'aim' && s.phase !== 'throw') {
    for (const st of s.stones) if (st.placed && s.t >= st.t1) drawStone(ctx, s.towerX, stackStoneY(cfg, st.id), st.w, st.h, tones[st.id % tones.length], st.id * 31 + 7);
  }

  // you
  if (s.phase === 'aim' || s.phase === 'throw') {
    const pose: Pose = s.phase === 'throw' && s.t - view.thrownAt < 18 ? 'throw' : 'aim';
    drawKid(ctx, th.you, BALL_START.x - 50, FLOOR + 72, 1, pose, 1, now);
  } else {
    let kx = kidX(s), ky = KID_Y;
    if (s.phase === 'scatter') {
      const u = Math.min(1, (s.t - (s.stones[0]?.t0 ?? s.t)) / 40);
      kx = BALL_START.x - 50 + (kx - (BALL_START.x - 50)) * u; ky = FLOOR + 72 + (ky - FLOOR - 72) * u;
    }
    const lastHit = s.throws.some((t) => t.result === 'hit' && s.t - t.arrive < 30);
    const pose: Pose = s.phase === 'won' ? 'cheer' : lastHit ? 'hit' : dodging(s) ? 'jump' : s.phase === 'scatter' ? 'run' : 'ready';
    drawKid(ctx, th.you, kx, ky, 0.9, pose, 1, now);
    // danger ring when a ball is coming
    if (s.phase === 'rebuild' && throwing) {
      const left = (throwing.arrive - s.t) / (throwing.arrive - throwing.start);
      ctx.strokeStyle = `rgba(239,68,68,${0.5 + 0.4 * Math.sin(now / 80)})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(kx, ky - 60, 36 + left * 30, 0, 7); ctx.stroke();
    }
  }

  // the fielder's ball in flight
  for (const t of s.throws) {
    if (s.t < t.release) continue;
    if (!t.done) { const p = fielderBallAt(s, t, s.t); drawBall(ctx, th.ball, p.x, p.y); }
    else if (t.result === 'dodged' && s.t - t.arrive < 30) { const p = fielderBallAt(s, t, t.arrive); const k = s.t - t.arrive; drawBall(ctx, th.ball, p.x - k * 7, p.y + k * 2); }
  }

  // ball being aimed / thrown + aim guide
  if (s.phase === 'aim') {
    const d = view.drag;
    const cl = d ? Math.min(1, 60 / Math.max(1, Math.hypot(d.dx, d.dy))) : 0;
    const bx = BALL_START.x + (d ? d.dx * cl * 0.5 : 0), by = BALL_START.y + (d ? d.dy * cl * 0.5 : 0);
    if (d) {
      const { vx, vy } = dragToVelocity(d.dx, d.dy);
      if (vx > 60) {
        const path = simulateThrow(cfg, s.t, vx, vy, cfg.guideTicks, false).path;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        path.forEach((p, i) => { if (i % 3 === 0) { ctx.globalAlpha = 1 - i / path.length * 0.7; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, 7); ctx.fill(); } });
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(BALL_START.x, BALL_START.y); ctx.lineTo(bx, by); ctx.stroke();
    }
    drawBall(ctx, th.ball, bx, by);
  } else if (s.phase === 'throw') drawBall(ctx, th.ball, s.ball.x, s.ball.y);

  // dust puffs
  for (const p of view.dust) { ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 3 + (1 - p.life) * 6, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;

  // weather that moves: rain, wind
  if (th.sky === 'monsoon') {
    ctx.strokeStyle = 'rgba(191,219,254,0.45)'; ctx.lineWidth = 1;
    for (let i = 0; i < 60; i++) { const x = (i * 53 + now * 0.25) % (W + 40) - 20, y = (i * 97 + now * 0.9) % H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12); ctx.stroke(); }
  }
  if (cfg.wind) {
    const dir = Math.sign(cfg.wind), strength = Math.min(1, Math.abs(cfg.wind) / 200);
    ctx.strokeStyle = `rgba(255,255,255,${0.25 + 0.35 * strength})`; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const span = W + 120, x = dir > 0 ? ((i * 83 + now * 0.18 * (1 + strength)) % span) - 60 : W + 60 - ((i * 83 + now * 0.18 * (1 + strength)) % span);
      const y = 120 + ((i * 47) % 200);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - dir * 20, y - 4, x - dir * 40, y); ctx.stroke();
    }
  }
  if (th.festival === 'sankranti') { /* kites are in the background */ }
}
