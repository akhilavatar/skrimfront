import { describe, expect, it } from "vitest";
import { ALL_REACTION_IDS, SKRIM_REACTIONS, groupReactionCounts, reactionGroupOf, reactionInfo } from "../mock/mockData";
import { topReactions } from "../../components/PostReactions";

describe("reaction set v3", () => {
  it("has the 9 agreed reactions in order, one emoji each", () => {
    expect(SKRIM_REACTIONS.map(r => `${r.emoji} ${r.name}`)).toEqual(["⚡ PULSE", "🔥 BLAZE", "💗 LOVII", "😂 GIGGLES", "🤯 OMG", "😢 FEELS", "😤 MAD", "👏 CLAP", "🙅 NOPE"]);
    expect(ALL_REACTION_IDS).toEqual(["pulse", "blaze", "lovii", "giggles", "omg", "feels", "mad", "clap", "nope"]);
  });

  it("looks up reactions and ignores old names", () => {
    expect(reactionInfo("clap")).toMatchObject({ emoji: "👏", name: "CLAP" });
    expect(reactionInfo("nope")?.emoji).toBe("🙅");
    expect(reactionGroupOf("feels")).toBe("feels");
    for (const old of ["respect", "feels_worried", "mad_devil", "slay"]) expect(reactionInfo(old)).toBeNull();
  });

  it("summary shows the top reactions with their totals", () => {
    const counts = { feels: 4, blaze: 2, nope: 1, respect: 9 };
    expect(groupReactionCounts(counts)).toEqual({ feels: 4, blaze: 2, nope: 1 });
    expect(topReactions(counts)).toEqual([
      { group: "feels", emoji: "😢", count: 4 },
      { group: "blaze", emoji: "🔥", count: 2 },
      { group: "nope", emoji: "🙅", count: 1 },
    ]);
  });
});
