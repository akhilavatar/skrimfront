import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../getSignalingUrl", () => ({ getSignalingHttpUrl: () => "https://api.test", getSignalingUrl: () => "wss://api.test/ws" }));

import { useAuthStore } from "../../store/authStore";
import { listPosts, pulsePostViewToLegacyShape, resolvePulseAuthorDisplay } from "../pulseContentApi";

const ME = "11111111-me";
const ALICE = "22222222-alice";
const GHOST = "33333333-ghost";

function post(id: string, author: string, extra: Record<string, unknown> = {}) {
  return { id, authorUserId: author, caption: "hi", mediaUrl: null, mediaKind: null, audioContext: null, mood: null, createdAt: new Date().toISOString(), reactionCounts: {}, myReaction: null, commentCount: 3, ...extra };
}

describe("author directory", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows real names, @usernames and photos for post authors", async () => {
    useAuthStore.setState({ user: { username: "rajani09", email: "", sub: ME, id: ME } as any, accessToken: "t" } as any);
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: any) => {
      calls.push(url);
      if (url.endsWith("/users/lookup")) {
        const { userIds } = JSON.parse(init.body);
        expect(userIds.sort()).toEqual([ALICE, GHOST, ME].sort());
        return new Response(JSON.stringify({ success: true, users: [
          { userId: ME, username: "rajani09", displayName: "rajani", avatarUrl: null },
          { userId: ALICE, username: "alice", displayName: "Alice", avatarUrl: "https://cdn/a.jpg" },
        ] }), { status: 200 });
      }
      return new Response(JSON.stringify({ success: true, posts: [post("p1", ME, { bgColor: "#60A5FA" }), post("p2", ALICE), post("p3", GHOST)] }), { status: 200 });
    }));

    const views = await listPosts();
    const [mine, alice, ghost] = views.map((v) => pulsePostViewToLegacyShape(v, ME));

    expect(mine).toMatchObject({ user: "rajani", handle: "@rajani09", isOwn: true, bgColor: "#60A5FA", comments: 3 });
    expect(alice).toMatchObject({ user: "Alice", handle: "@alice", avatar: "https://cdn/a.jpg", isOwn: false });
    expect(ghost.user).toBe(`Member #${GHOST.slice(-6)}`);
    expect(ghost.avatar).toMatch(/^data:image\/svg\+xml/);

    // Cached: a second list call does not look the same authors up again.
    await listPosts();
    expect(calls.filter((u) => u.endsWith("/users/lookup"))).toHaveLength(1);
  });

  it("falls back to placeholders when the lookup fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    const d = resolvePulseAuthorDisplay("44444444-zed", ME);
    expect(d.displayName).toBe("Member #44-zed");
    expect(d.resolved).toBe(false);
  });
});
