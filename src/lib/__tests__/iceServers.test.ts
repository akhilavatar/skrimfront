import { describe, expect, it, vi } from "vitest";
import { getIceServers } from "../e2e/calling/webrtc";

describe("getIceServers", () => {
  it("adds a TURN server from the simple settings", () => {
    const servers = getIceServers({ VITE_TURN_URL: "turn:t.example.com:3478, turns:t.example.com:5349", VITE_TURN_USERNAME: "u", VITE_TURN_CREDENTIAL: "p" }, "app.example.com");
    expect(servers).toContainEqual({ urls: ["turn:t.example.com:3478", "turns:t.example.com:5349"], username: "u", credential: "p" });
  });
  it("reads the JSON list and skips bad entries", () => {
    const servers = getIceServers({ VITE_TURN_SERVERS: JSON.stringify([{ urls: "turn:a:3478" }, { nope: 1 }]) }, "app.example.com");
    expect(servers).toEqual([{ urls: "stun:stun.l.google.com:19302" }, { urls: "turn:a:3478" }]);
  });
  it("is STUN only in production when nothing is set, and uses local coturn on localhost", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(getIceServers({}, "app.example.com")).toEqual([{ urls: "stun:stun.l.google.com:19302" }]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
    expect(getIceServers({}, "localhost").some((s) => String(s.urls).startsWith("turn:localhost"))).toBe(true);
  });
});
