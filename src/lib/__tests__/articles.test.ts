import { describe, expect, it, vi } from "vitest";

vi.mock("../getSignalingUrl", () => ({ getSignalingHttpUrl: () => "https://api.test", getSignalingUrl: () => "wss://api.test/ws" }));

import { pulsePostViewToLegacyShape } from "../pulseContentApi";

const base = { id: "a1", authorUserId: "me", mediaUrl: null, mediaKind: null, audioContext: null, mood: null, createdAt: new Date().toISOString(), reactionCounts: {}, myReaction: null, commentCount: 0 };

describe("articles from the server", () => {
  it("come back as articles with title, full body, clean preview, read time and cover", () => {
    const body = "# Chapter one\n\nEvery **evening** Meera climbed the *stone* steps.\n\n- a lantern\n- courage\n\n" + "word ".repeat(600);
    const p = pulsePostViewToLegacyShape({ ...base, kind: "article", title: "The Lantern Keeper of Golconda", caption: body, cover: { theme: "sunset" } } as any, "me");
    expect(p.type).toBe("longform");
    expect(p.title).toBe("The Lantern Keeper of Golconda");
    expect(p.body).toBe(body);
    expect(p.text).not.toMatch(/\*\*|^#|\n- /); // preview has no formatting symbols
    expect(p.readTimeMin).toBeGreaterThanOrEqual(3);
    expect(p.cover).toEqual({ theme: "sunset" });
  });

  it("normal posts stay normal posts", () => {
    const p = pulsePostViewToLegacyShape({ ...base, kind: "post", caption: "hello", title: null, cover: null } as any, "me");
    expect(p.type).toBe("text");
  });
});
