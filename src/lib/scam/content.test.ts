import { describe, expect, it } from 'vitest';
import { fillVars, PATTERNS, render } from './content';
import { safetyCheck } from './safety';
import { rng } from './rng';

describe('UPI Scam Buster practice messages', () => {
  it('every pattern has a unique id', () => {
    const ids = PATTERNS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every scam has at least one clue, and every check item says how to check', () => {
    for (const p of PATTERNS) {
      if (p.verdict === 'scam') expect(p.clues.length).toBeGreaterThan(0);
      if (p.verdict === 'check') expect(p.clues).toContain('verify');
      if (p.verdict === 'safe') expect(p.clues.length).toBe(0);
    }
  });

  it('no message, filled 200 ways, names a real company, shows a whole number or has a link that could work', () => {
    for (const p of PATTERNS) {
      for (let s = 1; s <= 200; s++) {
        const v = render({ pid: p.id, vars: fillVars(rng(s * 97 + p.id.length)) });
        for (const text of [v.from, v.body, v.why]) {
          const res = safetyCheck(text);
          if (!res.ok) throw new Error(`${p.id}: ${res.problems.join(', ')} in "${text}"`);
        }
        expect(v.body).not.toMatch(/\{\w+\}/);
      }
    }
  });

  it('the safety check catches real names, real addresses and whole numbers', () => {
    expect(safetyCheck('Pay on PhonePe now').ok).toBe(false);
    expect(safetyCheck('Visit sbi-kyc.com today').ok).toBe(false);
    expect(safetyCheck('Call 9876543210').ok).toBe(false);
    expect(safetyCheck('Visit sitara-bank-kyc.example or call +91 98XXX XX012 for ₹1,00,000').ok).toBe(true);
  });
});
