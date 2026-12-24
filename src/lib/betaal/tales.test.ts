import { describe, expect, it } from 'vitest';
import { agreesWithKing, talesOpen, TALES } from './tales';

describe('Vikram aur Betaal tales', () => {
  it('has 25 tales, each with scenes, pictures, a question and the king\'s answer', () => {
    expect(TALES).toHaveLength(25);
    expect(new Set(TALES.map((t) => t.id)).size).toBe(25);
    for (const t of TALES) {
      expect(t.scenes.length).toBeGreaterThanOrEqual(3);
      expect(t.cast.length).toBe(t.scenes.length);
      expect(t.choices.length).toBeGreaterThanOrEqual(3);
      expect(t.answer).toBeLessThan(t.choices.length);
      expect(t.king.length).toBeGreaterThan(20);
    }
    expect(TALES.filter((t) => t.answer === -1)).toHaveLength(1);
  });

  it('opens one tale after another', () => {
    expect(talesOpen({ done: {} })).toBe(1);
    expect(talesOpen({ done: { 1: 0, 2: 1 } })).toBe(3);
    expect(talesOpen({ done: { 1: 0, 2: 1 } }, 40)).toBe(2);
    expect(talesOpen({ done: { 1: 0, 2: 1 } }, 80)).toBe(3);
    expect(talesOpen({ done: Object.fromEntries(TALES.map((t) => [t.id, 0])) })).toBe(25);
    expect(agreesWithKing(TALES[1], 1)).toBe(true);
    expect(agreesWithKing(TALES[23], TALES[23].choices.length - 1)).toBe(true);
  });
});
