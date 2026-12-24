import { describe, expect, it } from 'vitest';
import { YAKSHA_QUESTIONS } from './yaksha';
import { getLevel } from './levels';
import { check } from './solver';

describe('the Yaksha’s questions', () => {
  it('every question has four different answers and a reason', () => {
    for (const q of YAKSHA_QUESTIONS) {
      expect(q.a.length).toBe(4);
      expect(new Set(q.a).size).toBe(4);
      expect(q.why.length > 10).toBe(true);
    }
  });
  it('the finale of part 4 is the riddle, and its battle still passes for when the text is hidden', () => {
    const l = getLevel(4000)!;
    expect(l.riddle?.id).toBe('yaksha');
    expect((l.riddle?.need ?? 99) <= YAKSHA_QUESTIONS.length).toBe(true);
    expect(check(l).ok).toBe(true);
  });
});
