import { describe, expect, it } from "vitest";
import { MOODS, moodInfo, normalizeMood } from "../moods";
import { MOODS as FEED_MOODS, SPARK_MOODS, getDefaultMood } from "../mock/skrimAlgorithm";

describe("one mood set for the whole app", () => {
  it("has the 6 agreed moods, shared by Pulse and Sparks", () => {
    expect(MOODS.map(m => `${m.emoji} ${m.label}`)).toEqual(["😂 Funny", "😌 Chill", "🚀 Inspire", "💭 Deep", "🔥 Hype", "🌀 Wild"]);
    expect(FEED_MOODS).toBe(MOODS);
    expect(SPARK_MOODS.map(m => m.id)).toEqual(MOODS.map(m => m.id));
  });

  it("translates older moods (same rules as the server)", () => {
    expect(normalizeMood("unhinged")).toBe("wild");
    expect(normalizeMood("trending")).toBeNull();
    expect(normalizeMood("🔥 Trending")).toBeNull();
    expect(normalizeMood("😊")).toBe("chill");
    expect(normalizeMood("😂 LOL")).toBe("funny");
    expect(normalizeMood("Hype")).toBe("hype");
    expect(moodInfo("deep")?.label).toBe("Deep");
    expect(moodInfo("")).toBeNull();
  });

  it("never picks a mood for the poster", () => {
    expect(getDefaultMood()).toBe("");
  });
});
