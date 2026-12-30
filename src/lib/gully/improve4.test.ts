import { describe, expect, it } from 'vitest';
import { bestShotIndex, shotCam, shotLength, stumpShake, wagonEnd, BASE_LOOK } from './cam';
import { getOver } from './levels';
import { arrivalOf, hitTime, resolve, type Outcome } from './sim';
import type { View } from './view';

const lane = { half: 3.5, end: 26, sideH: 3.2 };
const view = (more: Partial<View>): View => ({ t: 1, ball: null, bowler: 1, swing: 0, loading: false, glass: null, stumpsDown: false, catcher: null, ...more });
const hit = (how: Outcome['how'], t: number, more: Partial<NonNullable<View['hit']>> = {}) => ({ how, runs: how === 'six' ? 6 : how === 'four' ? 4 : 1, out: how === 'bowled' || how === 'caught', t, dur: 1.3, ...more });
const inside = (x: number) => Math.abs(x) <= lane.half;

describe('Gully Cricket improvements, round 4', () => {
  it('the camera stays behind you while you face the ball', () => {
    const c = shotCam(view({ ball: { x: 0, y: 8, h: 1 } }), lane);
    expect(c.key).toBe('base');
    expect(c.pos.y).toBeLessThan(0);
  });
  it('after a shot along the ground it turns to follow the ball, inside the lane', () => {
    const c = shotCam(view({ ball: { x: 2.5, y: 15, h: 0.06 }, hit: hit('ground', 0.8) }), lane);
    expect(c.key).toBe('follow');
    expect(c.look.x).toBeGreaterThan(BASE_LOOK.x);
    expect(inside(c.pos.x)).toBe(true);
  });
  it('a six gets the high, wide camera from the other side of the lane', () => {
    const c = shotCam(view({ ball: { x: 1.5, y: 18, h: 6 }, hit: hit('six', 1, { angle: 12 }) }), lane);
    expect(c.key).toBe('six');
    expect(c.pos.h).toBeGreaterThan(lane.sideH);
    expect(c.pos.x).toBeLessThan(0);
    expect(inside(c.pos.x)).toBe(true);
  });
  it('a broken window gets a close-up, and being bowled a short shake that fades', () => {
    const w = shotCam(view({ ball: { x: 3, y: 10, h: 1.5 }, glass: { side: 1, y: 10, h: 1.6 }, hit: hit('window', 1) }), lane);
    expect(w.key).toBe('window');
    expect(Math.hypot(w.pos.x - w.look.x, w.pos.y - w.look.y)).toBeLessThan(5);
    const b0 = hit('bowled', 1.3 * 0.6 + 0.02), b1 = hit('bowled', 1.3 * 0.6 + 0.7);
    expect(stumpShake(b0)).toBeGreaterThan(0);
    expect(stumpShake(b1)).toBe(0);
    expect(shotCam(view({ ball: { x: 0, y: -0.7, h: 0.3 }, hit: b0 }), lane).key).toBe('bowled');
  });
  it('the replay is seen from the side', () => {
    expect(shotCam(view({ cam: 'replay' }), lane).key).toBe('replay');
    expect(shotCam(view({ cam: 'replay' }), lane).pos.x).toBeGreaterThan(0);
    expect(shotCam(view({ cam: 'replay' }), lane).look.y).toBeLessThan(shotCam(view({ cam: 'replay' }), lane).pos.y);
  });
  it('the replay picks the best shot: a six over a four, never an out', () => {
    const o = (how: Outcome['how'], runs: number, q = 0.5, out = false) => ({ how, runs, q, out } as Outcome);
    expect(bestShotIndex([o('four', 4), o('six', 6), o('caught', 0, 1, true)])).toBe(1);
    expect(bestShotIndex([o('miss', 0), o('bowled', 0, 0, true)])).toBe(-1);
    expect(bestShotIndex([o('ground', 1, 0.2), o('side', 1, 0.9)])).toBe(1);
  });
  it('every shot of real overs lands on the wagon wheel', () => {
    for (const n of [1, 15, 120, 999, 1500, 4321, 9000]) {
      const over = getOver(n);
      over.deliveries.forEach((d) => {
        for (const err of [-0.06, 0, 0.05]) for (const loft of [false, true]) {
          const out = resolve(over, d, { at: arrivalOf(d) + err, loft });
          const e = wagonEnd(out, over.lane.end);
          expect(e.x).toBeGreaterThanOrEqual(-12); expect(e.x).toBeLessThanOrEqual(172);
          expect(e.y).toBeGreaterThanOrEqual(0); expect(e.y).toBeLessThanOrEqual(112);
          expect(shotLength(out)).toBeGreaterThanOrEqual(0);
          expect(hitTime(out)).toBeGreaterThan(0);
        }
      });
    }
  });
});
