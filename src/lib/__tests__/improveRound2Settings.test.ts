// Improvements round 2 (profile, settings, login): the small helpers behind the ideas.
import { beforeEach, describe, expect, it } from "vitest";

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  removeItem: (k: string) => { mem.delete(k); },
  clear: () => mem.clear(),
};

import { settingSaveReducer, type SettingSaveState } from "../settings/settingSave";
import { privacyCheckupItems, checkupScore } from "../settings/privacyCheckup";
import { inQuietHours, isQuiet, nextMorning, DEFAULT_QUIET } from "../settings/quietHours";
import { readAutoPlay, dataSaverActive, photoUploadSize, formatBytes, connectionKind, readPreloadNext, readPhotoQuality } from "../settings/dataStorage";
import { searchSettings, entriesInGroup, SETTINGS_ENTRIES, SETTINGS_GROUPS } from "../settings/settingsIndex";
import { clearTimeFor, clearsLabel, counterText, presetStatus, STATUS_PRESETS, STATUS_MAX } from "../settings/statusPresets";
import { readProfileNumbers, writeProfileNumbers, PROFILE_CACHE_MAX_AGE_MS } from "../settings/profileCache";
import { TERMS_SUMMARY } from "../settings/termsSummary";
import { buildErrorDetails, errorDetailsText, screenPath } from "../appErrorReport";
import { suggestionReasonText } from "../discoverApi";
import { readExtraA11y } from "../../store/settingsStore";

beforeEach(() => mem.clear());

describe("SET-I23 switch saving", () => {
  it("shows the change at once, says saved, and puts it back on failure", () => {
    let s: SettingSaveState = { shown: false, status: "idle", pending: null };
    s = settingSaveReducer(s, { type: "toggle", next: true });
    expect(s).toEqual({ shown: true, status: "saving", pending: true });
    expect(settingSaveReducer(s, { type: "external", value: false }).shown).toBe(true); // a save is running
    const ok = settingSaveReducer(s, { type: "success" });
    expect(ok.status).toBe("saved");
    expect(settingSaveReducer(ok, { type: "settle" })).toEqual({ shown: true, status: "idle", pending: null });
    const bad = settingSaveReducer(s, { type: "failure", previous: false });
    expect(bad).toEqual({ shown: false, status: "error", pending: true });
    expect(settingSaveReducer(bad, { type: "settle" })).toBe(bad);
  });
});

describe("SET-I02 privacy check-up", () => {
  it("asks five questions, offers a fix only where there is one, and counts private choices", () => {
    const open = privacyCheckupItems({ isPrivate: false, onlineStatusVisible: true, typingIndicatorsEnabled: true, readReceiptsEnabled: true, hiddenWordCount: 0 });
    expect(open.map((i) => i.id)).toEqual(["private_account", "online_status", "typing", "read_receipts", "hidden_words"]);
    expect(open.every((i) => i.fixLabel)).toBe(true);
    expect(checkupScore(open)).toEqual({ done: 0, total: 5 });
    const closed = privacyCheckupItems({ isPrivate: true, onlineStatusVisible: false, typingIndicatorsEnabled: false, readReceiptsEnabled: false, hiddenWordCount: 2 });
    expect(closed.some((i) => i.fixLabel)).toBe(false);
    expect(checkupScore(closed)).toEqual({ done: 5, total: 5 });
    expect(closed[4].answer).toBe("2 words hidden");
    expect(privacyCheckupItems({ isPrivate: null, onlineStatusVisible: true, typingIndicatorsEnabled: true, readReceiptsEnabled: true, hiddenWordCount: 1 })[0]).toMatchObject({ answer: "Loading…", fixLabel: undefined });
  });
});

describe("SET-I09 snooze and quiet hours", () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 16, h, m);
  it("handles quiet hours that cross midnight", () => {
    expect(inQuietHours(at(23), "22:00", "07:00")).toBe(true);
    expect(inQuietHours(at(3), "22:00", "07:00")).toBe(true);
    expect(inQuietHours(at(7), "22:00", "07:00")).toBe(false);
    expect(inQuietHours(at(12), "22:00", "07:00")).toBe(false);
    expect(inQuietHours(at(13), "13:00", "14:00")).toBe(true);
    expect(inQuietHours(at(13), "13:00", "13:00")).toBe(false);
  });
  it("is quiet while snoozed or inside enabled quiet hours", () => {
    const now = at(12);
    expect(isQuiet(now, DEFAULT_QUIET)).toBe(false);
    expect(isQuiet(now, { ...DEFAULT_QUIET, snoozeUntil: now.getTime() + 1000 })).toBe(true);
    expect(isQuiet(now, { ...DEFAULT_QUIET, snoozeUntil: now.getTime() - 1 })).toBe(false);
    expect(isQuiet(at(23), { ...DEFAULT_QUIET, quietHoursEnabled: true })).toBe(true);
  });
  it("snoozes until the next 7 am", () => {
    expect(new Date(nextMorning(at(23))).getDate()).toBe(17);
    expect(new Date(nextMorning(at(5))).getDate()).toBe(16);
    expect(new Date(nextMorning(at(5))).getHours()).toBe(7);
  });
});

describe("SET-I17 data and storage", () => {
  const get = (o: Record<string, string>) => (k: string) => o[k] ?? null;
  it("carries the old Data Saver switch over", () => {
    expect(readAutoPlay(get({}))).toBe("always");
    expect(readAutoPlay(get({ skrimchat_data_mode: "data_saver" }))).toBe("never");
    expect(readAutoPlay(get({ skrimchat_autoplay: "wifi", skrimchat_data_mode: "data_saver" }))).toBe("wifi");
    expect(readPreloadNext(get({}))).toBe(true);
    expect(readPreloadNext(get({ skrimchat_preload_next_vibe: "0" }))).toBe(false);
    expect(readPhotoQuality(get({ skrimchat_photo_quality: "high" }))).toBe("high");
  });
  it("saves data only where the choice says so", () => {
    expect(dataSaverActive("never", "wifi")).toBe(true);
    expect(dataSaverActive("wifi", "cellular")).toBe(true);
    expect(dataSaverActive("wifi", "wifi")).toBe(false);
    expect(dataSaverActive("wifi", "unknown")).toBe(false);
    expect(dataSaverActive("always", "cellular")).toBe(false);
    expect(connectionKind({ type: "wifi" })).toBe("wifi");
    expect(connectionKind({ saveData: true })).toBe("cellular");
    expect(connectionKind(undefined)).toBe("unknown");
  });
  it("sizes photos and prints storage", () => {
    expect(photoUploadSize("standard").maxWidth).toBe(1080);
    expect(photoUploadSize("high").maxWidth).toBe(2048);
    expect(formatBytes(0)).toBe("0 KB");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(25 * 1024 * 1024)).toBe("25 MB");
  });
});

describe("SET-I11 settings search", () => {
  it("finds settings by name or everyday words, name first", () => {
    expect(searchSettings("")).toEqual([]);
    expect(searchSettings("blocked")[0].id).toBe("privacy");
    expect(searchSettings("data")[0].id).toBe("data");
    expect(searchSettings("snooze")[0].id).toBe("notifications");
    expect(searchSettings("bigger text")[0].id).toBe("accessibility");
    expect(searchSettings("zzzz")).toEqual([]);
  });
  it("puts every setting in one of five groups or at the bottom", () => {
    expect(SETTINGS_GROUPS).toHaveLength(5);
    const counted = SETTINGS_GROUPS.reduce((n, g) => n + entriesInGroup(g.id).length, 0) + entriesInGroup("bottom").length;
    expect(counted).toBe(SETTINGS_ENTRIES.length);
    expect(entriesInGroup("bottom").map((e) => e.id)).toEqual(["terms", "logout"]);
  });
});

describe("IDN-I05 / SET-I07 status", () => {
  it("clears after an hour, at the end of today, or never", () => {
    const noon = new Date(2026, 11, 16, 12, 0);
    expect(clearTimeFor("never", noon)).toBeNull();
    expect(new Date(clearTimeFor("1h", noon)!).getTime() - noon.getTime()).toBe(3600000);
    expect(new Date(clearTimeFor("today", noon)!).getHours()).toBe(23);
    const late = new Date(2026, 11, 16, 23, 30);
    expect(new Date(clearTimeFor("today", late)!).getTime() - late.getTime()).toBe(3600000);
  });
  it("says when it clears and counts characters", () => {
    const noon = new Date(2026, 11, 16, 12, 0);
    expect(clearsLabel(null, noon)).toBeNull();
    expect(clearsLabel(new Date(2026, 11, 16, 11, 0).toISOString(), noon)).toBeNull();
    expect(clearsLabel(new Date(2026, 11, 16, 18, 30).toISOString(), noon)).toMatch(/^Clears at /);
    expect(clearsLabel(new Date(2026, 11, 17, 1, 0).toISOString(), noon)).toMatch(/^Clears tomorrow /);
    expect(counterText("Busy")).toBe(`4/${STATUS_MAX}`);
    expect(STATUS_PRESETS.map(presetStatus)).toContain("Studying 📚");
    expect(STATUS_PRESETS.every((p) => presetStatus(p).length <= STATUS_MAX)).toBe(true);
  });
});

describe("IDN-I12 last profile numbers", () => {
  it("keeps numbers per account and drops old copies", () => {
    const now = 1_800_000_000_000;
    const data = { pulse: 10, blaze: 3, views: 40, vibe: 4.5, hasRating: true, followers: 7, following: 2 };
    writeProfileNumbers(localStorage, "u1", data, now);
    expect(readProfileNumbers(localStorage, "u1", now + 1000)).toEqual({ ...data, savedAt: now });
    expect(readProfileNumbers(localStorage, "u2", now)).toBeNull();
    expect(readProfileNumbers(localStorage, "u1", now + PROFILE_CACHE_MAX_AGE_MS + 1)).toBeNull();
    expect(readProfileNumbers(localStorage, null, now)).toBeNull();
    localStorage.setItem("skrimchat_profile_numbers_u3", "{bad");
    expect(readProfileNumbers(localStorage, "u3", now)).toBeNull();
  });
});

describe("IDN-I14 suggestion reasons", () => {
  it("says why someone is suggested", () => {
    expect(suggestionReasonText({ reason: "followed_by", reasonName: "Asha", mutualCount: 1 })).toBe("Followed by Asha");
    expect(suggestionReasonText({ reason: "followed_by", reasonName: "Asha", mutualCount: 3 })).toBe("Followed by Asha and 2 others");
    expect(suggestionReasonText({ reason: "followed_by", reasonName: "Asha", mutualCount: 2 })).toBe("Followed by Asha and 1 other");
    expect(suggestionReasonText({ reason: "same_city" })).toBe("Same city");
    expect(suggestionReasonText({ reason: "popular" })).toBe("Popular on SkrimChat");
    expect(suggestionReasonText({})).toBe("");
  });
});

describe("SET-I05 accessibility extras", () => {
  it("reads saved extras with safe defaults", () => {
    expect(readExtraA11y({})).toEqual({ liteMode: false, boldText: false, colorBlindAccents: false, hapticsEnabled: true });
    expect(readExtraA11y({ liteMode: true, hapticsEnabled: false, boldText: "yes" })).toEqual({ liteMode: true, boldText: false, colorBlindAccents: false, hapticsEnabled: false });
  });
});

describe("TRM-I02 / TRM-I12 login", () => {
  it("has a five-line Terms summary", () => {
    expect(TERMS_SUMMARY).toHaveLength(5);
  });
  it("reports errors without query strings or codes", () => {
    expect(screenPath("https://app.example/identity?code=123#x")).toBe("/identity");
    const d = buildErrorDetails(Object.assign(new TypeError("x is undefined"), { stack: "TypeError: x\n at A\n at B" }), "https://app.example/chat/1?token=abc", "1.2.3", "\n in Chat");
    expect(d.screen).toBe("/chat/1");
    expect(d.message).toBe("TypeError: x is undefined");
    expect(d.details).toContain("at A");
    expect(d.details).toContain("in Chat");
    expect(errorDetailsText(d, new Date("2026-12-16T00:00:00Z"))).toContain("Screen: /chat/1");
    expect(errorDetailsText(d)).not.toContain("token");
  });
});
