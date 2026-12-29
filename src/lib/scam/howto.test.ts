import { describe, expect, it } from 'vitest';
import { newThings, tutorialSteps } from './howto';
import { pattern, render } from './content';
import { markWord } from './draw';
import { safetyCheck } from './safety';

describe('UPI Scam Buster round 2: learning to play', () => {
  it('the practice round has a scam, a safe and a check-first message, each the right answer', () => {
    const steps = tutorialSteps();
    expect(steps.map((s) => s.answer)).toEqual(['scam', 'safe', 'check']);
    for (const s of steps) {
      expect(pattern(s.item.pid).verdict).toBe(s.answer);
      const v = render(s.item);
      expect(safetyCheck(v.body).ok).toBe(true);
    }
  });
  it('new-thing cards show once, in order', () => {
    expect(newThings({ check: true, thread: false }, ['sms', 'qr'], new Set())).toEqual(['check', 'qr']);
    expect(newThings({ check: true, thread: false }, ['sms', 'qr'], new Set(['check']))).toEqual(['qr']);
    expect(newThings({ check: false, thread: true }, ['call'], new Set(['call']))).toEqual(['boss']);
    expect(newThings({ check: false, thread: false }, ['sms'], new Set())).toEqual([]);
  });
  it('the clue words glow on the message', () => {
    expect(markWord('today.', ['rush'])).toBe(true);
    expect(markWord('TODAY', ['rush'])).toBe(true);
    expect(markWord('kyc-verify-fast.test', ['link'])).toBe(true);
    expect(markWord('OTP', ['otp'])).toBe(true);
    expect(markWord('₹450', ['fee'])).toBe(true);
    expect(markWord('hello', ['rush', 'link', 'otp'])).toBe(false);
    expect(markWord('today', [])).toBe(false);
    expect(markWord('आज', ['rush'])).toBe(true);
  });
});
