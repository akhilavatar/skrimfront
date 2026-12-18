// Improvements round 9 (Orbit and Worlds): the small helpers behind the ideas.
import { beforeEach, describe, expect, it } from "vitest";

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  removeItem: (k: string) => { mem.delete(k); },
  clear: () => mem.clear(),
};

import {
  eventQuickPicks, loadWorldDraft, saveWorldDraft, clearWorldDraft, isEmptyWorldDraft,
  getSavedWorldPosts, toggleSavedWorldPost, getRecentWorldSearches, addRecentWorldSearch,
  removeRecentWorldSearch, clearRecentWorldSearches, MAX_RECENT_WORLD_SEARCHES,
  ownerChecklist, isOwnerChecklistHidden, hideOwnerChecklist, whatsAppInviteUrl,
} from "../worldRound9";
import { fitWithin } from "../worldCover";

beforeEach(() => mem.clear());

const emptyDraft = { type: "text" as const, content: "", pollQ: "", pollOpts: ["", ""], eventTitle: "", eventDate: "", eventTime: "", eventLocation: "" };

describe("World events: quick time picks", () => {
  it("offers Tonight only before 8 PM", () => {
    const wedAfternoon = new Date(2026, 11, 16, 15, 0); // Wed 16 Dec 2026
    const ids = eventQuickPicks(wedAfternoon).map((p) => p.id);
    expect(ids).toEqual(["tonight", "tomorrow", "weekend"]);
    const wedLate = new Date(2026, 11, 16, 21, 0);
    expect(eventQuickPicks(wedLate).map((p) => p.id)).toEqual(["tomorrow", "weekend"]);
  });

  it("puts Tomorrow at 7 PM and the weekend on the coming Saturday at 11 AM", () => {
    const picks = eventQuickPicks(new Date(2026, 11, 16, 15, 0));
    expect(picks.find((p) => p.id === "tomorrow")).toMatchObject({ date: "2026-12-17", time: "19:00" });
    expect(picks.find((p) => p.id === "weekend")).toMatchObject({ date: "2026-12-19", time: "11:00" });
  });

  it("moves to next Saturday once this Saturday's 11 AM has passed", () => {
    const satNoon = new Date(2026, 11, 19, 12, 0);
    expect(eventQuickPicks(satNoon).find((p) => p.id === "weekend")!.date).toBe("2026-12-26");
    const satMorning = new Date(2026, 11, 19, 9, 0);
    expect(eventQuickPicks(satMorning).find((p) => p.id === "weekend")!.date).toBe("2026-12-19");
  });
});

describe("World post drafts", () => {
  it("keeps one draft per World and clears it", () => {
    saveWorldDraft("w1", { ...emptyDraft, content: "Hello" });
    expect(loadWorldDraft("w1")?.content).toBe("Hello");
    expect(loadWorldDraft("w2")).toBeNull();
    clearWorldDraft("w1");
    expect(loadWorldDraft("w1")).toBeNull();
  });

  it("knows when a draft is empty", () => {
    expect(isEmptyWorldDraft(emptyDraft)).toBe(true);
    expect(isEmptyWorldDraft({ ...emptyDraft, pollOpts: ["", "Yes"] })).toBe(false);
  });
});

describe("Saved World posts", () => {
  it("toggles a post in and out of this phone's saved list", () => {
    expect(toggleSavedWorldPost("w1", "p1")).toBe(true);
    expect(getSavedWorldPosts("w1")).toEqual(["p1"]);
    expect(toggleSavedWorldPost("w1", "p1")).toBe(false);
    expect(getSavedWorldPosts("w1")).toEqual([]);
  });
});

describe("World search: recent searches", () => {
  it("keeps the newest 5, without repeats", () => {
    for (const q of ["a", "b", "c", "d", "e", "f"]) addRecentWorldSearch(q);
    addRecentWorldSearch("c");
    const list = getRecentWorldSearches();
    expect(list.length).toBe(MAX_RECENT_WORLD_SEARCHES);
    expect(list[0]).toBe("c");
    expect(list.filter((q) => q === "c").length).toBe(1);
    expect(list).not.toContain("a");
  });

  it("removes one or clears all", () => {
    addRecentWorldSearch("music");
    addRecentWorldSearch("cricket");
    expect(removeRecentWorldSearch("music")).toEqual(["cricket"]);
    clearRecentWorldSearches();
    expect(getRecentWorldSearches()).toEqual([]);
  });
});

describe("New owner checklist", () => {
  it("counts invites without the owner", () => {
    const items = ownerChecklist({ hasCover: true, hasRules: false, memberCount: 3, postCount: 0 });
    expect(items.map((i) => i.done)).toEqual([true, false, false, false]);
    expect(items.find((i) => i.id === "invite")!.label).toContain("2/5");
    const full = ownerChecklist({ hasCover: true, hasRules: true, memberCount: 6, postCount: 1 });
    expect(full.every((i) => i.done)).toBe(true);
  });

  it("can be hidden per World", () => {
    expect(isOwnerChecklistHidden("w1")).toBe(false);
    hideOwnerChecklist("w1");
    expect(isOwnerChecklistHidden("w1")).toBe(true);
    expect(isOwnerChecklistHidden("w2")).toBe(false);
  });

  it("builds a WhatsApp invite link", () => {
    const url = whatsAppInviteUrl("Chai & Code", "https://skrim.test/world/w1");
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(url.split("text=")[1])).toContain("Chai & Code");
  });
});

describe("World covers: photo sizing", () => {
  it("shrinks wide photos and leaves small ones alone", () => {
    expect(fitWithin(3200, 1600, 1600)).toEqual({ width: 1600, height: 800 });
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(0, 10, 1600)).toEqual({ width: 0, height: 0 });
  });
});
