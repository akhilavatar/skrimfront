import { describe, expect, it } from 'vitest';
import { callsPuzzle, cctvPuzzle, clock, minutes, searchSpots } from './puzzles';
import { FIRST_CASE } from './first';

describe('India Unbound clue puzzles', () => {
  it('reads and writes clock times', () => {
    expect(minutes('4:10 AM')).toBe(250);
    expect(minutes('12:05 AM')).toBe(5);
    expect(minutes('1:30 PM')).toBe(810);
    expect(clock(250)).toBe('4:10 AM');
    expect(clock(810)).toBe('1:30 PM');
  });

  it('the CCTV footage has exactly one frame with the person, at the right time', () => {
    const c = FIRST_CASE.clues.find((x) => x.id === 'c_cctv')!;
    for (let seed = 1; seed < 40; seed++) {
      const p = cctvPuzzle(c, seed);
      expect(p.frames.length).toBe(12);
      const match = p.frames.map((f, i) => (f.people.some((q) => q.top === 'blue' && q.carry === 'box') ? i : -1)).filter((i) => i >= 0);
      expect(match).toEqual([p.answer]);
      expect(p.frames[p.answer].time).toBe('4:10 AM');
    }
  });

  it('phone records have one call at the right time to the right number', () => {
    const c = { id: 'x', kind: 'calls', text: '', place: 'p', stage: 2 as const, call: { time: '11:42 PM', last: '407' } };
    for (let seed = 1; seed < 40; seed++) {
      const p = callsPuzzle(c, seed);
      const ok = p.rows.map((r, i) => (r.time === '11:42 PM' && r.number.endsWith('407') ? i : -1)).filter((i) => i >= 0);
      expect(ok).toEqual([p.answer]);
    }
  });

  it('a scene has every clue to find plus empty spots, none on top of each other', () => {
    const clues = FIRST_CASE.clues.filter((c) => c.place === 'p_shop');
    const sp = searchSpots('shop', clues, 1, 'p_shop');
    expect(sp.filter((x) => x.clue).length).toBe(clues.length);
    expect(sp.filter((x) => !x.clue).length).toBeGreaterThanOrEqual(1);
    const keys = sp.map((x) => `${Math.floor(x.x / 25)},${Math.floor(x.y / 28)}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
