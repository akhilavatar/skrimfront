import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../getSignalingUrl", () => ({ getSignalingHttpUrl: () => "https://api.test", getSignalingUrl: () => "wss://api.test/ws" }));

import { listPosts } from "../pulseContentApi";
import { postMatchesMood, ALL_MOODS } from "../mock/skrimAlgorithm";

describe("Pulse mood tabs", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks the server for one mood, and for everything on All", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify(url.includes("/users/lookup") ? { success: true, users: [] } : { success: true, posts: [] }), { status: 200 });
    }));
    await listPosts({ limit: 10, mood: "inspire" });
    await listPosts({ limit: 10, mood: ALL_MOODS });
    expect(urls[0]).toContain("mood=inspire");
    expect(urls[1]).not.toContain("mood=");
  });

  it("matches posts to the selected mood", () => {
    expect(postMatchesMood({ mood: "inspire" }, "inspire")).toBe(true);
    expect(postMatchesMood({ mood: "Inspire" }, "inspire")).toBe(true);
    expect(postMatchesMood({ mood: "inspire" }, "funny")).toBe(false);
    expect(postMatchesMood({}, "funny")).toBe(false);
    expect(postMatchesMood({ mood: "funny" }, ALL_MOODS)).toBe(true);
    expect(postMatchesMood({}, ALL_MOODS)).toBe(true);
  });
});
