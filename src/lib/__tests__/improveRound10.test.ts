// Improvements round 10 (Vyapora, notifications, calendar): the small helpers behind the ideas.
import { beforeEach, describe, expect, it } from "vitest";

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  removeItem: (k: string) => { mem.delete(k); },
  clear: () => mem.clear(),
};

import {
  vyaporaListingLink, listingIdFromLink, enquiryText, vyaporaCardFromText, guessCategory, daysFromNow,
  cacheKey, readListCache, writeListCache, clearListCache, LIST_CACHE_MS,
  loadVyaporaDraft, saveVyaporaDraft, clearVyaporaDraft, draftHasContent, savedAgo, normVyaporaSearch,
} from "../vyapora/round10";
import {
  signalCategory, dayBucket, groupSignals, namesLine, loadMutes, saveMutes, isMuted, swipeAction,
} from "../signals/round10";
import {
  reminderSummary, formatClock, matchesQuery, monthWeeks, daysWithItems, loadRegion, saveRegion, hasFestivalReminder,
} from "../calendar/round10";
import { parseFestivalFile, applyFestivalYear, getUpcomingFestivals, festivalInRegion } from "../festivals";
import type { Signal } from "../../store/signalStore";

beforeEach(() => { mem.clear(); clearListCache(); });

const ORIGIN = "https://skrim.example";
const HOUR = 60 * 60 * 1000;

describe("Vyapora: listing card in chat", () => {
  it("builds and reads a listing link", () => {
    const link = vyaporaListingLink("abc-123", ORIGIN);
    expect(link).toBe(`${ORIGIN}/vyapora?listing=abc-123`);
    expect(listingIdFromLink(link, ORIGIN)).toBe("abc-123");
    expect(listingIdFromLink("https://other.example/vyapora?listing=abc", ORIGIN)).toBeNull();
  });
  it("writes the enquiry with title, price and link, and turns it into a card", () => {
    const link = vyaporaListingLink("l1", ORIGIN);
    const text = enquiryText({ title: "Fresh tomatoes", price: "₹40/kg", quantity: "10 kg", message: "Is it available?", link });
    expect(text).toContain("About: Fresh tomatoes");
    expect(text).toContain("Price: ₹40/kg");
    expect(text).toContain(link);
    const card = vyaporaCardFromText(text, ORIGIN);
    expect(card?.title).toBe("Fresh tomatoes");
    expect(card?.description).toContain("₹40/kg");
    expect(card?.siteName).toBe("Vyapora");
    expect(vyaporaCardFromText("hello there", ORIGIN)).toBeNull();
  });
});

describe("Vyapora: group buy short form", () => {
  const cats = [
    { id: "veg", label: "Vegetables", subcategories: [{ id: "tomato", label: "Tomato" }] },
    { id: "cloth", label: "Clothes" },
  ];
  it("guesses the category from the title, sub-category first", () => {
    expect(guessCategory("tomatoes for the shop", cats)).toBe("veg");
    expect(guessCategory("clothes bundle", cats)).toBe("cloth");
    expect(guessCategory("xy", cats)).toBe("");
  });
  it("defaults the join-by date to a week ahead", () => {
    expect(daysFromNow(7, new Date(2026, 11, 28))).toBe("2027-01-04");
  });
  it("search text drops nukta marks", () => {
    expect(normVyaporaSearch("ज़मीन")).toBe(normVyaporaSearch("जमीन"));
  });
});

describe("Vyapora: lists kept for 60 seconds", () => {
  it("returns a fresh copy and drops it after 60 s", () => {
    const key = cacheKey({ tab: "browse", q: "rice" });
    writeListCache(key, [1, 2], 1000);
    expect(readListCache<number[]>(key, 1000 + LIST_CACHE_MS - 1)).toEqual([1, 2]);
    expect(readListCache(key, 1000 + LIST_CACHE_MS + 1)).toBeNull();
  });
});

describe("Vyapora: drafts", () => {
  it("saves, reads and clears a sell draft with photos", () => {
    saveVyaporaDraft("sell", { title: "Chairs" }, ["p1.jpg"]);
    const d = loadVyaporaDraft<{ title: string }>("sell");
    expect(d?.form.title).toBe("Chairs");
    expect(d?.photos).toEqual(["p1.jpg"]);
    clearVyaporaDraft("sell");
    expect(loadVyaporaDraft("sell")).toBeNull();
  });
  it("drops drafts older than 14 days", () => {
    mem.set("skrim_vyapora_draft_need", JSON.stringify({ savedAt: Date.now() - 15 * 24 * HOUR, form: { title: "x" } }));
    expect(loadVyaporaDraft("need")).toBeNull();
  });
  it("knows when a form has something typed, and says how long ago", () => {
    expect(draftHasContent({ title: " ", details: "" }, ["title", "details"])).toBe(false);
    expect(draftHasContent({ title: "Rice" }, ["title"])).toBe(true);
    expect(savedAgo(0, 30_000)).toBe("just now");
    expect(savedAgo(0, 3 * HOUR)).toBe("3 hours ago");
    expect(savedAgo(0, 26 * HOUR)).toBe("yesterday");
  });
});

function sig(p: Partial<Signal>): Signal {
  return { id: p.id || Math.random().toString(36), type: "new_follower", user: "A", avatar: "", text: "started following you", time: "", isRead: false, ...p } as Signal;
}

describe("Notifications", () => {
  const now = Date.UTC(2026, 11, 18, 12);
  it("stacks repeated alerts on the same thing within 24 hours", () => {
    const rows = groupSignals([
      sig({ id: "1", user: "Aarav", actorUserId: "u1", createdAt: now }),
      sig({ id: "2", user: "Priya", actorUserId: "u2", createdAt: now - HOUR }),
      sig({ id: "3", user: "Ravi", actorUserId: "u3", createdAt: now - 2 * HOUR, isRead: true }),
      sig({ id: "4", user: "Old", actorUserId: "u4", createdAt: now - 30 * HOUR }),
      sig({ id: "5", type: "mention", user: "Sam", createdAt: now - HOUR }),
    ]);
    expect(rows).toHaveLength(3);
    expect(rows[0].members.map((m) => m.id)).toEqual(["1", "2", "3"]);
    expect(rows[0].who).toBe("Aarav, Priya and 1 other");
    expect(rows[0].isRead).toBe(false);
  });
  it("keeps likes on different posts apart", () => {
    const rows = groupSignals([
      sig({ type: "pulse", postId: "p1", user: "A", createdAt: now }),
      sig({ type: "pulse", postId: "p2", user: "B", createdAt: now }),
    ]);
    expect(rows).toHaveLength(2);
  });
  it("writes the names line", () => {
    expect(namesLine(["A"])).toBe("A");
    expect(namesLine(["A", "B"])).toBe("A and B");
    expect(namesLine(["A", "B", "C", "D"])).toBe("A, B and 2 others");
  });
  it("sorts into Today, Yesterday and Earlier", () => {
    const n = new Date(2026, 11, 18, 15).getTime();
    expect(dayBucket(new Date(2026, 11, 18, 1).getTime(), n)).toBe("Today");
    expect(dayBucket(new Date(2026, 11, 17, 23).getTime(), n)).toBe("Yesterday");
    expect(dayBucket(new Date(2026, 11, 10).getTime(), n)).toBe("Earlier");
  });
  it("files each kind under a filter chip", () => {
    expect(signalCategory("vibe_like")).toBe("likes");
    expect(signalCategory("follow_accepted")).toBe("follows");
    expect(signalCategory("world_event")).toBe("worlds");
    expect(signalCategory("calendar_reminder")).toBe("other");
  });
  it("mutes a kind or a person on this phone", () => {
    saveMutes({ categories: ["likes"], people: [{ id: "u9", name: "Spammy" }] });
    const m = loadMutes();
    expect(isMuted(sig({ type: "spark_like" }), m)).toBe(true);
    expect(isMuted(sig({ actorUserId: "u9" }), m)).toBe(true);
    expect(isMuted(sig({ actorUserId: "u1" }), m)).toBe(false);
  });
  it("counts a swipe only when it is sideways and far enough", () => {
    expect(swipeAction(-100, 10)).toBe("delete");
    expect(swipeAction(100, 10)).toBe("read");
    expect(swipeAction(-40, 0)).toBeNull();
    expect(swipeAction(-100, 150)).toBeNull();
  });
});

describe("Calendar", () => {
  it("sums up several reminders and the time", () => {
    expect(reminderSummary({ remindDaysBefore: 1, remindOffsets: [7], remindTime: "08:30" })).toBe("7d, 1d before + on the day · 8:30 am");
    expect(reminderSummary({ remindDaysBefore: 0, remindOffsets: [], remindTime: null })).toBe("On the day");
    expect(formatClock("21:00")).toBe("9 pm");
  });
  it("searches by name or note", () => {
    expect(matchesQuery({ personName: "Priya", note: null }, "pri")).toBe(true);
    expect(matchesQuery({ personName: "Mom", note: "Buy flowers" }, "flowers")).toBe(true);
    expect(matchesQuery({ personName: "Mom", note: null }, "dad")).toBe(false);
  });
  it("lays out a month and marks days", () => {
    const weeks = monthWeeks(2027, 2); // Feb 2027 starts on a Monday
    expect(weeks[0][0]).toBeNull();
    expect(weeks[0][1]).toBe(1);
    expect(weeks.flat().filter(Boolean)).toHaveLength(28);
    expect([...daysWithItems([{ month: 2, day: 29 }, { month: 3, day: 1 }], 2027, 2)]).toEqual([28]);
  });
  it("keeps the festival region on this phone", () => {
    expect(loadRegion()).toBe("all");
    saveRegion("south");
    expect(loadRegion()).toBe("south");
  });
  it("reads a yearly festival file and filters by region", () => {
    const parsed = parseFestivalFile({
      year: 2031,
      festivals: [
        { date: "2031-01-10", id: "x_fest", name: "X Fest", emoji: "🎉", regions: ["south"] },
        { date: "2030-01-10", id: "wrong_year", name: "Wrong", emoji: "🎉" },
        { date: "bad", id: "bad", name: "Bad" },
      ],
    });
    expect(parsed?.entries).toHaveLength(1);
    applyFestivalYear(2031, parsed!.entries);
    const list = getUpcomingFestivals(20, new Date("2031-01-01T06:00:00Z"));
    const x = list.find((f) => f.id === "x_fest")!;
    expect(x).toBeTruthy();
    expect(festivalInRegion(x, "south")).toBe(true);
    expect(festivalInRegion(x, "north")).toBe(false);
    expect(festivalInRegion({ id: "diwali", name: "Diwali", emoji: "🪔" }, "north")).toBe(true);
    expect(parseFestivalFile({ nope: true })).toBeNull();
  });
  it("knows when a festival already has a reminder", () => {
    expect(hasFestivalReminder([{ personName: "Diwali", eventMonth: 10, eventDay: 29 }], { name: "Diwali", month: 10, day: 29 })).toBe(true);
    expect(hasFestivalReminder([], { name: "Diwali", month: 10, day: 29 })).toBe(false);
  });
});
