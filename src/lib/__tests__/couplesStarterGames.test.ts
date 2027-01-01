import { describe, it, expect } from "vitest";
import { pickQuestions, countMatches, cleanPicks, KNOWME_QUESTIONS } from "../couplesGames/knowme";
import { isRightGuess, drawerFor, cleanStroke, splitStroke, roundPoint, DRAWGUESS_WORDS } from "../couplesGames/drawguess";

describe("Couples round 3 — How Well Do You Know Me?", () => {
  it("picks the same five different questions from the same seed", () => {
    const a = pickQuestions(12345);
    expect(a).toHaveLength(5);
    expect(new Set(a).size).toBe(5);
    expect(pickQuestions(12345)).toEqual(a);
    expect(a.every((i) => i >= 0 && i < KNOWME_QUESTIONS.length)).toBe(true);
  });
  it("counts matching guesses and checks picks from the other phone", () => {
    expect(countMatches([0, 1, 2, 3, 0], [0, 1, 0, 3, 1])).toBe(3);
    expect(cleanPicks([0, 1, 2, 3, 0], 5)).toEqual([0, 1, 2, 3, 0]);
    expect(cleanPicks([0, 1, 2, 4, 0], 5)).toBeNull();
    expect(cleanPicks([0, 1], 5)).toBeNull();
    expect(cleanPicks("nope", 5)).toBeNull();
  });
  it("has four different options for every question", () => {
    for (const q of KNOWME_QUESTIONS) expect(new Set(q.options).size).toBe(4);
  });
});

describe("Couples round 3 — Draw and Guess", () => {
  it("accepts a guess ignoring case, spaces and plurals", () => {
    expect(isRightGuess("Ice Cream", "ice cream")).toBe(true);
    expect(isRightGuess("icecream", "ice cream")).toBe(true);
    expect(isRightGuess("roses", "rose")).toBe(true);
    expect(isRightGuess("airplane", "aeroplane")).toBe(true);
    expect(isRightGuess("tulip", "rose")).toBe(false);
    expect(isRightGuess("  ", "rose")).toBe(false);
  });
  it("takes turns drawing, player 0 first", () => {
    expect([1, 2, 3, 4].map(drawerFor)).toEqual([0, 1, 0, 1]);
  });
  it("checks strokes from the other phone and splits long ones", () => {
    expect(cleanStroke({ c: "#ffffff", w: 4, p: [[0.1, 0.2], [0.3, 0.4]] })).toEqual({ c: "#ffffff", w: 4, p: [[0.1, 0.2], [0.3, 0.4]] });
    expect(cleanStroke({ c: "red", w: 4, p: [[0.1, 0.2]] })).toBeNull();
    expect(cleanStroke({ c: "#ffffff", w: 4, p: [[2, 0.2]] })).toBeNull();
    const long = { c: "#ffffff", w: 4, p: Array.from({ length: 600 }, (_, i) => roundPoint(i / 600, 0.5)) };
    const parts = splitStroke(long);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((s) => s.p.length <= 250)).toBe(true);
    expect(JSON.stringify(parts[0]).length).toBeLessThan(8192);
  });
  it("has no repeated words", () => {
    expect(new Set(DRAWGUESS_WORDS).size).toBe(DRAWGUESS_WORDS.length);
  });
});
