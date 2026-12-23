import { describe, it, expect } from "vitest";
import { creatorLevelFor, CREATOR_LEVELS } from "../creatorLevel";
import { searchSettings } from "../settings/settingsIndex";

describe("Creator round 1 — everyone is a creator", () => {
  it("starts every account at Spark", () => {
    const p = creatorLevelFor(0);
    expect(p.level.id).toBe("spark");
    expect(p.next?.id).toBe("rising");
    expect(p.pointsToNext).toBe(500);
    expect(p.percent).toBe(0);
  });
  it("moves up by real Pulse Score", () => {
    expect(creatorLevelFor(499).level.id).toBe("spark");
    expect(creatorLevelFor(500).level.id).toBe("rising");
    expect(creatorLevelFor(3500).level.id).toBe("flame_creator");
    expect(creatorLevelFor(3500).percent).toBe(50);
    expect(creatorLevelFor(25000).level.id).toBe("legend");
    expect(creatorLevelFor(25000).next).toBeNull();
    expect(creatorLevelFor(-5).level.id).toBe("spark");
    expect(creatorLevelFor(Number.NaN).level.id).toBe("spark");
  });
  it("has levels in rising order", () => {
    for (let i = 1; i < CREATOR_LEVELS.length; i++) {
      expect(CREATOR_LEVELS[i].minScore).toBeGreaterThan(CREATOR_LEVELS[i - 1].minScore);
    }
  });
  it("finds Creator Tools in settings search", () => {
    expect(searchSettings("creator")[0].id).toBe("creator");
    expect(searchSettings("payout")[0].id).toBe("creator");
  });
});
