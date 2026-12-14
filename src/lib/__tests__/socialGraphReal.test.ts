import { describe, expect, it, vi, beforeEach } from "vitest";

const api = vi.hoisted(() => ({
  getProfileByUsername: vi.fn(async (u: string) => ({ userId: `id-${u}` })),
  getFollowStatus: vi.fn(async () => ({ isFollowing: true, isFollowedBy: false })),
  followUser: vi.fn(async () => ({})),
  unfollowUser: vi.fn(async () => ({})),
  getFollowers: vi.fn(async (id: string) => id === "id-target" ? [{ userId: "id-ann", username: "ann", displayName: "Ann", avatarUrl: null }, { userId: "id-bob", username: "bob" }] : []),
  getFollowing: vi.fn(async () => [{ userId: "id-ann", username: "ann" }]),
  sendMessageRequest: vi.fn(async () => ({ ok: true, request: {}, alreadyAccepted: false })),
  getKeywordFilters: vi.fn(async () => ["spoiler"]),
}));
vi.mock("../userProfileApi", () => api);
vi.mock("../conversationsApi", () => ({ sendMessageRequest: api.sendMessageRequest }));
vi.mock("../privacyApi", () => ({ getKeywordFilters: api.getKeywordFilters }));
vi.mock("../getSignalingUrl", () => ({ getSignalingHttpUrl: () => "https://api.test", getSignalingUrl: () => "wss://api.test/ws" }));
vi.mock("../../store/authStore", () => ({ useAuthStore: { getState: () => ({ user: { id: "id-me" }, accessToken: "t" }) } }));
(globalThis as any).window = (globalThis as any).window || { dispatchEvent: () => true, addEventListener() {}, removeEventListener() {} };

import { isFollowing, followUser, sendRequest, hasSentRequest, containsFilteredKeyword, containsFilteredKeywordSync, getMutualFollowers, getPeopleAlsoFollow } from "../mock/mockSocialGraph";

describe("social graph uses the real server", () => {
  beforeEach(() => vi.clearAllMocks());

  it("follow and follow status go to the real API by user id", async () => {
    expect(await isFollowing("@Priya")).toBe(true);
    await followUser("priya");
    expect(api.followUser).toHaveBeenCalledWith("id-priya");
  });

  it("message requests are really sent (the old route always failed)", async () => {
    await sendRequest("me", "@ravi");
    expect(api.sendMessageRequest).toHaveBeenCalledWith("id-ravi");
    expect(await hasSentRequest("me", "ravi")).toBe(true);
  });

  it("keyword filters come from the server; the instant check returns a real boolean", async () => {
    expect(await containsFilteredKeyword("big SPOILER here")).toBe(true);
    expect(containsFilteredKeywordSync("nothing to see")).toBe(false);
    expect(containsFilteredKeywordSync("spoiler!")).toBe(true);
  });

  it("mutual followers are real; no made-up suggestions", async () => {
    expect((await getMutualFollowers("target")).map(m => m.username)).toEqual(["ann"]);
    expect(await getPeopleAlsoFollow("target")).toEqual([]);
  });
});
