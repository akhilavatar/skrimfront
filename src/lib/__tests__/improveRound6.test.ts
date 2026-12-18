// Improvements round 6 (Pulse and Spark): the small helpers behind the ideas.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  removeItem: (k: string) => { mem.delete(k); },
  clear: () => mem.clear(),
};
if (typeof (globalThis as any).window === "undefined") {
  (globalThis as any).window = globalThis;
}

import {
  charCounter, insertAt, firstHttpsUrl, linkDomain, uploadErrorMessage, createUndoWindow, editedMark, compactCount,
  cleanFolderName, lastSaveFolder, rememberSaveFolder, folderList, isDoubleTap, swipeDirection, readSparkPrefs, saveSparkPrefs,
  orderSparkRow, sparkAgo, segmentFromTap, pollPercents, sparkReplyMessage, pushRecent,
} from "../pulse/round6";
import { draftExtras, mergeServerDrafts } from "../pulse/pulseExtrasApi";
import { decorationsFromSpark, legacyFieldsFromDecorations } from "../sparkDecorations";

beforeEach(() => mem.clear());

describe("Pulse composer helpers", () => {
  it("shows the counter only near the 4000 limit", () => {
    expect(charCounter(100).show).toBe(false);
    expect(charCounter(3700)).toMatchObject({ show: true, tone: "warn", label: "3700/4000" });
    expect(charCounter(3990).tone).toBe("over");
    expect(charCounter(4100).tone).toBe("over");
  });
  it("puts an emoji where the cursor is", () => {
    expect(insertAt("hello world", "🔥", 5)).toEqual({ value: "hello🔥 world", cursor: 7 });
    expect(insertAt("hi", "✨", null).value).toBe("hi✨");
  });
  it("finds the first https link and its site", () => {
    expect(firstHttpsUrl("see http://a.com and https://news.example.com/x?y=1 ok")).toBe("https://news.example.com/x?y=1");
    expect(firstHttpsUrl("no links here")).toBeNull();
    expect(linkDomain("https://www.example.com/a")).toBe("example.com");
  });
  it("says why an upload failed", () => {
    expect(uploadErrorMessage({ code: "not_configured" })).toMatch(/aren't set up/);
    expect(uploadErrorMessage({ code: "network" })).toMatch(/connection/);
    expect(uploadErrorMessage(new Error("x"))).toMatch(/try again/);
  });
  it("gives 5 seconds to undo, then posts", async () => {
    vi.useFakeTimers();
    const w = createUndoWindow(5000);
    vi.advanceTimersByTime(5000);
    await expect(w.done).resolves.toBe(true);
    const u = createUndoWindow(5000);
    u.undo();
    await expect(u.done).resolves.toBe(false);
    vi.useRealTimers();
  });
  it("marks edited posts and shortens counts", () => {
    expect(editedMark({ editedAt: "2026-12-17T00:00:00Z" })).toBe("edited");
    expect(editedMark({})).toBe("");
    expect(compactCount(950)).toBe("950");
    expect(compactCount(1234)).toBe("1.2K");
    expect(compactCount(2_500_000)).toBe("2.5M");
  });
  it("keeps recent emoji short and unique", () => {
    expect(pushRecent(["a", "b"], "b")).toEqual(["b", "a"]);
  });
});

describe("Save folders", () => {
  it("remembers the last folder and lists folders", () => {
    expect(lastSaveFolder()).toBe("");
    rememberSaveFolder("  Read   later ");
    expect(lastSaveFolder()).toBe("Read later");
    expect(cleanFolderName("x".repeat(60))).toHaveLength(40);
    expect(folderList({ a: "Travel", b: "Ideas", c: "Travel" })).toEqual(["Ideas", "Travel"]);
  });
});

describe("Drafts on every device", () => {
  it("keeps the words and settings but not the photos", () => {
    expect(draftExtras({ mood: "chill", media: [{ url: "data:x" }], pollOptions: ["a", "b"] })).toEqual({ mood: "chill", pollOptions: ["a", "b"], hadMedia: true });
  });
  it("adds drafts from other devices once", () => {
    const local = [{ id: "d1", serverDraftId: "s1", text: "mine", updatedAt: 1 }];
    const server = [
      { id: "s1", text: "mine", extras: {}, createdAt: "2026-12-17T00:00:00Z", updatedAt: "2026-12-17T00:00:00Z" },
      { id: "s2", text: "other phone", extras: { hadMedia: true, mood: "hype" }, createdAt: "2026-12-17T01:00:00Z", updatedAt: "2026-12-17T01:00:00Z" },
    ] as any;
    const merged = mergeServerDrafts(local, server);
    expect(merged).toHaveLength(2);
    const added = merged.find((d) => d.serverDraftId === "s2");
    expect(added).toMatchObject({ id: "draft_srv_s2", text: "other phone", mood: "hype", mediaLeftOnOtherDevice: true });
  });
});

describe("Viewer gestures", () => {
  it("tells a double tap and a sideways swipe", () => {
    expect(isDoubleTap(1000, 1200)).toBe(true);
    expect(isDoubleTap(1000, 1500)).toBe(false);
    expect(isDoubleTap(0, 100)).toBe(false);
    expect(swipeDirection(-80, 10)).toBe(1);
    expect(swipeDirection(80, 10)).toBe(-1);
    expect(swipeDirection(20, 5)).toBe(0);
    expect(swipeDirection(60, 90)).toBe(0);
  });
});

describe("Spark helpers", () => {
  it("remembers the last mood and audience", () => {
    expect(readSparkPrefs()).toEqual({});
    saveSparkPrefs({ mood: "hype", visibility: "Followers" });
    expect(readSparkPrefs()).toEqual({ mood: "hype", visibility: "Followers" });
  });
  it("orders the row: yours, then unseen newest first, then seen", () => {
    const row = orderSparkRow([
      { userId: "a", hasUnseen: false, latestAt: 5 },
      { userId: "me", isOwn: true, latestAt: 1 },
      { userId: "b", hasUnseen: true, latestAt: 2 },
      { userId: "c", hasUnseen: true, latestAt: 9 },
    ]);
    expect(row.map((x) => x.userId)).toEqual(["me", "c", "b", "a"]);
  });
  it("shows short times and jumps to a tapped part of the bar", () => {
    const now = 10_000_000;
    expect(sparkAgo(now - 30_000, now)).toBe("now");
    expect(sparkAgo(now - 5 * 60_000, now)).toBe("5m");
    expect(sparkAgo(now - 3 * 3_600_000, now)).toBe("3h");
    expect(segmentFromTap(0, 300, 3)).toBe(0);
    expect(segmentFromTap(150, 300, 3)).toBe(1);
    expect(segmentFromTap(299, 300, 3)).toBe(2);
    expect(segmentFromTap(500, 300, 3)).toBe(2);
  });
  it("works out poll percentages", () => {
    expect(pollPercents([0, 0])).toEqual([0, 0]);
    expect(pollPercents([1, 3])).toEqual([25, 75]);
  });
  it("writes a reply message that says which Spark it answers", () => {
    expect(sparkReplyMessage(" nice! ", { id: "s1", text: "Sunset at the beach" })).toBe('↩️ Replied to your Spark "Sunset at the beach": nice!');
    expect(sparkReplyMessage("hi", { id: "s1" })).toBe("↩️ Replied to your Spark: hi");
  });
  it("sends Question and Poll stickers with the Spark and reads them back", () => {
    const d = decorationsFromSpark({ type: "text", questionSticker: { prompt: " Ask me " }, pollSticker: { question: "Tea or coffee?", options: ["Tea", " ", "Coffee", "Both", "None", "Extra"] } });
    expect(d?.question).toEqual({ prompt: "Ask me" });
    expect(d?.poll).toEqual({ question: "Tea or coffee?", options: ["Tea", "Coffee", "Both", "None"] });
    expect(decorationsFromSpark({ type: "text", pollSticker: { question: "Q", options: ["only one"] } })).toBeUndefined();
    const legacy = legacyFieldsFromDecorations(d);
    expect(legacy.questionSticker).toEqual({ prompt: "Ask me" });
    expect(legacy.pollSticker).toEqual({ question: "Tea or coffee?", options: ["Tea", "Coffee", "Both", "None"] });
  });
});
