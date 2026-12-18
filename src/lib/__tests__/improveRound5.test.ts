// Improvements round 5 (calls, live and the shared look): the small helpers behind the ideas.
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
if (typeof (globalThis as any).CustomEvent === "undefined") {
  (globalThis as any).CustomEvent = class extends Event { detail: unknown; constructor(t: string, i?: { detail?: unknown }) { super(t); this.detail = i?.detail; } };
}

vi.mock("../e2e/calling/callEngine", () => ({ callEngine: { on: () => () => {} } }));
vi.mock("../../store/callStore", () => ({ useCallStore: Object.assign(() => null, { getState: () => ({}) }) }));

import { ringTitle, ringNotificationText, RING_VIBRATE_PATTERN } from "../calling/incomingRing";
import { recordCall, callsWith, formatCallLength, callLogText, callLogNotices, mergeByTime } from "../calling/callLog";
import { describeAudioDevice } from "../calling/audioDevices";
import { idsToMuteAll, sortPeople } from "../e2e/calling/ParticipantList";
import { endedCardLine } from "../../components/calling/CallEndedCard";
import { ICON_SET_SIZE } from "../../components/ui/icons";
import { iconButtonClasses } from "../../components/ui/IconButton";
import { countdownLabel, viewerLabel, liveShareLink, liveTitle, LIVE_CATEGORIES } from "../streaming/liveCards";
import { shouldShowStatBar, nextStatBarHidden } from "../statBarVisibility";

describe("incoming ring (CALL-I02)", () => {
  it("flashes the tab title between the call and the page title", () => {
    expect(ringTitle({ name: "Riya", video: false }, 0, "Skrim")).toBe("📞 Riya is calling");
    expect(ringTitle({ name: "Riya", video: false }, 1, "Skrim")).toBe("Skrim");
    expect(ringTitle({ name: "Gang", video: true, group: true }, 2, "Skrim")).toBe("📞 Gang: group video call");
  });
  it("words the notification plainly", () => {
    expect(ringNotificationText({ name: "Riya", video: true })).toEqual({ title: "Riya", body: "Video call on SkrimChat" });
    expect(ringNotificationText({ name: "Gang", video: false, group: true }).body).toBe("Group voice call on SkrimChat");
    expect(RING_VIBRATE_PATTERN.length).toBeGreaterThan(1);
  });
});

describe("call history in the chat (CALL-I05)", () => {
  beforeEach(() => mem.clear());
  it("formats call lengths", () => {
    expect(formatCallLength(0)).toBe("0:00");
    expect(formatCallLength(252)).toBe("4:12");
    expect(formatCallLength(3725)).toBe("1:02:05");
  });
  it("writes a short line for each outcome", () => {
    expect(callLogText({ direction: "out", type: "audio", outcome: "completed", durationSec: 252 })).toBe("Voice call · 4:12");
    expect(callLogText({ direction: "in", type: "video", outcome: "missed", durationSec: 0 })).toBe("Missed video call");
    expect(callLogText({ direction: "in", type: "audio", outcome: "declined", durationSec: 0 })).toBe("You declined a voice call");
    expect(callLogText({ direction: "out", type: "audio", outcome: "no-answer", durationSec: 0 })).toBe("Voice call · no answer");
  });
  it("keeps calls per person and turns them into chat rows", () => {
    recordCall({ peerId: "u1", direction: "out", type: "audio", outcome: "completed", durationSec: 60, endedAt: 1000 });
    recordCall({ peerId: "u2", direction: "in", type: "video", outcome: "missed", durationSec: 0, endedAt: 2000 });
    const mine = callsWith(["u1", undefined]);
    expect(mine).toHaveLength(1);
    const rows = callLogNotices(mine);
    expect(rows[0]).toMatchObject({ type: "system", notice: "call", text: "Voice call · 1:00", createdAt: 1000 });
    expect(callsWith([])).toEqual([]);
  });
  it("puts call rows among messages by time", () => {
    const msgs = [{ id: "a", createdAt: 100 }, { id: "b", createdAt: 300 }, { id: "c" }];
    const calls = [{ id: "x", createdAt: 200 }, { id: "y", createdAt: 999 }];
    expect(mergeByTime(msgs, calls).map((m) => m.id)).toEqual(["a", "x", "b", "c", "y"]);
    expect(mergeByTime(msgs, [])).toBe(msgs);
  });
});

describe("sound picker (CALL-I03)", () => {
  it("names devices in plain words", () => {
    expect(describeAudioDevice("Default - AirPods Pro (004c:2023)", 0, false)).toEqual({ kind: "bluetooth", label: "AirPods Pro" });
    expect(describeAudioDevice("Wired Headset", 0, true).kind).toBe("headphones");
    expect(describeAudioDevice("Speakerphone", 0, false).kind).toBe("speaker");
    expect(describeAudioDevice("", 1, true).label).toBe("Microphone 2");
    expect(describeAudioDevice("", 0, false).label).toBe("Sound output 1");
  });
});

describe("call ended card (CALL-I07)", () => {
  it("says how the call ended", () => {
    expect(endedCardLine({ outcome: "completed", durationSec: 65, type: "video", direction: "out" })).toBe("Video call ended · 1:05");
    expect(endedCardLine({ outcome: "no-answer", durationSec: 0, type: "audio", direction: "out" })).toBe("No answer");
    expect(endedCardLine({ outcome: "missed", durationSec: 0, type: "audio", direction: "in" })).toBe("Missed voice call");
  });
});

describe("group call people sheet (CALL-I08)", () => {
  it("mutes everyone else who is still talking, never yourself", () => {
    const people = {
      me: { userId: "me", muted: false },
      a: { userId: "a", muted: false },
      b: { userId: "b", muted: true },
    };
    expect(idsToMuteAll(people, "me")).toEqual(["a"]);
  });
  it("puts hands up first, then the speaker, then by name", () => {
    const list = [{ userId: "zed" }, { userId: "amy" }, { userId: "bob" }, { userId: "cat" }];
    const order = sortPeople(list, new Set(["cat"]), "zed", (id) => id).map((p) => p.userId);
    expect(order).toEqual(["cat", "zed", "amy", "bob"]);
  });
});

describe("live cards and going live (CALL-I04, CALL-I06)", () => {
  it("counts down to a scheduled live", () => {
    const now = Date.parse("2026-12-17T10:00:00Z");
    expect(countdownLabel("2026-12-17T10:04:00Z", now)).toBe("Starts in 4m");
    expect(countdownLabel("2026-12-17T12:05:00Z", now)).toBe("Starts in 2h 5m");
    expect(countdownLabel("2026-12-17T12:00:00Z", now)).toBe("Starts in 2h");
    expect(countdownLabel("2026-12-19T13:00:00Z", now)).toBe("Starts in 2d 3h");
    expect(countdownLabel("2026-12-17T09:00:00Z", now)).toBe("Starting now");
    expect(countdownLabel(null, now)).toBe("Scheduled");
  });
  it("shows how many are watching", () => {
    expect(viewerLabel(0)).toBe("No one watching yet");
    expect(viewerLabel(undefined)).toBe("No one watching yet");
    expect(viewerLabel(7)).toBe("7 watching");
    expect(viewerLabel(1200)).toBe("1.2K watching");
    expect(viewerLabel(25000)).toBe("25K watching");
    expect(viewerLabel(2_000_000)).toBe("2M watching");
  });
  it("builds the share link and title", () => {
    expect(liveShareLink("https://skrim.app/", "room 1")).toBe("https://skrim.app/live?room=room%201");
    expect(liveTitle({ metadata: { title: "  " }, host_name: "Riya" })).toBe("Riya's live");
    expect(liveTitle({ metadata: { title: "Late night music" } })).toBe("Late night music");
    expect(liveTitle({ metadata: null })).toBe("Live stream");
    expect(LIVE_CATEGORIES.length).toBeGreaterThan(4);
  });
});

describe("shared look (VIS-I01, VIS-I02, VIS-I04)", () => {
  it("keeps one curated icon set", () => {
    expect(ICON_SET_SIZE).toBeGreaterThanOrEqual(100);
    expect(ICON_SET_SIZE).toBeLessThanOrEqual(140);
  });
  it("gives icon buttons a 44px target and a focus ring", () => {
    const c = iconButtonClasses("glass", false, "extra");
    expect(c).toContain("w-11 h-11");
    expect(c).toContain("focus-visible:ring-2");
    expect(c).toContain("extra");
    expect(iconButtonClasses("danger", true)).toContain("!bg-white");
  });
  it("shows the stat bar only on the main tabs", () => {
    expect(shouldShowStatBar("/")).toBe(true);
    expect(shouldShowStatBar("/connect/")).toBe(true);
    expect(shouldShowStatBar("/chat/abc")).toBe(false);
    expect(shouldShowStatBar("/settings")).toBe(false);
    expect(shouldShowStatBar("/veil")).toBe(false);
  });
  it("hides the stat bar on scroll down and brings it back on scroll up", () => {
    expect(nextStatBarHidden(false, 100, 200)).toBe(true);
    expect(nextStatBarHidden(true, 200, 150)).toBe(false);
    expect(nextStatBarHidden(true, 200, 205)).toBe(true);
    expect(nextStatBarHidden(true, 400, 20)).toBe(false);
  });
});
