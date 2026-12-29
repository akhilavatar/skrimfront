/**
 * UPI Scam Buster — the picture for every phone (round 5), drawn on two flat
 * canvases, no 3D:
 * - the room (drawRoom): a wall, a window that is the key light, a desk or
 *   counter with wood grain painted in code, a few things in the room that
 *   change with the world (home, kirana counter, office, courier counter...).
 *   It is drawn small and stretched, which softens it like a camera focused on
 *   the phone (the depth of field look), and drawn again only when the size
 *   or world changes.
 * - the phone in a hand (drawHeldPhone): the window light shades the phone,
 *   its shadow falls on the desk with a dark contact line (the ambient
 *   occlusion look), the screen glows onto the hand (the bloom look), the
 *   fingers' edges are warm where light passes through skin (the subsurface
 *   look), and a glass glare sweeps over the screen (the reflection look).
 * Light mode (older phones) skips all of this and draws the plain phone.
 */
import { drawPhoneBody, drawScreen, fitCanvas, screenFor, type PhoneView } from './draw';
import type { World } from './theme';

export type Prop = 'plant' | 'lamp' | 'cup' | 'shelf' | 'jars' | 'scale' | 'calendar' | 'boxes' | 'diya' | 'fan';
export interface Room { wall: [string, string]; desk: [string, string]; window: 'left' | 'right'; light: string; props: Prop[] }

/** One room per world (the kind of place such messages reach you). */
export const ROOMS: Room[] = [
  { wall: ['#3b4a5c', '#273445'], desk: ['#8a5a3b', '#5e3a24'], window: 'left', light: '#ffe8b8', props: ['plant', 'cup', 'calendar'] },      // 1 text messages: home
  { wall: ['#2f4a46', '#1f3431'], desk: ['#7a5236', '#4f331f'], window: 'right', light: '#fff1cf', props: ['lamp', 'cup', 'shelf'] },      // 2 chats: bedroom desk
  { wall: ['#5a4632', '#3c2e20'], desk: ['#a87b4f', '#6d4b2d'], window: 'left', light: '#ffd79a', props: ['jars', 'scale', 'calendar'] },  // 3 payments: kirana counter
  { wall: ['#4a4a52', '#2f2f36'], desk: ['#9b8d7a', '#6b6153'], window: 'right', light: '#fff4dc', props: ['jars', 'boxes', 'plant'] },    // 4 QR codes: shop
  { wall: ['#5b3a2e', '#3a241c'], desk: ['#6b4a35', '#432c1e'], window: 'left', light: '#ffcf9e', props: ['fan', 'cup', 'shelf'] },       // 5 calls: living room
  { wall: ['#34465e', '#222f42'], desk: ['#8d8f96', '#5f6168'], window: 'right', light: '#e8f0ff', props: ['lamp', 'calendar', 'boxes'] }, // 6 KYC: office
  { wall: ['#4b4636', '#302c22'], desk: ['#9a7a4e', '#66502f'], window: 'left', light: '#fff0c4', props: ['lamp', 'cup', 'plant'] },      // 7 jobs: study table
  { wall: ['#5c2f48', '#3b1d2e'], desk: ['#8f5a3c', '#5c3824'], window: 'right', light: '#ffd0a8', props: ['diya', 'plant', 'cup'] },     // 8 prizes: festival home
  { wall: ['#3f3a36', '#272421'], desk: ['#7d6b55', '#504536'], window: 'left', light: '#f3e6cc', props: ['boxes', 'boxes', 'calendar'] }, // 9 parcels: courier counter
  { wall: ['#2b2d45', '#1b1c2e'], desk: ['#7b5338', '#4c3322'], window: 'right', light: '#ffe2b0', props: ['diya', 'lamp', 'shelf'] },    // 10 family: home at night
];
export const roomFor = (world: number): Room => ROOMS[Math.max(0, Math.min(ROOMS.length - 1, world - 1))];

/** Where the desk's top edge sits, as a share of the height (the phone is held just above it). */
export const DESK_AT = 0.72;

/** Small seeded numbers so the wood grain is the same every time. */
function rnd(seed: number) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

function drawProp(g: CanvasRenderingContext2D, p: Prop, x: number, base: number, k: number, light: string) {
  g.save();
  switch (p) {
    case 'plant': g.fillStyle = '#7c4a2c'; g.fillRect(x - 12 * k, base - 22 * k, 24 * k, 22 * k); g.fillStyle = '#2f6b3a';
      for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x + (i - 2) * 8 * k, base - 40 * k - (i % 2) * 10 * k, 7 * k, 20 * k, (i - 2) * 0.35, 0, Math.PI * 2); g.fill(); } break;
    case 'lamp': g.fillStyle = '#2b2b2b'; g.fillRect(x - 2 * k, base - 60 * k, 4 * k, 60 * k); g.fillRect(x - 14 * k, base - 4 * k, 28 * k, 4 * k);
      g.fillStyle = light; g.beginPath(); g.moveTo(x - 20 * k, base - 58 * k); g.lineTo(x + 20 * k, base - 58 * k); g.lineTo(x + 12 * k, base - 80 * k); g.lineTo(x - 12 * k, base - 80 * k); g.closePath(); g.fill();
      { const glow = g.createRadialGradient(x, base - 60 * k, 2, x, base - 60 * k, 90 * k); glow.addColorStop(0, 'rgba(255,220,150,0.45)'); glow.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = glow; g.fillRect(x - 90 * k, base - 150 * k, 180 * k, 180 * k); } break;
    case 'cup': g.fillStyle = 'rgba(230,230,230,0.85)'; g.fillRect(x - 9 * k, base - 22 * k, 18 * k, 22 * k); g.fillStyle = '#b5651d'; g.fillRect(x - 8 * k, base - 20 * k, 16 * k, 5 * k); break;
    case 'shelf': g.fillStyle = '#4a3324'; g.fillRect(x - 40 * k, base - 120 * k, 80 * k, 5 * k);
      ['#b45309', '#1d4ed8', '#be123c', '#15803d'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x - 36 * k + i * 16 * k, base - 150 * k, 12 * k, 30 * k); }); break;
    case 'jars': ['#d97706', '#65a30d', '#dc2626'].forEach((c, i) => { g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x - 30 * k + i * 22 * k, base - 34 * k, 18 * k, 34 * k); g.fillStyle = c; g.fillRect(x - 28 * k + i * 22 * k, base - 22 * k, 14 * k, 20 * k); }); break;
    case 'scale': g.fillStyle = '#9ca3af'; g.fillRect(x - 20 * k, base - 10 * k, 40 * k, 10 * k); g.fillStyle = '#111827'; g.fillRect(x - 12 * k, base - 22 * k, 24 * k, 12 * k); g.fillStyle = '#22c55e'; g.fillRect(x - 9 * k, base - 19 * k, 18 * k, 6 * k); break;
    case 'calendar': g.fillStyle = '#f5f5f4'; g.fillRect(x - 18 * k, base - 170 * k, 36 * k, 44 * k); g.fillStyle = '#dc2626'; g.fillRect(x - 18 * k, base - 170 * k, 36 * k, 10 * k); break;
    case 'boxes': g.fillStyle = '#b08455'; g.fillRect(x - 24 * k, base - 30 * k, 48 * k, 30 * k); g.fillStyle = '#c69c6d'; g.fillRect(x - 16 * k, base - 52 * k, 32 * k, 22 * k); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - 2 * k, base - 30 * k, 4 * k, 30 * k); break;
    case 'diya': g.fillStyle = '#b45309'; g.beginPath(); g.ellipse(x, base - 5 * k, 14 * k, 6 * k, 0, 0, Math.PI); g.fill();
      { const f = g.createRadialGradient(x, base - 14 * k, 1, x, base - 14 * k, 30 * k); f.addColorStop(0, 'rgba(255,200,80,0.95)'); f.addColorStop(0.25, 'rgba(255,160,40,0.5)'); f.addColorStop(1, 'rgba(255,160,40,0)'); g.fillStyle = f; g.fillRect(x - 30 * k, base - 44 * k, 60 * k, 60 * k); } break;
    case 'fan': g.strokeStyle = '#1f2937'; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 30 * k); g.stroke();
      g.fillStyle = '#374151'; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x + Math.cos(i * 2.1) * 34 * k, 34 * k + Math.sin(i * 2.1) * 6 * k, 32 * k, 6 * k, i * 2.1, 0, Math.PI * 2); g.fill(); } break;
  }
  g.restore();
}

/** Paints the room at full size into `g` (w x h). */
export function paintRoom(g: CanvasRenderingContext2D, w: number, h: number, world: number, extra?: Prop) {
  const room = roomFor(world);
  const deskY = h * DESK_AT;
  // the wall, lit from the window's side
  const wall = g.createLinearGradient(room.window === 'left' ? 0 : w, 0, room.window === 'left' ? w : 0, 0);
  wall.addColorStop(0, room.wall[0]); wall.addColorStop(1, room.wall[1]);
  g.fillStyle = wall; g.fillRect(0, 0, w, deskY);
  // the window (the key light) and its warm light on the wall
  const wx = room.window === 'left' ? w * 0.06 : w * 0.7, ww = w * 0.24;
  g.fillStyle = room.light; g.globalAlpha = 0.85; g.fillRect(wx, h * 0.12, ww, h * 0.34); g.globalAlpha = 1;
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(wx + ww / 2 - 2, h * 0.12, 4, h * 0.34); g.fillRect(wx, h * 0.29 - 2, ww, 4);
  const pool = g.createRadialGradient(wx + ww / 2, h * 0.3, 10, wx + ww / 2, h * 0.3, w * 0.7);
  pool.addColorStop(0, 'rgba(255,236,200,0.35)'); pool.addColorStop(1, 'rgba(255,236,200,0)');
  g.fillStyle = pool; g.fillRect(0, 0, w, h);
  // things in the room, standing on the desk or on the wall
  const k = Math.max(0.6, Math.min(1.4, w / 420));
  room.props.forEach((p, i) => drawProp(g, p, w * (room.window === 'left' ? [0.86, 0.14, 0.42][i] : [0.14, 0.86, 0.58][i]), deskY, k, room.light));
  // the desk item picked with shield points (round 9), at the front corner under the window
  if (extra) drawProp(g, extra, w * (room.window === 'left' ? 0.06 : 0.94), h * 0.93, k * 1.3, room.light);
  // the desk with wood grain painted in code
  const desk = g.createLinearGradient(0, deskY, 0, h);
  desk.addColorStop(0, room.desk[0]); desk.addColorStop(1, room.desk[1]);
  g.fillStyle = desk; g.fillRect(0, deskY, w, h - deskY);
  const r = rnd(world * 977 + 13);
  g.globalAlpha = 0.18;
  for (let i = 0; i < 26; i++) {
    const y = deskY + r() * (h - deskY), amp = 2 + r() * 4, ph = r() * 6;
    g.strokeStyle = r() < 0.5 ? '#000' : '#fff'; g.lineWidth = 0.8 + r() * 1.4; g.beginPath();
    for (let x = 0; x <= w; x += 12) g.lineTo(x, y + Math.sin(x / 40 + ph) * amp);
    g.stroke();
  }
  g.globalAlpha = 1;
  // the desk's front edge catches the light
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, deskY, w, 3);
  // light from the window across the desk
  const sun = g.createLinearGradient(room.window === 'left' ? 0 : w, deskY, room.window === 'left' ? w * 0.7 : w * 0.3, h);
  sun.addColorStop(0, 'rgba(255,240,210,0.22)'); sun.addColorStop(1, 'rgba(255,240,210,0)');
  g.fillStyle = sun; g.fillRect(0, deskY, w, h - deskY);
}

/**
 * Draws the room on its canvas: painted at a quarter of the size and stretched
 * back, which blurs it (the depth of field look) and costs very little.
 */
export function drawRoom(c: HTMLCanvasElement, world: number, extra?: Prop) {
  const fit = fitCanvas(c, true);
  if (!fit) return;
  const { w, h, g } = fit;
  const small = document.createElement('canvas');
  small.width = Math.max(1, Math.round(w / 4)); small.height = Math.max(1, Math.round(h / 4));
  const sg = small.getContext('2d');
  if (!sg) return;
  sg.scale(small.width / w, small.height / h);
  paintRoom(sg, w, h, world, extra);
  g.clearRect(0, 0, w, h);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(small, 0, 0, w, h);
}

/** The phone's box inside the canvas: as large as fits, leaving room for the hand under it. */
export function phoneBox(w: number, h: number) {
  const ph = Math.min(h - 40, 640), pw = Math.min(w * 0.74, 360, ph * 0.56);
  const ph2 = Math.min(ph, pw / 0.5);
  return { px: (w - pw) / 2, py: Math.max(8, (h - ph2) / 2 - h * 0.04), pw, ph: ph2 };
}

/** The colour the screen gives off (for the glow on the hand and desk). */
function screenGlow(v: PhoneView, theme: World): string {
  const s = screenFor(v);
  if (s === 'web' || s === 'track') return 'rgba(235,240,255,';
  if (s === 'chat') return 'rgba(120,220,200,';
  if (s === 'call' || s === 'video') return 'rgba(110,200,140,';
  return theme.accent.startsWith('#') ? `rgba(${parseInt(theme.accent.slice(1, 3), 16)},${parseInt(theme.accent.slice(3, 5), 16)},${parseInt(theme.accent.slice(5, 7), 16)},` : 'rgba(180,210,255,';
}

const SKIN = ['#c98b62', '#a86a45'];

/** A hand holding the phone from below (fingers behind, thumb in front), with warm see-through edges. */
function drawHand(g: CanvasRenderingContext2D, b: { px: number; py: number; pw: number; ph: number }, front: boolean) {
  const { px, py, pw, ph } = b;
  const bottom = py + ph;
  const skin = g.createLinearGradient(px, bottom - ph * 0.25, px, bottom + ph * 0.25);
  skin.addColorStop(0, SKIN[0]); skin.addColorStop(1, SKIN[1]);
  if (!front) {
    // palm and fingers behind the phone's lower half
    // a rounded palm under the phone and the wrist going down and to the right, shaded so it looks round
    const cx = px + pw * 0.58, cy = bottom + ph * 0.02;
    const palm = g.createRadialGradient(cx - pw * 0.12, cy - ph * 0.06, 4, cx, cy, pw * 0.6);
    palm.addColorStop(0, '#d89a70'); palm.addColorStop(0.7, SKIN[0]); palm.addColorStop(1, SKIN[1]);
    g.fillStyle = palm;
    g.beginPath();
    g.moveTo(px + pw * 0.1, bottom - ph * 0.02);
    g.quadraticCurveTo(px + pw * 0.2, bottom - ph * 0.14, px + pw * 0.6, bottom - ph * 0.12);
    g.quadraticCurveTo(px + pw * 1.02, bottom - ph * 0.1, px + pw * 1.04, bottom + ph * 0.06);
    g.lineTo(px + pw * 1.0, bottom + ph * 0.5);
    g.lineTo(px + pw * 0.38, bottom + ph * 0.5);
    g.quadraticCurveTo(px + pw * 0.3, bottom + ph * 0.12, px + pw * 0.1, bottom - ph * 0.02);
    g.closePath(); g.fill();
    g.fillStyle = skin;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(px + pw + pw * 0.04, bottom - ph * (0.12 + i * 0.09), pw * 0.09, ph * 0.035, -0.25, 0, Math.PI * 2); g.fill(); }
    // light passing through the thin skin of the finger edges (the subsurface look)
    g.strokeStyle = 'rgba(255,120,90,0.45)'; g.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(px + pw + pw * 0.04, bottom - ph * (0.12 + i * 0.09), pw * 0.09, ph * 0.035, -0.25, -0.6, 1.2); g.stroke(); }
  } else {
    // the thumb on the left edge, in front of the phone
    g.fillStyle = skin;
    g.beginPath(); g.ellipse(px - pw * 0.035, bottom - ph * 0.2, pw * 0.09, ph * 0.065, 0.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,120,90,0.5)'; g.lineWidth = 2.4;
    g.beginPath(); g.ellipse(px - pw * 0.035, bottom - ph * 0.2, pw * 0.09, ph * 0.065, 0.5, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(px - pw * 0.01, bottom - ph * 0.23, pw * 0.035, ph * 0.018, 0.5, 0, Math.PI * 2); g.fill();
  }
}

/**
 * The phone held in a hand over the desk: shadow and contact darkening on the
 * desk, the screen's glow on hand and desk, window light shading the phone's
 * body, the message's screen, and a glass glare at `glare` (0 to 1).
 */
export function drawHeldPhone(c: HTMLCanvasElement, v: PhoneView, theme: World, world: number, opts: { big?: boolean; glare?: number } = {}) {
  const fit = fitCanvas(c);
  if (!fit) return;
  const { w, h, g } = fit;
  g.clearRect(0, 0, w, h);
  const b = phoneBox(w, h);
  const { px, py, pw, ph } = b;
  const room = roomFor(world);
  const away = room.window === 'left' ? 1 : -1;
  // the shadow on the desk (away from the window), soft, and darker where it is close
  const sy = Math.max(h * DESK_AT, py + ph * 0.7);
  const sh = g.createRadialGradient(px + pw / 2 + away * pw * 0.18, sy + ph * 0.06, 4, px + pw / 2 + away * pw * 0.18, sy + ph * 0.06, pw * 0.9);
  sh.addColorStop(0, 'rgba(0,0,0,0.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh; g.beginPath(); g.ellipse(px + pw / 2 + away * pw * 0.18, sy + ph * 0.06, pw * 0.85, ph * 0.12, 0, 0, Math.PI * 2); g.fill();
  // the screen's light spills around the phone (the bloom look)
  const col = screenGlow(v, theme);
  const glow = g.createRadialGradient(px + pw / 2, py + ph / 2, Math.min(pw, ph) * 0.3, px + pw / 2, py + ph / 2, Math.max(pw, ph) * 0.75);
  glow.addColorStop(0, `${col}0.32)`); glow.addColorStop(1, `${col}0)`);
  g.fillStyle = glow; g.fillRect(0, 0, w, h);
  drawHand(g, b, false);
  // the screen's glow on the fingers behind
  const onHand = g.createLinearGradient(px + pw, 0, px + pw * 1.15, 0);
  onHand.addColorStop(0, `${col}0.35)`); onHand.addColorStop(1, `${col}0)`);
  g.fillStyle = onHand; g.fillRect(px + pw, py + ph * 0.5, pw * 0.2, ph * 0.5);
  // the phone, its screen, then window light across its body
  const box = drawPhoneBody(g, px, py, pw, ph, v.caseColor);
  drawScreen(g, box, v, theme, { big: opts.big });
  const kl = g.createLinearGradient(away > 0 ? px : px + pw, 0, away > 0 ? px + pw : px, 0);
  kl.addColorStop(0, 'rgba(255,244,220,0.10)'); kl.addColorStop(0.5, 'rgba(255,244,220,0)'); kl.addColorStop(1, 'rgba(0,0,0,0.12)');
  g.fillStyle = kl; g.beginPath(); g.roundRect?.(px, py, pw, ph, 30); g.fill();
  // a thin bright edge on the window side of the phone's frame
  g.strokeStyle = 'rgba(255,240,210,0.35)'; g.lineWidth = 2;
  g.beginPath(); const ex = away > 0 ? px + 2 : px + pw - 2; g.moveTo(ex, py + 30); g.lineTo(ex, py + ph - 30); g.stroke();
  // a glass glare across the screen (the reflection look)
  const gx = box.sx + box.sw * (opts.glare ?? 0.3);
  g.save(); g.beginPath(); g.roundRect?.(box.sx, box.sy, box.sw, box.sh, 22); g.clip();
  const band = g.createLinearGradient(gx - 60, box.sy, gx + 60, box.sy + box.sh * 0.6);
  band.addColorStop(0, 'rgba(255,255,255,0)'); band.addColorStop(0.5, 'rgba(255,255,255,0.10)'); band.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = band; g.fillRect(box.sx, box.sy, box.sw, box.sh);
  g.restore();
  drawHand(g, b, true);
}

/** The colour wash for a mood (laid over the picture with soft light; the colour grade look). */
export type Mood = 'calm' | 'right' | 'wrong';
export function moodWash(m: Mood): string {
  return m === 'right' ? 'rgba(74,222,128,0.35)' : m === 'wrong' ? 'rgba(248,113,113,0.45)' : 'rgba(0,0,0,0)';
}
