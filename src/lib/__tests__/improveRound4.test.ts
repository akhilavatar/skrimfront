// Improvements round 4 (chats and groups): the small helpers behind the ideas.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  removeItem: (k: string) => { mem.delete(k); },
  clear: () => mem.clear(),
};

vi.mock("../e2e/calling/callEngine", () => ({ callEngine: { on: () => () => {} } }));
vi.mock("../userProfileApi", () => ({ getUserMood: async () => ({ mood: null }), onUserMoodUpdated: () => () => {} }));

import { readStarred, toggleStarred, removeStarred, starredForChat, isStarred, starPreview } from "../chat/starredMessages";
import { nextTimes, recordMessageTimes, getMessageTimes } from "../chat/messageInfo";
import { noteRecentReaction, readRecentReactions, reactionPickerOrder, QUICK_REACTIONS } from "../chat/recentReactions";
import { challengeTally, tallyText } from "../chat/challengeTally";
import { POLL_TEMPLATES, winnerLine } from "../chat/pollTemplates";
import { windowStart, growWindow, WINDOW_SIZE } from "../chat/messageWindow";
import { isSwipeReply, swipeOffset, movedTooFar, isDoubleTap } from "../chat/bubbleGestures";
import { moodEmoji, pinLimitReached, applyTypingSignal, activeTyping, TYPING_TTL_MS } from "../chat/chatListLive";
import { collectChatMedia } from "../chat/chatMedia";
import { slowModeLabel, SLOW_MODE_CHOICES } from "../groupsApi";

beforeEach(() => mem.clear());

describe("starred messages (CON-I23)", () => {
  it("stars, lists per chat, and unstars", () => {
    expect(toggleStarred({ chatId: "c1", messageId: "m1", chatName: "Ravi", senderName: "Ravi", preview: "See you at 6" }, 1000)).toBe(true);
    toggleStarred({ chatId: "c2", messageId: "m9", chatName: "Team", senderName: "You", preview: "Hi" }, 2000);
    expect(isStarred("c1", "m1")).toBe(true);
    expect(starredForChat("c1").map((s) => s.messageId)).toEqual(["m1"]);
    expect(toggleStarred({ chatId: "c1", messageId: "m1", chatName: "Ravi", senderName: "Ravi", preview: "x" })).toBe(false);
    removeStarred("c2", "m9");
    expect(readStarred()).toEqual([]);
  });
  it("describes non-text messages in plain words", () => {
    expect(starPreview({ type: "voice" })).toBe("🎤 Voice message");
    expect(starPreview({ type: "text", viewOnce: true, text: "secret" })).toBe("View-once message");
    expect(starPreview({ type: "poll", poll: { question: "Chai?" } })).toBe("📊 Chai?");
  });
});

describe("message info times (CON-I22)", () => {
  it("fills each step the first time it is seen", () => {
    let t = nextTimes(undefined, "sent", 100, 90);
    expect(t).toEqual({ sentAt: 90 });
    t = nextTimes(t, "delivered", 200, 90);
    t = nextTimes(t, "read", 300, 90);
    expect(t).toEqual({ sentAt: 90, deliveredAt: 200, readAt: 300 });
    expect(nextTimes(t, "read", 999, 90).readAt).toBe(300);
  });
  it("leaves delivered and read blank for an old message first seen already read", () => {
    const now = 10 * 60_000;
    expect(nextTimes(undefined, "read", now, 1000)).toEqual({ sentAt: 1000 });
  });
  it("saves only your own messages", () => {
    recordMessageTimes([{ id: "a", sender: "me", status: "sent", createdAt: 5 }, { id: "b", sender: "them", status: "read" }], 10);
    expect(getMessageTimes("a").sentAt).toBe(5);
    expect(getMessageTimes("b")).toEqual({});
  });
});

describe("reaction picker (CON-I10)", () => {
  it("puts recent reactions first without repeats", () => {
    noteRecentReaction("🔥");
    noteRecentReaction("😂");
    noteRecentReaction("🔥");
    expect(readRecentReactions()).toEqual(["🔥", "😂"]);
    const order = reactionPickerOrder([...QUICK_REACTIONS, "🔥", "👍"], readRecentReactions());
    expect(order.slice(0, 2)).toEqual(["🔥", "😂"]);
    expect(new Set(order).size).toBe(order.length);
  });
});

describe("rematch score (CON-I21)", () => {
  it("counts each game once and names the friend", () => {
    const msgs = [
      { type: "challenge_result", challengeId: "g1", winnerId: "me" },
      { type: "challenge_result", challengeId: "g1", winnerId: "me" },
      { type: "challenge_result", challengeId: "g2", winnerId: "them" },
      { type: "challenge_result", challengeId: "g3", winnerId: "me" },
      { type: "challenge_result", challengeId: "g4", winnerId: "tie" },
      { type: "text" },
    ];
    const t = challengeTally(msgs);
    expect(t).toEqual({ me: 2, them: 1, ties: 1 });
    expect(tallyText(t, "Ravi Kumar")).toBe("You 2 – 1 Ravi · 1 tie");
  });
});

describe("polls (CON-I24)", () => {
  it("has ready-made polls that fit the 5-option limit", () => {
    expect(POLL_TEMPLATES.length).toBeGreaterThanOrEqual(5);
    for (const t of POLL_TEMPLATES) expect(t.options.length).toBeLessThanOrEqual(5);
  });
  it("names the winner, a tie, or no votes", () => {
    expect(winnerLine([{ id: "1", text: "Chai", votes: ["a", "b"] }, { id: "2", text: "Coffee", votes: ["c"] }])).toBe("Winner: Chai · 2 votes");
    expect(winnerLine([{ id: "1", text: "Chai", votes: ["a"] }, { id: "2", text: "Coffee", votes: ["c"] }])).toBe("Tie: Chai and Coffee · 1 vote each");
    expect(winnerLine([{ id: "1", text: "Chai", votes: [] }])).toBe("No votes");
  });
});

describe("long chats (CON-I15)", () => {
  it("draws the newest 40 and grows by 40", () => {
    expect(windowStart(500, 0)).toBe(500 - WINDOW_SIZE);
    expect(windowStart(30, 0)).toBe(0);
    expect(growWindow(40, 500)).toBe(80);
    expect(growWindow(480, 500)).toBe(500);
  });
  it("always includes a jump target", () => {
    expect(windowStart(500, 40, 100)).toBe(90);
  });
});

describe("bubble gestures (CON-I07)", () => {
  it("tells a reply swipe from a scroll", () => {
    expect(isSwipeReply(70, 5)).toBe(true);
    expect(isSwipeReply(70, 40)).toBe(false);
    expect(isSwipeReply(-80, 0)).toBe(false);
    expect(swipeOffset(200, 0)).toBe(75);
    expect(swipeOffset(-20, 0)).toBe(0);
    expect(movedTooFar(3, 3)).toBe(false);
    expect(movedTooFar(20, 0)).toBe(true);
    expect(isDoubleTap(1000, 1200)).toBe(true);
    expect(isDoubleTap(1000, 1400)).toBe(false);
    expect(isDoubleTap(0, 100)).toBe(false);
  });
});

describe("chat list (CON-I19, CON-I25)", () => {
  it("shows a mood emoji and caps pins at 3", () => {
    expect(moodEmoji("happy")).toBe("😊");
    expect(moodEmoji("nope")).toBeNull();
    expect(moodEmoji(null)).toBeNull();
    expect(pinLimitReached(2)).toBe(false);
    expect(pinLimitReached(3)).toBe(true);
  });
  it("keeps typing for a few seconds, and clears on stop", () => {
    let m = applyTypingSignal({}, "chat_a_b", true, 1000);
    expect(activeTyping(m, 1000 + TYPING_TTL_MS - 1).has("chat_a_b")).toBe(true);
    expect(activeTyping(m, 1000 + TYPING_TTL_MS + 1).has("chat_a_b")).toBe(false);
    m = applyTypingSignal(m, "chat_a_b", false, 2000);
    expect(m).toEqual({});
  });
});

describe("group gallery and slow mode (CON-I30, CON-I34)", () => {
  it("collects voice notes as well as photos, links and files", () => {
    const c = collectChatMedia([
      { id: "1", type: "voice", duration: 12, sender: "me" },
      { id: "2", type: "voice", viewOnce: true, duration: 3, sender: "them" },
      { id: "3", type: "text", text: "see https://example.com/x" },
      { id: "4", type: "file", file: { name: "a.pdf" } },
    ]);
    expect(c.voice).toEqual([{ messageId: "1", duration: 12, mine: true, createdAt: undefined }]);
    expect(c.links.length).toBe(1);
    expect(c.docs.length).toBe(1);
  });
  it("labels each slow-mode choice", () => {
    expect(SLOW_MODE_CHOICES.map(slowModeLabel)).toEqual(["Off", "10 seconds", "30 seconds", "1 minute", "5 minutes", "15 minutes", "1 hour"]);
  });
});
