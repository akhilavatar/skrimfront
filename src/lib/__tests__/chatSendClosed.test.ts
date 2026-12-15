import { describe, expect, it, vi, beforeAll } from "vitest";

vi.mock("../getSignalingUrl", () => ({ getSignalingUrl: () => "ws://signal.test" }));
vi.mock("../../store/authStore", () => ({ useAuthStore: { getState: () => ({ accessToken: "tok" }) } }));
vi.mock("../e2e/deviceRegistration", () => ({ ensureDeviceRegistered: async () => {} }));
vi.mock("../e2e/deviceDirectory", () => ({
  getMyDeviceId: async () => "dev-me",
  getMyOtherActiveDeviceIds: async () => [],
  getPeerActiveDeviceIds: async () => ["dev-peer"],
  lookupActiveDeviceIds: async () => ({}),
}));
let closeDuringEncrypt: { readyState: number } | null = null;
vi.mock("../e2e/session", () => ({
  initiateSession: async () => "s1",
  encryptMessage: async () => {
    if (closeDuringEncrypt) closeDuringEncrypt.readyState = 3;
    return { body: "x" };
  },
}));

beforeAll(() => {
  (globalThis as any).WebSocket = { OPEN: 1, CLOSED: 3 };
});

describe("sendEncryptedEnvelopeToPeer", () => {
  it("reports sent when the connection stays open", async () => {
    const { sendEncryptedEnvelopeToPeer } = await import("../e2e/chatSend");
    const sock: any = { readyState: 1, send: vi.fn() };
    closeDuringEncrypt = null;
    expect(await sendEncryptedEnvelopeToPeer(sock, "me", "peer", "live-chat-message", "hi")).toBe(true);
    expect(sock.send).toHaveBeenCalledTimes(1);
  });

  it("reports not sent when the connection closes while encrypting", async () => {
    const { sendEncryptedEnvelopeToPeer } = await import("../e2e/chatSend");
    const sock: any = { readyState: 1, send: vi.fn() };
    closeDuringEncrypt = sock;
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendEncryptedEnvelopeToPeer(sock, "me", "peer", "live-chat-message", "hi")).toBe(false);
    expect(sock.send).not.toHaveBeenCalled();
    err.mockRestore();
  });
});
