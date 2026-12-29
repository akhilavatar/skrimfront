import { describe, expect, it } from 'vitest';
import { DESK_AT, moodWash, phoneBox, roomFor, ROOMS } from './scene2d';

describe('UPI Scam Buster round 5: a room and a phone held in a hand', () => {
  it('has one room for every world, and worlds past the end keep the last room', () => {
    expect(ROOMS.length).toBe(10);
    for (let w = 1; w <= 10; w++) expect(roomFor(w)).toBe(ROOMS[w - 1]);
    expect(roomFor(0)).toBe(ROOMS[0]);
    expect(roomFor(99)).toBe(ROOMS[9]);
    for (const r of ROOMS) expect(r.props.length).toBe(3);
  });

  it('keeps the phone inside the screen, tall like a phone, on small and big screens', () => {
    for (const [w, h] of [[320, 480], [360, 560], [414, 700], [800, 900], [1280, 620]]) {
      const b = phoneBox(w, h);
      expect(b.px).toBeGreaterThanOrEqual(0);
      expect(b.py).toBeGreaterThanOrEqual(0);
      expect(b.px + b.pw).toBeLessThanOrEqual(w);
      expect(b.py + b.ph).toBeLessThanOrEqual(h);
      expect(b.ph / b.pw).toBeGreaterThanOrEqual(1.7);
      expect(b.pw).toBeLessThanOrEqual(360);
    }
    expect(DESK_AT).toBeGreaterThan(0.5);
  });

  it('washes the room green for right, red for wrong and nothing when calm', () => {
    expect(moodWash('calm')).toMatch(/,0\)$/);
    expect(moodWash('right')).toContain('74,222,128');
    expect(moodWash('wrong')).toContain('248,113,113');
  });
});
