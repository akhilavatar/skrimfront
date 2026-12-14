import { describe, expect, it } from "vitest";
import { fillOf, pickActive } from "../feedPlayback";

const VH = 900;

describe("which feed post plays", () => {
  it("a photo taller than the screen counts as in view when it fills the screen (the 'TAP TO PLAY' bug)", () => {
    // 1400px-tall image card, scrolled so it covers the whole 900px screen
    expect(fillOf({ top: -200, bottom: 1200, height: 1400 }, VH)).toBe(1);
    // Old rule: 900/1400 = 64% max visible ... half-scrolled it was well under 60%
    expect(fillOf({ top: 300, bottom: 1700, height: 1400 }, VH)).toBeCloseTo(600 / 900);
  });

  it("only ONE of two fully-visible short posts plays — the higher one (the 'both songs at once' bug)", () => {
    const a = { key: "text1", fill: fillOf({ top: 100, bottom: 360, height: 260 }, VH), top: 100 };
    const b = { key: "text2", fill: fillOf({ top: 390, bottom: 650, height: 260 }, VH), top: 390 };
    expect(a.fill).toBe(1);
    expect(b.fill).toBe(1);
    expect(pickActive([b, a])).toBe("text1");
  });

  it("the post that fills more of the screen wins, and nothing plays when nothing is mostly visible", () => {
    expect(pickActive([{ key: "half", fill: 0.55, top: 0 }, { key: "full", fill: 0.95, top: 400 }])).toBe("full");
    expect(pickActive([{ key: "peek", fill: 0.3, top: 0 }])).toBeNull();
  });
});
