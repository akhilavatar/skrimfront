// Improvements round 7 (Vibes and Discover): the small helpers behind the ideas.
import { beforeEach, describe, expect, it } from "vitest";

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  removeItem: (k: string) => { mem.delete(k); },
  clear: () => mem.clear(),
};

import {
  newestWithinDays, locationFromArea, vibesCachePlan, vibesRequestKey, NEON_SWATCHES, neonGradient, textOnColor,
  readTextVibeDraft, saveTextVibeDraft, clearTextVibeDraft, hashtagPath, mentionPath, serverVibeIdOf, vibeShareLink,
  isLongPress, LONG_PRESS_MS,
} from "../vibes/round7";
import { addRecentSearch, tabWithCount, emptyChipText, postsLabel, CREATOR_CHIPS } from "../discover/round7";

beforeEach(() => mem.clear());

const DAY = 24 * 60 * 60 * 1000;
const UUID = "123e4567-e89b-42d3-a456-426614174000";

describe("Vibes: empty tabs", () => {
  it("falls back to the newest Vibes of the last 7 days", () => {
    const now = Date.UTC(2026, 11, 17);
    const list = [
      { id: "old", createdAt: now - 8 * DAY },
      { id: "a", createdAt: now - 2 * DAY },
      { id: "b", createdAt: new Date(now - 1 * DAY).toISOString() },
    ];
    expect(newestWithinDays(list, now, 7).map((v) => v.id)).toEqual(["b", "a"]);
  });
  it("turns a detected area into a profile city", () => {
    expect(locationFromArea({ village: "Hanamkonda", district: "Warangal", state: "Telangana" })).toBe("Warangal, Telangana");
    expect(locationFromArea({ district: "Delhi", state: "Delhi" })).toBe("Delhi");
    expect(locationFromArea({ state: "Goa" })).toBe("Goa");
    expect(locationFromArea(null)).toBe("");
  });
});

describe("Vibes: loading once", () => {
  it("uses a copy under 30 seconds, shows one under a minute, loads after that", () => {
    expect(vibesCachePlan(null)).toBe("load");
    expect(vibesCachePlan(5_000)).toBe("fresh");
    expect(vibesCachePlan(45_000)).toBe("show");
    expect(vibesCachePlan(90_000)).toBe("load");
  });
  it("gives the same request the same key in any order", () => {
    const a = vibesRequestKey("u1", { sort: "trending", limit: 20, authorIds: ["b", "a"] });
    const b = vibesRequestKey("u1", { authorIds: ["a", "b"], limit: 20, sort: "trending", near: undefined });
    expect(a).toBe(b);
    expect(vibesRequestKey("u2", { limit: 20 })).not.toBe(vibesRequestKey("u1", { limit: 20 }));
  });
});

describe("Vibes: text Vibe colours and draft", () => {
  it("has six neon colours the server accepts", () => {
    expect(NEON_SWATCHES).toHaveLength(6);
    for (const c of NEON_SWATCHES) expect(c).toMatch(/^#[0-9A-F]{6}$/i);
  });
  it("shows a colour as a gradient with readable text", () => {
    expect(neonGradient("#00F0FF")).toContain("linear-gradient(135deg, #00F0FF");
    expect(neonGradient(null)).toBeUndefined();
    expect(textOnColor("#FFE600")).toBe("#0D0010");
    expect(textOnColor("#B026FF")).toBe("#FFFFFF");
    expect(textOnColor("not-a-colour")).toBe("#FFFFFF");
  });
  it("keeps an unposted text Vibe for 7 days, per account", () => {
    const now = Date.UTC(2026, 11, 17);
    saveTextVibeDraft("me", { text: "hello #goa", bgColor: "#39FF14" }, now);
    expect(readTextVibeDraft("me", now + DAY)).toMatchObject({ text: "hello #goa", bgColor: "#39FF14" });
    expect(readTextVibeDraft("someone-else", now)).toBeNull();
    expect(readTextVibeDraft("me", now + 8 * DAY)).toBeNull();
    saveTextVibeDraft("me", { text: "   ", bgColor: null }, now);
    expect(readTextVibeDraft("me", now)).toBeNull();
    saveTextVibeDraft("me", { text: "again", bgColor: null }, now);
    clearTextVibeDraft("me");
    expect(readTextVibeDraft("me", now)).toBeNull();
  });
});

describe("Vibes: menu, links and taps", () => {
  it("opens #tags and @names", () => {
    expect(hashtagPath("#goa,")).toBe("/hashtag/goa");
    expect(hashtagPath("#తెలుగు")).toBe(`/hashtag/${encodeURIComponent("తెలుగు")}`);
    expect(hashtagPath("")).toBeNull();
    expect(mentionPath("@asha.")).toBe("/profile/asha");
    expect(mentionPath("@a")).toBeNull();
  });
  it("only links Vibes that are on the server", () => {
    expect(serverVibeIdOf({ id: "local_1", serverVibeId: UUID })).toBe(UUID);
    expect(serverVibeIdOf({ id: "local_1" })).toBeNull();
    expect(vibeShareLink("https://skrim.app/", { id: UUID })).toBe(`https://skrim.app/vibes?id=${UUID}`);
    expect(vibeShareLink("https://skrim.app", { id: "local_1" })).toBeNull();
  });
  it("counts a long press only when the finger stays still", () => {
    expect(isLongPress(LONG_PRESS_MS, 3)).toBe(true);
    expect(isLongPress(LONG_PRESS_MS - 1, 0)).toBe(false);
    expect(isLongPress(900, 40)).toBe(false);
  });
});

describe("Discover helpers", () => {
  it("keeps up to 8 recent searches, newest first, no repeats", () => {
    let list: string[] = [];
    for (const q of ["a1", "b2", "c3", "d4", "e5", "f6", "g7", "h8", "i9"]) list = addRecentSearch(list, q);
    expect(list).toHaveLength(8);
    expect(list[0]).toBe("i9");
    expect(addRecentSearch(list, "D4")[0]).toBe("d4");
    expect(addRecentSearch(list, "D4").filter((x) => x === "d4")).toHaveLength(1);
    expect(addRecentSearch(list, "x")).toEqual(list);
  });
  it("puts counts on the search tabs", () => {
    expect(tabWithCount("people", 0)).toBe("people");
    expect(tabWithCount("people", 12)).toBe("people 12");
    expect(tabWithCount("vibes", 50)).toBe("vibes 50+");
    expect(tabWithCount("worlds", null)).toBe("worlds");
  });
  it("has the five Top Creators chips and a message for each empty one", () => {
    expect(CREATOR_CHIPS.map((c) => c.label)).toEqual(["Top", "Near me", "My language", "New this week", "Following"]);
    expect(emptyChipText("language", "Telugu").title).toBe("No Telugu creators yet");
    expect(emptyChipText("near").message).toContain("city");
  });
  it("says 1 post / 2 posts", () => {
    expect(postsLabel(1)).toBe("1 post");
    expect(postsLabel(2)).toBe("2 posts");
  });
});
