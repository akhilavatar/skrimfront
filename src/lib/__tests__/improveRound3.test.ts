// Improvements round 3 (Pulse, Vibes, Discover, Orbit, Worlds, calendar, Veil, games): the small helpers behind the ideas.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  removeItem: (k: string) => { mem.delete(k); },
  clear: () => mem.clear(),
};

vi.mock("../privacyApi", () => ({ getHiddenWords: async () => [] }));

import { discoverHomeCachePlan } from "../discoverApi";
import { engagementOf, fillWithFresh } from "../discoverFill";
import { saveFeedSnapshot, readFeedSnapshot, clearFeedSnapshot } from "../feedSnapshot";
import { matchedHiddenWord, postMatchText } from "../hiddenWordsLocal";
import { shortAgo } from "../../components/TimeAgo";

beforeEach(() => mem.clear());

describe("Discover home cache", () => {
  it("uses the saved copy while fresh, refreshes in the background when stale, loads when old", () => {
    expect(discoverHomeCachePlan(null)).toBe("load");
    expect(discoverHomeCachePlan(10_000)).toBe("fresh");
    expect(discoverHomeCachePlan(2 * 60_000)).toBe("stale");
    expect(discoverHomeCachePlan(24 * 60 * 60_000)).toBe("load");
  });
});

describe("Trending is never empty", () => {
  const v = (id: string, likes: number, createdAt: number) => ({ id, reactions: { like: likes }, comments: 0, createdAt });
  it("keeps real trending Vibes when there are enough", () => {
    const ranked = [v("a", 3, 1), v("b", 2, 2), v("c", 1, 3)];
    const r = fillWithFresh(ranked, [v("d", 0, 9)]);
    expect(r.items.map(x => x.id)).toEqual(["a", "b", "c"]);
    expect(r.allFresh).toBe(false);
  });
  it("tops up with the newest Vibes marked Fresh", () => {
    const r = fillWithFresh([v("a", 1, 1), v("z", 0, 1)], [v("a", 1, 1), v("old", 0, 5), v("new", 0, 9)]);
    expect(r.items.map(x => x.id)).toEqual(["a", "new", "old"]);
    expect(r.items[1]._fresh).toBe(true);
    expect(r.allFresh).toBe(false);
  });
  it("says Fresh today when nothing has reactions yet", () => {
    const r = fillWithFresh([], [v("x", 0, 1), v("y", 0, 2)]);
    expect(r.items.map(x => x.id)).toEqual(["y", "x"]);
    expect(r.allFresh).toBe(true);
  });
  it("counts reactions and comments", () => {
    expect(engagementOf({ reactions: { like: 2, fire: 1 }, comments: 4 })).toBe(7);
    expect(engagementOf(null)).toBe(0);
  });
});

describe("Pulse saved first page", () => {
  it("keeps 15 server posts and leaves out device drafts", () => {
    const items = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}` }));
    items.unshift({ id: "draft", isLocalOnly: true } as any);
    expect(saveFeedSnapshot("k", items, 1000)).toBe(true);
    const back = readFeedSnapshot("k", 2000)!;
    expect(back).toHaveLength(15);
    expect(back[0].id).toBe("p0");
  });
  it("drops a copy older than a day", () => {
    saveFeedSnapshot("k", [{ id: "a" }], 0);
    expect(readFeedSnapshot("k", 25 * 60 * 60 * 1000)).toBeNull();
  });
  it("refuses a copy that is too big, and can be cleared", () => {
    const big = [{ id: "a", text: "x".repeat(300_000) }];
    expect(saveFeedSnapshot("k", big, 0)).toBe(false);
    saveFeedSnapshot("k", [{ id: "a" }], 0);
    clearFeedSnapshot("k");
    expect(readFeedSnapshot("k", 0)).toBeNull();
  });
});

describe("Hidden words on posts already on screen", () => {
  it("matches caption, text and a reshared post, ignoring case", () => {
    expect(postMatchText({ caption: "Hello", originalPost: { text: "World" } })).toContain("world");
    expect(matchedHiddenWord({ caption: "Big CRICKET match" }, ["cricket"])).toBe("cricket");
    expect(matchedHiddenWord({ originalPost: { content: "#spoilers ahead" } }, ["#spoilers"])).toBe("#spoilers");
    expect(matchedHiddenWord({ caption: "nothing here" }, ["cricket"])).toBeNull();
    expect(matchedHiddenWord({ caption: "cricket" }, [])).toBeNull();
  });
});

describe("Short times", () => {
  const now = new Date(2026, 11, 17, 12, 0).getTime();
  it("shows now, minutes, hours and days, then a date", () => {
    expect(shortAgo(now - 20_000, now)).toBe("now");
    expect(shortAgo(now - 5 * 60_000, now)).toBe("5m");
    expect(shortAgo(now - 2 * 3600_000, now)).toBe("2h");
    expect(shortAgo(now - 3 * 86400_000, now)).toBe("3d");
    expect(shortAgo(now - 10 * 86400_000, now)).toMatch(/7 Dec/);
    expect(shortAgo(undefined, now)).toBe("");
  });
});
