import { describe, it, expect } from 'vitest';
import { roomShape, seatSpots } from './voiceRoomMath';

describe('3D round W2 — voice room seats', () => {
  it('maps the six room types onto three shapes', () => {
    expect(roomShape('campfire')).toBe('campfire');
    expect(roomShape('lounge')).toBe('campfire');
    expect(roomShape('debate')).toBe('roundtable');
    expect(roomShape('studio')).toBe('stage');
    expect(roomShape(undefined)).toBe('campfire');
  });
  it('seats everyone at the same distance round a fire', () => {
    const s = seatSpots(5, 2, 'campfire', true);
    expect(s).toHaveLength(5);
    for (const [x, z] of s) expect(Math.hypot(x, z)).toBeCloseTo(2);
  });
  it('puts stage speakers in one row', () => {
    const s = seatSpots(3, 2, 'stage', true);
    expect(new Set(s.map(([, z]) => z)).size).toBe(1);
  });
  it('handles an empty room', () => {
    expect(seatSpots(0, 2, 'campfire', true)).toEqual([]);
  });
});
