import { describe, expect, it, vi } from "vitest";

const up = vi.hoisted(() => ({ uploadToS3: vi.fn(async (file: File, cat: string, id: string, name: string) => ({ url: `https://cdn.test/${cat}/${id}/${name}`, s3Key: "k", _type: file.type })) }));
vi.mock("../services/s3Upload", () => ({ uploadToS3: up.uploadToS3 }));

import { ensureUploadedMusic, isLocalSongUrl, normalizeAudioType } from "../musicUpload";

describe("songs from My Audio", () => {
  it("maps device audio types to ones the server accepts", () => {
    expect(normalizeAudioType("audio/x-m4a", "song.m4a")).toEqual({ type: "audio/mp4", ext: "m4a" });
    expect(normalizeAudioType("", "song.MP3")).toEqual({ type: "audio/mpeg", ext: "mp3" });
    expect(normalizeAudioType("video/mp4", "clip.mov")).toBeNull();
  });

  it("uploads a data: song (what the old picker produced) and returns a shareable link", async () => {
    const wavHeader = Buffer.from("RIFF0000WAVEfmt ").toString("base64");
    const music = { url: `data:audio/wav;base64,${wavHeader}`, title: "my-song", start_ms: 0, duration_s: 15 };
    expect(isLocalSongUrl(music.url)).toBe(true);
    const out = await ensureUploadedMusic(music, "pulse-media", "pulse_1");
    expect(out?.url).toBe("https://cdn.test/pulse-media/pulse_1/music.wav");
    expect(up.uploadToS3.mock.calls[0][0].type).toBe("audio/wav");
  });

  it("leaves library songs (already https) alone", async () => {
    up.uploadToS3.mockClear();
    const music = { url: "https://www.soundhelix.com/x.mp3", title: "x", start_ms: 0 };
    expect(await ensureUploadedMusic(music, "pulse-media", "p")).toBe(music);
    expect(up.uploadToS3).not.toHaveBeenCalled();
  });
});
