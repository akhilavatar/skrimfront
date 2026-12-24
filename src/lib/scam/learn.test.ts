import { describe, expect, it } from 'vitest';
import { HELPLINE, LEARN, learnForWorld } from './learn';
import { answerPoints, SPEED_WINDOW } from './sim';

describe('UPI Scam Buster what-to-do cards', () => {
  it('every world has its own card, plus the golden rules and the "already happened" card', () => {
    for (let w = 1; w <= 10; w++) expect(learnForWorld(w)).toBeTruthy();
    expect(LEARN.find((c) => c.id === 'golden')).toBeTruthy();
    const happened = LEARN.find((c) => c.id === 'happened')!;
    expect(happened.lines.join(' ')).toContain(HELPLINE);
  });

  it('every card is short enough to read on a phone', () => {
    for (const c of LEARN) {
      expect(c.lines.length).toBeLessThanOrEqual(4);
      for (const l of c.lines) expect(l.length).toBeLessThan(220);
    }
  });

  it('in Parents mode the speed bonus lasts twice as long', () => {
    expect(answerPoints(true, 6)).toBe(100);
    expect(answerPoints(true, 6, SPEED_WINDOW * 2)).toBe(125);
  });
});
