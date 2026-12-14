import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../getSignalingUrl", () => ({ getSignalingHttpUrl: () => "https://api.test", getSignalingUrl: () => "wss://api.test/ws" }));

import { getCoinsLog } from "../coinsWallet";

const entry = { id: "t1", type: "earn", amount: 50, reason: "Snake — new high score", timestamp: 1729700000000 };

describe("coin history", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads the server's plain-array reply (the cause of 'failed: HTTP 200')", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([entry]), { status: 200 })));
    await expect(getCoinsLog()).resolves.toEqual([entry]);
  });

  it("also accepts the wrapped {success, transactions} reply", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: true, transactions: [entry] }), { status: 200 })));
    await expect(getCoinsLog()).resolves.toEqual([entry]);
  });

  it("still reports a real failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: false, error: "Unauthorized" }), { status: 401 })));
    await expect(getCoinsLog()).rejects.toThrow("Unauthorized");
  });
});
