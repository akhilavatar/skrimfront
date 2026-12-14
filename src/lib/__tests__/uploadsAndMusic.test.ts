import { describe, expect, it, vi } from "vitest";

vi.mock("../getSignalingUrl", () => ({ getSignalingHttpUrl: () => "https://api.test", getSignalingUrl: () => "wss://api.test/ws" }));

import { useAuthStore } from "../../store/authStore";
import { getS3UploadPath } from "../s3Paths";
import { pulsePostViewToLegacyShape } from "../pulseContentApi";

const SUB = "540634f8-2031-701e-0d64-7acfab3353f1";

describe("uploads", () => {
  it("builds the upload path from the account id (the cause of 'Upload failed')", () => {
    useAuthStore.setState({ user: { username: "rajani09", email: "", sub: SUB, id: SUB } as any } as any);
    expect(getS3UploadPath("pulse-media", "pulse_1", "my photo.png")).toBe(`pulse-media/${SUB}/pulse_1/my_photo.png`);
  });
});

describe("music on posts", () => {
  const base = { id: "p1", authorUserId: SUB, caption: "hi", mediaUrl: null, mediaKind: null, audioContext: "Song 1", mood: null, createdAt: new Date().toISOString(), reactionCounts: {}, myReaction: null, commentCount: 0 };

  it("gives text posts a playable song", () => {
    const post = pulsePostViewToLegacyShape({ ...base, music: { url: "https://cdn/s.mp3", title: "Song 1", startMs: 15000, durationS: 30 } } as any, SUB);
    expect(post.music).toEqual({ url: "https://cdn/s.mp3", title: "Song 1", start_ms: 15000, duration_s: 30 });
  });

  it("carries mute-original for videos", () => {
    const post = pulsePostViewToLegacyShape({ ...base, mediaUrl: "https://cdn/v.mp4", mediaKind: "video", muteOriginal: true } as any, SUB);
    expect(post.type).toBe("video_thumb");
    expect(post.muteOriginal).toBe(true);
    expect(post.music).toBeUndefined();
  });
});
