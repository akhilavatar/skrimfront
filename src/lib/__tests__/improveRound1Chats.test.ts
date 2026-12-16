// Improvements round 1 (chats): the small helpers behind the 20 chat ideas.
import { beforeEach, describe, expect, it } from "vitest";

// Node test environment: a tiny localStorage for the draft and search helpers.
const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  removeItem: (k: string) => { mem.delete(k); },
  clear: () => mem.clear(),
};

import { decideFollow, isNearBottom } from "../chat/scrollFollow";
import { getChatDraft, setChatDraft, clearChatDraft, draftPreview } from "../chat/chatDrafts";
import { chipUnreadCounts, chipBadge } from "../chat/chatFilters";
import { msUntilIndiaMidnight, streakLeftLabel, isStreakAtRisk } from "../chat/streakRisk";
import { findMessageMatches, searchSavedChat, stepMatch, matchSnippet } from "../chat/chatSearch";
import { collectChatMedia, extractLinks } from "../chat/chatMedia";
import { groupMembersLine } from "../chat/groupHeader";
import { findMentionQuery, filterMentionCandidates, applyMention, extractMentionIds, splitMentionParts } from "../chat/mentions";
import { detectReplyLanguage, classifyMessage } from "../smartRepliesEngine";

describe("CON-I08 scroll follow", () => {
  it("follows your own new message and when near the bottom; otherwise shows the pill", () => {
    expect(decideFollow({ wasNearBottom: false, prevLastId: "a", lastId: "b", lastIsMine: true })).toBe("follow");
    expect(decideFollow({ wasNearBottom: true, prevLastId: "a", lastId: "b", lastIsMine: false })).toBe("follow");
    expect(decideFollow({ wasNearBottom: false, prevLastId: "a", lastId: "b", lastIsMine: false })).toBe("stay-new");
    expect(decideFollow({ wasNearBottom: false, prevLastId: "a", lastId: "a", lastIsMine: false })).toBe("stay");
    expect(isNearBottom({ scrollHeight: 1000, scrollTop: 800, clientHeight: 150 })).toBe(true);
    expect(isNearBottom({ scrollHeight: 1000, scrollTop: 100, clientHeight: 150 })).toBe(false);
  });
});

describe("CON-I09 drafts", () => {
  beforeEach(() => mem.clear());
  it("keeps a half-typed message per chat and drops empty ones", () => {
    setChatDraft("dm-1", "see you at");
    expect(getChatDraft("dm-1")).toBe("see you at");
    expect(getChatDraft("dm-2")).toBe("");
    setChatDraft("dm-1", "   ");
    expect(getChatDraft("dm-1")).toBe("");
    setChatDraft("dm-1", "hi");
    clearChatDraft("dm-1");
    expect(getChatDraft("dm-1")).toBe("");
    expect(draftPreview("a\nb   c")).toBe("a b c");
  });
});

describe("CON-I05 chip badges", () => {
  it("counts unread chats per chip", () => {
    const counts = chipUnreadCounts([{ id: "a", unread: 2 }, { id: "g", unread: 1, isGroup: true }, { id: "c", unread: 0 }], ["work"], (id) => (id === "g" ? "work" : null));
    expect(counts).toMatchObject({ All: 2, Unread: 2, Groups: 1, work: 1 });
    expect(chipBadge(0)).toBeNull();
    expect(chipBadge(5)).toBe("5");
    expect(chipBadge(150)).toBe("99+");
  });
});

describe("CON-I18 streak timer", () => {
  it("counts down to India midnight", () => {
    // 2026-12-16 18:00 UTC = 23:30 IST → 30 minutes left.
    const t = Date.UTC(2026, 11, 16, 18, 0, 0);
    expect(msUntilIndiaMidnight(t)).toBe(30 * 60 * 1000);
    expect(streakLeftLabel(t)).toBe("30m left");
    // 2026-12-16 12:30 UTC = 18:00 IST → 6 hours left.
    expect(streakLeftLabel(Date.UTC(2026, 11, 16, 12, 30, 0))).toBe("6h left");
    expect(isStreakAtRisk({ count: 4, atRisk: true })).toBe(true);
    expect(isStreakAtRisk({ count: 4, atRisk: true, doneToday: true })).toBe(false);
    expect(isStreakAtRisk({ count: 0, atRisk: true })).toBe(false);
  });
});

describe("CON-I02/I03 search", () => {
  beforeEach(() => mem.clear());
  const msgs = [
    { id: "1", type: "text", text: "Movie at PVR tonight?" },
    { id: "2", type: "file", file: { name: "Trip plan.pdf" } },
    { id: "3", type: "text", text: "pvr was full" },
  ];
  it("finds words in messages, captions and file names, oldest first", () => {
    expect(findMessageMatches(msgs as any, "pvr")).toEqual(["1", "3"]);
    expect(findMessageMatches(msgs as any, "trip")).toEqual(["2"]);
    expect(findMessageMatches(msgs as any, "p")).toEqual([]);
    expect(stepMatch(0, 3, -1)).toBe(2);
    expect(stepMatch(2, 3, 1)).toBe(0);
    expect(matchSnippet("a".repeat(100) + " pvr " + "b".repeat(100), "pvr", 30)).toContain("pvr");
  });
  it("searches a chat saved on this phone", () => {
    localStorage.setItem("skrimchat_messages_dm-9", JSON.stringify(msgs));
    expect(searchSavedChat("dm-9", "full")).toMatchObject({ messageId: "3" });
    expect(searchSavedChat("dm-9", "nothing here")).toBeNull();
  });
});

describe("CON-I06 media, links & docs", () => {
  it("collects newest first and leaves out view-once", () => {
    const out = collectChatMedia([
      { id: "p1", type: "photo", photo: { uri: "blob:1" } },
      { id: "p2", type: "photo", photo: { uri: "blob:2" }, viewOnce: true },
      { id: "t1", type: "text", text: "see https://example.com/a, and https://www.skrim.chat" },
      { id: "f1", type: "file", file: { name: "menu.pdf", size: "1 MB" } },
      { id: "p3", type: "video", video: { uri: "blob:3" } },
    ]);
    expect(out.media.map((m) => m.messageId)).toEqual(["p3", "p1"]);
    expect(out.links.map((l) => l.host)).toEqual(["skrim.chat", "example.com"]);
    expect(out.docs[0].name).toBe("menu.pdf");
    expect(extractLinks("go to https://a.com.")).toEqual(["https://a.com"]);
  });
});

describe("CON-I13 group header line", () => {
  it("shows first names and how many more", () => {
    expect(groupMembersLine(["Priya Sharma", "Ravi", "Anu", "Dev", "You"], 6)).toBe("Priya, Ravi, Anu +3");
    expect(groupMembersLine([], 4)).toBe("4 members");
    expect(groupMembersLine(["Asha"], 1)).toBe("Asha");
  });
});

describe("CON-I27 @mentions", () => {
  const people = [{ id: "u1", name: "Priya" }, { id: "u2", name: "Priya Sharma" }, { id: "u3", name: "Ravi" }];
  it("finds the @word being typed and filters members", () => {
    expect(findMentionQuery("hey @pr")).toEqual({ start: 4, query: "pr" });
    expect(findMentionQuery("email@pr")).toBeNull();
    expect(findMentionQuery("@")).toEqual({ start: 0, query: "" });
    expect(filterMentionCandidates(people, "sha").map((c) => c.id)).toEqual(["u2"]);
    expect(filterMentionCandidates(people, "").length).toBe(3);
  });
  it("puts the name in and reads back who was mentioned", () => {
    const r = applyMention("hi @ra see you", 6, 3, "Ravi");
    expect(r.text).toBe("hi @Ravi see you");
    expect(r.caret).toBe(9);
    expect(extractMentionIds("@Priya Sharma and @ravi, come", people).sort()).toEqual(["u2", "u3"]);
    expect(extractMentionIds("@Priya come", people)).toEqual(["u1"]);
    expect(extractMentionIds("no mentions", people)).toEqual([]);
    expect(splitMentionParts("hi @Ravi!", ["Ravi"])).toEqual([{ text: "hi ", mention: false }, { text: "@Ravi", mention: true }, { text: "!", mention: false }]);
  });
});

describe("CON-I20 smart replies understand Hinglish and Hindi", () => {
  it("detects the language and the kind of message", () => {
    expect(detectReplyLanguage("kal milte hai kya")).toBe("hinglish");
    expect(detectReplyLanguage("आज क्या कर रहे हो")).toBe("hindi");
    expect(detectReplyLanguage("see you tomorrow")).toBe("english");
    expect(classifyMessage("shukriya yaar")).toBe("thanks");
    expect(classifyMessage("kal 7 baje chalo")).toBe("plan");
  });
});
