import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Node test environment: minimal browser globals this module touches.
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
};
(globalThis as any).window = (globalThis as any).window ?? { dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} };

const api = vi.hoisted(() => ({ deletePost: vi.fn(), updatePost: vi.fn() }));
vi.mock("../pulseContentApi", async (orig) => {
  const real: any = await orig();
  return { ...real, deletePost: api.deletePost, updatePost: api.updatePost };
});

import { getAllRecords, saveRecord } from "../services/mediaStorage";
import { PulseContentApiError } from "../pulseContentApi";
import { deletePulsePostEverywhere, editPulsePostEverywhere, isPulsePostDeleted } from "../pulsePostActions";

const SERVER_ID = "5b1c7e2a-1111-4222-8333-944455556666";
const deviceCopy = { id: "local_1729700000000", serverPostId: SERVER_ID, type: "text", text: "hello" };
const serverCopy = { id: SERVER_ID, serverPostId: SERVER_ID, type: "text", text: "hello" }; // what Identity holds

describe("Pulse post edit/delete everywhere", () => {
  beforeEach(async () => {
    localStorage.clear();
    api.deletePost.mockReset();
    api.updatePost.mockReset();
    for (const r of await getAllRecords("pulses")) await (await import("../services/mediaStorage")).deleteRecord("pulses", r.id);
    await saveRecord("pulses", { ...deviceCopy });
  });

  it("deleting the server copy (from Identity) also removes the device copy, so Pulse can't show it again", async () => {
    api.deletePost.mockResolvedValue(undefined);
    await deletePulsePostEverywhere(serverCopy);
    expect(api.deletePost).toHaveBeenCalledWith(SERVER_ID);
    expect(await getAllRecords("pulses")).toHaveLength(0);
    expect(isPulsePostDeleted(deviceCopy)).toBe(true);
    expect(isPulsePostDeleted(serverCopy)).toBe(true);
  });

  it("deleting the device copy (from Pulse) deletes it on the server too", async () => {
    api.deletePost.mockResolvedValue(undefined);
    await deletePulsePostEverywhere(deviceCopy);
    expect(api.deletePost).toHaveBeenCalledWith(SERVER_ID);
    expect(await getAllRecords("pulses")).toHaveLength(0);
  });

  it("if the server refuses, nothing is removed and the error is reported", async () => {
    api.deletePost.mockRejectedValue(new PulseContentApiError("Network down", "network" as any));
    await expect(deletePulsePostEverywhere(deviceCopy)).rejects.toThrow();
    expect(await getAllRecords("pulses")).toHaveLength(1);
    expect(isPulsePostDeleted(deviceCopy)).toBe(false);
  });

  it("a post the server already removed is still cleaned up locally", async () => {
    api.deletePost.mockRejectedValue(new PulseContentApiError("Post not found.", "not_found" as any));
    await deletePulsePostEverywhere(deviceCopy);
    expect(await getAllRecords("pulses")).toHaveLength(0);
  });

  it("editing updates the server and the device copy", async () => {
    api.updatePost.mockResolvedValue({});
    await editPulsePostEverywhere(serverCopy, "  new words  ");
    expect(api.updatePost).toHaveBeenCalledWith(SERVER_ID, "new words");
    const [rec] = await getAllRecords("pulses");
    expect(rec.text).toBe("new words");
  });
});
