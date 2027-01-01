/**
 * Palm line drawings (palmistry round P3, Jan 2027).
 *
 * Each choice in the line quiz is a small drawing. The same drawing is placed
 * over the user's own photo (memory only) using three points the hand finder
 * gave: the wrist and the index and little-finger knuckles. Without a photo it
 * is drawn on a plain palm outline.
 *
 * Drawings use a "palm frame": index knuckle (0, 0), little-finger knuckle
 * (1, 0), wrist (0.45, 1). Smaller x is the thumb side.
 */
import React from 'react';

type Pt = [number, number];
export interface PalmShape {
  /** SVG path in palm-frame units, or circles for mounts. */
  paths?: Array<{ d: Pt[][]; dash?: boolean; width?: number; dots?: boolean }>;
  circles?: Array<{ c: Pt; r: number }>;
}

// Quadratic curves written as [start, control, end] triples.
const q = (a: Pt, c: Pt, b: Pt): Pt[] => [a, c, b];
const seg = (a: Pt, b: Pt): Pt[] => [a, b];

const LIFE_START: Pt = [-0.04, 0.34];
export const DRAWINGS: Record<string, Record<string, PalmShape>> = {
  life: {
    long_deep: { paths: [{ d: [q(LIFE_START, [0.38, 0.55], [0.34, 1.0])], width: 3 }] },
    short: { paths: [{ d: [q(LIFE_START, [0.3, 0.45], [0.26, 0.68])], width: 2.2 }] },
    faint: { paths: [{ d: [q(LIFE_START, [0.38, 0.55], [0.34, 1.0])], dash: true, width: 1.4 }] },
    broken: { paths: [{ d: [q(LIFE_START, [0.26, 0.4], [0.28, 0.62]), q([0.31, 0.7], [0.36, 0.86], [0.34, 1.0])], width: 2.2 }] },
    chained: { paths: [{ d: [q(LIFE_START, [0.38, 0.55], [0.34, 1.0])], dots: true, width: 2.2 }] },
    double: { paths: [{ d: [q(LIFE_START, [0.38, 0.55], [0.34, 1.0]), q([-0.08, 0.4], [0.3, 0.6], [0.27, 0.98])], width: 2 }] },
  },
  head: {
    straight: { paths: [{ d: [seg([-0.04, 0.34], [0.98, 0.4])], width: 2.2 }] },
    curved: { paths: [{ d: [q([-0.04, 0.34], [0.55, 0.36], [0.92, 0.56])], width: 2.2 }] },
    sloping: { paths: [{ d: [q([-0.04, 0.34], [0.4, 0.42], [0.72, 0.8])], width: 2.2 }] },
    short: { paths: [{ d: [seg([-0.04, 0.34], [0.5, 0.38])], width: 2.2 }] },
    forked: { paths: [{ d: [q([-0.04, 0.34], [0.5, 0.36], [0.78, 0.44]), seg([0.78, 0.44], [1.0, 0.4]), seg([0.78, 0.44], [0.95, 0.6])], width: 2.2 }] },
  },
  heart: {
    curved_up: { paths: [{ d: [q([1.06, 0.2], [0.45, 0.26], [0.12, 0.02])], width: 2.2 }] },
    straight: { paths: [{ d: [seg([1.06, 0.2], [0.12, 0.22])], width: 2.2 }] },
    short: { paths: [{ d: [seg([1.06, 0.2], [0.56, 0.23])], width: 2.2 }] },
    long_to_index: { paths: [{ d: [q([1.06, 0.2], [0.4, 0.24], [-0.06, 0.1])], width: 2.2 }] },
    broken: { paths: [{ d: [seg([1.06, 0.2], [0.62, 0.22]), seg([0.52, 0.22], [0.14, 0.2])], width: 2.2 }] },
  },
  fate: {
    none: {},
    strong: { paths: [{ d: [seg([0.44, 0.98], [0.34, 0.04])], width: 2.4 }] },
    from_life: { paths: [{ d: [q([0.22, 0.78], [0.34, 0.45], [0.34, 0.04])], width: 2.2 }] },
    from_moon: { paths: [{ d: [q([0.86, 0.86], [0.4, 0.55], [0.34, 0.04])], width: 2.2 }] },
    broken: { paths: [{ d: [seg([0.44, 0.98], [0.4, 0.55]), seg([0.38, 0.45], [0.34, 0.04])], width: 2.2 }] },
  },
  sun: {
    none: {},
    present: { paths: [{ d: [seg([0.68, 0.48], [0.67, 0.06])], width: 2 }] },
    strong: { paths: [{ d: [seg([0.7, 0.85], [0.67, 0.04])], width: 2.6 }] },
  },
  marriage: {
    none: {},
    clear: { paths: [{ d: [seg([1.08, 0.1], [0.92, 0.11])], width: 2.2 }] },
    several: { paths: [{ d: [seg([1.08, 0.06], [0.93, 0.07]), seg([1.08, 0.1], [0.9, 0.11]), seg([1.08, 0.14], [0.94, 0.15])], width: 1.8 }] },
  },
  mounts: {
    jupiter: { circles: [{ c: [0.0, 0.1], r: 0.1 }] },
    saturn: { circles: [{ c: [0.33, 0.08], r: 0.09 }] },
    apollo: { circles: [{ c: [0.66, 0.08], r: 0.09 }] },
    mercury: { circles: [{ c: [0.96, 0.1], r: 0.09 }] },
    venus: { circles: [{ c: [0.08, 0.72], r: 0.16 }] },
    moon: { circles: [{ c: [0.88, 0.76], r: 0.15 }] },
    mars: { circles: [{ c: [0.98, 0.44], r: 0.1 }] },
  },
};

/** Where a palm-frame point lands: on the photo (0–1 across and down) or on the plain outline. */
export type FrameMap = (p: Pt) => Pt;

/** Palm frame to photo, from the wrist (0) and index (5) and little-finger (17) knuckles. */
export function photoMap(points: Array<{ x: number; y: number }>): FrameMap {
  const I = points[5];
  const P = points[17];
  const W = points[0];
  const ex = [P.x - I.x, P.y - I.y];
  const ey = [W.x - I.x - 0.45 * ex[0], W.y - I.y - 0.45 * ex[1]];
  return ([fx, fy]) => [I.x + fx * ex[0] + fy * ey[0], I.y + fx * ex[1] + fy * ey[1]];
}

/** Palm frame to the plain outline drawing (viewBox 0 0 100 130). */
export const outlineMap: FrameMap = ([fx, fy]) => [25 + fx * 50, 38 + fy * 78];

const toD = (parts: Pt[][], map: FrameMap) =>
  parts
    .map((p) => {
      const m = p.map(map);
      return m.length === 3 ? `M${m[0][0]},${m[0][1]} Q${m[1][0]},${m[1][1]} ${m[2][0]},${m[2][1]}` : `M${m[0][0]},${m[0][1]} L${m[1][0]},${m[1][1]}`;
    })
    .join(' ');

/** The drawing for one choice, as SVG elements (use inside an <svg>). */
export function PalmShapeSvg({ shape, map, color = 'rgb(244,114,182)', scale = 1 }: { shape: PalmShape; map: FrameMap; color?: string; scale?: number }) {
  return (
    <>
      {shape.paths?.map((p, i) => (
        <path key={i} d={toD(p.d, map)} fill="none" stroke={color} strokeLinecap="round" vectorEffect="non-scaling-stroke"
          strokeWidth={(p.width ?? 2) * scale} strokeDasharray={p.dash ? `${3 * scale} ${3 * scale}` : p.dots ? `${1 * scale} ${2.5 * scale}` : undefined} />
      ))}
      {shape.circles?.map((c, i) => {
        const [cx, cy] = map(c.c);
        const [ex] = map([c.c[0] + c.r, c.c[1]]);
        return <circle key={`c${i}`} cx={cx} cy={cy} r={Math.abs(ex - cx)} fill={color} fillOpacity={0.25} stroke={color} vectorEffect="non-scaling-stroke" strokeWidth={1.2 * scale} />;
      })}
    </>
  );
}

/** A plain palm outline with one choice drawn on it: the picture on each quiz button. */
export function PalmThumb({ field, value, className = 'w-14 h-[72px]' }: { field: string; value: string; className?: string }) {
  const shape = DRAWINGS[field]?.[value] ?? {};
  return (
    <svg viewBox="0 0 100 130" className={className} aria-hidden>
      <path d="M22 126 C14 104 12 90 14 70 L12 40 C12 32 22 32 23 40 L25 35 L26 12 C26 4 36 4 36 12 L37 34 L38 6 C38 -1 49 -1 49 6 L50 34 L52 10 C52 3 62 3 62 10 L62 36 L64 18 C64 11 73 11 73 18 L72 46 L70 90 C68 106 64 116 60 126 Z"
        fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
      <PalmShapeSvg shape={shape} map={outlineMap} />
      {!shape.paths && !shape.circles && <text x="50" y="80" textAnchor="middle" fontSize="12" fill="rgba(255,255,255,0.45)">—</text>}
    </svg>
  );
}
