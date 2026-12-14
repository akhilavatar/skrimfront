import { describe, expect, it, vi } from "vitest";

vi.mock("../getSignalingUrl", () => ({ getSignalingHttpUrl: () => "https://api.test", getSignalingUrl: () => "wss://api.test/ws" }));

import { pulsePostViewToLegacyShape } from "../pulseContentApi";

const view = (extra: Record<string, unknown>) => ({ id: "p1", authorUserId: "a", caption: "hi", mediaUrl: null, mediaKind: null, audioContext: null, mood: null, createdAt: new Date().toISOString(), commentCount: 0, ...extra });

describe("⚡ bolt on Pulse cards", () => {
  it("shows the real ⚡ pulse count and whether you pulsed it", () => {
    const p = pulsePostViewToLegacyShape(view({ reactionCounts: { pulse: 3, blaze: 1 }, myReaction: "pulse" }) as any, "me");
    expect(p.likes).toBe(3);
    expect(p.isLiked).toBe(true);
  });

  it("is not lit when you reacted with something else", () => {
    const p = pulsePostViewToLegacyShape(view({ reactionCounts: { pulse: 0, blaze: 1 }, myReaction: "blaze" }) as any, "me");
    expect(p.likes).toBe(0);
    expect(p.isLiked).toBe(false);
    expect(p.myReactionId).toBe("blaze");
  });
});
