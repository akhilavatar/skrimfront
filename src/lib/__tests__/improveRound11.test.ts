// Improvements round 11 (Veil, games, Promote, Books, admin): the small helpers behind the ideas.
import { beforeEach, describe, expect, it } from "vitest";

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  removeItem: (k: string) => { mem.delete(k); },
  clear: () => mem.clear(),
};
const smem = new Map<string, string>();
(globalThis as any).sessionStorage = {
  getItem: (k: string) => (smem.has(k) ? smem.get(k)! : null),
  setItem: (k: string, v: string) => { smem.set(k, String(v)); },
  removeItem: (k: string) => { smem.delete(k); },
  clear: () => smem.clear(),
};

import { parseRetryAfter, shouldAutoRetry, retryChipText } from "../system/retryFetch";
import { last7Days, sparkPoints, undoAction, showsVibesAd } from "../promote/round11";
import {
  requestNextChapter, takeNextChapterRequest, saveArticleDraft, loadArticleDraft, clearArticleDraft,
  sanitizeDraftHtml, draftSavedWords, saveReaderPosition, readerPosition, uploadPercent,
} from "../books/round11";
import { stateMatches } from "../geoApi";
import { mergeBestScores, isNewBest, leftLine, inviteStateLabel } from "../games/round11";
import { chatChipLabel, timerWords, veilInviteLink, inviteFromParam, getCachedContacts, setCachedContacts, clearCachedContacts } from "../veil/round11";
import { uptimeWords } from "../adminSystemApi";
import { memoryGotIt, skipResult } from "../truthdare/engine";
import { skipReveal, REVEAL_TIME } from "../bluff/engine";

beforeEach(() => { mem.clear(); smem.clear(); clearCachedContacts(); });

describe("busy chip (ADM-I03)", () => {
  it("reads Retry-After as seconds or a date", () => {
    expect(parseRetryAfter("3")).toBe(3);
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("nonsense")).toBeNull();
    const now = Date.parse("2026-12-18T10:00:00Z");
    expect(parseRetryAfter("Fri, 18 Dec 2026 10:00:10 GMT", now)).toBe(10);
  });
  it("only retries short waits on reads", () => {
    expect(shouldAutoRetry("get", 2)).toBe(true);
    expect(shouldAutoRetry("POST", 2)).toBe(false);
    expect(shouldAutoRetry("GET", 30)).toBe(false);
  });
  it("words the chip", () => {
    expect(retryChipText({ seconds: 2, retrying: true } as any)).toBe("Busy, retrying in 2s");
    expect(retryChipText({ seconds: 90, retrying: false } as any)).toBe("Busy right now. Try again in a minute.");
  });
});

describe("Promote (COI-I04, COI-I06, COI-I07)", () => {
  it("fills 7 days with zeros", () => {
    const days = last7Days([{ date: "2026-12-17", impressions: 5, clicks: 1 }], "2026-12-18");
    expect(days).toHaveLength(7);
    expect(days[0].date).toBe("2026-12-12");
    expect(days[5]).toEqual({ date: "2026-12-17", impressions: 5, clicks: 1 });
    expect(days[6].impressions).toBe(0);
  });
  it("draws a sparkline", () => {
    expect(sparkPoints([0, 10], 100, 20)).toBe("0,20 100,0");
    expect(sparkPoints([0, 0], 100, 20)).toBe("0,20 100,20");
    expect(sparkPoints([], 100, 20)).toBe("");
  });
  it("undo flips pause and resume", () => {
    expect(undoAction("paused")).toBe("resume");
    expect(undoAction("active")).toBe("pause");
    expect(undoAction("ended")).toBeNull();
  });
  it("shows the Vibes card on the 4th Vibe only", () => {
    expect(showsVibesAd(3)).toBe(true);
    expect(showsVibesAd(0)).toBe(false);
  });
});

describe("Books (COI-I08 to COI-I10)", () => {
  it("passes a next-chapter request once", () => {
    requestNextChapter("b1");
    expect(takeNextChapterRequest()).toBe("b1");
    expect(takeNextChapterRequest()).toBeNull();
  });
  it("saves, loads and clears an article draft", () => {
    saveArticleDraft({ title: "My story", html: "<p>Hello</p>", bookId: "b1" }, 1000);
    const d = loadArticleDraft();
    expect(d?.title).toBe("My story");
    expect(d?.bookId).toBe("b1");
    expect(d?.savedAt).toBe(1000);
    clearArticleDraft();
    expect(loadArticleDraft()).toBeNull();
  });
  it("an empty draft is not kept", () => {
    saveArticleDraft({ title: "x", html: "<p>a</p>", bookId: null });
    saveArticleDraft({ title: "  ", html: "<p><br></p>", bookId: null });
    expect(loadArticleDraft()).toBeNull();
  });
  it("draft html never keeps scripts or tags it does not know", () => {
    const out = sanitizeDraftHtml('<p onclick="x()">Hi<script>alert(1)</script></p>');
    expect(out).not.toContain("<script");
    expect(out).not.toContain("onclick");
    expect(out).toContain("Hi");
  });
  it("says when the draft was saved", () => {
    expect(draftSavedWords(0, 10_000)).toBe("Draft saved just now");
    expect(draftSavedWords(0, 5 * 60_000)).toBe("Draft saved 5 min ago");
  });
  it("remembers the reader page", () => {
    expect(readerPosition("b1")).toBe(0);
    saveReaderPosition("b1", 12.7);
    expect(readerPosition("b1")).toBe(12);
  });
  it("upload percent stops at 99 until the server says done", () => {
    expect(uploadPercent(50, 100)).toBe(50);
    expect(uploadPercent(100, 100)).toBe(99);
    expect(uploadPercent(5, 0)).toBe(0);
  });
});

describe("state search (ADM-I08)", () => {
  const s = { name: "Tamil Nadu", nameEn: "Tamil Nadu", nameHi: "तमिलनाडु", nameLocal: "தமிழ்நாடு", districts: [] };
  it("matches English, Hindi or local names", () => {
    expect(stateMatches(s, "tamil")).toBe(true);
    expect(stateMatches(s, "तमिल")).toBe(true);
    expect(stateMatches(s, "தமிழ்")).toBe(true);
    expect(stateMatches(s, "kerala")).toBe(false);
    expect(stateMatches(s, "")).toBe(true);
  });
});

describe("games (GAM-I06, GAM-I07, GAM-I09, GAM-I10)", () => {
  it("keeps the higher best score", () => {
    expect(mergeBestScores({ quiz: 5, tictactoe: 9 }, { quiz: 7, tictactoe: 2 })).toEqual({ quiz: 7, tictactoe: 9 });
    expect(isNewBest(10, 9)).toBe(true);
    expect(isNewBest(0, null)).toBe(false);
  });
  it("words left players and invites", () => {
    expect(leftLine("Ravi")).toBe("Ravi left");
    expect(leftLine("Ravi", "disconnected")).toBe("Ravi lost connection");
    expect(inviteStateLabel("delivered")).toBe("Sent");
  });
  it("Got it ends the memory show early", () => {
    const c: any = { type: "memory", done: false, t: 0.5, showFor: 3, hold: true };
    expect(memoryGotIt(c)).toBe(true);
    expect(c.t).toBe(3);
    expect(c.hold).toBe(false);
  });
  it("skip only works in solo games", () => {
    const solo: any = { phase: "result", cfg: { friends: false }, t: 0, limit: 2 };
    expect(skipResult(solo)).toBe(true);
    expect(solo.t).toBe(2);
    const friends: any = { phase: "result", cfg: { friends: true }, t: 0, limit: 2 };
    expect(skipResult(friends)).toBe(false);
    const bluff: any = { phase: "reveal", cfg: { friends: false }, rt: 0 };
    expect(skipReveal(bluff)).toBe(true);
    expect(bluff.rt).toBe(REVEAL_TIME);
  });
});

describe("Veil (VEL-I02, VEL-I03, VEL-I06)", () => {
  it("one chip for the timer and Cloak", () => {
    expect(chatChipLabel("1h", true)).toBe("Disappears: 1h · Cloak on");
    expect(timerWords(null)).toBe("off");
  });
  it("invite links carry only a safe id", () => {
    const link = veilInviteLink("https://skrim.app/", "user_1");
    expect(link).toBe("https://skrim.app/veil?from=user_1");
    expect(inviteFromParam("?from=user_1")).toBe("user_1");
    expect(inviteFromParam("?from=<script>")).toBeNull();
  });
  it("contacts cache is per person and expires", () => {
    setCachedContacts("me", [1, 2], 0);
    expect(getCachedContacts("me", 1000)).toEqual([1, 2]);
    expect(getCachedContacts("other", 1000)).toBeNull();
    expect(getCachedContacts("me", 10 * 60_000)).toBeNull();
  });
});

describe("system health (ADM-I05)", () => {
  it("words uptime", () => {
    expect(uptimeWords(90)).toBe("1m");
    expect(uptimeWords(3 * 3600 + 120)).toBe("3h 2m");
    expect(uptimeWords(2 * 86400 + 3600)).toBe("2d 1h");
  });
});
