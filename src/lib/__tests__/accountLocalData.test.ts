import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";

// Node test environment: a full localStorage (length/key included).
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  get length() {
    return store.size;
  },
  key: (i: number) => Array.from(store.keys())[i] ?? null,
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
};

import {
  claimDeviceForAccount,
  isAccountKey,
  releaseDeviceFromAccount,
} from "../accountLocalData";
import { getAllRecords, saveRecord } from "../services/mediaStorage";

describe("account data on a shared device (fix round 4)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("treats drafts, notifications and game levels as per-account, and chat keys as not", () => {
    expect(isAccountKey("skrimchat_pulse_drafts")).toBe(true);
    expect(isAccountKey("skrimchat_real_signals")).toBe(true);
    expect(isAccountKey("skrimchat_signal_unread")).toBe(true);
    expect(isAccountKey("bubble_progress_v2")).toBe(true);
    expect(isAccountKey("ludo_save_v1")).toBe(true);
    // CON-B59: saved messages and the unsent outbox now belong to the account.
    expect(isAccountKey("skrimchat_messages_abc")).toBe(true);
    expect(isAccountKey("skrimchat_message_outbox")).toBe(true);
    expect(isAccountKey("skrimchat_e2e_identity")).toBe(false);
    expect(isAccountKey("skrimchat_vibe_language")).toBe(false);
    expect(isAccountKey("some_other_app_key")).toBe(false);
    // Accepted before signing in, and the PIN locks stay with the chats they protect.
    expect(isAccountKey("skrimchat_accepted_terms_v1")).toBe(false);
    expect(isAccountKey("skrimchat_veil_pin_hash")).toBe(false);
    expect(isAccountKey("skrimchat_vault_locked")).toBe(false);
  });

  it("puts one account's data away on sign-out and gives it back only to that account", () => {
    claimDeviceForAccount("user-a");
    localStorage.setItem("skrimchat_pulse_drafts", '["a draft"]');
    localStorage.setItem("skrimchat_signal_unread", "3");
    localStorage.setItem("snake_progress_v1", '{"level":9}');
    localStorage.setItem("skrimchat_messages_chat1", "a's chat");
    localStorage.setItem("skrimchat_e2e_identity", "device keys stay");
    releaseDeviceFromAccount("user-a");

    // Account B signs in: none of A's data is visible.
    expect(claimDeviceForAccount("user-b")).toBe(false);
    expect(localStorage.getItem("skrimchat_pulse_drafts")).toBeNull();
    expect(localStorage.getItem("skrimchat_signal_unread")).toBeNull();
    expect(localStorage.getItem("snake_progress_v1")).toBeNull();
    expect(localStorage.getItem("skrimchat_messages_chat1")).toBeNull();
    expect(localStorage.getItem("skrimchat_e2e_identity")).toBe("device keys stay");
    localStorage.setItem("skrimchat_pulse_drafts", '["b draft"]');
    releaseDeviceFromAccount("user-b");

    // A signs back in and gets their own copy back.
    claimDeviceForAccount("user-a");
    expect(localStorage.getItem("skrimchat_pulse_drafts")).toBe('["a draft"]');
    expect(localStorage.getItem("snake_progress_v1")).toBe('{"level":9}');
    expect(localStorage.getItem("skrimchat_messages_chat1")).toBe("a's chat");
  });

  it("switches data when a different account signs in without signing out first", () => {
    claimDeviceForAccount("user-a");
    localStorage.setItem("skrimchat_scheduled_pulses", '["tomorrow"]');
    expect(claimDeviceForAccount("user-b")).toBe(true);
    expect(localStorage.getItem("skrimchat_scheduled_pulses")).toBeNull();
    claimDeviceForAccount("user-a");
    expect(localStorage.getItem("skrimchat_scheduled_pulses")).toBe('["tomorrow"]');
  });

  it("shows device-saved posts only to the account that made them", async () => {
    claimDeviceForAccount("user-a");
    await saveRecord("pulses", { id: "p-a", text: "A's scheduled post" });
    releaseDeviceFromAccount("user-a");

    claimDeviceForAccount("user-b");
    expect((await getAllRecords("pulses")).map((r) => r.id)).not.toContain("p-a");
    await saveRecord("pulses", { id: "p-b", text: "B's post" });
    expect((await getAllRecords("pulses")).map((r) => r.id)).toEqual(["p-b"]);
    releaseDeviceFromAccount("user-b");

    claimDeviceForAccount("user-a");
    expect((await getAllRecords("pulses")).map((r) => r.id)).toEqual(["p-a"]);
  });
});
