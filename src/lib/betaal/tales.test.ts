import { describe, expect, it } from 'vitest';
import { agreesWithKing, talesIn, talesOpen, TALES } from './tales';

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

  it('opens 3 tales at first, then one more each night you play', () => {
    expect(talesOpen(0)).toBe(3);
    expect(talesOpen(1)).toBe(3);
    expect(talesOpen(2)).toBe(4);
    expect(talesOpen(10)).toBe(12);
    expect(talesOpen(500)).toBe(25);
  });

  it('has every tale in Hindi, Telugu, Tamil and Kannada with the same shape', () => {
    for (const l of ['hi', 'te', 'ta', 'kn']) {
      const xs = talesIn(l);
      expect(xs).toHaveLength(25);
      xs.forEach((t, i) => { expect(t.title === TALES[i].title).toBe(false); expect(t.answer).toBe(TALES[i].answer); expect(t.choices.length).toBe(TALES[i].choices.length); });
    }
    expect(talesIn('en')[0].title).toBe(TALES[0].title);
  });

  it('agrees with the king', () => {
    expect(agreesWithKing(TALES[1], 1)).toBe(true);
    expect(agreesWithKing(TALES[23], TALES[23].choices.length - 1)).toBe(true);
  });
});
