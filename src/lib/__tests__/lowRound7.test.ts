// Low round 7 (Orbit and Discover): rate-limit replies read as a pause
// (DIS-B12), network failures read in plain words (ORB-B15/B28/B30), and
// the Orbit icebreaker count no longer lives on this phone (ORB-B13).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { friendlyError } from '../friendlyError';

describe('low round 7', () => {
  it('turns rate-limit text into a gentle pause', () => {
    expect(friendlyError(new Error('Too many requests. Try again later.'), 'x')).toBe('Lots of activity right now. Try again in a moment.');
    expect(friendlyError(new Error('rate_limited'), 'x')).toBe('Lots of activity right now. Try again in a moment.');
  });

  it('never shows the browser’s "Failed to fetch"', () => {
    expect(friendlyError(new TypeError('Failed to fetch'), 'x')).not.toMatch(/failed to fetch/i);
    expect(friendlyError(new Error('Your photo is too big.'), 'x')).toBe('Your photo is too big.');
  });

  it('keeps no icebreaker counter on the phone', () => {
    const src = readFileSync(resolve(__dirname, '../../hooks/useOrbit.ts'), 'utf8');
    expect(src).not.toContain('orbit_request_count');
    expect(src).toContain('limitKnown');
  });

  it('shows no sample Orbit events or rooms', () => {
    const src = readFileSync(resolve(__dirname, '../../screens/OrbitScreen.tsx'), 'utf8');
    expect(src).not.toMatch(/mockOrbitEvents|mockActivityRooms/);
  });
});
