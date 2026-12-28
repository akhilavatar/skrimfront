import { describe, expect, it } from 'vitest';
import { buzzFor, hitPauseFor, shakeFor } from './feel';

describe('Vanara Veer improvements, round 2: game feel', () => {
  it('big hits hold the game still a moment; small things do not', () => {
    expect(hitPauseFor(['jump', 'land'])).toBe(0);
    expect(hitPauseFor(['hitCreature'])).toBeGreaterThan(0);
    expect(hitPauseFor(['hitCreature', 'combo3'])).toBeGreaterThan(hitPauseFor(['hitCreature']));
    expect(hitPauseFor(['bossCalm'])).toBeLessThanOrEqual(250);
  });
  it('the camera shakes harder for a boss stomp than for a calm', () => {
    expect(shakeFor(['bossStomp'])).toBeGreaterThan(shakeFor(['calm']));
    expect(shakeFor(['kaudi'])).toBe(0);
  });
  it('vibration picks the most important event, and nothing for running', () => {
    expect(buzzFor(['jump', 'land'])).toBe(null);
    expect(buzzFor(['hitCreature', 'calm'])).toEqual([15, 40, 15]);
  });
});
