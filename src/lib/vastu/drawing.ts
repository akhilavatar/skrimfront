/**
 * Home Vastu check, round 4: detailed mode. Pure helpers for the home drawn
 * to scale (feet, x to the right, y down). The drawing is kept on this phone
 * only (localStorage); the server reads it and forgets it.
 */
import type { HomeDrawing } from '../jyotishApi';

export const EMPTY_DRAWING: HomeDrawing = { width: 40, height: 30, topBearing: 0, boxes: [] };
const KEY = 'skrim_jyotish_vastu_drawing_v1';
const MAX_BOXES = 60;

export type Point = { x: number; y: number };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

/** A box from two corners, kept inside the outline and rounded to a tenth of a foot. Null when too small. */
export function boxFrom(d: HomeDrawing, a: Point, b: Point, room: string): HomeDrawing['boxes'][number] | null {
  const x1 = clamp(Math.min(a.x, b.x), 0, d.width);
  const x2 = clamp(Math.max(a.x, b.x), 0, d.width);
  const y1 = clamp(Math.min(a.y, b.y), 0, d.height);
  const y2 = clamp(Math.max(a.y, b.y), 0, d.height);
  if (x2 - x1 < 1 || y2 - y1 < 1) return null;
  return { room, x: round1(x1), y: round1(y1), w: round1(x2 - x1), h: round1(y2 - y1) };
}

export function addBox(d: HomeDrawing, box: HomeDrawing['boxes'][number] | null): HomeDrawing {
  if (!box || d.boxes.length >= MAX_BOXES) return d;
  return { ...d, boxes: [...d.boxes, box] };
}

export function removeBox(d: HomeDrawing, index: number): HomeDrawing {
  return { ...d, boxes: d.boxes.filter((_, i) => i !== index) };
}

/** The main door sits on the outline: move a tapped point to the nearest edge. */
export function doorOnEdge(d: HomeDrawing, p: Point): Point {
  const x = clamp(p.x, 0, d.width);
  const y = clamp(p.y, 0, d.height);
  const gaps: Array<[number, Point]> = [
    [y, { x, y: 0 }],
    [d.height - y, { x, y: d.height }],
    [x, { x: 0, y }],
    [d.width - x, { x: d.width, y }],
  ];
  gaps.sort((p1, p2) => p1[0] - p2[0]);
  const q = gaps[0][1];
  return { x: round1(q.x), y: round1(q.y) };
}

/** A new outer size: boxes and the door are clipped to it. */
export function resize(d: HomeDrawing, width: number, height: number): HomeDrawing {
  const w = clamp(width || 1, 1, 5000);
  const h = clamp(height || 1, 1, 5000);
  const next: HomeDrawing = { ...d, width: w, height: h, boxes: [] };
  for (const b of d.boxes) {
    const nb = boxFrom(next, { x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }, b.room);
    if (nb) next.boxes.push(nb);
  }
  if (d.door) next.door = doorOnEdge(next, d.door);
  return next;
}

/** Where the compass north points on the plan, as an angle clockwise from the plan's top. */
export const northOnPlan = (topBearing: number) => (((-topBearing % 360) + 360) % 360);

export function loadSavedDrawing(): HomeDrawing | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as HomeDrawing;
    return v && Array.isArray(v.boxes) && v.width > 0 && v.height > 0 ? v : null;
  } catch {
    return null;
  }
}

export function saveDrawing(d: HomeDrawing | null): void {
  try {
    if (d) localStorage.setItem(KEY, JSON.stringify(d));
    else localStorage.removeItem(KEY);
  } catch { /* private mode: nothing kept */ }
}
