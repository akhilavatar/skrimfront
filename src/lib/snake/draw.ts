/**
 * Snake drawing: Indian snakes, mud walls, food, mongooses.
 *
 * All drawing is in "board units" where one cell = C (26) units; the screen
 * scales the canvas to fit. The snake is drawn as one smooth, tapering body
 * (not squares), and slides smoothly between ticks.
 */
import { mongooseCell, POWER_ICON, type Board, type State } from './engine';
import { obstacleAt, obstacleEmoji, TIME_LIGHT, type LevelScene } from './scenes';

export const C = 26;

// ---------------------------------------------------------------- colour helpers

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function mix(a: string, b: string, t: number) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const c = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t);
  return '#' + [16, 8, 0].map((s) => c(s).toString(16).padStart(2, '0')).join('');
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function mulberry(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- themes (change every 25 levels)

const THEMES = [
  { soil1: '#1a1410', soil2: '#0f0c0a', brick: '#7c4a2d' }, // village soil
  { soil1: '#121a10', soil2: '#0a0f08', brick: '#6b5a2e' }, // paddy field
  { soil1: '#1c1810', soil2: '#110e08', brick: '#8a5a32' }, // dry riverbed
  { soil1: '#14121a', soil2: '#0b0a10', brick: '#6e4636' }, // dusk
];

/**
 * Draw the fixed parts of a level (ground, walls, edges) once. With a scene
 * (scenes.ts) the ground, obstacles and lanes take the scene's look.
 */
export function renderBoard(board: Board, level: number, edgesKill: boolean, ls?: LevelScene): HTMLCanvasElement {
  const N = board.size, S = N * C, scale = 2;
  const cv = document.createElement('canvas');
  cv.width = S * scale; cv.height = S * scale;
  const ctx = cv.getContext('2d')!;
  ctx.scale(scale, scale);
  if (ls) return renderSceneBoard(ctx, board, level, edgesKill, ls, cv);
  const th = THEMES[Math.floor((level - 1) / 25) % THEMES.length];
  const g = ctx.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, th.soil1); g.addColorStop(1, th.soil2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  const r = mulberry(level * 31 + 7);
  for (let i = 0; i < N * N; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.03})`;
    ctx.beginPath(); ctx.arc(r() * S, r() * S, r() * 1.6, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.035)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { ctx.moveTo(i * C, 0); ctx.lineTo(i * C, S); ctx.moveTo(0, i * C); ctx.lineTo(S, i * C); }
  ctx.stroke();
  // mongoose paths: a faint trail of paw prints
  ctx.fillStyle = 'rgba(251,146,60,0.22)';
  for (const lane of board.lanes) {
    const horiz = lane.length > 1 && Math.abs(lane[1] - lane[0]) === 1;
    lane.forEach((c, k) => {
      const x = (c % N) * C + C / 2, y = Math.floor(c / N) * C + C / 2, off = (k % 2 ? 4 : -4);
      const px = horiz ? x : x + off, py = horiz ? y + off : y;
      ctx.beginPath(); ctx.ellipse(px, py, 2.6, 2.1, 0, 0, 7); ctx.fill();
      for (const [dx, dy] of [[-2.6, -3], [0, -4], [2.6, -3]]) { ctx.beginPath(); ctx.arc(px + dx * 0.8, py + dy * 0.8, 0.9, 0, 7); ctx.fill(); }
    });
  }
  for (let c = 0; c < N * N; c++) if (board.walls[c]) brick(ctx, (c % N) * C, Math.floor(c / N) * C, th.brick);
  if (edgesKill) {
    // thorny fence: touching the edge is deadly
    ctx.strokeStyle = 'rgba(239,68,68,0.75)'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, S - 3, S - 3);
    ctx.fillStyle = 'rgba(239,68,68,0.75)';
    for (let i = 6; i < S; i += 13) for (const [x, y] of [[i, 3], [i, S - 3], [3, i], [S - 3, i]]) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); }
  } else {
    // open edges: the snake comes out the other side
    ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(0,240,255,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, S - 2, S - 2); ctx.setLineDash([]);
  }
  return cv;
}

function edges(ctx: CanvasRenderingContext2D, S: number, edgesKill: boolean) {
  if (edgesKill) {
    ctx.strokeStyle = 'rgba(239,68,68,0.85)'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, S - 3, S - 3);
    ctx.fillStyle = 'rgba(239,68,68,0.85)';
    for (let i = 6; i < S; i += 13) for (const [x, y] of [[i, 3], [i, S - 3], [3, i], [S - 3, i]]) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); }
  } else {
    ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(0,240,255,0.6)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, S - 2, S - 2); ctx.setLineDash([]);
  }
}

/** 2D board for a scene: checker ground in the scene colours, obstacle tiles with the scene's icons, red danger lanes. */
function renderSceneBoard(ctx: CanvasRenderingContext2D, board: Board, level: number, edgesKill: boolean, ls: LevelScene, cv: HTMLCanvasElement) {
  const N = board.size, S = N * C, sc = ls.scene;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { ctx.fillStyle = (x + y) % 2 ? sc.ground[1] : sc.ground[0]; ctx.fillRect(x * C, y * C, C, C); }
  const r = mulberry(level * 31 + 7);
  for (let i = 0; i < N * N; i++) { ctx.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},0.06)`; ctx.beginPath(); ctx.arc(r() * S, r() * S, r() * 1.6, 0, 7); ctx.fill(); }
  ctx.fillStyle = TIME_LIGHT[ls.time].tint; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = 'rgba(239,68,68,0.2)';
  for (const lane of board.lanes) for (const c of lane) ctx.fillRect((c % N) * C, Math.floor(c / N) * C, C, C);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${C * 0.68}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  for (let c = 0; c < N * N; c++) if (board.walls[c]) {
    const x = (c % N) * C, y = Math.floor(c / N) * C;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, x + 2, y + 3, C - 3, C - 3, 5); ctx.fill();
    ctx.fillStyle = sc.tile; roundRect(ctx, x + 1, y + 1, C - 2, C - 2, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#000'; ctx.fillText(obstacleEmoji(obstacleAt(sc, level, c)), x + C / 2, y + C / 2 + 1);
  }
  edges(ctx, S, edgesKill);
  return cv;
}

function brick(ctx: CanvasRenderingContext2D, x: number, y: number, colour: string) {
  ctx.fillStyle = colour; roundRect(ctx, x + 1, y + 1, C - 2, C - 2, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x + 2, y + C / 2); ctx.lineTo(x + C - 2, y + C / 2);
  ctx.moveTo(x + C / 2, y + 2); ctx.lineTo(x + C / 2, y + C / 2);
  ctx.moveTo(x + C / 4, y + C / 2); ctx.lineTo(x + C / 4, y + C - 2);
  ctx.moveTo(x + C * 0.75, y + C / 2); ctx.lineTo(x + C * 0.75, y + C - 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 2, y + 2, C - 4, 3);
}

// ---------------------------------------------------------------- food, power-ups, mongoose

function mouse(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.4);
  ctx.strokeStyle = '#d1a3a4'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(-16, -6, -20, 2); ctx.stroke();
  const g = ctx.createRadialGradient(-1, -3, 1, 0, 0, 11); g.addColorStop(0, '#d6d3d1'); g.addColorStop(1, '#78716c');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 10, 7, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(8, 0, 5, 4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f9a8d4'; ctx.beginPath(); ctx.arc(5, -5, 3, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(5, 5, 3, 0, 7); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(10, -1.5, 1.1, 0, 7); ctx.fill();
  ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(13, 0, 1.3, 0, 7); ctx.fill();
  ctx.restore();
}
function frog(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.ellipse(0, 2, 10, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(-5, -5, 4, 0, 7); ctx.arc(5, -5, 4, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, -5, 2.2, 0, 7); ctx.arc(5, -5, 2.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(-5, -5, 1.1, 0, 7); ctx.arc(5, -5, 1.1, 0, 7); ctx.fill();
  ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.ellipse(-10, 7, 4, 2, 0.5, 0, 7); ctx.ellipse(10, 7, 4, 2, -0.5, 0, 7); ctx.fill();
  ctx.restore();
}
function egg(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save(); ctx.translate(cx, cy);
  const g = ctx.createRadialGradient(-3, -4, 1, 0, 0, 11); g.addColorStop(0, '#fffbeb'); g.addColorStop(1, '#e7d7b3');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 8, 10.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(120,90,50,0.35)'; ctx.beginPath(); ctx.arc(2, 3, 1.2, 0, 7); ctx.arc(-3, -2, 0.9, 0, 7); ctx.fill();
  ctx.restore();
}
const FOODS = [mouse, frog, egg];

function mongoose(ctx: CanvasRenderingContext2D, cx: number, cy: number, dirX: number, dirY: number, t: number) {
  // danger ring
  ctx.save(); ctx.globalAlpha = 0.28 + Math.sin(t / 160) * 0.08; ctx.fillStyle = '#ef4444';
  ctx.beginPath(); ctx.arc(cx, cy, C * 0.62, 0, 7); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(cx, cy + Math.sin(t / 90) * 0.8); ctx.rotate(Math.atan2(dirY, dirX)); ctx.scale(1.15, 1.15);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(1, 4, 12, 6, 0, 0, 7); ctx.fill();
  // bushy, pale-tipped tail
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#b45309'; ctx.lineWidth = 5.5;
  const sw = Math.sin(t / 110) * 5;
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-13, sw, -18, sw * 0.4 + 2); ctx.stroke();
  ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-16.5, sw * 0.45 + 1.6); ctx.lineTo(-18.5, sw * 0.4 + 2); ctx.stroke();
  // body: ruddy brown, grizzled
  const g = ctx.createRadialGradient(0, -3, 1, 0, 0, 11); g.addColorStop(0, '#f59e0b'); g.addColorStop(1, '#92400e');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 10, 6.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; for (const [x, y] of [[-4, -2], [-1, 2], [2, -3], [4, 1]]) { ctx.beginPath(); ctx.arc(x, y, 0.9, 0, 7); ctx.fill(); }
  // legs
  ctx.fillStyle = '#78350f'; for (const [x, y] of [[-6, -6], [-6, 6], [5, -6], [5, 6]]) { ctx.beginPath(); ctx.ellipse(x, y, 2.2, 1.5, 0, 0, 7); ctx.fill(); }
  // pointed head
  ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.moveTo(6, -5); ctx.quadraticCurveTo(13, -4, 17, 0); ctx.quadraticCurveTo(13, 4, 6, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(17, 0, 1.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.arc(7, -5, 2, 0, 7); ctx.arc(7, 5, 2, 0, 7); ctx.fill();
  ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(11, -2.4, 1.3, 0, 7); ctx.arc(11, 2.4, 1.3, 0, 7); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- snake bodies

interface Pt { x: number; y: number; t: number; w: number; ang: number }

/** Smooth (Catmull-Rom) path through the centres; t runs 0 (head) → 1 (tail). */
function smooth(pts: { x: number; y: number; t: number; w: number }[]): Pt[] {
  const out: Pt[] = [];
  const n = pts.length;
  if (n === 1) return [{ ...pts[0], ang: 0 }];
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const steps = 5;
    for (let k = 0; k < steps; k++) {
      const u = k / steps, u2 = u * u, u3 = u2 * u;
      out.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * u + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * u + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3),
        t: p1.t + (p2.t - p1.t) * u, w: p1.w + (p2.w - p1.w) * u, ang: 0,
      });
    }
  }
  out.push({ ...pts[n - 1], ang: 0 });
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
    out[i].ang = Math.atan2(b.y - a.y, b.x - a.x);
  }
  return out;
}

type Pattern = (ctx: CanvasRenderingContext2D, path: Pt[], wAt: (q: Pt) => number) => void;
interface Style { width: number; outline: string; base: (t: number) => string; belly: string; scaleAlpha: number; pattern?: Pattern; head: (ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, W: number, open: number) => void }

function bands(every: number, colour: string, alpha: number, widthFrac: number, chevron = 0): Pattern {
  return (ctx, path, wAt) => {
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = colour;
    let acc = 0;
    for (let i = 4; i < path.length - 2; i++) {
      const q = path[i], p = path[i - 1];
      acc += Math.hypot(q.x - p.x, q.y - p.y);
      if (acc < every) continue;
      acc = 0;
      const r = wAt(q) / 2, nx = -Math.sin(q.ang), ny = Math.cos(q.ang), tx = Math.cos(q.ang), ty = Math.sin(q.ang);
      ctx.lineWidth = Math.max(1, r * widthFrac * 2);
      ctx.beginPath();
      ctx.moveTo(q.x + nx * r * 0.9 - tx * chevron * r, q.y + ny * r * 0.9 - ty * chevron * r);
      ctx.lineTo(q.x, q.y);
      ctx.lineTo(q.x - nx * r * 0.9 - tx * chevron * r, q.y - ny * r * 0.9 - ty * chevron * r);
      ctx.stroke();
    }
    ctx.restore();
  };
}
const chainSpots: Pattern = (ctx, path, wAt) => {
  let acc = 0;
  for (let i = 6; i < path.length - 4; i++) {
    const q = path[i], p = path[i - 1];
    acc += Math.hypot(q.x - p.x, q.y - p.y);
    if (acc < 17) continue;
    acc = 0;
    const r = wAt(q) / 2; if (r < 3) continue;
    const nx = -Math.sin(q.ang), ny = Math.cos(q.ang);
    for (const [off, sz] of [[0, 0.55], [0.72, 0.3], [-0.72, 0.3]]) {
      ctx.save(); ctx.translate(q.x + nx * r * off, q.y + ny * r * off); ctx.rotate(q.ang);
      ctx.fillStyle = '#f5f5f4'; ctx.beginPath(); ctx.ellipse(0, 0, r * sz * 1.25 + 1.2, r * sz + 1.2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.ellipse(0, 0, r * sz * 1.25 + 0.4, r * sz + 0.4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.ellipse(0, 0, r * sz * 1.05, r * sz * 0.8, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
  }
};
const ratSnakeMesh: Pattern = (ctx, path, wAt) => {
  ctx.save(); ctx.strokeStyle = '#1c1917';
  let acc = 0;
  for (let i = 8; i < path.length - 2; i++) {
    const q = path[i], p = path[i - 1];
    acc += Math.hypot(q.x - p.x, q.y - p.y);
    if (q.t < 0.45 || acc < 9) continue;
    acc = 0;
    const r = wAt(q) / 2, nx = -Math.sin(q.ang), ny = Math.cos(q.ang);
    ctx.globalAlpha = Math.min(0.75, (q.t - 0.45) * 2.5); ctx.lineWidth = Math.max(1, r * 0.35);
    ctx.beginPath(); ctx.moveTo(q.x + nx * r * 0.9, q.y + ny * r * 0.9); ctx.lineTo(q.x - nx * r * 0.9, q.y - ny * r * 0.9); ctx.stroke();
  }
  ctx.restore();
};
const vineStripe: Pattern = (ctx, path, wAt) => {
  ctx.save(); ctx.strokeStyle = '#fde047'; ctx.globalAlpha = 0.75; ctx.lineCap = 'round';
  for (let i = 2; i < path.length - 2; i++) {
    const a = path[i], b = path[i + 1], r = wAt(a) / 2, nx = -Math.sin(a.ang), ny = Math.cos(a.ang);
    if (Math.hypot(b.x - a.x, b.y - a.y) > C) continue;
    ctx.lineWidth = Math.max(0.5, r * 0.25);
    ctx.beginPath(); ctx.moveTo(a.x + nx * r * 0.6, a.y + ny * r * 0.6); ctx.lineTo(b.x + nx * r * 0.6, b.y + ny * r * 0.6); ctx.stroke();
  }
  ctx.restore();
};

function tongue(ctx: CanvasRenderingContext2D, len: number) {
  ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.lineTo(len + 5, -3); ctx.moveTo(len, 0); ctx.lineTo(len + 5, 3); ctx.stroke();
}
function eyes(ctx: CanvasRenderingContext2D, ex: number, ey: number, r: number, kind: 'round' | 'slit' | 'keyhole', colour: string) {
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(ex, s * ey, r + 0.8, 0, 7); ctx.fill();
    ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(ex, s * ey, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#000';
    if (kind === 'slit') { ctx.beginPath(); ctx.ellipse(ex, s * ey, r * 0.28, r * 0.85, 0, 0, 7); ctx.fill(); }
    else if (kind === 'keyhole') { ctx.beginPath(); ctx.ellipse(ex, s * ey, r * 0.9, r * 0.32, 0, 0, 7); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(ex, s * ey, r * 0.55, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(ex + r * 0.3, s * ey - r * 0.35, r * 0.25, 0, 7); ctx.fill();
  }
}
function headShape(ctx: CanvasRenderingContext2D, len: number, wid: number, snout: number, colour: string, outline: string) {
  ctx.fillStyle = outline; ctx.beginPath(); ctx.ellipse(len * 0.1, 0, len * 0.62 + 1.5, wid / 2 + 1.5, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(len * 0.15, -wid * 0.2, 1, 0, 0, len);
  g.addColorStop(0, shade(colour, 0.25)); g.addColorStop(1, shade(colour, -0.2));
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(-len * 0.5, -wid / 2);
  ctx.bezierCurveTo(len * 0.25, -wid / 2, len * 0.55, -wid * snout, len * 0.72, 0);
  ctx.bezierCurveTo(len * 0.55, wid * snout, len * 0.25, wid / 2, -len * 0.5, wid / 2);
  ctx.closePath(); ctx.fill();
}
/** `hood` 0..1: how far the cobra's hood is spread (it flares when eating). */
function cobraHead(colour: string, outline: string, hoodColour: string, spectacle: boolean) {
  return (ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, W: number, hood: number) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    const hw = W * (0.75 + 0.5 * hood), hl = W * (0.6 + 0.15 * hood);
    ctx.fillStyle = outline; ctx.beginPath(); ctx.ellipse(-W * 0.25, 0, hl + 1, hw + 1, 0, 0, 7); ctx.fill();
    const hg = ctx.createRadialGradient(-W * 0.2, 0, 2, -W * 0.25, 0, hw);
    hg.addColorStop(0, shade(hoodColour, 0.15)); hg.addColorStop(1, shade(hoodColour, -0.35));
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(-W * 0.25, 0, hl, hw, 0, 0, 7); ctx.fill();
    const k = hw / (W * 1.2);
    if (spectacle) {
      ctx.strokeStyle = '#f5f0e1'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(-W * 0.35, -W * 0.38 * k, W * 0.2, W * 0.24 * k, 0, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-W * 0.35, W * 0.38 * k, W * 0.2, W * 0.24 * k, 0, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-W * 0.35, -W * 0.14 * k); ctx.quadraticCurveTo(-W * 0.6, 0, -W * 0.35, W * 0.14 * k); ctx.stroke();
      ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(-W * 0.35, -W * 0.38 * k, W * 0.09, 0, 7); ctx.arc(-W * 0.35, W * 0.38 * k, W * 0.09, 0, 7); ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(245,240,200,0.55)'; ctx.lineWidth = 2;
      for (const kk of [-0.6, -0.2]) { ctx.beginPath(); ctx.moveTo(W * kk, -hw * 0.83); ctx.lineTo(W * (kk - 0.25), 0); ctx.lineTo(W * kk, hw * 0.83); ctx.stroke(); }
    }
    ctx.save(); ctx.translate(W * 0.55, 0); tongue(ctx, W * 0.55); ctx.restore();
    headShape(ctx, W * 1.05, W * 0.92, 0.32, colour, outline);
    eyes(ctx, W * 0.3, W * 0.26, W * 0.11, 'round', '#f59e0b');
    ctx.restore();
  };
}
function plainHead(colour: string, outline: string, eye: 'round' | 'slit' | 'keyhole', eyeColour: string, len: number, wid: number, snout: number, tongueLen: number, extra?: (ctx: CanvasRenderingContext2D, W: number) => void) {
  return (ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, W: number) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.save(); ctx.translate(W * len * 0.6, 0); tongue(ctx, W * tongueLen); ctx.restore();
    headShape(ctx, W * len, W * wid, snout, colour, outline);
    if (extra) extra(ctx, W);
    eyes(ctx, W * len * 0.3, W * wid * 0.3, W * 0.11, eye, eyeColour);
    ctx.restore();
  };
}

export const STYLES: Record<string, Style> = {
  cobra: {
    width: 20, outline: '#120c07', base: (t) => mix('#8a5a2b', '#3b2412', t * 0.9), belly: '#c69c6d', scaleAlpha: 0.22,
    pattern: bands(26, '#2a1709', 0.35, 0.18), head: cobraHead('#7a4c22', '#120c07', '#6f4320', true),
  },
  king: {
    width: 21, outline: '#0a0c06', base: (t) => mix('#3f4a24', '#161a0c', t), belly: '#c9c18a', scaleAlpha: 0.2,
    pattern: bands(16, '#e7e2b0', 0.55, 0.12, 0.35), head: cobraHead('#4a5528', '#0a0c06', '#3a4420', false),
  },
  viper: {
    width: 22, outline: '#1c1206', base: (t) => mix('#b0814a', '#8a6236', t), belly: '#e3cfa6', scaleAlpha: 0.15, pattern: chainSpots,
    head: plainHead('#a87842', '#1c1206', 'slit', '#fbbf24', 1.15, 1.05, 0.42, 0.45, (ctx, W) => {
      ctx.fillStyle = '#5b3a17'; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.moveTo(-W * 0.4, 0); ctx.lineTo(W * 0.25, -W * 0.3); ctx.lineTo(W * 0.25, W * 0.3); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    }),
  },
  rat: {
    width: 18, outline: '#1a1407', base: (t) => mix('#b8913b', '#6b5320', t), belly: '#f1e3a8', scaleAlpha: 0.18, pattern: ratSnakeMesh,
    head: plainHead('#a8833a', '#1a1407', 'round', '#3f3f46', 1.05, 0.8, 0.3, 0.55, (ctx, W) => {
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(W * 0.1, -W * 0.38); ctx.lineTo(W * 0.1, W * 0.38); ctx.stroke();
    }),
  },
  vine: {
    width: 13, outline: '#052e16', base: (t) => mix('#4ade80', '#16a34a', t), belly: '#bef264', scaleAlpha: 0.12, pattern: vineStripe,
    head: plainHead('#22c55e', '#052e16', 'keyhole', '#fde68a', 1.6, 0.85, 0.12, 0.5),
  },
};

/** Body width: full along the body, a slim neck, and a tail that tapers over its last 3 cells. */
const widthAt = (W: number) => (q: Pt) => W * q.w;
/** Width factor for segment i of n (0 = head). */
export function segWidth(i: number, n: number) {
  const fromTail = n - 1 - i;
  const tail = fromTail >= 3 ? 1 : 0.18 + 0.82 * Math.pow(fromTail / 3, 0.9);
  return Math.min(tail, i === 0 ? 0.9 : 1);
}

function drawBody(ctx: CanvasRenderingContext2D, path: Pt[], st: Style, shielded: boolean) {
  const wAt = widthAt(st.width);
  ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#000';
  for (let i = path.length - 1; i >= 0; i--) { const q = path[i]; ctx.beginPath(); ctx.arc(q.x + 2.5, q.y + 3.5, wAt(q) / 2, 0, 7); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = shielded ? '#a855f7' : st.outline;
  for (let i = path.length - 1; i >= 0; i--) { const q = path[i]; ctx.beginPath(); ctx.arc(q.x, q.y, wAt(q) / 2 + (shielded ? 2.4 : 1.4), 0, 7); ctx.fill(); }
  for (let i = path.length - 1; i >= 0; i--) {
    const q = path[i], r = wAt(q) / 2;
    const nx = -Math.sin(q.ang), ny = Math.cos(q.ang);
    const g = ctx.createLinearGradient(q.x - nx * r, q.y - ny * r, q.x + nx * r, q.y + ny * r);
    const c = st.base(q.t);
    g.addColorStop(0, shade(c, -0.35)); g.addColorStop(0.35, shade(c, 0.12)); g.addColorStop(0.55, c); g.addColorStop(0.85, st.belly); g.addColorStop(1, shade(c, -0.4));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.fill();
  }
  st.pattern?.(ctx, path, wAt);
  ctx.save(); ctx.globalAlpha = 0.16; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round';
  for (let i = 2; i < path.length - 4; i++) {
    const a = path[i], b = path[i + 1], r = wAt(a) / 2;
    const nx = -Math.sin(a.ang), ny = Math.cos(a.ang);
    ctx.lineWidth = Math.max(0.6, r * 0.22);
    ctx.beginPath(); ctx.moveTo(a.x - nx * r * 0.35, a.y - ny * r * 0.35); ctx.lineTo(b.x - nx * r * 0.35, b.y - ny * r * 0.35); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- one frame

/**
 * Draw a frame. `f` (0..1) = how far we are between the last tick and the
 * next, so the snake slides smoothly. `hood` (0..1) flares the hood.
 */
export function drawFrame(ctx: CanvasRenderingContext2D, s: State, boardImg: HTMLCanvasElement, f: number, skin: string, now: number, hood: number, ls?: LevelScene) {
  const N = s.N, S = N * C;
  ctx.drawImage(boardImg, 0, 0, S, S);
  const cx = (c: number) => (c % N) * C + C / 2, cy = (c: number) => Math.floor(c / N) * C + C / 2;

  // food
  if (s.food >= 0 && s.status !== 'won') {
    const blink = s.foodTtl > 0 && s.foodTtl < 10 && Math.floor(now / 150) % 2 === 0;
    if (!blink) {
      const bob = Math.sin(now / 200) * 1.2;
      ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(cx(s.food), cy(s.food), C * 0.55 + Math.sin(now / 250) * 1.5, 0, 7); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(cx(s.food), cy(s.food) + bob); ctx.scale(0.85, 0.85);
      if (ls) { ctx.font = `${C * 0.8}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ls.scene.food.emoji, 0, 1); }
      else FOODS[s.cfg.level % FOODS.length](ctx, 0, 0);
      ctx.restore();
    }
  }
  // power-up
  if (s.power) {
    const p = s.power, x = cx(p.cell), y = cy(p.cell);
    if (!(p.ttl < 10 && Math.floor(now / 150) % 2 === 0)) {
      ctx.save(); ctx.fillStyle = 'rgba(176,38,255,0.35)'; ctx.beginPath(); ctx.arc(x, y, C * 0.48 + Math.sin(now / 180) * 1.5, 0, 7); ctx.fill();
      ctx.font = `${C * 0.62}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(POWER_ICON[p.type], x, y + 1); ctx.restore();
    }
  }

  // snake: slide each segment from where it was to where it is
  const st = STYLES[skin] || STYLES.cobra;
  const cur = s.snake, prev = s.prevSnake, n = cur.length;
  const pts = cur.map((c, i) => {
    const p = prev[Math.min(i, prev.length - 1)];
    let x = cx(c), y = cy(c);
    const px = cx(p), py = cy(p);
    if (Math.abs(px - x) <= C * 1.01 && Math.abs(py - y) <= C * 1.01 && s.status !== 'lost') { x = px + (x - px) * f; y = py + (y - py) * f; }
    return { x, y, t: n > 1 ? i / (n - 1) : 0, w: segWidth(i, n) };
  });
  // split where the snake wraps around an edge
  const runs: typeof pts[] = [[pts[0]]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (Math.abs(a.x - b.x) > C * 1.5 || Math.abs(a.y - b.y) > C * 1.5) runs.push([]);
    runs[runs.length - 1].push(b);
  }
  for (let k = runs.length - 1; k >= 0; k--) if (runs[k].length) drawBody(ctx, smooth(runs[k]), st, s.shield);
  const h = pts[0], nb = runs[0][Math.min(1, runs[0].length - 1)];
  let ang = Math.atan2(h.y - nb.y, h.x - nb.x);
  if (runs[0].length < 2) ang = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][s.dir];
  st.head(ctx, h.x, h.y, ang, st.width, hood);

  // mongooses
  for (const m of s.mongooses) {
    const c = mongooseCell(m), nx = m.lane[Math.max(0, Math.min(m.lane.length - 1, m.i + m.dir))];
    const dx = Math.sign(cx(nx) - cx(c)) || 1, dy = Math.sign(cy(nx) - cy(c));
    if (!ls || ls.scene.danger.id === 'mongoose') mongoose(ctx, cx(c), cy(c), dx, dy, now);
    else {
      ctx.save(); ctx.globalAlpha = 0.3 + Math.sin(now / 160) * 0.08; ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(cx(c), cy(c), C * 0.62, 0, 7); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(cx(c), cy(c) + Math.sin(now / 90) * 0.8); if (dx < 0) ctx.scale(-1, 1);
      ctx.font = `${C * 0.9}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ls.scene.danger.emoji, 0, 1); ctx.restore();
    }
  }
  // weather (light touch so the board stays readable)
  if (ls && (ls.weather === 'rain' || ls.weather === 'snow')) {
    ctx.save();
    if (ls.weather === 'rain') { ctx.strokeStyle = 'rgba(200,220,255,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 40; i++) { const x = ((i * 97 + now * 0.05) % S), y = ((i * 53 + now * 0.4) % S); ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 8); } ctx.stroke(); }
    else { ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 40; i++) { const x = (i * 97 + Math.sin(now / 900 + i) * 8 + S) % S, y = (i * 53 + now * 0.03) % S; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, 7); ctx.fill(); } }
    ctx.restore();
  }
  if (ls?.weather === 'fog') { ctx.fillStyle = 'rgba(230,235,240,0.12)'; ctx.fillRect(0, 0, S, S); }
}

/** A still picture of a snake (for the snake picker). */
export function drawSkinPreview(ctx: CanvasRenderingContext2D, skin: string, w: number, h: number) {
  const st = STYLES[skin] || STYLES.cobra;
  ctx.clearRect(0, 0, w, h);
  const pts: { x: number; y: number; t: number; w: number }[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) pts.push({ x: w - 26 - i * ((w - 40) / (n - 1)), y: h / 2 + Math.sin(i * 1.1) * (h * 0.22), t: i / (n - 1), w: segWidth(i, n) });
  drawBody(ctx, smooth(pts), st, false);
  st.head(ctx, pts[0].x, pts[0].y, Math.atan2(pts[0].y - pts[1].y, pts[0].x - pts[1].x), st.width, 0.3);
}
