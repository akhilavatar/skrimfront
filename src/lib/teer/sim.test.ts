import { describe, expect, it } from 'vitest';
import { angleAt, eyeSpeed, fishPose, perfectAim, resolveShot, scoreFor, starsFor, type LevelDef } from './sim';
import { getLevel, HAND_MADE, levelsAvailable } from './levels';

const still: LevelDef = { id: 1, arena: 1, seed: 1, fish: [{ radius: 0.5, start: 0, length: 0.3, motion: { kind: 'steady', speed: 0 } }], flight: 0.4, wind: { x: 0, y: 0 }, ripple: 0, arrows: 3, time: 60, kind: 'normal' };

describe('Swayamvar Teer shot rules', () => {
  it('an arrow on the eye of a still fish scores the eye', () => {
    const eye = fishPose(still.fish[0], 1).eye;
    const r = resolveShot(still, { aim: eye, at: 0.6 });
    expect(r.hit).toBe('eye');
    expect(r.points).toBe(100);
  });

  it('the head, the body and a miss score less', () => {
    const p = fishPose(still.fish[0], 1);
    const nearHead = { x: p.head.x + 0.06, y: p.head.y + 0.03 };
    expect(['head', 'eye']).toContain(resolveShot(still, { aim: nearHead, at: 0.6 }).hit);
    const mid = { x: (p.head.x + p.tail.x) / 2, y: (p.head.y + p.tail.y) / 2 };
    expect(resolveShot(still, { aim: { x: mid.x - 0.05, y: mid.y }, at: 0.6 }).hit).toBe('fish');
    expect(resolveShot(still, { aim: { x: -0.5, y: -0.5 }, at: 0.6 }).hit).toBe('miss');
  });

  it('a turning fish must be led: aiming where it is now misses, perfect aim hits the eye', () => {
    const lvl = HAND_MADE[3];
    const now = fishPose(lvl.fish[0], 2).eye;
    expect(resolveShot(lvl, { aim: now, at: 2 }).hit).not.toBe('eye');
    expect(resolveShot(lvl, { aim: perfectAim(lvl, 2), at: 2 }).hit).toBe('eye');
  });

  it('the wind pushes the arrow, and perfect aim allows for it', () => {
    const windy = { ...still, wind: { x: 0.2, y: 0 } };
    const eye = fishPose(windy.fish[0], 1).eye;
    expect(resolveShot(windy, { aim: eye, at: 0.6 }).hit).not.toBe('eye');
    expect(resolveShot(windy, { aim: perfectAim(windy, 0.6), at: 0.6 }).hit).toBe('eye');
  });

  it('every motion moves the fish the way it says', () => {
    const f = (kind: any, extra: any = {}) => ({ radius: 0.5, start: 0, length: 0.3, motion: { kind, speed: 1, ...extra } });
    expect(angleAt(f('steady'), 2)).toBeGreaterThan(1.9);
    // reverse: out for 2 s, back by 4 s
    expect(Math.abs(angleAt(f('reverse', { period: 2 }), 4))).toBeLessThan(0.01);
    // stopgo: still for half of each 2 s cycle
    expect(angleAt(f('stopgo', { period: 2, amp: 0.5 }), 1.5)).toBe(angleAt(f('stopgo', { period: 2, amp: 0.5 }), 1.9));
    expect(fishPose(f('bob', { period: 2, amp: 0.1 }), 0.5).radius).toBeGreaterThan(0.55);
  });

  it('stars and score follow the best arrow', () => {
    const eye = resolveShot(still, { aim: fishPose(still.fish[0], 1).eye, at: 0.6 });
    const miss = resolveShot(still, { aim: { x: -0.9, y: 0 }, at: 0.6 });
    expect(starsFor([miss, miss])).toBe(0);
    expect(starsFor([miss, eye])).toBe(3);
    expect(scoreFor(still, [eye], 60)).toBe(100 + 50 + 50);
    expect(scoreFor(still, [miss, miss, miss], 60)).toBe(0);
  });

  it('every hand-made level has slow moments when the eye can be hit', () => {
    expect(levelsAvailable()).toBeGreaterThan(HAND_MADE.length);
    for (let n = 1; n <= HAND_MADE.length; n++) {
      const lvl = getLevel(n);
      let slow = 0;
      for (let t = 0; t < lvl.time; t += 0.1) if (eyeSpeed(lvl, 0, t) < 0.9) slow++;
      expect(slow).toBeGreaterThan(20);
      expect(resolveShot(lvl, { aim: perfectAim(lvl, 3), at: 3 }).hit).toBe('eye');
    }
  });
});
