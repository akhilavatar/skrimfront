/**
 * Gully Cricket: where the 3D camera stands for each moment of a ball, and
 * which shot of an over to replay. Pure (no three.js), so it can be tested.
 *
 * Points are lane points: x across (+ to the off side), y along the lane
 * towards the bowler, h up. The batter stands at y = 0.
 */
import type { How, Outcome } from './sim';
import type { View } from './view';

export interface LanePt { x: number; y: number; h: number }
/** cuts are sharp changes of camera; follow and base blend into each other */
export type CamKey = 'base' | 'follow' | 'six' | 'window' | 'bowled' | 'replay';
export interface CamShot { key: CamKey; pos: LanePt; look: LanePt; fovAdd: number; shake: number }
export interface LaneSize { half: number; end: number; sideH: number }

export const BASE_POS: LanePt = { x: 0.8, y: -4.3, h: 2.5 };
export const BASE_LOOK: LanePt = { x: 0, y: 12, h: 0.9 };
const mix = (a: LanePt, b: LanePt, k: number): LanePt => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, h: a.h + (b.h - a.h) * k });
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** shots that leave the bat and go somewhere worth watching */
const GOES: How[] = ['ground', 'side', 'four', 'wallFull', 'overWall', 'window', 'oneTip', 'caught', 'short', 'blocked', 'washing', 'well', 'six', 'oneBounce', 'drain'];
export const isCut = (k: CamKey) => k === 'six' || k === 'window' || k === 'bowled' || k === 'replay';

/** How hard the picture shakes when the stumps go: a short, fading shake. */
export function stumpShake(h: NonNullable<View['hit']>): number {
  if (h.how !== 'bowled') return 0;
  const since = h.t - h.dur * 0.6;
  return since < 0 || since > 0.6 ? 0 : 0.05 * Math.exp(-since * 6);
}

export function shotCam(v: View, lane: LaneSize): CamShot {
  const h = v.hit, b = v.ball;
  const keep = (x: number) => clamp(x, -lane.half + 0.4, lane.half - 0.4);
  if (v.cam === 'replay') {
    // from the off-side wall, a little up the lane, looking back at you; after the hit it turns to the ball
    const pos: LanePt = { x: lane.half - 0.4, y: 2.2, h: 1.6 };
    const look: LanePt = { x: -0.6, y: 0.6, h: 1.0 };
    if (h && b && GOES.includes(h.how)) {
      const k = clamp(h.t / 0.4, 0, 1);
      const to: LanePt = { x: b.x, y: clamp(b.y, 0, lane.end + 6), h: clamp(b.h, 0.6, 8) };
      return { key: 'replay', pos: mix(pos, { x: pos.x, y: pos.y, h: 1.6 + clamp(b.h, 0, 6) * 0.3 }, k), look: mix(look, to, 0.75 * k), fovAdd: 4, shake: 0 };
    }
    return { key: 'replay', pos, look, fovAdd: 4, shake: 0 };
  }
  if (!h || !b) return { key: 'base', pos: BASE_POS, look: BASE_LOOK, fovAdd: 0, shake: 0 };
  if ((h.how === 'bowled' || h.how === 'stumped') && h.t > h.dur * 0.5) {
    // close on the crate from the off side, and the picture shakes when it goes
    return { key: 'bowled', pos: { x: 1.9, y: 0.7, h: 1.0 }, look: { x: 0, y: -0.7, h: 0.3 }, fovAdd: -6, shake: stumpShake(h) };
  }
  if (h.how === 'six' && h.t > 0.12) {
    // high and wide from the other side of the lane, watching it sail over the end house
    const s = (h.angle ?? b.x) >= 0 ? 1 : -1;
    // the ball high in the picture, the end house it clears below it
    const look = mix({ x: b.x, y: clamp(b.y, 2, lane.end + 14), h: clamp(b.h, 1, 14) }, { x: 0, y: lane.end, h: 2 }, 0.35);
    return { key: 'six', pos: { x: keep(-s * lane.half), y: 3, h: lane.sideH + 3.2 }, look, fovAdd: 8, shake: 0 };
  }
  if (h.how === 'window' && v.glass) {
    // up close on the broken glass (and the aunty who comes to see)
    const g = v.glass;
    return { key: 'window', pos: { x: keep(g.side * (lane.half - 2.4)), y: g.y - 2.8, h: g.h + 0.3 }, look: { x: g.side * lane.half, y: g.y, h: g.h }, fovAdd: -4, shake: 0 };
  }
  if (GOES.includes(h.how)) {
    // stay behind the batter and turn to follow the ball, rising a little
    const k = clamp(h.t / 0.5, 0, 1);
    const look = mix(BASE_LOOK, { x: b.x, y: clamp(b.y, 0, lane.end + 4), h: Math.max(0.9, Math.min(b.h, 8) * 0.7) }, 0.55 * k);
    const pos = mix(BASE_POS, { x: keep(0.8 + b.x * 0.2), y: -4.3 + clamp(b.y, 0, lane.end) * 0.08, h: 2.9 + Math.min(b.h, 4) * 0.3 }, 0.5 * k);
    return { key: 'follow', pos, look, fovAdd: 0, shake: 0 };
  }
  return { key: 'base', pos: BASE_POS, look: BASE_LOOK, fovAdd: 0, shake: 0 };
}

/** How far a shot went along its line, for the wagon wheel. */
export function shotLength(o: Outcome): number {
  if (o.how === 'miss' || o.how === 'bowled' || o.how === 'stumped') return 0;
  if (o.how === 'edge') return 3;
  if (o.how === 'six') return o.landAt;
  if (o.loft && (o.how === 'overWall' || o.how === 'well')) return o.carry;
  return o.stop;
}

/** The ball of the over worth a replay: the most runs (a six over a four), then the cleanest hit. -1 if no ball scored. */
export function bestShotIndex(results: Outcome[]): number {
  let best = -1;
  results.forEach((o, i) => {
    if (o.out || o.runs <= 0) return;
    const b = best >= 0 ? results[best] : null;
    if (!b || o.runs > b.runs || (o.runs === b.runs && o.q > b.q)) best = i;
  });
  return best;
}

/** The wagon wheel's colours: sixes gold, fours blue, runs white, nothing grey, outs red. */
export function wagonColour(o: Outcome): string {
  if (o.out) return '#f87171';
  if (o.runs >= 6) return '#fcd34d';
  if (o.runs >= 4) return '#7dd3fc';
  if (o.runs > 0) return '#f8fafc';
  return '#a8a29e';
}
/** The end of a ball's line on the wagon wheel (a 160 x 112 picture with you at 80, 104). */
export function wagonEnd(o: Outcome, laneEnd: number, lefty = false): { x: number; y: number } {
  const r = Math.min(1, shotLength(o) / Math.max(10, laneEnd + 4)) * 92;
  const a = (o.angle * Math.PI) / 180;
  return { x: 80 + (lefty ? -1 : 1) * Math.sin(a) * r, y: 104 - Math.cos(a) * r };
}
