import { describe, expect, it } from 'vitest';
import { BREATH_TIME, fishPose, resolveShot, shakeAmount, shakeAt, STEADY_HOLD, stepBreath, type LevelDef } from './sim';

const still: LevelDef = { id: 1, arena: 1, seed: 7, fish: [{ radius: 0.5, start: 0, length: 0.3, motion: { kind: 'steady', speed: 0 } }], flight: 0.4, wind: { x: 0, y: 0 }, ripple: 0, arrows: 3, time: 60, kind: 'normal' };

describe('Swayamvar Teer bow feel', () => {
  it('the arms stay steady at first and shake once the bow is held too long', () => {
    expect(shakeAmount(0, false)).toBeLessThan(0.01);
    expect(shakeAmount(STEADY_HOLD, false)).toBeLessThan(0.01);
    expect(shakeAmount(STEADY_HOLD + 2, false)).toBeGreaterThan(0.05);
    expect(shakeAmount(60, false)).toBe(0.12);
  });

  it('holding the breath calms the shake to a quarter', () => {
    expect(shakeAmount(STEADY_HOLD + 2, true)).toBeLessThan(shakeAmount(STEADY_HOLD + 2, false) / 3);
  });

  it('the sway is the same for the same level and moment, so replays match', () => {
    expect(shakeAt(7, 3.2, 0.1)).toEqual(shakeAt(7, 3.2, 0.1));
    const s = shakeAt(7, 3.2, 0.1);
    expect(Math.hypot(s.x, s.y)).toBeLessThanOrEqual(0.1 * Math.SQRT2 + 1e-9);
  });

  it('a big shake can spoil a perfect aim', () => {
    const eye = fishPose(still.fish[0], 1).eye;
    expect(resolveShot(still, { aim: eye, at: 0.6 }).hit).toBe('eye');
    expect(resolveShot(still, { aim: eye, at: 0.6, shake: { x: 0.12, y: 0.12 } }).hit).not.toBe('eye');
  });

  it('breath runs out while held and comes back while not', () => {
    let b = BREATH_TIME;
    for (let i = 0; i < 30; i++) b = stepBreath(b, true, 0.1);
    expect(b).toBe(0);
    for (let i = 0; i < 20; i++) b = stepBreath(b, false, 0.1);
    expect(b).toBe(Math.min(BREATH_TIME, b));
    expect(b).toBeGreaterThan(0.9);
    for (let i = 0; i < 40; i++) b = stepBreath(b, false, 0.1);
    expect(b).toBe(BREATH_TIME);
  });
});
