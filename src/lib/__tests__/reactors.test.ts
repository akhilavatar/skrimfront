import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../getSignalingUrl", () => ({ getSignalingHttpUrl: () => "https://api.test", getSignalingUrl: () => "wss://api.test/ws" }));

import { listReactors, resolvePulseAuthorDisplay } from "../pulseContentApi";

describe("who reacted", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("loads real reactors and their real names", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.endsWith("/users/lookup")) return new Response(JSON.stringify({ success: true, users: [{ userId: "u-asha", username: "asha", displayName: "Asha", avatarUrl: null }] }), { status: 200 });
      expect(url).toBe("https://api.test/reactions/pulse_post/p1/users?type=blaze");
      return new Response(JSON.stringify({ success: true, reactors: [{ userId: "u-asha", reactionType: "blaze", createdAt: "2026-10-29T10:00:00.000Z" }] }), { status: 200 });
    }));
    const rows = await listReactors("pulse_post", "p1", "blaze");
    expect(rows).toHaveLength(1);
    expect(resolvePulseAuthorDisplay("u-asha", "me")).toMatchObject({ displayName: "Asha", handle: "@asha" });
  });

  it("reports failures instead of inventing people", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: false, error: "Content not found." }), { status: 404 })));
    await expect(listReactors("pulse_post", "missing")).rejects.toThrow("Content not found.");
  });
});
